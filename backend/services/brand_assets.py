"""Shared brand-logo assets for server-side PDF generation.

The dual-brand lockup (AAROHMM | ADDRIKA) lives in the Next.js public folder;
PDFs embed it via a PIL-generated white variant (gold reads poorly on white
paper). When a third brand joins the house, extend build_brand_lockup_image.
"""
from __future__ import annotations

import io
from pathlib import Path

LOGO_DIR = (
    Path(__file__).resolve().parent.parent.parent
    / "frontend-next"
    / "public"
    / "images"
    / "logos"
)
DUAL_LOGO_PATH = LOGO_DIR / "dual-logo-header.png"

_DUAL_WHITE = None
_DUAL_WHITE_ATTEMPTED = False


def _whiten(img):
    """Recolor every opaque pixel white, preserving the alpha channel."""
    img = img.convert("RGBA")
    px = img.load()
    w, h = img.size
    for yy in range(h):
        for xx in range(w):
            r, g, b, a = px[xx, yy]
            if a > 0:
                px[xx, yy] = (255, 255, 255, a)
    return img


def dual_logo_bytes(*, white: bool = False) -> bytes | None:
    """Return the dual-brand lockup PNG bytes, or None if unavailable.

    `white=True` recolors the gold artwork white for print letterheads.
    Callers wrap the bytes themselves (platypus Image / canvas ImageReader).
    """
    global _DUAL_WHITE, _DUAL_WHITE_ATTEMPTED
    try:
        if white:
            if not _DUAL_WHITE_ATTEMPTED:
                _DUAL_WHITE_ATTEMPTED = True
                if DUAL_LOGO_PATH.exists():
                    from PIL import Image

                    buf = io.BytesIO()
                    _whiten(Image.open(DUAL_LOGO_PATH)).save(buf, "PNG")
                    _DUAL_WHITE = buf.getvalue()
            return _DUAL_WHITE
        if DUAL_LOGO_PATH.exists():
            return DUAL_LOGO_PATH.read_bytes()
    except Exception:
        return None
    return None
