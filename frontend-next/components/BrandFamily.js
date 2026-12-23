'use client';

import { HOUSE_BRANDS } from '../lib/brand.config';

// Renders every brand listed in HOUSE_BRANDS, in order, with gold hairlines
// between them. Adding a third entry to that array (in any position) slots it
// into the row automatically — no layout change needed here.
const Separator = () => (
  <span
    aria-hidden="true"
    className="hidden sm:block self-stretch w-px"
    style={{
      background:
        'linear-gradient(180deg, transparent 0%, rgba(212,175,55,0.85) 50%, transparent 100%)',
    }}
  />
);

export default function BrandFamily() {
  return (
    <div
      className="flex flex-wrap items-stretch justify-center gap-x-4 gap-y-6 sm:gap-x-8"
      data-testid="brand-family"
      role="group"
      aria-label="Our brands"
    >
      {HOUSE_BRANDS.map((b, i) => (
        <div key={b.key} className="flex items-stretch gap-x-4 sm:gap-x-8">
          {i > 0 && <Separator />}
          <div
            className="flex flex-col items-center text-center flex-1 min-w-[140px] max-w-[240px]"
            data-testid={`brand-family-item-${b.key}`}
          >
            <div
              className="flex items-center justify-center mb-2 sm:mb-4"
              style={{ height: 'clamp(40px, 7vw, 76px)' }}
            >
              <img
                src={b.logo}
                alt={`${b.name} logo`}
                className="max-h-full w-auto object-contain"
                data-testid={`brand-family-logo-${b.key}`}
              />
            </div>
            <span
              className="text-[10px] sm:text-xs font-semibold tracking-[0.3em] uppercase"
              style={{ color: 'var(--metallic-gold)' }}
            >
              {b.name}
            </span>
            <span
              className="text-[10px] sm:text-xs mt-1 italic"
              style={{ color: 'var(--text-subtle)' }}
            >
              {b.tagline}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
