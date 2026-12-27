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

export default function BrandFamily({ variant = 'compact' }) {
  const isHero = variant === 'hero';
  const logoHeight = isHero ? 'clamp(96px, 15vw, 190px)' : 'clamp(40px, 7vw, 76px)';

  return (
    <div
      className={`flex flex-wrap items-stretch justify-center ${
        isHero ? 'gap-x-6 gap-y-12 sm:gap-x-14 lg:gap-x-20' : 'gap-x-4 gap-y-6 sm:gap-x-8'
      }`}
      data-testid="brand-family"
      role="group"
      aria-label="Our brands"
    >
      {HOUSE_BRANDS.map((b, i) => (
        <div
          key={b.key}
          className={`flex items-stretch ${
            isHero ? 'gap-x-6 sm:gap-x-14 lg:gap-x-20' : 'gap-x-4 sm:gap-x-8'
          }`}
        >
          {i > 0 && <Separator />}
          <div
            className={`flex flex-col items-center text-center flex-1 ${
              isHero ? 'min-w-[220px] max-w-[380px]' : 'min-w-[140px] max-w-[240px]'
            }`}
            data-testid={`brand-family-item-${b.key}`}
          >
            <div
              className="flex items-center justify-center mb-3 sm:mb-5"
              style={{ height: logoHeight }}
            >
              <img
                src={b.logo}
                alt={`${b.name} logo`}
                className="max-h-full w-auto object-contain"
                data-testid={`brand-family-logo-${b.key}`}
              />
            </div>
            <span
              className={`font-semibold uppercase ${
                isHero
                  ? 'text-xl sm:text-3xl tracking-[0.35em]'
                  : 'text-[10px] sm:text-xs tracking-[0.3em]'
              }`}
              style={{
                color: 'var(--metallic-gold)',
                fontFamily: isHero ? "'Playfair Display', serif" : undefined,
              }}
            >
              {b.name}
            </span>
            <span
              className={`italic mt-1 ${isHero ? 'text-sm sm:text-base' : 'text-[10px] sm:text-xs'}`}
              style={{ color: 'var(--text-subtle)' }}
            >
              {b.tagline}
            </span>
            {isHero && (
              <span
                className="mt-3 text-[10px] sm:text-xs uppercase tracking-[0.25em]"
                style={{ color: 'var(--text-subtle)', opacity: 0.75 }}
              >
                {b.range}
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
