import { useState } from 'react';
import {
  ArrowRight,
  RefreshCw,
  ShoppingBag,
  SlidersHorizontal,
  Zap,
  Check,
  AlertCircle,
} from 'lucide-react';
import { Product, StylistResponse } from '../types.ts';
import { apiFetch, formatPrice } from '../lib/api.ts';
import { ProductCard } from './ProductCard.tsx';
import { ResilientImage } from './ResilientImage.tsx';

interface AIStylistSectionProps {
  idToken: string | null;
  wishlistIds: number[];
  latestResult: StylistResponse | null;
  onResultChange: (result: StylistResponse) => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, size: string, recommendationId?: number) => Promise<void> | void;
  onBuyNow: (product: Product, size: string, recommendationId?: number) => Promise<void> | void;
  onAddOutfitToCart: (products: Product[], buyNow?: boolean, recommendationId?: number) => Promise<void> | void;
  onToggleWishlist: (productId: number) => void;
  standalone?: boolean;
}

const STYLE_PRESETS = [
  {
    label: 'Confident & Modern',
    dept: 'ALL' as const,
    text: 'I am a confident, ambitious person who likes a premium, classy and modern appearance. I prefer black, white and neutral colours. I want outfits for college, parties and casual outings.',
  },
  {
    label: 'Executive Menswear',
    dept: 'MEN' as const,
    text: 'I work in architecture and design and prefer minimalist luxury menswear in black, charcoal and crisp white. I need versatile tailored pieces for client meetings, evening events, and weekend travel.',
  },
  {
    label: 'Chic Minimalist Women',
    dept: 'WOMEN' as const,
    text: 'I love architectural, refined women’s fashion with clean silhouettes in black, ivory, and charcoal. Looking for polished outfits for studio days, cocktail parties, and smart-casual dinners.',
  },
];

export function AIStylistSection({
  idToken,
  wishlistIds,
  latestResult,
  onResultChange,
  onSelectProduct,
  onAddToCart,
  onBuyNow,
  onAddOutfitToCart,
  onToggleWishlist,
  standalone = false,
}: AIStylistSectionProps) {
  const [description, setDescription] = useState(
    latestResult?.promptText || STYLE_PRESETS[0].text
  );
  const [preferredDepartment, setPreferredDepartment] = useState<'ALL' | 'MEN' | 'WOMEN'>(
    (latestResult?.preferredDepartment as 'ALL' | 'MEN' | 'WOMEN') || 'ALL'
  );
  const [budgetMaxInr, setBudgetMaxInr] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingForm, setEditingForm] = useState(!latestResult);
  const [activeCategoryGroup, setActiveCategoryGroup] = useState<string>('All');
  const [addedOutfitIndex, setAddedOutfitIndex] = useState<number | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (description.trim().length < 10) {
      setError('Please describe your style, personality, or occasions in at least 10 characters.');
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const payload = {
        description: description.trim(),
        preferredDepartment,
        ...(budgetMaxInr ? { budgetMaxInr: Number(budgetMaxInr) } : {}),
        sessionKey: 'web-atelier',
      };
      const result = await apiFetch<StylistResponse>(
        '/api/stylist/recommend',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
        idToken
      );
      onResultChange(result);
      setActiveCategoryGroup('All');
      setEditingForm(false);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach the AI Personal Stylist. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const trackStylistEvent = (action: 'click' | 'conversion') => {
    if (!latestResult?.recommendationId) return;
    fetch(`/api/stylist/${latestResult.recommendationId}/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    }).catch(() => {});
  };

  const categoryGroups = latestResult
    ? [
        'All',
        ...Array.from(
          new Set(latestResult.recommendations.map((r) => r.categoryGroup))
        ),
      ]
    : ['All'];

  const filteredRecommendations = latestResult
    ? activeCategoryGroup === 'All'
      ? latestResult.recommendations
      : latestResult.recommendations.filter(
          (r) => r.categoryGroup === activeCategoryGroup
        )
    : [];

  return (
    <section
      id="ai-stylist"
      className={`bg-[#09090B] text-white ${
        standalone ? 'min-h-[82vh] py-14 sm:py-20' : 'py-20 sm:py-28'
      }`}
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        {/* Header */}
        <div className="max-w-3xl mb-12">
          <p className="text-xs tracking-[0.2em] uppercase text-zinc-400 mb-3">
            URBANFLEX AI Personal Stylist
          </p>
          <h2 className="font-display text-3xl sm:text-5xl font-medium tracking-tight text-white [text-wrap:balance] leading-[1.1]">
            DISCOVER YOUR PERSONAL STYLE
          </h2>
          <p className="mt-4 text-sm sm:text-base text-zinc-300 leading-relaxed max-w-2xl">
            Describe your personality, daily rhythm, colour sensibility, and occasions. Our AI stylist analyses your profile and curates real, in-stock garments, footwear, accessories, and complete outfits from the URBANFLEX catalogue.
          </p>
        </div>

        {/* Input Atelier Panel */}
        {(editingForm || !latestResult) && (
          <form
            onSubmit={handleGenerate}
            className="border border-zinc-800 bg-zinc-950/90 p-6 sm:p-8 lg:p-10 mb-14"
          >
            {/* Quick-fill starters */}
            <div className="flex flex-wrap items-center gap-2 mb-5">
              <span className="text-xs text-zinc-400 mr-2">Style starters:</span>
              {STYLE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setDescription(preset.text);
                    setPreferredDepartment(preset.dept);
                  }}
                  className="px-3 py-1.5 text-xs text-zinc-300 border border-zinc-800 hover:border-zinc-500 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <label
              htmlFor="stylist-description"
              className="block text-xs font-medium tracking-wider uppercase text-zinc-400 mb-2.5"
            >
              Tell us about yourself, your aesthetic, and where you wear your outfits
            </label>
            <textarea
              id="stylist-description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Example: I am a confident, ambitious person who likes a premium, classy and modern appearance. I prefer black, white and neutral colours. I want outfits for college, parties and casual outings."
              className="w-full bg-black border border-zinc-700 focus:border-white focus:outline-none px-4 py-3.5 text-sm sm:text-base text-white placeholder:text-zinc-500 leading-relaxed resize-y"
            />

            {/* Controls Row */}
            <div className="mt-6 flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="flex flex-wrap items-end gap-5">
                {/* Department Preference */}
                <div>
                  <span className="block text-xs text-zinc-400 mb-2">
                    Collection Focus
                  </span>
                  <div className="inline-flex border border-zinc-800 bg-black p-1">
                    {(['ALL', 'MEN', 'WOMEN'] as const).map((dept) => (
                      <button
                        key={dept}
                        type="button"
                        onClick={() => setPreferredDepartment(dept)}
                        className={`px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          preferredDepartment === dept
                            ? 'bg-white text-black'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {dept === 'ALL' ? 'All Collections' : dept === 'MEN' ? 'Men' : 'Women'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Budget Ceiling */}
                <div>
                  <label
                    htmlFor="stylist-budget"
                    className="block text-xs text-zinc-400 mb-2"
                  >
                    Max Per Item (Optional)
                  </label>
                  <select
                    id="stylist-budget"
                    value={budgetMaxInr}
                    onChange={(e) => setBudgetMaxInr(e.target.value)}
                    className="h-[38px] bg-black border border-zinc-800 px-3 text-xs text-white focus:border-white focus:outline-none cursor-pointer"
                  >
                    <option value="">Any Luxury Tier</option>
                    <option value="10000">Under ₹10,000</option>
                    <option value="20000">Under ₹20,000</option>
                    <option value="30000">Under ₹30,000</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {latestResult && (
                  <button
                    type="button"
                    onClick={() => setEditingForm(false)}
                    className="px-5 py-3.5 text-xs font-medium text-zinc-400 hover:text-white border border-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={loading}
                  className="px-7 py-3.5 bg-white text-black text-xs font-semibold tracking-wider uppercase hover:bg-zinc-200 transition-colors flex items-center justify-center gap-2.5 whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
                >
                  {loading ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      Analysing Your Style...
                    </>
                  ) : (
                    <>
                      Curate My Wardrobe
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="mt-5 flex items-start gap-2.5 border border-red-900/80 bg-red-950/40 px-4 py-3 text-xs text-red-200">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
          </form>
        )}

        {/* Loading Skeleton */}
        {loading && !latestResult && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 py-8">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="border border-zinc-800 bg-zinc-950 p-6 animate-pulse"
              >
                <div className="aspect-[4/5] bg-zinc-900 mb-4" />
                <div className="h-4 w-2/3 bg-zinc-800 mb-2" />
                <div className="h-3 w-full bg-zinc-900" />
              </div>
            ))}
          </div>
        )}

        {/* AI Style Analysis & Verified Catalog Recommendations */}
        {latestResult && (
          <div className="space-y-16">
            {/* Style DNA Profile Summary */}
            <div className="border border-zinc-800 bg-zinc-950 p-6 sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-zinc-800">
                <div>
                  <p className="text-xs tracking-widest uppercase text-zinc-400 mb-1.5">
                    Your Personal Style Profile
                  </p>
                  <h3 className="font-display text-2xl sm:text-3xl font-medium text-white">
                    {latestResult.profile.fashionAesthetic}
                  </h3>
                  <p className="mt-2.5 text-sm text-zinc-300 leading-relaxed max-w-3xl">
                    {latestResult.profile.stylistNote}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setEditingForm((v) => !v)}
                  className="px-4 py-2.5 border border-zinc-700 text-xs font-medium text-zinc-200 hover:border-white hover:text-white transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 self-start cursor-pointer"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  {editingForm ? 'Hide Editor' : 'Edit Preferences & Regenerate'}
                </button>
              </div>

              {/* Clean Architectural Grid — Zero Pill Spam */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 pt-6">
                <div>
                  <span className="block text-[11px] uppercase tracking-wider text-zinc-500 mb-1.5">
                    Clothing Styles
                  </span>
                  <p className="text-xs text-zinc-200 leading-relaxed">
                    {latestResult.profile.preferredStyles.join(' · ')}
                  </p>
                </div>
                <div>
                  <span className="block text-[11px] uppercase tracking-wider text-zinc-500 mb-1.5">
                    Preferred Palette
                  </span>
                  <p className="text-xs text-zinc-200 leading-relaxed">
                    {latestResult.profile.preferredColors.join(' · ')}
                  </p>
                </div>
                <div>
                  <span className="block text-[11px] uppercase tracking-wider text-zinc-500 mb-1.5">
                    Lifestyle & Occasions
                  </span>
                  <p className="text-xs text-zinc-200 leading-relaxed">
                    {latestResult.profile.lifestyleOccasions.join(' · ')}
                  </p>
                </div>
                <div>
                  <span className="block text-[11px] uppercase tracking-wider text-zinc-500 mb-1.5">
                    Footwear Profile
                  </span>
                  <p className="text-xs text-zinc-200 leading-relaxed">
                    {latestResult.profile.preferredFootwear.join(' · ')}
                  </p>
                </div>
                <div>
                  <span className="block text-[11px] uppercase tracking-wider text-zinc-500 mb-1.5">
                    Budget Guidance
                  </span>
                  <p className="text-xs text-zinc-200 leading-relaxed tabular-nums">
                    {latestResult.profile.budgetSummary}
                  </p>
                </div>
              </div>
            </div>

            {/* Recommended Individual Pieces */}
            <div>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                <div>
                  <p className="text-xs tracking-widest uppercase text-zinc-400 mb-1">
                    Verified In-Stock Matches
                  </p>
                  <h3 className="font-display text-2xl sm:text-3xl font-medium text-white">
                    Curated Pieces for You
                  </h3>
                </div>

                {/* Category Filter Tabs */}
                <div className="flex flex-wrap items-center gap-1 bg-zinc-900/80 p-1 border border-zinc-800">
                  {categoryGroups.map((group) => (
                    <button
                      key={group}
                      type="button"
                      onClick={() => setActiveCategoryGroup(group)}
                      className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        activeCategoryGroup === group
                          ? 'bg-white text-black'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {group}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {filteredRecommendations.map((rec) => (
                  <ProductCard
                    key={rec.product.id}
                    product={rec.product}
                    matchReason={rec.matchReason}
                    darkMode
                    isWishlisted={wishlistIds.includes(rec.product.id)}
                    onSelectProduct={(p) => {
                      trackStylistEvent('click');
                      onSelectProduct(p);
                    }}
                    onAddToCart={(p, size) => {
                      trackStylistEvent('conversion');
                      return onAddToCart(p, size, latestResult.recommendationId);
                    }}
                    onBuyNow={(p, size) => {
                      trackStylistEvent('conversion');
                      return onBuyNow(p, size, latestResult.recommendationId);
                    }}
                    onToggleWishlist={onToggleWishlist}
                  />
                ))}
              </div>
            </div>

            {/* Complete Curated Outfits */}
            {latestResult.outfits.length > 0 && (
              <div>
                <div className="mb-8">
                  <p className="text-xs tracking-widest uppercase text-zinc-400 mb-1">
                    Head-to-Toe Combinations
                  </p>
                  <h3 className="font-display text-2xl sm:text-3xl font-medium text-white">
                    Recommended Complete Outfits
                  </h3>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  {latestResult.outfits.map((outfit, idx) => (
                    <div
                      key={`${outfit.title}-${idx}`}
                      className="border border-zinc-800 bg-zinc-950 p-6 sm:p-8 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-4 mb-4">
                          <div>
                            <p className="text-xs text-zinc-400 uppercase tracking-wider">
                              {outfit.occasion}
                            </p>
                            <h4 className="font-display text-2xl font-medium text-white mt-1">
                              {outfit.title}
                            </h4>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="block text-[11px] text-zinc-500 uppercase">
                              Complete Look
                            </span>
                            <span className="text-lg font-semibold tabular-nums text-white">
                              {formatPrice(outfit.totalCents)}
                            </span>
                          </div>
                        </div>

                        <p className="text-xs text-zinc-300 leading-relaxed mb-3">
                          {outfit.description}
                        </p>
                        <p className="text-xs text-zinc-400 italic mb-6">
                          Stylist note: {outfit.stylingTip}
                        </p>

                        {/* Outfit Piece Strip */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
                          {outfit.products.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                trackStylistEvent('click');
                                onSelectProduct(item);
                              }}
                              className="group text-left border border-zinc-800 hover:border-zinc-500 bg-black transition-colors cursor-pointer"
                            >
                              <div className="aspect-[4/5] bg-zinc-900 overflow-hidden">
                                <ResilientImage
                                  src={item.imageUrl}
                                  alt={item.name}
                                  objectPosition={item.imagePosition || 'center'}
                                  darkSurface
                                  className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                                />
                              </div>
                              <div className="p-2.5">
                                <p className="text-[11px] text-zinc-400 truncate">
                                  {item.subcategory}
                                </p>
                                <p className="text-xs font-medium text-white truncate mt-0.5">
                                  {item.name}
                                </p>
                                <p className="text-xs text-zinc-300 tabular-nums mt-0.5">
                                  {formatPrice(item.priceCents)}
                                </p>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-zinc-800">
                        <button
                          type="button"
                          onClick={async () => {
                            trackStylistEvent('conversion');
                            await onAddOutfitToCart(
                              outfit.products,
                              false,
                              latestResult.recommendationId
                            );
                            setAddedOutfitIndex(idx);
                            setTimeout(() => setAddedOutfitIndex(null), 1600);
                          }}
                          className="py-3 px-4 border border-zinc-600 text-xs font-medium text-white hover:bg-zinc-900 transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {addedOutfitIndex === idx ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              Outfit Added to Bag
                            </>
                          ) : (
                            <>
                              <ShoppingBag className="h-3.5 w-3.5" />
                              Add Complete Outfit
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            trackStylistEvent('conversion');
                            onAddOutfitToCart(
                              outfit.products,
                              true,
                              latestResult.recommendationId
                            );
                          }}
                          className="py-3 px-4 bg-white text-black text-xs font-semibold hover:bg-zinc-200 transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Zap className="h-3.5 w-3.5" />
                          Buy Complete Look
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
