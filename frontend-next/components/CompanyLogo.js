'use client';

import BRAND from '../lib/brand.config';

// Parent-company mark for the header. Renders the real artwork once
// BRAND.companyLogo.src is set; until then a neutral gold placeholder.
export default function CompanyLogo({ className = 'h-9 md:h-11' }) {
  const src = BRAND.companyLogo?.src;

  if (src) {
    return (
      <img
        src={src}
        alt={BRAND.companyLogo.alt}
        className={`${className} w-auto`}
        style={{ maxWidth: '260px' }}
        data-testid="header-logo"
      />
    );
  }

  return (
    <span
      className={`${className} flex items-center gap-2 px-3 rounded-md`}
      style={{ border: '1px dashed rgba(212,175,55,0.5)' }}
      data-testid="header-logo"
      title="Company logo placeholder"
    >
      <span
        className="text-lg font-bold leading-none"
        style={{ color: '#D4AF37', fontFamily: "'Playfair Display', serif" }}
      >
        C
      </span>
      <span
        className="hidden sm:inline text-[10px] leading-tight tracking-[0.18em] uppercase"
        style={{ color: '#D4AF37' }}
      >
        Centraders
        <br />
        <span style={{ opacity: 0.6, letterSpacing: '0.1em' }}>logo pending</span>
      </span>
    </span>
  );
}
