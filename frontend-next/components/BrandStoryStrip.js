'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Plus, Minus } from 'lucide-react';
import { HOUSE_BRANDS } from '../lib/brand.config';

// One clickable story panel per house brand. Adding a third brand to
// HOUSE_BRANDS adds its panel here automatically.
export default function BrandStoryStrip() {
  const [openKey, setOpenKey] = useState(null);

  return (
    <section
      className="py-16 sm:py-24 bg-[#faf7f2] dark:bg-[#121a22]"
      data-testid="brand-story-strip"
      aria-label="Our brands, in their own words"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <p
          className="text-xs tracking-[0.3em] uppercase mb-10 sm:mb-14"
          style={{ color: 'var(--metallic-gold)' }}
        >
          Two houses, one workshop
        </p>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-14">
          {HOUSE_BRANDS.map((b) => {
            const isOpen = openKey === b.key;
            return (
              <article
                key={b.key}
                className="group text-left rounded-sm p-6 sm:p-8 transition-colors duration-300"
                style={{
                  borderLeft: '2px solid rgba(212,175,55,0.45)',
                  backgroundColor: isOpen ? 'rgba(212,175,55,0.05)' : 'transparent',
                }}
                data-testid={`brand-story-panel-${b.key}`}
              >
                <button
                  type="button"
                  onClick={() => setOpenKey(isOpen ? null : b.key)}
                  className="w-full text-left"
                  aria-expanded={isOpen}
                  data-testid={`brand-story-toggle-${b.key}`}
                >
                  <div className="flex items-start justify-between gap-6">
                    <div>
                      <img
                        src={b.logo}
                        alt={`${b.name} logo`}
                        className="h-12 sm:h-14 w-auto object-contain mb-5 transition-transform duration-300 group-hover:scale-[1.04]"
                      />
                      <h3
                        className="text-2xl sm:text-3xl font-bold"
                        style={{
                          fontFamily: "'Playfair Display', serif",
                          color: 'var(--metallic-gold)',
                        }}
                      >
                        {b.name}
                      </h3>
                      <p
                        className="text-xs uppercase tracking-[0.25em] mt-2"
                        style={{ color: 'var(--text-subtle)', opacity: 0.8 }}
                      >
                        {b.range}
                      </p>
                    </div>
                    <span
                      className="mt-1 flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center transition-colors"
                      style={{
                        border: '1px solid rgba(212,175,55,0.5)',
                        color: 'var(--metallic-gold)',
                      }}
                    >
                      {isOpen ? <Minus size={16} /> : <Plus size={16} />}
                    </span>
                  </div>

                  <p
                    className="text-sm sm:text-base leading-relaxed mt-5"
                    style={{ color: 'var(--text-subtle)' }}
                  >
                    {b.storyShort}
                  </p>
                </button>

                <div
                  className="overflow-hidden transition-[max-height,opacity] duration-500"
                  style={{ maxHeight: isOpen ? '420px' : '0px', opacity: isOpen ? 1 : 0 }}
                >
                  <p
                    className="text-sm sm:text-base leading-relaxed mt-4"
                    style={{ color: 'var(--text-subtle)' }}
                    data-testid={`brand-story-long-${b.key}`}
                  >
                    {b.storyLong}
                  </p>
                  <Link
                    href="/products"
                    className="inline-flex items-center gap-2 mt-6 text-sm font-semibold tracking-wide transition-opacity hover:opacity-70"
                    style={{ color: 'var(--metallic-gold)' }}
                    data-testid={`brand-story-shop-${b.key}`}
                  >
                    Shop {b.name}
                    <ArrowRight size={16} />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
