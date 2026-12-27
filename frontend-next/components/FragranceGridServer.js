'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Star, Heart, Loader2, AlertCircle, Eye } from 'lucide-react';
import { useWishlist } from '../context/WishlistContext';
import { usePriceVisibility, isPriceVisible } from '../context/PriceVisibilityContext';
import QuickViewModal from './QuickViewModal';
import PartnershipCTAButton from './PartnershipCTAButton';
import { HOUSE_BRANDS } from '../lib/brand.config';

// Product Card Component - Premium Dark Theme
function ProductCard({ product, onWishlistToggle, isWishlisted, wishlistLoading, onQuickView, pricesVisible }) {
  const router = useRouter();
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const isComingSoon = product.comingSoon === true;
  const showPrice = isPriceVisible(pricesVisible, product);
  // Shared inventory: `stock` per size. Number = tracked; undefined = not tracked.
  const trackedSizes = (product.sizes || []).filter(s => typeof s.stock === 'number');
  // D2C storefront: items are always shown as available (produced on demand),
  // so the "Out of Stock" ribbon is disabled. Positive stock still powers the
  // "Only X left" urgency nudge below.
  const isOutOfStock = false;
  // Urgency nudge: lowest positive stock across sizes, shown at 12 or fewer.
  const positiveStocks = trackedSizes.map(s => s.stock).filter(n => n > 0);
  const lowStockLeft =
    !isComingSoon && !isOutOfStock && positiveStocks.length > 0
      ? Math.min(...positiveStocks)
      : null;
  const isLowStock = lowStockLeft !== null && lowStockLeft <= 12;
  
  // Get all images from all sizes
  const allImages = useMemo(() => {
    const images = [];
    product.sizes?.forEach(size => {
      if (size.images && size.images.length > 0) {
        size.images.forEach(img => {
          if (!images.includes(img)) images.push(img);
        });
      }
    });
    if (images.length === 0 && product.image) {
      images.push(product.image);
    }
    return images;
  }, [product]);
  
  // Get the lowest starting price (only from real numeric prices)
  const priceVals = (product.sizes?.map(s => s.price) || []).filter(v => typeof v === 'number');
  const mrpVals = (product.sizes?.map(s => s.mrp) || []).filter(v => typeof v === 'number');
  const lowestPrice = priceVals.length ? Math.min(...priceVals) : 0;
  const lowestMRP = mrpVals.length ? Math.min(...mrpVals) : 0;
  const hasDiscount = lowestMRP > lowestPrice && lowestPrice > 0;
  const discountPercent = hasDiscount ? Math.round(((lowestMRP - lowestPrice) / lowestMRP) * 100) : 0;
  
  // Auto-rotate images
  useEffect(() => {
    if (allImages.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentImageIndex(prev => (prev + 1) % allImages.length);
    }, 2000);
    return () => clearInterval(interval);
  }, [allImages.length]);

  const handleClick = () => {
    if (isComingSoon) return;
    router.push(`/products/${product.id}`);
  };

  return (
    <div
      className="group relative rounded-2xl overflow-hidden cursor-pointer transition-all duration-500 hover:-translate-y-2"
      style={{ 
        background: 'linear-gradient(165deg, #1a1a2e 0%, #16213e 40%, #0f3460 100%)',
        boxShadow: isHovered 
          ? '0 25px 60px rgba(0,0,0,0.4), 0 0 40px rgba(212,175,55,0.15)' 
          : '0 10px 40px rgba(0,0,0,0.25)'
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={handleClick}
      data-testid={`product-card-${product.id}`}
    >
      {/* Image Container */}
      <div className="relative aspect-[4/5] overflow-hidden">
        {/* Subtle animated background */}
        <div 
          className="absolute inset-0 opacity-50"
          style={{
            background: `radial-gradient(ellipse at ${isHovered ? '30% 30%' : '70% 70%'}, rgba(212,175,55,0.1) 0%, transparent 60%)`,
            transition: 'all 1.5s ease-out'
          }}
        />
        
        {/* Product Image — coming-soon SKUs have no artwork yet */}
        {allImages[currentImageIndex] || product.image ? (
          <img
            src={allImages[currentImageIndex] || product.image}
            alt={`${product.name} - Premium Zero Charcoal Incense`}
            className="w-full h-full object-cover transform group-hover:scale-110 transition-transform duration-700"
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center"
            style={{ background: 'linear-gradient(160deg, #1a1a2e 0%, #16213e 100%)' }}
            data-testid={`product-no-image-${product.id}`}
          >
            <span
              className="text-5xl font-bold opacity-30"
              style={{ fontFamily: "'Playfair Display', serif", color: '#D4AF37' }}
            >
              {product.name?.charAt(0)}
            </span>
          </div>
        )}
        
        {/* Gradient Overlay */}
        <div 
          className="absolute inset-0 opacity-60"
          style={{
            background: 'linear-gradient(180deg, transparent 0%, transparent 40%, rgba(26,26,46,0.95) 100%)'
          }}
        />

        {/* Discount Badge */}
        {hasDiscount && (
          <div 
            className="absolute top-4 left-4 px-3 py-1.5 rounded-full text-xs font-bold"
            style={{ 
              background: 'linear-gradient(135deg, #D4AF37 0%, #c9a432 100%)',
              color: '#1a1a2e'
            }}
          >
            {discountPercent}% OFF
          </div>
        )}

        {/* Recently launched badge */}
        {product.isNew && !isComingSoon && (
          <div
            className={`absolute ${hasDiscount ? 'top-14' : 'top-4'} left-4 px-3 py-1.5 rounded-full text-xs font-bold`}
            style={{ background: 'rgba(34,197,94,0.9)', color: 'white' }}
            data-testid={`product-new-badge-${product.id}`}
          >
            New
          </div>
        )}

        {/* Product Type Badge */}
        <div 
          className="absolute top-4 right-4 px-3 py-1.5 rounded-full text-xs font-medium backdrop-blur-sm"
          style={{ 
            background: isComingSoon ? 'rgba(168,85,247,0.8)' : isOutOfStock ? 'rgba(244,63,94,0.85)' : 'rgba(26,26,46,0.8)',
            color: isComingSoon || isOutOfStock ? 'white' : '#D4AF37',
            border: isComingSoon ? '1px solid rgba(168,85,247,0.5)' : isOutOfStock ? '1px solid rgba(244,63,94,0.5)' : '1px solid rgba(212,175,55,0.3)'
          }}
          data-testid={isOutOfStock ? `product-oos-badge-${product.id}` : `product-badge-${product.id}`}
        >
          {isComingSoon ? 'Coming Soon' : isOutOfStock ? 'Out of Stock' : product.type === 'dhoop' ? 'Dhoop' : product.type === 'bakhoor' ? 'Bakhoor' : 'Agarbatti'}
        </div>

        {/* Low-stock urgency nudge */}
        {isLowStock && (
          <div
            className="absolute bottom-4 left-4 px-2.5 py-1 rounded-full text-[11px] font-semibold backdrop-blur-sm flex items-center gap-1.5"
            style={{
              background: 'rgba(245,158,11,0.16)',
              color: '#fbbf24',
              border: '1px solid rgba(245,158,11,0.45)'
            }}
            data-testid={`product-low-stock-${product.id}`}
          >
            <span
              className="w-1.5 h-1.5 rounded-full animate-pulse"
              style={{ background: '#fbbf24' }}
            />
            Only {lowStockLeft} left
          </div>
        )}

        {/* Action Buttons */}
        {!isComingSoon && (
        <div className="absolute bottom-20 right-4 flex flex-col gap-2 transform translate-x-16 group-hover:translate-x-0 transition-all duration-300">
          {/* Wishlist Button */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onWishlistToggle(product);
            }}
            disabled={wishlistLoading}
            className="w-10 h-10 rounded-full flex items-center justify-center transition-all hover:scale-110"
            style={{ 
              background: isWishlisted ? '#D4AF37' : 'rgba(26,26,46,0.9)',
              border: '1px solid rgba(212,175,55,0.3)'
            }}
            data-testid={`wishlist-btn-${product.id}`}
          >
            <Heart 
              size={18} 
              fill={isWishlisted ? '#1a1a2e' : 'none'}
              color={isWishlisted ? '#1a1a2e' : '#D4AF37'}
            />
          </button>
          
          {/* Quick View Button */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onQuickView(product);
            }}
            className="w-10 h-10 rounded-full flex items-center justify-center transition-all hover:scale-110"
            style={{ 
              background: 'rgba(26,26,46,0.9)',
              border: '1px solid rgba(212,175,55,0.3)'
            }}
            data-testid={`quickview-btn-${product.id}`}
          >
            <Eye size={18} color="#D4AF37" />
          </button>
        </div>
        )}

        {/* Image Indicators */}
        {allImages.length > 1 && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1.5">
            {allImages.map((_, idx) => (
              <div
                key={idx}
                className="w-1.5 h-1.5 rounded-full transition-all"
                style={{
                  background: idx === currentImageIndex ? '#D4AF37' : 'rgba(255,255,255,0.4)',
                  transform: idx === currentImageIndex ? 'scale(1.3)' : 'scale(1)'
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Product Info */}
      <div className="p-5 relative">
        {/* Rating */}
        {!isComingSoon && product.reviews > 0 && (
        <div className="flex items-center gap-1 mb-2">
          {[...Array(5)].map((_, i) => (
            <Star
              key={i}
              size={12}
              fill={i < Math.floor(product.rating) ? '#D4AF37' : 'transparent'}
              color="#D4AF37"
            />
          ))}
          <span className="ml-1 text-xs text-gray-400">
            ({product.reviews || 0})
          </span>
        </div>
        )}

        {/* Name */}
        <h3 
          className="font-semibold text-lg mb-1 text-white group-hover:text-[#D4AF37] transition-colors"
          style={{ fontFamily: "'Playfair Display', serif" }}
        >
          {product.name}
        </h3>

        {/* Tagline */}
        <p className="text-xs text-gray-400 mb-3 line-clamp-1">
          {product.tagline}
        </p>

        {/* Price */}
        {isComingSoon ? (
          <div
            className="text-sm font-semibold tracking-wide"
            style={{ color: '#c084fc' }}
            data-testid={`coming-soon-note-${product.id}`}
          >
            Launching soon
          </div>
        ) : showPrice && priceVals.length > 0 ? (
        <div className="flex items-baseline gap-2" data-testid={`price-block-${product.id}`}>
          <span 
            className="text-xl font-bold"
            style={{ color: '#D4AF37' }}
          >
            ₹{lowestPrice}
          </span>
          {hasDiscount && !isComingSoon && (
            <span className="text-sm text-gray-500 line-through">
              ₹{lowestMRP}
            </span>
          )}
          <span className="text-xs text-gray-500">{isComingSoon ? 'MRP' : 'onwards'}</span>
        </div>
        ) : (
          <div className="mt-1" data-testid={`stockist-cta-${product.id}`}>
            <PartnershipCTAButton
              label="Become a stockist"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all hover:scale-105"
            />
          </div>
        )}

        {/* Hover accent line */}
        <div 
          className="absolute bottom-0 left-0 h-0.5 w-0 group-hover:w-full transition-all duration-500"
          style={{ background: isComingSoon ? 'linear-gradient(90deg, #a855f7 0%, transparent 100%)' : 'linear-gradient(90deg, #D4AF37 0%, transparent 100%)' }}
        />
      </div>
    </div>
  );
}

const PRICE_BANDS = [
  { key: 'under-150', label: 'Under ₹150', max: 149.99 },
  { key: '150-300', label: '₹150 – ₹300', min: 150, max: 300 },
  { key: 'above-300', label: 'Above ₹300', min: 300.01 },
];

// Main FragranceGrid Component - Accepts pre-fetched products with client-side fallback
export default function FragranceGridServer({ initialProducts = [] }) {
  const { addToWishlist, isInWishlist, removeFromWishlist } = useWishlist();
  const { b2cVisible } = usePriceVisibility();
  const [fragrances, setFragrances] = useState(initialProducts);
  const [loading, setLoading] = useState(!initialProducts || initialProducts.length === 0);
  const [error, setError] = useState(null);
  const [wishlistLoading, setWishlistLoading] = useState({});
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [isQuickViewOpen, setIsQuickViewOpen] = useState(false);
  const [brandKey, setBrandKey] = useState('all');
  const [sizeFilter, setSizeFilter] = useState('all');
  const [priceFilter, setPriceFilter] = useState('all');
  
  // Client-side fallback fetch if server-side didn't provide products
  useEffect(() => {
    // If we already have products from SSR, don't fetch again
    if (initialProducts && initialProducts.length > 0) {
      setFragrances(initialProducts);
      setLoading(false);
      setError(null);
      return;
    }
    
    // Client-side fetch as fallback using relative path
    let isMounted = true;
    
    const fetchProducts = async (retries = 3) => {
      try {
        setLoading(true);
        setError(null);
        
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15000);
        
        // Use relative path - Next.js rewrites will proxy to backend
        const response = await fetch('/api/products', {
          method: 'GET',
          signal: controller.signal,
          headers: { 'Accept': 'application/json' },
        });
        
        clearTimeout(timeoutId);
        
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        
        const products = await response.json();
        
        if (isMounted && Array.isArray(products)) {
          setFragrances(products);
          setLoading(false);
          setError(null);
        }
      } catch (err) {
        console.error('Client fetch failed:', err.message);
        
        if (retries > 0 && isMounted) {
          setTimeout(() => fetchProducts(retries - 1), 1000 * (4 - retries));
        } else if (isMounted) {
          setError('Failed to load products. Please refresh the page.');
          setLoading(false);
        }
      }
    };
    
    fetchProducts();
    
    return () => { isMounted = false; };
  }, [initialProducts]);

  const handleWishlistToggle = async (product) => {
    const defaultSize = product.sizes?.[0]?.size;
    const wishlistKey = `${product.id}-${defaultSize}`;
    
    setWishlistLoading(prev => ({ ...prev, [wishlistKey]: true }));
    
    try {
      if (isInWishlist(product.id, defaultSize)) {
        await removeFromWishlist(product.id, defaultSize);
      } else {
        await addToWishlist(product, defaultSize);
      }
    } catch (error) {
      console.error('Wishlist error:', error);
    } finally {
      setWishlistLoading(prev => ({ ...prev, [wishlistKey]: false }));
    }
  };

  const handleQuickView = (product) => {
    setQuickViewProduct(product);
    setIsQuickViewOpen(true);
  };

  const closeQuickView = () => {
    setIsQuickViewOpen(false);
    setQuickViewProduct(null);
  };

  // Show empty state if no products were passed from server
  const hasNoProducts = !fragrances || fragrances.length === 0;

  const activeBrand = HOUSE_BRANDS.find(b => b.key === brandKey) || null;
  const showAddrikaFilters = brandKey === 'addrika';
  const filtersDirty = brandKey !== 'all' || sizeFilter !== 'all' || priceFilter !== 'all';

  const clearFilters = () => {
    setBrandKey('all');
    setSizeFilter('all');
    setPriceFilter('all');
  };

  const handleBrandChange = (key) => {
    setBrandKey(key);
    if (key !== 'addrika') {
      setSizeFilter('all');
      setPriceFilter('all');
    }
  };

  // Sizes available inside the Addrika range, for the size chips
  const addrikaSizes = useMemo(() => {
    const addrika = HOUSE_BRANDS.find(b => b.key === 'addrika');
    const cats = addrika?.categories || [];
    const sizes = new Set();
    fragrances.forEach(p => {
      if (!cats.includes(p.category || p.type)) return;
      (p.sizes || []).forEach(s => s.size && sizes.add(s.size));
    });
    return Array.from(sizes);
  }, [fragrances]);

  const visibleFragrances = useMemo(() => {
    let list = fragrances;

    if (activeBrand) {
      const cats = activeBrand.categories || [];
      list = list.filter(p => cats.includes(p.category || p.type));
    }

    if (showAddrikaFilters && (sizeFilter !== 'all' || priceFilter !== 'all')) {
      const band = PRICE_BANDS.find(b => b.key === priceFilter);
      // Both chips are matched against the SAME size row, so "50g + above ₹300"
      // only matches a 50g pack that actually costs over ₹300.
      list = list.filter(p =>
        (p.sizes || []).some(s => {
          if (sizeFilter !== 'all' && s.size !== sizeFilter) return false;
          if (!band) return true;
          if (typeof s.price !== 'number') return false;
          if (band.min !== undefined && s.price < band.min) return false;
          if (band.max !== undefined && s.price > band.max) return false;
          return true;
        })
      );
    }

    return list;
  }, [fragrances, activeBrand, showAddrikaFilters, sizeFilter, priceFilter]);

  const chipStyle = (active) => ({
    background: active ? 'rgba(212,175,55,0.16)' : 'transparent',
    border: `1px solid ${active ? 'rgba(212,175,55,0.7)' : 'rgba(212,175,55,0.25)'}`,
    color: active ? '#D4AF37' : undefined,
  });

  return (
    <section 
      id="fragrances" 
      className="py-20 sm:py-28 relative overflow-hidden bg-[#faf7f2] dark:bg-[#0f1419]"
      data-testid="fragrance-grid-section"
    >
      {/* Decorative background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-30 dark:opacity-20">
        <div 
          className="absolute -top-40 -right-40 w-[500px] h-[500px] rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(212,175,55,0.1) 0%, transparent 70%)' }}
        />
        <div 
          className="absolute -bottom-40 -left-40 w-[500px] h-[500px] rounded-full"
          style={{ background: 'radial-gradient(circle, rgba(43,58,74,0.1) 0%, transparent 70%)' }}
        />
      </div>
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
        {/* Section Header */}
        <div className="text-center mb-14">
          <span 
            className="inline-block px-5 py-2 rounded-full text-sm font-medium tracking-wider mb-6"
            style={{ 
              background: 'rgba(212,175,55,0.1)', 
              color: '#D4AF37',
              border: '1px solid rgba(212,175,55,0.2)'
            }}
          >
            MANUFACTURED IN INDIA
          </span>
          <h2 
            className="text-4xl sm:text-5xl lg:text-6xl font-bold mb-6 text-[#2B3A4A] dark:text-white"
            style={{ fontFamily: "'Playfair Display', serif" }}
            data-testid="incense-section-title"
          >
            Premium Incense Collection
          </h2>
          <p className="text-lg sm:text-xl max-w-3xl mx-auto mb-10 text-[#666] dark:text-gray-300">
            Premium charcoal-free agarbattis, dhoop sticks, and authentic bakhoor — each offering a pure, 
            low-smoke aromatherapy experience supporting artisan communities across India
          </p>
        </div>

        {/* Shop by brand + Addrika size/price filters */}
        {!loading && !error && !hasNoProducts && (
          <div className="mb-12" data-testid="shop-by-brand">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => handleBrandChange('all')}
                className="px-5 py-2 rounded-full text-sm font-medium tracking-wide transition-all text-[#2B3A4A] dark:text-gray-300"
                style={chipStyle(brandKey === 'all')}
                data-testid="brand-filter-all"
              >
                All fragrances
              </button>
              {HOUSE_BRANDS.map(b => (
                <button
                  key={b.key}
                  onClick={() => handleBrandChange(b.key)}
                  className="px-5 py-2 rounded-full text-sm font-medium tracking-wide transition-all flex items-center gap-2 text-[#2B3A4A] dark:text-gray-300"
                  style={chipStyle(brandKey === b.key)}
                  data-testid={`brand-filter-${b.key}`}
                >
                  <img src={b.logo} alt="" className="h-5 w-auto object-contain" />
                  {b.name}
                  <span className="hidden sm:inline text-xs opacity-60">· {b.range}</span>
                </button>
              ))}
              {filtersDirty && (
                <button
                  onClick={clearFilters}
                  className="px-5 py-2 rounded-full text-sm font-medium underline-offset-4 hover:underline text-[#666] dark:text-gray-400"
                  data-testid="clear-filters"
                >
                  Clear filters
                </button>
              )}
            </div>

            {showAddrikaFilters && (
              <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-4" data-testid="addrika-filters">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <span className="text-xs uppercase tracking-[0.2em] text-[#999] dark:text-gray-500 mr-1">Size</span>
                  <button
                    onClick={() => setSizeFilter('all')}
                    className="px-3 py-1.5 rounded-full text-xs text-[#2B3A4A] dark:text-gray-300"
                    style={chipStyle(sizeFilter === 'all')}
                    data-testid="size-filter-all"
                  >
                    Any
                  </button>
                  {addrikaSizes.map(s => (
                    <button
                      key={s}
                      onClick={() => setSizeFilter(s)}
                      className="px-3 py-1.5 rounded-full text-xs text-[#2B3A4A] dark:text-gray-300"
                      style={chipStyle(sizeFilter === s)}
                      data-testid={`size-filter-${s}`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <span className="text-xs uppercase tracking-[0.2em] text-[#999] dark:text-gray-500 mr-1">Price</span>
                  <button
                    onClick={() => setPriceFilter('all')}
                    className="px-3 py-1.5 rounded-full text-xs text-[#2B3A4A] dark:text-gray-300"
                    style={chipStyle(priceFilter === 'all')}
                    data-testid="price-filter-all"
                  >
                    Any
                  </button>
                  {PRICE_BANDS.map(b => (
                    <button
                      key={b.key}
                      onClick={() => setPriceFilter(b.key)}
                      className="px-3 py-1.5 rounded-full text-xs text-[#2B3A4A] dark:text-gray-300"
                      style={chipStyle(priceFilter === b.key)}
                      data-testid={`price-filter-${b.key}`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        
        {/* Loading State - only if explicitly loading */}
        {loading && (
          <div className="py-24 text-center">
            <Loader2 className="w-12 h-12 mx-auto animate-spin" style={{ color: '#D4AF37' }} />
            <p className="mt-4 text-lg text-[#666] dark:text-gray-400">Loading premium fragrances...</p>
          </div>
        )}
        
        {/* Error State */}
        {error && !loading && (
          <div className="py-24 text-center">
            <AlertCircle className="w-12 h-12 mx-auto mb-4 text-red-500" />
            <p className="text-lg text-red-600 mb-4">{error}</p>
            <button 
              onClick={() => window.location.reload()} 
              className="px-6 py-3 rounded-xl text-white font-semibold"
              style={{ backgroundColor: '#2B3A4A' }}
            >
              Try Again
            </button>
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && hasNoProducts && (
          <div className="py-24 text-center">
            <p className="text-xl text-[#666] dark:text-gray-400 mb-4">
              No products available at the moment.
            </p>
            <button 
              onClick={() => window.location.reload()} 
              className="px-6 py-3 rounded-xl text-white font-semibold"
              style={{ backgroundColor: '#D4AF37', color: '#1a1a2e' }}
            >
              Refresh Page
            </button>
          </div>
        )}

        {/* Product Grid */}
        {!loading && !error && !hasNoProducts && (
          visibleFragrances.length === 0 ? (
            <div className="py-20 text-center" data-testid="no-filter-results">
              <p className="text-lg text-[#666] dark:text-gray-400 mb-4">
                Nothing matches these filters yet.
              </p>
              <button
                onClick={clearFilters}
                className="px-6 py-3 rounded-xl font-semibold"
                style={{ backgroundColor: '#D4AF37', color: '#1a1a2e' }}
                data-testid="clear-filters-empty"
              >
                Clear filters
              </button>
            </div>
          ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {visibleFragrances.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onWishlistToggle={handleWishlistToggle}
                isWishlisted={isInWishlist(product.id, product.sizes?.[0]?.size)}
                wishlistLoading={wishlistLoading[`${product.id}-${product.sizes?.[0]?.size}`]}
                onQuickView={handleQuickView}
                pricesVisible={b2cVisible}
              />
            ))}
          </div>
          )
        )}
        
        {/* Bottom tagline */}
        {!loading && !error && !hasNoProducts && (
          <div className="text-center mt-16">
            <p className="text-xs tracking-wider mb-4" style={{ color: 'rgba(255,255,255,0.5)' }}>
              Low Smoke • Zero Charcoal • 40-50 Min Burn
            </p>
            <p className="text-sm text-[#999] dark:text-gray-500">
              All agarbattis are charcoal-free and our dhoop sticks have no bamboo core, producing over 60% less smoke — and every dhoop jar ships with a complimentary dhoop stand and a small matchbox
            </p>
          </div>
        )}
      </div>

      {/* Quick View Modal */}
      <QuickViewModal 
        product={quickViewProduct}
        isOpen={isQuickViewOpen}
        onClose={closeQuickView}
      />
    </section>
  );
}
