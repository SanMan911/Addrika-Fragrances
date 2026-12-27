'use client';

import BRAND from '../lib/brand.config';

// Parent-company mark for the header: full wordmark on tablet and up,
// the standalone "C" mark on narrow phones.
export default function CompanyLogo({ className = 'h-9 md:h-11' }) {
  const { src, srcMark, alt } = BRAND.companyLogo;

  return (
    <span className={`${className} flex items-center`} data-testid="header-logo">
      <img
        src={srcMark || src}
        alt={alt}
        className="h-full w-auto object-contain sm:hidden"
      />
      <img
        src={src}
        alt={alt}
        className="hidden sm:block h-full w-auto object-contain"
        style={{ maxWidth: '220px' }}
      />
    </span>
  );
}
