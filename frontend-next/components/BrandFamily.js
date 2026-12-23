'use client';

import { HOUSE_BRANDS } from '../lib/brand.config';

const Separator = () => (
  <span
    aria-hidden="true"
    className="self-stretch w-px mx-3 sm:mx-6"
    style={{
      background:
        'linear-gradient(180deg, transparent 0%, rgba(212,175,55,0.85) 50%, transparent 100%)',
    }}
  />
);

export default function BrandFamily() {
  return (
    <div
      className="flex items-center justify-center"
      data-testid="brand-family"
      role="group"
      aria-label="Our brands"
    >
      {HOUSE_BRANDS.map((b, i) => (
        <div key={b.key} className="flex items-center">
          {i > 0 && <Separator />}
          <div className="flex flex-col items-center text-center px-1 sm:px-2">
            <img
              src={b.logo}
              alt={`${b.name} logo`}
              className="w-auto mb-2 sm:mb-4"
              style={{ height: 'clamp(30px, 6vw, 64px)' }}
              data-testid={`brand-family-logo-${b.key}`}
            />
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
