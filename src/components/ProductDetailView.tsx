import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Heart,
  ShoppingBag,
  Star,
  Truck,
  ShieldCheck,
  Zap,
  Check,
  Minus,
  Plus,
} from 'lucide-react';
import type { Product, Review, UserProfile } from '../types.ts';
import { apiFetch, formatPrice } from '../lib/api.ts';
import { ResilientImage } from './ResilientImage.tsx';
import { ProductCard } from './ProductCard.tsx';

interface ProductDetailViewProps {
  product: Product;
  idToken: string | null;
  user: UserProfile | null;
  wishlistIds: number[];
  onBack: () => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, size: string, qty?: number) => Promise<void> | void;
  onBuyNow: (product: Product, size: string, qty?: number) => Promise<void> | void;
  onToggleWishlist: (productId: number) => void;
  onRequireSignIn: () => void;
}

export function ProductDetailView({
  product,
  idToken,
  user,
  wishlistIds,
  onBack,
  onSelectProduct,
  onAddToCart,
  onBuyNow,
  onToggleWishlist,
  onRequireSignIn,
}: ProductDetailViewProps) {
  const [fullProduct, setFullProduct] = useState<Product>(product);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [related, setRelated] = useState<Product[]>([]);
  const [selectedSize, setSelectedSize] = useState<string>(
    product.variants.find((v) => v.stockQuantity > 0)?.size ||
      product.variants[0]?.size ||
      'One Size'
  );
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  // Review form state
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewMessage, setReviewMessage] = useState<string | null>(null);

  useEffect(() => {
    setFullProduct(product);
    setSelectedSize(
      product.variants.find((v) => v.stockQuantity > 0)?.size ||
        product.variants[0]?.size ||
        'One Size'
    );
    setQuantity(1);

    apiFetch<{ product: Product; reviews: Review[]; related: Product[] }>(
      `/api/products/${product.id}`
    )
      .then((data) => {
        setFullProduct(data.product);
        setReviews(data.reviews);
        setRelated(data.related);
      })
      .catch((err) => console.error('Failed to load product detail:', err));
  }, [product]);

  const activeVariant = fullProduct.variants.find((v) => v.size === selectedSize);
  const inStockCount = activeVariant?.stockQuantity ?? fullProduct.totalStock;
  const isOutOfStock = inStockCount <= 0;
  const isWishlisted = wishlistIds.includes(fullProduct.id);

  const handleAdd = async () => {
    if (isOutOfStock) return;
    await onAddToCart(fullProduct, selectedSize, quantity);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1500);
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !idToken) {
      onRequireSignIn();
      return;
    }
    setSubmittingReview(true);
    setReviewMessage(null);
    try {
      const data = await apiFetch<{
        review: Review;
        ratingAvg: number;
        reviewCount: number;
      }>(
        `/api/products/${fullProduct.id}/reviews`,
        {
          method: 'POST',
          body: JSON.stringify({
            rating: reviewRating,
            title: reviewTitle,
            comment: reviewComment,
          }),
        },
        idToken
      );
      setReviews((prev) => [data.review, ...prev]);
      setFullProduct((prev) => ({
        ...prev,
        ratingAvg: data.ratingAvg,
        reviewCount: data.reviewCount,
      }));
      setReviewTitle('');
      setReviewComment('');
      setReviewMessage('Thank you. Your review has been published.');
    } catch (err: unknown) {
      setReviewMessage(
        err instanceof Error ? err.message : 'Unable to submit review.'
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 py-8 sm:py-12">
      {/* Back navigation */}
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs font-medium text-zinc-600 hover:text-zinc-950 mb-8 cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Catalogue
      </button>

      {/* Main Contiguous Purchase Module */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Left Studio Gallery */}
        <div className="lg:col-span-7 lg:sticky lg:top-24">
          <div className="aspect-[4/5] w-full bg-[#F4F4F5] border border-zinc-200 overflow-hidden">
            <ResilientImage
              src={fullProduct.imageUrl}
              alt={fullProduct.name}
              objectPosition={fullProduct.imagePosition || 'center'}
              className="h-full w-full object-cover"
            />
          </div>
        </div>

        {/* Right Purchase Column */}
        <div className="lg:col-span-5 space-y-6">
          {/* Unboxed Metadata */}
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-zinc-500">
            <span>{fullProduct.department}</span>
            <span aria-hidden="true">/</span>
            <span>{fullProduct.subcategory}</span>
            <span aria-hidden="true">·</span>
            <span>{fullProduct.color}</span>
          </div>

          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#09090B] leading-tight">
              {fullProduct.name}
            </h1>
            <div className="mt-3 flex items-baseline gap-3 tabular-nums">
              <span className="text-2xl font-semibold text-zinc-950">
                {formatPrice(fullProduct.priceCents)}
              </span>
              {fullProduct.compareAtCents &&
                fullProduct.compareAtCents > fullProduct.priceCents && (
                  <span className="text-base text-zinc-400 line-through">
                    {formatPrice(fullProduct.compareAtCents)}
                  </span>
                )}
              <span className="ml-auto inline-flex items-center gap-1 text-xs text-zinc-600">
                <Star className="h-3.5 w-3.5 fill-zinc-900 text-zinc-900" />
                {fullProduct.ratingAvg.toFixed(1)} ({Math.max(reviews.length, fullProduct.reviewCount)} reviews)
              </span>
            </div>
          </div>

          <p className="text-sm text-zinc-600 leading-relaxed border-t border-zinc-200 pt-5">
            {fullProduct.description}
          </p>

          {/* Size & Stock Selector */}
          <div className="pt-2">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-900">
                Select Size
              </span>
              <span className="text-xs text-zinc-500 tabular-nums">
                {isOutOfStock ? 'Out of Stock' : `${inStockCount} in stock`}
              </span>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
              {fullProduct.variants.map((v) => {
                const disabled = v.stockQuantity <= 0;
                const active = selectedSize === v.size;
                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => setSelectedSize(v.size)}
                    className={`py-2.5 text-xs font-medium border transition-colors cursor-pointer ${
                      disabled
                        ? 'opacity-35 line-through cursor-not-allowed border-zinc-200'
                        : active
                          ? 'bg-zinc-950 text-white border-zinc-950'
                          : 'bg-white text-zinc-800 border-zinc-300 hover:border-zinc-950'
                    }`}
                  >
                    {v.size}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity & Actions */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-3">
              <div className="flex items-center border border-zinc-300 h-12">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="w-10 h-full flex items-center justify-center text-zinc-700 hover:text-black cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-10 text-center text-sm font-medium tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) => Math.min(Math.max(1, inStockCount), q + 1))
                  }
                  aria-label="Increase quantity"
                  className="w-10 h-full flex items-center justify-center text-zinc-700 hover:text-black cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleAdd}
                className="flex-1 h-12 border border-zinc-950 text-zinc-950 text-xs font-semibold tracking-wider uppercase hover:bg-zinc-100 transition-colors flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer"
              >
                {justAdded ? (
                  <>
                    <Check className="h-4 w-4" />
                    Added to Bag
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-4 w-4" />
                    Add to Cart
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onToggleWishlist(fullProduct.id)}
                aria-label="Toggle wishlist"
                className={`h-12 w-12 border flex items-center justify-center transition-colors cursor-pointer ${
                  isWishlisted
                    ? 'border-zinc-950 bg-zinc-950 text-white'
                    : 'border-zinc-300 text-zinc-700 hover:border-zinc-950'
                }`}
              >
                <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-current' : ''}`} />
              </button>
            </div>

            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => onBuyNow(fullProduct, selectedSize, quantity)}
              className="w-full h-12 bg-[#09090B] text-white text-xs font-semibold tracking-wider uppercase hover:bg-zinc-800 transition-colors flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer"
            >
              <Zap className="h-4 w-4" />
              Buy Now — Express Checkout
            </button>
          </div>

          {/* Style Details & Delivery Terms */}
          <div className="border-t border-zinc-200 pt-5 space-y-3 text-xs text-zinc-600">
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Style Profile</span>
              <span className="font-medium text-zinc-900 capitalize">
                {fullProduct.styleTags.join(' · ')}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Recommended For</span>
              <span className="font-medium text-zinc-900 capitalize">
                {fullProduct.occasions.join(' · ')}
              </span>
            </div>
            <div className="pt-3 border-t border-zinc-100 space-y-2">
              <p className="flex items-center gap-2.5">
                <Truck className="h-4 w-4 text-zinc-900 shrink-0" />
                Complimentary express delivery on orders above ₹8,000 · Cash on Delivery available
              </p>
              <p className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 text-zinc-900 shrink-0" />
                30-day complimentary size exchanges & authenticity guarantee
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Customer Reviews Section */}
      <section className="mt-20 pt-14 border-t border-zinc-200">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5">
            <p className="text-xs tracking-widest uppercase text-zinc-500 mb-2">
              Client Perspectives
            </p>
            <h2 className="font-display text-3xl font-medium text-zinc-950 mb-4">
              Customer Reviews
            </h2>
            <p className="text-sm text-zinc-600 mb-6">
              Verified feedback from URBANFLEX clients on fit, fabric weight, and styling versatility.
            </p>

            {/* Write a Review Form */}
            <form
              onSubmit={handleReviewSubmit}
              className="border border-zinc-200 bg-white p-6 space-y-4"
            >
              <h3 className="text-sm font-semibold text-zinc-950">
                Write a Review
              </h3>
              <div>
                <span className="block text-xs text-zinc-500 mb-1.5">Rating</span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      className="p-1 cursor-pointer"
                    >
                      <Star
                        className={`h-4 w-4 ${
                          star <= reviewRating
                            ? 'fill-zinc-950 text-zinc-950'
                            : 'text-zinc-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="text"
                required
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
                placeholder="Headline (e.g., Tailored fit and heavyweight cotton)"
                className="w-full h-10 px-3 border border-zinc-300 text-xs text-zinc-900 focus:border-zinc-950 focus:outline-none"
              />
              <textarea
                rows={3}
                required
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Share your thoughts on quality, sizing, and styling..."
                className="w-full p-3 border border-zinc-300 text-xs text-zinc-900 focus:border-zinc-950 focus:outline-none"
              />
              <button
                type="submit"
                disabled={submittingReview}
                className="px-5 py-2.5 bg-zinc-950 text-white text-xs font-medium hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                {user
                  ? submittingReview
                    ? 'Publishing...'
                    : 'Publish Review'
                  : 'Sign In to Review'}
              </button>
              {reviewMessage && (
                <p className="text-xs text-zinc-600">{reviewMessage}</p>
              )}
            </form>
          </div>

          <div className="lg:col-span-7 space-y-6">
            {reviews.length === 0 ? (
              <div className="border border-zinc-200 bg-white p-8 text-sm text-zinc-500">
                No reviews for this piece yet. Be the first member to share your fit notes.
              </div>
            ) : (
              reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="border-b border-zinc-200 pb-6 last:border-b-0"
                >
                  <div className="flex items-center justify-between gap-4 mb-2">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`h-3.5 w-3.5 ${
                            s <= rev.rating
                              ? 'fill-zinc-950 text-zinc-950'
                              : 'text-zinc-300'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-xs text-zinc-400">
                      {new Date(rev.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <h4 className="text-sm font-semibold text-zinc-950 mb-1.5">
                    {rev.title}
                  </h4>
                  <p className="text-sm text-zinc-600 leading-relaxed mb-2.5">
                    {rev.comment}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {rev.authorName} · {rev.authorRole}
                  </p>
                </article>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Related Pieces */}
      {related.length > 0 && (
        <section className="mt-20 pt-14 border-t border-zinc-200">
          <h2 className="font-display text-3xl font-medium text-zinc-950 mb-8">
            Pair With
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {related.map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                isWishlisted={wishlistIds.includes(item.id)}
                onSelectProduct={onSelectProduct}
                onAddToCart={(p, size) => onAddToCart(p, size, 1)}
                onBuyNow={(p, size) => onBuyNow(p, size, 1)}
                onToggleWishlist={onToggleWishlist}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
