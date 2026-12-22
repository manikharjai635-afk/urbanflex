import { Heart, ArrowRight } from 'lucide-react';
import type { Product } from '../types.ts';
import { ProductCard } from './ProductCard.tsx';

interface WishlistViewProps {
  products: Product[];
  wishlistIds: number[];
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, size: string) => Promise<void> | void;
  onBuyNow: (product: Product, size: string) => Promise<void> | void;
  onToggleWishlist: (productId: number) => void;
  onBrowseCatalog: () => void;
}

export function WishlistView({
  products,
  wishlistIds,
  onSelectProduct,
  onAddToCart,
  onBuyNow,
  onToggleWishlist,
  onBrowseCatalog,
}: WishlistViewProps) {
  const savedProducts = products.filter((p) => wishlistIds.includes(p.id));

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 py-12 sm:py-16">
      <div className="pb-8 border-b border-zinc-200 mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-zinc-500 mb-2">
            Saved Wardrobe
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-medium text-[#09090B]">
            Your Wishlist
          </h1>
        </div>
        <p className="text-xs text-zinc-500 tabular-nums">
          {savedProducts.length} saved pieces
        </p>
      </div>

      {savedProducts.length === 0 ? (
        <div className="border border-zinc-200 bg-white py-20 px-6 text-center">
          <Heart className="h-10 w-10 text-zinc-300 stroke-[1.25] mx-auto mb-4" />
          <h2 className="font-display text-2xl text-zinc-950 mb-2">
            No saved items yet
          </h2>
          <p className="text-sm text-zinc-500 max-w-md mx-auto mb-8">
            Save pieces from the collection or your AI Personal Stylist session to build your capsule wardrobe.
          </p>
          <button
            type="button"
            onClick={onBrowseCatalog}
            className="px-6 py-3 bg-zinc-950 text-white text-xs font-semibold tracking-wider uppercase hover:bg-zinc-800 transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            Explore Catalogue
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {savedProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isWishlisted
              onSelectProduct={onSelectProduct}
              onAddToCart={onAddToCart}
              onBuyNow={onBuyNow}
              onToggleWishlist={onToggleWishlist}
            />
          ))}
        </div>
      )}
    </div>
  );
}
