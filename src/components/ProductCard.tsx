import { useState } from 'react';
import { Heart, ShoppingBag, Zap, Check } from 'lucide-react';
import type { Product } from '../types.ts';
import { formatPrice } from '../lib/api.ts';
import { ResilientImage } from './ResilientImage.tsx';

interface ProductCardProps {
  product: Product;
  isWishlisted: boolean;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, size: string) => Promise<void> | void;
  onBuyNow: (product: Product, size: string) => Promise<void> | void;
  onToggleWishlist: (productId: number) => void;
  matchReason?: string;
  darkMode?: boolean;
}

export function ProductCard({
  product,
  isWishlisted,
  onSelectProduct,
  onAddToCart,
  onBuyNow,
  onToggleWishlist,
  matchReason,
  darkMode = false,
}: ProductCardProps) {
  const availableVariants = product.variants.filter((v) => v.stockQuantity > 0);
  const defaultSize = availableVariants[0]?.size || product.variants[0]?.size || 'One Size';
  const [selectedSize, setSelectedSize] = useState(defaultSize);
  const [justAdded, setJustAdded] = useState(false);

  const isOutOfStock = product.totalStock <= 0;

  const handleAdd = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isOutOfStock) return;
    await onAddToCart(product, selectedSize);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1400);
  };

  const handleBuy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isOutOfStock) return;
    await onBuyNow(product, selectedSize);
  };

  const handleWishlist = (e: React.MouseEvent) => {
    e.stopPropagation();
    onToggleWishlist(product.id);
  };

  return (
    <article
      className={`group flex flex-col border transition-all duration-200 hover:-translate-y-0.5 ${
        darkMode
          ? 'bg-zinc-950 border-zinc-800 hover:border-zinc-600 text-white'
          : 'bg-white border-zinc-200/90 hover:border-zinc-400 hover:shadow-[0_12px_32px_rgba(9,9,11,0.06)] text-[#09090B]'
      }`}
    >
      {/* Image Canvas */}
      <div
        onClick={() => onSelectProduct(product)}
        className={`relative aspect-[4/5] w-full overflow-hidden cursor-pointer ${
          darkMode ? 'bg-zinc-900' : 'bg-[#F4F4F5]'
        }`}
      >
        <ResilientImage
          src={product.imageUrl}
          alt={product.name}
          objectPosition={product.imagePosition || 'center'}
          fallbackLabel={product.name}
          darkSurface={darkMode}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />

        {/* Subtle single text status indicator (zero pill spam) */}
        {(isOutOfStock || product.isNewArrival || product.isBestSeller) && (
          <span
            className={`absolute top-3.5 left-3.5 text-[11px] font-medium tracking-wider uppercase px-2 py-0.5 ${
              darkMode
                ? 'bg-black/75 text-zinc-200 backdrop-blur-sm'
                : 'bg-white/90 text-zinc-900 backdrop-blur-sm'
            }`}
          >
            {isOutOfStock
              ? 'Sold Out'
              : product.isNewArrival
                ? 'New Arrival'
                : 'Best Seller'}
          </span>
        )}

        {/* Wishlist Action */}
        <button
          type="button"
          onClick={handleWishlist}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className={`absolute top-3 right-3 h-9 w-9 flex items-center justify-center transition-colors cursor-pointer ${
            darkMode
              ? 'bg-black/65 text-zinc-200 hover:bg-black hover:text-white'
              : 'bg-white/90 text-zinc-700 hover:bg-zinc-950 hover:text-white'
          }`}
        >
          <Heart
            className={`h-4 w-4 ${isWishlisted ? 'fill-current' : ''}`}
          />
        </button>
      </div>

      {/* Product Details */}
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        {/* Clean unboxed metadata */}
        <div
          className={`flex items-center gap-1.5 text-[11px] tracking-wider uppercase mb-1.5 ${
            darkMode ? 'text-zinc-400' : 'text-zinc-500'
          }`}
        >
          <span>{product.department}</span>
          <span aria-hidden="true">·</span>
          <span>{product.subcategory}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{product.color}</span>
        </div>

        {/* Title & Price */}
        <div className="flex items-start justify-between gap-3 mb-2">
          <button
            type="button"
            onClick={() => onSelectProduct(product)}
            className="text-left font-sans text-[15px] font-semibold leading-snug hover:underline underline-offset-4 cursor-pointer"
          >
            {product.name}
          </button>
          <div className="shrink-0 text-right tabular-nums">
            <span className="text-[15px] font-semibold">
              {formatPrice(product.priceCents)}
            </span>
            {product.compareAtCents && product.compareAtCents > product.priceCents && (
              <span
                className={`block text-xs line-through ${
                  darkMode ? 'text-zinc-500' : 'text-zinc-400'
                }`}
              >
                {formatPrice(product.compareAtCents)}
              </span>
            )}
          </div>
        </div>

        {/* AI Stylist Match Reason OR Short Description */}
        {matchReason ? (
          <p
            className={`text-xs leading-relaxed mb-3.5 pt-2.5 border-t ${
              darkMode
                ? 'border-zinc-800 text-zinc-300'
                : 'border-zinc-100 text-zinc-600'
            }`}
          >
            <span
              className={`font-semibold ${
                darkMode ? 'text-white' : 'text-zinc-900'
              }`}
            >
              Why it matches you:{' '}
            </span>
            {matchReason}
          </p>
        ) : (
          <p
            className={`text-xs leading-relaxed line-clamp-2 mb-3.5 ${
              darkMode ? 'text-zinc-400' : 'text-zinc-500'
            }`}
          >
            {product.description}
          </p>
        )}

        {/* Quick Size Selector */}
        {product.variants.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 mb-4 mt-auto">
            {product.variants.slice(0, 5).map((v) => {
              const disabled = v.stockQuantity <= 0;
              const active = selectedSize === v.size;
              return (
                <button
                  key={v.id}
                  type="button"
                  disabled={disabled}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedSize(v.size);
                  }}
                  className={`min-w-[30px] px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    disabled
                      ? 'opacity-30 line-through cursor-not-allowed'
                      : active
                        ? darkMode
                          ? 'bg-white text-black'
                          : 'bg-zinc-950 text-white'
                        : darkMode
                          ? 'border border-zinc-700 text-zinc-300 hover:border-zinc-400'
                          : 'border border-zinc-200 text-zinc-700 hover:border-zinc-900'
                  }`}
                >
                  {v.size}
                </button>
              );
            })}
          </div>
        )}

        {/* Action Buttons: Add to Cart + Buy Now */}
        <div className="grid grid-cols-2 gap-2 mt-auto pt-1">
          <button
            type="button"
            disabled={isOutOfStock}
            onClick={handleAdd}
            className={`flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              darkMode
                ? 'border border-zinc-600 text-white hover:bg-zinc-800'
                : 'border border-zinc-900 text-zinc-950 hover:bg-zinc-100'
            }`}
          >
            {justAdded ? (
              <>
                <Check className="h-3.5 w-3.5" />
                Added
              </>
            ) : (
              <>
                <ShoppingBag className="h-3.5 w-3.5" />
                Add to Cart
              </>
            )}
          </button>

          <button
            type="button"
            disabled={isOutOfStock}
            onClick={handleBuy}
            className={`flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              darkMode
                ? 'bg-white text-zinc-950 hover:bg-zinc-200'
                : 'bg-zinc-950 text-white hover:bg-zinc-800'
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            Buy Now
          </button>
        </div>
      </div>
    </article>
  );
}
