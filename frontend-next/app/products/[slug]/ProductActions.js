'use client';

import { useState, useEffect } from 'react';
import { ShoppingCart, Heart, Plus, Minus, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useCart } from '../../../context/CartContext';
import { useWishlist } from '../../../context/WishlistContext';
import { usePriceVisibility, isPriceVisible } from '../../../context/PriceVisibilityContext';
import NotifyMeButton from '../../../components/NotifyMeButton';
import PartnershipCTAButton from '../../../components/PartnershipCTAButton';

export default function ProductActions({ product }) {
  const { b2cVisible } = usePriceVisibility();
  const showPrice = isPriceVisible(b2cVisible, product);
  const [selectedSize, setSelectedSize] = useState(product.sizes[0]);
  const [quantity, setQuantity] = useState(1);
  const [addingToCart, setAddingToCart] = useState(false);
  const isComingSoon = product.comingSoon === true;
  // Shared inventory: `stock` is attached per size from the unified B2B pool.
  // Undefined stock = not tracked (orderable); a number = live availability.
  const sizeStock = (size) => (typeof size?.stock === 'number' ? size.stock : null);
  const selectedStock = sizeStock(selectedSize);
  // D2C storefront: items are always orderable (produced on demand), so we
  // never block on zero B2B stock. Positive stock still powers "Only X left".
  const isOutOfStock = false;
  const maxQty = Infinity;
  
  const { addToCart } = useCart();
  const { addToWishlist, removeFromWishlist, isInWishlist } = useWishlist();
  
  const inWishlist = isInWishlist(product.id, selectedSize?.size);

  // Emit size change event for ProductGallery to listen
  const handleSizeChange = (size) => {
    setSelectedSize(size);
    // Dispatch custom event for gallery to switch images
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('product-size-change', { 
        detail: { size: size.size, productId: product.id } 
      }));
    }
  };

  const handleAddToCart = async () => {
    if (!selectedSize) {
      toast.error('Please select a size');
      return;
    }
    if (isOutOfStock) {
      toast.error(`${product.name} (${selectedSize.size}) is out of stock right now`);
      return;
    }
    if (quantity > maxQty) {
      toast.error(`Only ${maxQty} left in stock for ${selectedSize.size}`);
      return;
    }
    
    setAddingToCart(true);
    
    try {
      // Get the correct image for the selected size
      const sizeImage = selectedSize.images?.[0] || product.image;
      
      // Pass full product object with sizes so CartContext can look up price
      // Also pass the size-specific image
      addToCart({
        id: product.id,
        name: product.name,
        image: sizeImage, // Use size-specific image
        tagline: product.tagline,
        sizes: product.sizes,
      }, selectedSize.size, quantity);
      
      toast.success(`${product.name} (${selectedSize.size}) added to cart!`);
    } catch (error) {
      toast.error('Failed to add to cart');
    } finally {
      setAddingToCart(false);
    }
  };

  const handleWishlistToggle = async () => {
    try {
      if (inWishlist) {
        await removeFromWishlist(product.id, selectedSize?.size);
        toast.success('Removed from wishlist');
      } else {
        // Pass size-specific image to wishlist too
        const productWithSizeImage = {
          ...product,
          image: selectedSize.images?.[0] || product.image
        };
        await addToWishlist(productWithSizeImage, selectedSize?.size);
        toast.success('Added to wishlist');
      }
    } catch (error) {
      toast.error('Wishlist update failed');
    }
  };

  return (
    <div className="space-y-6">
      {/* Size Selection */}
      {product.sizes.length > 0 && (
      <div>
        <h3 className="text-sm font-semibold mb-3 uppercase tracking-wide text-gray-400">
          Select Size
        </h3>
        <div className="flex flex-wrap gap-3">
          {product.sizes.map((size) => (
            <button
              key={size.size}
              onClick={() => handleSizeChange(size)}
              className={`px-6 py-3 rounded-lg border-2 transition-all ${
                selectedSize?.size === size.size
                  ? 'border-[#D4AF37] bg-[#D4AF37]/20'
                  : 'border-gray-600 hover:border-[#D4AF37]'
              }`}
              data-testid={`size-${size.size}`}
            >
              <span className="font-semibold block text-white">{size.size}</span>
              {showPrice && (
                <>
                  <span className="text-lg font-bold text-[#D4AF37]">₹{size.price}</span>
                  {size.mrp > size.price && (
                    <span className="text-xs text-gray-500 line-through ml-1">₹{size.mrp}</span>
                  )}
                </>
              )}
              {sizeStock(size) !== null && sizeStock(size) > 0 && sizeStock(size) <= 12 && (
                <span className="block text-[10px] uppercase tracking-wide text-amber-400 mt-1" data-testid={`size-${size.size}-low`}>Only {sizeStock(size)} left</span>
              )}
            </button>
          ))}
        </div>
      </div>
      )}

      {/* Quantity */}
      {product.sizes.length > 0 && (
      <div>
        <h3 className="text-sm font-semibold mb-3 uppercase tracking-wide text-gray-400">
          Quantity
        </h3>
        <div className="flex items-center gap-4">
          <div 
            className="flex items-center rounded-lg"
            style={{ border: '1px solid rgba(255,255,255,0.2)' }}
          >
            <button
              onClick={() => setQuantity(Math.max(1, quantity - 1))}
              className="p-3 hover:bg-white/10 rounded-l-lg transition-colors"
              disabled={quantity <= 1}
              data-testid="decrease-qty"
            >
              <Minus size={18} className="text-white" />
            </button>
            <span className="px-6 py-3 font-semibold min-w-[60px] text-center text-white">
              {quantity}
            </span>
            <button
              onClick={() => setQuantity(Math.min(maxQty, quantity + 1))}
              className="p-3 hover:bg-white/10 rounded-r-lg transition-colors disabled:opacity-40"
              disabled={quantity >= maxQty}
              data-testid="increase-qty"
            >
              <Plus size={18} className="text-white" />
            </button>
          </div>
          
          {selectedSize && showPrice && (
            <div className="text-right">
              <span className="text-sm text-gray-400 block">Total</span>
              <span className="text-2xl font-bold text-[#D4AF37]">
                ₹{selectedSize.price * quantity}
              </span>
            </div>
          )}
        </div>
      </div>
      )}

      {/* Actions */}
      <div className="flex flex-col sm:flex-row gap-4 pt-4">
        {!showPrice ? (
          <div className="flex-1" data-testid="pdp-price-hidden-cta">
            <PartnershipCTAButton
              label="Become a stockist"
              className="w-full py-4 px-6 text-lg font-semibold rounded-xl transition-all flex items-center justify-center gap-2 hover:scale-[1.02]"
            />
          </div>
        ) : isComingSoon || isOutOfStock ? (
          <div className="flex-1 space-y-2">
            {isOutOfStock && !isComingSoon && (
              <p className="text-sm text-rose-300" data-testid="out-of-stock-msg">
                This size is out of stock — get notified the moment it&apos;s back.
              </p>
            )}
            <NotifyMeButton productId={product.id} />
          </div>
        ) : (
        <>
        <button
          onClick={handleAddToCart}
          disabled={addingToCart || !selectedSize}
          className="flex-1 py-4 px-6 text-lg font-semibold rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          style={{ 
            background: 'linear-gradient(135deg, #D4AF37 0%, #c9a432 100%)',
            color: '#1a1a2e',
            boxShadow: '0 8px 30px rgba(212,175,55,0.3)'
          }}
          data-testid="add-to-cart-btn"
        >
          {addingToCart ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <ShoppingCart className="w-5 h-5" />
          )}
          Add to Cart
        </button>
        
        <button
          onClick={handleWishlistToggle}
          className="py-4 px-6 rounded-xl transition-all flex items-center justify-center gap-2"
          style={{ 
            border: inWishlist ? '2px solid #D4AF37' : '2px solid rgba(255,255,255,0.3)',
            color: inWishlist ? '#D4AF37' : 'white',
            background: inWishlist ? 'rgba(212,175,55,0.1)' : 'transparent'
          }}
          data-testid="wishlist-btn"
        >
          <Heart 
            className="w-5 h-5" 
            fill={inWishlist ? '#D4AF37' : 'transparent'}
          />
          <span className="hidden sm:inline">{inWishlist ? 'In Wishlist' : 'Add to Wishlist'}</span>
        </button>
        </>
        )}
      </div>
      
      {/* Pickup/Delivery Options */}
      <div 
        className="p-4 rounded-xl"
        style={{ 
          background: 'rgba(255,255,255,0.05)',
          border: '1px solid rgba(255,255,255,0.1)'
        }}
      >
        <p className="text-sm text-gray-400">
          🚚 <span className="text-white font-medium">Free Delivery</span> on orders above ₹499
        </p>
        <p className="text-sm text-gray-400 mt-1">
          📦 <span className="text-white font-medium">Store Pickup</span> available at select locations
        </p>
      </div>
    </div>
  );
}
