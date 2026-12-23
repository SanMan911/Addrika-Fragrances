"""
Generates a professional, share-ready tri-fold brochure PDF for AAROHMM.

Layout:
  - Page size: A4 landscape (297 x 210 mm) — letter-fold tri-fold.
  - Page 1 (OUTSIDE, when folded shut): [Inner-Flap | Back-Cover | Front-Cover]
      Front cover sits on the right so it's visible when folded.
  - Page 2 (INSIDE, when opened): [Panel A | Panel B | Panel C]
      Distributes products across 3 panels.

The PDF is rendered with reportlab (already a dependency). Product images
are downloaded once on first generation and cached on disk for re-use.
"""
from __future__ import annotations

import io
import os
import textwrap
from pathlib import Path
from typing import Optional

import httpx
from PIL import Image
from reportlab.lib import colors
from reportlab.lib.pagesizes import landscape, A4
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

# ----- Brand & Company -----
COMPANY_NAME = os.environ.get("SELLER_NAME", "Centsibl Traders Private Limited")
BRAND_NAME = os.environ.get("SELLER_BRAND", "AAROHMM")
TAGLINE = "Where Fragrance Becomes Atmosphere…"
COMPANY_CIN = "U46491DL2022PTC392334"
COMPANY_ADDRESS = os.environ.get(
    "SELLER_ADDRESS",
    "745, Sector 17 Pocket A Phase II, Dwarka, South West Delhi, Delhi - 110078",
)
COMPANY_EMAIL = os.environ.get("SELLER_EMAIL", "contact.us@centraders.com")
COMPANY_PHONE = os.environ.get("SELLER_PHONE", "+91 96672 69711")
COMPANY_WEBSITE = "centraders.com"
INSTAGRAM = "@aarohmm.fragrances"

# ----- Fonts (Noto Sans bundled with the repo — has the ₹ glyph) -----
# Fonts ship inside the repo at backend/fonts/ so they survive container
# resets and deploy with the code on Render/Vercel/preview alike.
_REPO_FONT_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "fonts")
_SYS_FONT_DIR = "/usr/share/fonts/truetype/noto"
_FONTS_REGISTERED = False


def _font_path(name: str) -> Optional[str]:
    """Return the first path that exists for the requested Noto Sans variant."""
    for root in (_REPO_FONT_DIR, _SYS_FONT_DIR):
        candidate = os.path.join(root, name)
        if os.path.exists(candidate):
            return candidate
    return None


def _ensure_fonts():
    """Register Noto Sans variants once. Falls back to Helvetica if Noto
    is unavailable (the ₹ symbol will not render but text won't crash)."""
    global _FONTS_REGISTERED
    if _FONTS_REGISTERED:
        return
    try:
        from reportlab.pdfbase import pdfmetrics
        from reportlab.pdfbase.ttfonts import TTFont

        reg = _font_path("NotoSans-Regular.ttf")
        bold = _font_path("NotoSans-Bold.ttf")
        ital = _font_path("NotoSans-Italic.ttf")
        bold_ital = _font_path("NotoSans-BoldItalic.ttf")
        if not reg:
            # No Noto fonts available; leave registry alone, drawing falls
            # back to Helvetica (no ₹). Mark registered to avoid retry loops.
            _FONTS_REGISTERED = True
            return

        pdfmetrics.registerFont(TTFont("NotoSans", reg))
        if bold:
            pdfmetrics.registerFont(TTFont("NotoSans-Bold", bold))
        if ital:
            pdfmetrics.registerFont(TTFont("NotoSans-Italic", ital))
        if bold_ital:
            pdfmetrics.registerFont(TTFont("NotoSans-BoldItalic", bold_ital))

        from reportlab.pdfbase.pdfmetrics import registerFontFamily
        registerFontFamily(
            "NotoSans",
            normal="NotoSans",
            bold="NotoSans-Bold" if bold else "NotoSans",
            italic="NotoSans-Italic" if ital else "NotoSans",
            boldItalic="NotoSans-BoldItalic" if bold_ital else "NotoSans",
        )
        _FONTS_REGISTERED = True
    except Exception:
        # Last-ditch fallback to built-in Helvetica (no ₹ glyph).
        _FONTS_REGISTERED = True


# Public font names used everywhere below. _ensure_fonts() is called before
# any rendering happens, and the names map onto the registered TTFs.
F_REG = "NotoSans"
F_BOLD = "NotoSans-Bold"
F_ITAL = "NotoSans-Italic"

# ----- Colours (brand palette) -----
DEEP_BLUE = colors.HexColor("#0f1419")
INK_BLUE = colors.HexColor("#1a2332")
GOLD = colors.HexColor("#D4AF37")
GOLD_DARK = colors.HexColor("#a8842b")
CREAM = colors.HexColor("#f6efdc")
SOFT_GREY = colors.HexColor("#a3a3a3")
WHITE = colors.white

# ----- Geometry (in points) -----
MM = 2.83464567
PAGE_W, PAGE_H = landscape(A4)  # 842 x 595 pt
PANEL_W = PAGE_W / 3.0
MARGIN = 12 * MM
INNER_PAD = 6 * MM

# ----- Image cache -----
_CACHE_DIR = Path("/tmp/addrika_brochure_cache")
_CACHE_DIR.mkdir(parents=True, exist_ok=True)


def _cache_image(url: str) -> Optional[Path]:
    """Download once and cache a small JPEG suitable for the brochure (≤300px)."""
    if not url:
        return None
    safe = "".join(c if c.isalnum() else "_" for c in url)[-180:]
    path = _CACHE_DIR / f"{safe}.jpg"
    if path.exists() and path.stat().st_size > 0:
        return path
    try:
        with httpx.Client(timeout=10.0, follow_redirects=True) as client:
            r = client.get(url)
            if r.status_code != 200 or not r.content:
                return None
            try:
                img = Image.open(io.BytesIO(r.content))
                if img.mode in ("RGBA", "LA", "P"):
                    bg = Image.new("RGB", img.size, (255, 255, 255))
                    bg.paste(img, mask=img.split()[-1] if img.mode != "P" else None)
                    img = bg
                else:
                    img = img.convert("RGB")
                img.thumbnail((360, 360), Image.LANCZOS)
                img.save(path, "JPEG", quality=78, optimize=True)
                return path
            except Exception:
                # If Pillow can't decode it, store raw bytes as fallback.
                path.write_bytes(r.content)
                return path
    except Exception:
        pass
    return None


# ----- Drawing helpers -----
def _panel_x(index: int) -> float:
    """Left x of panel index (0,1,2)."""
    return index * PANEL_W


def _draw_panel_bg(c: canvas.Canvas, x: float, fill, *, with_borders: bool = True):
    c.setFillColor(fill)
    c.rect(x, 0, PANEL_W, PAGE_H, stroke=0, fill=1)
    if with_borders:
        c.setStrokeColor(GOLD)
        c.setLineWidth(0.5)
        # subtle gold gutter line
        if x > 0.1:
            c.line(x, 8 * MM, x, PAGE_H - 8 * MM)


def _draw_centered_text(c, text, x_center, y, font, size, color):
    c.setFont(font, size)
    c.setFillColor(color)
    c.drawCentredString(x_center, y, text)


def _wrap_text(text: str, width_chars: int) -> list[str]:
    return textwrap.wrap(text or "", width=width_chars)


def _draw_paragraph(
    c, text, x, y, *, max_width, font="NotoSans", size=9, color=WHITE,
    leading=12, max_lines=12,
):
    """Word-wrap and draw, returns final y."""
    c.setFont(font, size)
    c.setFillColor(color)
    # crude char width estimate
    avg_char = size * 0.52
    width_chars = max(8, int(max_width / avg_char))
    lines = _wrap_text(text, width_chars)[:max_lines]
    for line in lines:
        c.drawString(x, y, line)
        y -= leading
    return y


def _draw_image_fit(c, img_path: Path, x, y, w, h):
    try:
        img = ImageReader(str(img_path))
        iw, ih = img.getSize()
        if iw <= 0 or ih <= 0:
            return
        scale = min(w / iw, h / ih)
        dw, dh = iw * scale, ih * scale
        dx = x + (w - dw) / 2
        dy = y + (h - dh) / 2
        c.drawImage(
            img, dx, dy, width=dw, height=dh,
            preserveAspectRatio=True, mask="auto",
        )
    except Exception:
        # quietly skip broken images
        pass


def _draw_gold_divider(c, x_center, y, width=70):
    c.setStrokeColor(GOLD)
    c.setLineWidth(1.4)
    c.line(x_center - width / 2, y, x_center + width / 2, y)
    c.setFillColor(GOLD)
    # diamond accent
    c.circle(x_center, y, 1.6, stroke=0, fill=1)


def _draw_corner_ornaments(c: canvas.Canvas, x: float, color, *, inset: float = 6 * MM, length: float = 8 * MM):
    """Draw four delicate gold L-shaped corner ornaments inside a panel."""
    c.setStrokeColor(color)
    c.setLineWidth(0.7)
    # top-left
    c.line(x + inset, PAGE_H - inset, x + inset + length, PAGE_H - inset)
    c.line(x + inset, PAGE_H - inset, x + inset, PAGE_H - inset - length)
    # top-right
    c.line(x + PANEL_W - inset, PAGE_H - inset, x + PANEL_W - inset - length, PAGE_H - inset)
    c.line(x + PANEL_W - inset, PAGE_H - inset, x + PANEL_W - inset, PAGE_H - inset - length)
    # bottom-left
    c.line(x + inset, inset, x + inset + length, inset)
    c.line(x + inset, inset, x + inset, inset + length)
    # bottom-right
    c.line(x + PANEL_W - inset, inset, x + PANEL_W - inset - length, inset)
    c.line(x + PANEL_W - inset, inset, x + PANEL_W - inset, inset + length)


def _draw_ornate_divider(c, x_center, y, width=70):
    """A more refined divider: gold line + flanking diamonds + center dot."""
    c.setStrokeColor(GOLD)
    c.setLineWidth(0.9)
    c.line(x_center - width / 2, y, x_center - 6, y)
    c.line(x_center + 6, y, x_center + width / 2, y)
    c.setFillColor(GOLD)
    # center diamond
    c.saveState()
    c.translate(x_center, y)
    c.rotate(45)
    c.rect(-2, -2, 4, 4, stroke=0, fill=1)
    c.restoreState()
    # flanking dots
    c.circle(x_center - width / 2, y, 1.2, stroke=0, fill=1)
    c.circle(x_center + width / 2, y, 1.2, stroke=0, fill=1)


def _draw_monogram(c, cx, cy, *, size=24, ring_color=GOLD, letter_color=WHITE, fill_color=None):
    """Brand monogram: ring with a centred 'A' — used as a watermark / accent."""
    if fill_color is not None:
        c.setFillColor(fill_color)
        c.circle(cx, cy, size, stroke=0, fill=1)
    c.setStrokeColor(ring_color)
    c.setLineWidth(1.0)
    c.circle(cx, cy, size, stroke=1, fill=0)
    c.setLineWidth(0.5)
    c.circle(cx, cy, size - 3, stroke=1, fill=0)
    c.setFillColor(letter_color)
    c.setFont("NotoSans-Bold", size * 1.05)
    c.drawCentredString(cx, cy - size * 0.35, "A")


# ----- Panels -----
def _draw_front_cover(c: canvas.Canvas, x: float):
    """Right panel of OUTSIDE page — what people see when folded."""
    _draw_panel_bg(c, x, DEEP_BLUE, with_borders=False)

    # Faint radial gold glow (using overlapping translucent rects)
    c.saveState()
    c.setFillColorRGB(0.83, 0.69, 0.22, alpha=0.08)
    for r in range(180, 40, -25):
        c.circle(x + PANEL_W / 2, PAGE_H * 0.62, r, stroke=0, fill=1)
    c.restoreState()

    # Subtle giant 'A' watermark behind everything
    c.saveState()
    c.setFillColorRGB(0.83, 0.69, 0.22, alpha=0.06)
    c.setFont("NotoSans-Bold", 360)
    c.drawCentredString(x + PANEL_W / 2, PAGE_H * 0.18, "A")
    c.restoreState()

    cx = x + PANEL_W / 2

    # Decorative corner ornaments
    _draw_corner_ornaments(c, x, colors.HexColor("#7a6a3a"), inset=6 * MM, length=10 * MM)

    # Top tag
    _draw_centered_text(c, "PREMIUM CHARCOAL-FREE INCENSE", cx, PAGE_H - 26 * MM,
                        "NotoSans-Bold", 8, GOLD)

    # Tiny monogram between tag and brand
    _draw_monogram(
        c, cx, PAGE_H - 42 * MM, size=12,
        ring_color=GOLD, letter_color=GOLD, fill_color=None,
    )

    # Brand — dual-brand lockup (AAROHMM | ADDRIKA)
    from services.brand_assets import dual_logo_bytes
    _logo_bytes = dual_logo_bytes()
    if _logo_bytes:
        _logo = ImageReader(io.BytesIO(_logo_bytes))
        _lw = 62 * MM
        _iw, _ih = _logo.getSize()
        _lh = _lw * _ih / _iw
        c.drawImage(_logo, cx - _lw / 2, PAGE_H - 68 * MM - _lh, width=_lw, height=_lh,
                    preserveAspectRatio=True, mask="auto")
    else:
        _draw_centered_text(c, BRAND_NAME.upper(), cx, PAGE_H - 70 * MM,
                            "NotoSans-Bold", 46, WHITE)
    _draw_ornate_divider(c, cx, PAGE_H - 80 * MM, width=90)
    _draw_centered_text(c, TAGLINE, cx, PAGE_H - 92 * MM,
                        "NotoSans-Italic", 12, CREAM)

    # Manifesto
    body = (
        "Crafted in Delhi, born of ancient Indian ritual and a refusal to "
        "settle for charcoal smoke. Twelve signature fragrances. Zero "
        "shortcuts. Just clean, lingering elegance for your home, your "
        "meditation, and every quiet moment in between."
    )
    _draw_paragraph(c, body, x + INNER_PAD + 4, PAGE_H - 115 * MM,
                    max_width=PANEL_W - 2 * INNER_PAD - 8, font="NotoSans",
                    size=10, color=CREAM, leading=14, max_lines=8)

    # Bottom call-out
    _draw_ornate_divider(c, cx, 38 * MM, width=70)
    _draw_centered_text(c, "ZERO CHARCOAL  •  ETHICAL SOURCING  •  SMALL-BATCH",
                        cx, 28 * MM, "NotoSans-Bold", 8, GOLD)
    _draw_centered_text(c, "centraders.com", cx, 18 * MM,
                        "NotoSans-Bold", 11, WHITE)
    _draw_centered_text(c, COMPANY_NAME, cx, 11 * MM,
                        "NotoSans", 7.5, SOFT_GREY)


def _draw_back_cover(c: canvas.Canvas, x: float):
    """Middle panel of OUTSIDE page — back of the brochure."""
    _draw_panel_bg(c, x, INK_BLUE, with_borders=True)
    cx = x + PANEL_W / 2

    # Faint diagonal lines watermark
    c.saveState()
    c.setStrokeColorRGB(0.83, 0.69, 0.22, alpha=0.05)
    c.setLineWidth(0.4)
    for i in range(-10, 30):
        c.line(x + i * 18, 0, x + i * 18 + PAGE_H, PAGE_H)
    c.restoreState()

    # Decorative corner ornaments
    _draw_corner_ornaments(c, x, colors.HexColor("#7a6a3a"), inset=5 * MM, length=8 * MM)

    # Header
    _draw_centered_text(c, "GET IN TOUCH", cx, PAGE_H - 26 * MM,
                        "NotoSans-Bold", 11, GOLD)
    _draw_ornate_divider(c, cx, PAGE_H - 32 * MM, width=70)

    # Contact block
    contact_lines = [
        ("Brand", BRAND_NAME),
        ("Manufactured & Marketed by", COMPANY_NAME),
        ("Email", COMPANY_EMAIL),
        ("Phone / WhatsApp", COMPANY_PHONE),
        ("Website", COMPANY_WEBSITE),
        ("Instagram", INSTAGRAM),
    ]
    y = PAGE_H - 50 * MM
    for label, value in contact_lines:
        c.setFont("NotoSans", 7.5)
        c.setFillColor(SOFT_GREY)
        c.drawString(x + INNER_PAD, y, label.upper())
        y -= 9
        c.setFont("NotoSans-Bold", 10)
        c.setFillColor(WHITE)
        c.drawString(x + INNER_PAD, y, value)
        # subtle gold underline accent
        c.setStrokeColor(GOLD)
        c.setLineWidth(0.3)
        c.line(x + INNER_PAD, y - 3, x + INNER_PAD + 16, y - 3)
        y -= 14

    # Address
    y -= 4
    c.setFont("NotoSans", 7.5)
    c.setFillColor(SOFT_GREY)
    c.drawString(x + INNER_PAD, y, "REGISTERED ADDRESS")
    y -= 10
    y = _draw_paragraph(
        c, COMPANY_ADDRESS, x + INNER_PAD, y,
        max_width=PANEL_W - 2 * INNER_PAD,
        font="NotoSans-Bold", size=9.5, color=WHITE, leading=12, max_lines=3,
    )
    y -= 4
    c.setFont("NotoSans", 7)
    c.setFillColor(SOFT_GREY)
    c.drawString(x + INNER_PAD, y, f"CIN: {COMPANY_CIN}")

    # B2B box
    box_h = 32 * MM
    box_y = 28 * MM
    c.setFillColor(colors.HexColor("#22324a"))
    c.setStrokeColor(GOLD)
    c.setLineWidth(0.8)
    c.roundRect(x + INNER_PAD, box_y, PANEL_W - 2 * INNER_PAD, box_h,
                4, stroke=1, fill=1)
    # tiny crown-like cap inside the box
    c.setFillColor(GOLD)
    c.circle(x + INNER_PAD + 8, box_y + box_h - 5, 1.5, stroke=0, fill=1)
    c.circle(x + PANEL_W - INNER_PAD - 8, box_y + box_h - 5, 1.5, stroke=0, fill=1)
    _draw_centered_text(c, "RETAILER & WHOLESALE", cx, box_y + box_h - 9 * MM,
                        "NotoSans-Bold", 9, GOLD)
    _draw_paragraph(
        c,
        "Become an authorised AAROHMM partner. GST-verified onboarding, "
        "transparent margins, dedicated SPOC. Visit centraders.com/find-retailers",
        x + INNER_PAD + 4, box_y + box_h - 14 * MM,
        max_width=PANEL_W - 2 * INNER_PAD - 8,
        font="NotoSans", size=8, color=CREAM, leading=10.5, max_lines=4,
    )

    # Footer line
    _draw_centered_text(c, f"© {COMPANY_NAME}", cx, 8 * MM,
                        "NotoSans", 7, SOFT_GREY)


def _draw_inner_flap(c: canvas.Canvas, x: float, active_count: int):
    """Left panel of OUTSIDE page — the flap that folds inward first.
    Contains the brand story (visible when the brochure is opened first time).
    `active_count` is the live number of available SKUs (drives copy).
    """
    _draw_panel_bg(c, x, CREAM, with_borders=False)
    cx = x + PANEL_W / 2

    # Decorative corner ornaments in dark gold on cream
    _draw_corner_ornaments(c, x, GOLD_DARK, inset=5 * MM, length=8 * MM)

    _draw_centered_text(c, "OUR STORY", cx, PAGE_H - 26 * MM,
                        "NotoSans-Bold", 11, GOLD_DARK)
    _draw_ornate_divider(c, cx, PAGE_H - 32 * MM, width=70)

    _draw_centered_text(c, "Made by women.", cx, PAGE_H - 46 * MM,
                        "NotoSans-Bold", 14, INK_BLUE)
    _draw_centered_text(c, "Made to give back.", cx, PAGE_H - 53 * MM,
                        "NotoSans-Bold", 14, INK_BLUE)

    body = (
        "AAROHMM was born from a simple belief: incense should carry more "
        "than a fragrance — it should carry livelihoods and a lighter "
        "footprint on the earth.\n\n"
        "Every stick is crafted in equal-participation workshops across "
        "India, many run in partnership with Women's Self-Help Groups "
        "(SHGs) — where artisans earn fair, dignified wages and enjoy "
        "flexible work-hours around family. Wherever possible we source "
        "directly, so more of the value stays close to the hands that "
        "shaped it.\n\n"
        "Zero charcoal. Ethically sourced ingredients. Packaging designed "
        "to compost, recycle, or be reused. Over 60% less smoke than "
        "ordinary agarbattis — a supply chain that gives back more than "
        "it takes.\n\n"
        f"{_count_word(active_count).title()} signature fragrances. One "
        "promise: elegance you can feel good about."
    )
    y = PAGE_H - 70 * MM
    paragraphs = body.split("\n\n")
    for para in paragraphs:
        y = _draw_paragraph(
            c, para, x + INNER_PAD, y,
            max_width=PANEL_W - 2 * INNER_PAD,
            font="NotoSans", size=9.5, color=INK_BLUE, leading=13, max_lines=10,
        )
        y -= 6

    # Why-us pills
    pills = [
        "ZERO CHARCOAL", "60%+ LESS SMOKE", "SMALL-BATCH",
        "ETHICAL SOURCING", "PAN-INDIA SHIPPING",
    ]
    py = 30 * MM
    px = x + INNER_PAD
    c.setFont("NotoSans-Bold", 7.5)
    for pill in pills:
        text_w = c.stringWidth(pill, "NotoSans-Bold", 7.5)
        pad = 5
        pw = text_w + 2 * pad
        if px + pw > x + PANEL_W - INNER_PAD:
            px = x + INNER_PAD
            py -= 12
        c.setFillColor(GOLD)
        c.roundRect(px, py - 3, pw, 11, 5, stroke=0, fill=1)
        c.setFillColor(INK_BLUE)
        c.drawString(px + pad, py, pill)
        px += pw + 4

    _draw_centered_text(c, "Turn over for our full collection →", cx, 14 * MM,
                        "NotoSans-Italic", 8.5, GOLD_DARK)


def _draw_product_card(c, x, y, w, h, product):
    """Single product card on inside panels."""
    # Soft drop-shadow (slightly offset darker rect)
    c.setFillColor(colors.HexColor("#e7dfc5"))
    c.roundRect(x + 1.2, y - 1.2, w, h, 4, stroke=0, fill=1)

    # Card frame
    c.setFillColor(colors.HexColor("#fbf6e6"))
    c.setStrokeColor(GOLD)
    c.setLineWidth(0.7)
    c.roundRect(x, y, w, h, 4, stroke=1, fill=1)

    # Gold accent bar on the left edge
    c.setFillColor(GOLD)
    c.rect(x, y + 4, 2, h - 8, stroke=0, fill=1)

    # Image (square thumbnail on left)
    img_size = h - 8
    img_x = x + 6
    img_y = y + 4
    img_url = product.get("image") or ""
    img_path = _cache_image(img_url)
    if img_path:
        # subtle bg
        c.setFillColor(WHITE)
        c.setStrokeColor(colors.HexColor("#e7dfc5"))
        c.setLineWidth(0.4)
        c.roundRect(img_x, img_y, img_size, img_size, 3, stroke=1, fill=1)
        _draw_image_fit(c, img_path, img_x + 2, img_y + 2, img_size - 4, img_size - 4)
    else:
        c.setFillColor(INK_BLUE)
        c.roundRect(img_x, img_y, img_size, img_size, 3, stroke=0, fill=1)
        c.setFillColor(GOLD)
        c.setFont("NotoSans-Bold", 18)
        c.drawCentredString(
            img_x + img_size / 2, img_y + img_size / 2 - 6,
            (product.get("name") or "?")[:1].upper(),
        )

    # Text block to the right of image
    tx = img_x + img_size + 8
    tw = w - (tx - x) - 6
    ty = y + h - 10

    # Name
    c.setFont("NotoSans-Bold", 9.5)
    c.setFillColor(INK_BLUE)
    name = (product.get("name") or "").strip()
    c.drawString(tx, ty, name[:30])
    ty -= 9
    # Tiny gold underline under name
    c.setStrokeColor(GOLD)
    c.setLineWidth(0.5)
    c.line(tx, ty + 2, tx + 14, ty + 2)
    ty -= 3

    # Tagline / fragrance notes
    tagline = product.get("tagline") or ""
    c.setFont("NotoSans-Italic", 7)
    c.setFillColor(GOLD_DARK)
    c.drawString(tx, ty, tagline[:38])
    ty -= 8

    # Description (truncated, 2 lines max for the tighter card)
    desc = (product.get("description") or "").strip()
    desc_short = desc.split(".")[0] + ("." if "." in desc else "")
    if len(desc_short) > 110:
        desc_short = desc_short[:107].rstrip() + "…"
    _draw_paragraph(
        c, desc_short, tx, ty,
        max_width=tw, font="NotoSans", size=7,
        color=INK_BLUE, leading=8.5, max_lines=2,
    )

    # Sizes / price line at bottom of card
    sizes = product.get("sizes") or []
    if sizes:
        size_strs = []
        for s in sizes[:3]:
            sz = s.get("size", "")
            pr = s.get("price") or s.get("mrp") or 0
            try:
                size_strs.append(f"{sz} · \u20b9{int(pr)}")
            except Exception:
                size_strs.append(str(sz))
        line = "   ".join(size_strs)
        c.setFont("NotoSans-Bold", 7)
        c.setFillColor(GOLD_DARK)
        c.drawString(tx, y + 4, line)


def _draw_inside_panel(c, x, header, products, panel_index):
    """Render one of three panels on the inside spread."""
    bg = WHITE if panel_index % 2 == 0 else colors.HexColor("#fbf7eb")
    _draw_panel_bg(c, x, bg, with_borders=True)
    cx = x + PANEL_W / 2

    # Decorative corner ornaments
    _draw_corner_ornaments(c, x, GOLD_DARK, inset=4 * MM, length=7 * MM)

    # Tiny eyebrow tag
    _draw_centered_text(c, "AAROHMM · COLLECTION",
                        cx, PAGE_H - 13 * MM, "NotoSans-Bold", 6.5, SOFT_GREY)

    _draw_centered_text(c, header.upper(), cx, PAGE_H - 22 * MM,
                        "NotoSans-Bold", 12, GOLD_DARK)
    _draw_ornate_divider(c, cx, PAGE_H - 27 * MM, width=70)

    # Card grid: 1 per row, multiple rows.
    card_w = PANEL_W - 2 * INNER_PAD
    card_h = 28 * MM
    card_gap = 3 * MM
    top_y = PAGE_H - 32 * MM

    available = top_y - 14 * MM
    max_cards = max(1, int(available / (card_h + card_gap)))
    products = products[:max_cards]

    cy = top_y - card_h
    for p in products:
        _draw_product_card(c, x + INNER_PAD, cy, card_w, card_h, p)
        cy -= card_h + card_gap

    # Footer with monogram-style flourish
    c.setFillColor(GOLD)
    c.circle(cx - 38, 8 * MM + 1, 1, stroke=0, fill=1)
    c.circle(cx + 38, 8 * MM + 1, 1, stroke=0, fill=1)
    _draw_centered_text(c, f"{BRAND_NAME.upper()} · {COMPANY_WEBSITE}",
                        cx, 8 * MM, "NotoSans-Bold", 7.5, GOLD_DARK)


# ----- Public API -----
def build_brochure_pdf(products: list[dict]) -> bytes:
    """Generate the tri-fold brochure PDF and return its bytes.

    `products` should be a list of dicts with keys: name, tagline,
    description, image, sizes (list of {size, price/mrp}).
    """
    # Filter only active, non-coming-soon, public products.
    products = [
        p for p in products
        if p.get("isActive", True) and not p.get("comingSoon", False)
    ]

    _ensure_fonts()

    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=landscape(A4))
    c.setTitle(f"{BRAND_NAME} — Product Brochure")
    c.setAuthor(COMPANY_NAME)
    c.setSubject(f"{BRAND_NAME} premium natural incense — full product catalogue")
    c.setCreator(f"{BRAND_NAME} brochure generator")

    # ---- Page 1: OUTSIDE  [Inner-Flap | Back-Cover | Front-Cover] ----
    _draw_inner_flap(c, _panel_x(0), active_count=len(products))
    _draw_back_cover(c, _panel_x(1))
    _draw_front_cover(c, _panel_x(2))
    c.showPage()

    # ---- Page 2: INSIDE  [Agarbatti | Dhoop | Bakhoor & Specialities] ----
    # Group products by their actual DB category so they appear under the
    # correct heading. Fallback to generic buckets if a category is missing.
    buckets: dict[str, list[dict]] = {"agarbatti": [], "dhoop": [], "bakhoor": []}
    other: list[dict] = []
    for p in products:
        cat = (p.get("category") or p.get("type") or "").strip().lower()
        if cat in buckets:
            buckets[cat].append(p)
        else:
            other.append(p)

    # Merge anything uncategorised into the third panel so it still appears.
    bakhoor_panel = buckets["bakhoor"] + other

    panels = [
        ("Signature Agarbattis", buckets["agarbatti"]),
        ("Dhoop Collection", buckets["dhoop"]),
        ("Bakhoor & Specialities", bakhoor_panel),
    ]
    for idx, (header, items) in enumerate(panels):
        _draw_inside_panel(c, _panel_x(idx), header, items, idx)
    c.showPage()

    c.save()
    return buf.getvalue()


# ------------------- helpers -------------------
def _count_word(n: int) -> str:
    """Return the count as a word for the brand-story copy (1..20 covered)."""
    words = {
        1: "one", 2: "two", 3: "three", 4: "four", 5: "five",
        6: "six", 7: "seven", 8: "eight", 9: "nine", 10: "ten",
        11: "eleven", 12: "twelve", 13: "thirteen", 14: "fourteen",
        15: "fifteen", 16: "sixteen", 17: "seventeen", 18: "eighteen",
        19: "nineteen", 20: "twenty",
    }
    return words.get(n, str(n))
