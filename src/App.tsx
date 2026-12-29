import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Search,
  ShoppingBag,
  Star,
  X,
  Zap,
  Check,
} from 'lucide-react';
import { useAuth } from './context/AuthContext.tsx';
import type {
  CartItem,
  Category,
  Order,
  Product,
  Review,
  StylistResponse,
} from './types.ts';
import { apiFetch, formatPrice, STUDIO_MEDIA } from './lib/api.ts';
import { Navbar, type AppView } from './components/Navbar.tsx';
import { ProductCard } from './components/ProductCard.tsx';
import { ResilientImage } from './components/ResilientImage.tsx';
import { AIStylistSection } from './components/AIStylistSection.tsx';
import { CatalogView } from './components/CatalogView.tsx';
import { ProductDetailView } from './components/ProductDetailView.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { WishlistView } from './components/WishlistView.tsx';
import { CheckoutOrdersView } from './components/CheckoutOrdersView.tsx';
import { OrderTrackingView } from './components/OrderTrackingView.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { Footer } from './components/Footer.tsx';
import { ChatBotWidget } from './components/ChatBotWidget.tsx';

type ShowcaseTab =
  | 'trending_clothing'
  | 'trending_shoes'
  | 'new_arrivals'
  | 'best_sellers';

export default function App() {
  const { profile, idToken, signingIn, authError, clearAuthError, signInWithGoogle, signOut } = useAuth();

  const [view, setView] = useState<AppView>(() => {
    if (typeof window !== 'undefined' && window.location.pathname === '/admin') {
      return 'admin';
    }
    return 'home';
  });
  const [catalogDept, setCatalogDept] = useState<string>('ALL');
  const [catalogSearch, setCatalogSearch] = useState<string>('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [trackOrderNumber, setTrackOrderNumber] = useState<string>('');

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [featuredReviews, setFeaturedReviews] = useState<Review[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [latestStylistResult, setLatestStylistResult] =
    useState<StylistResponse | null>(null);
  const [activeRecIdForCheckout, setActiveRecIdForCheckout] = useState<
    number | undefined
  >(undefined);

  const [showcaseTab, setShowcaseTab] = useState<ShowcaseTab>('trending_clothing');
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [quickSearchText, setQuickSearchText] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const syncedGuestCartRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }, []);

  const loadCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    setCatalogError(null);
    try {
      const data = await apiFetch<{
        categories: Category[];
        products: Product[];
        reviews: Review[];
      }>('/api/catalog');
      setCategories(data.categories);
      setProducts(data.products);
      setFeaturedReviews(data.reviews);
    } catch (err: unknown) {
      setCatalogError(
        err instanceof Error ? err.message : 'Unable to load storefront catalog.'
      );
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  // Sync user's persisted cart and wishlist on authentication
  useEffect(() => {
    if (!idToken || !profile) {
      syncedGuestCartRef.current = false;
      return;
    }

    const syncMemberState = async () => {
      try {
        // Merge any guest items added prior to sign-in
        if (!syncedGuestCartRef.current && cartItems.length > 0) {
          const guestPayload = cartItems
            .filter((item) => typeof item.id === 'string')
            .map((item) => ({
              productId: item.productId,
              variantId: item.variantId,
              size: item.size,
              color: item.color,
              quantity: item.quantity,
            }));

          if (guestPayload.length > 0) {
            const synced = await apiFetch<{ items: CartItem[] }>(
              '/api/cart/sync',
              {
                method: 'POST',
                body: JSON.stringify({ items: guestPayload }),
              },
              idToken
            );
            setCartItems(synced.items);
          } else {
            const bagRes = await apiFetch<{ items: CartItem[] }>(
              '/api/cart',
              {},
              idToken
            );
            setCartItems(bagRes.items);
          }
          syncedGuestCartRef.current = true;
        } else {
          const bagRes = await apiFetch<{ items: CartItem[] }>(
            '/api/cart',
            {},
            idToken
          );
          setCartItems(bagRes.items);
        }

        const wishRes = await apiFetch<{ productIds: number[] }>(
          '/api/wishlist',
          {},
          idToken
        );
        setWishlistIds(wishRes.productIds);
      } catch (err) {
        console.error('Failed to sync member cart/wishlist:', err);
      }
    };

    syncMemberState();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idToken, profile]);

  useEffect(() => {
    const handlePopState = () => {
      if (window.location.pathname === '/admin') {
        setView('admin');
      } else {
        setView((curr) => (curr === 'admin' ? 'home' : curr));
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleNavigate = useCallback((nextView: AppView, dept?: string) => {
    if (dept) {
      setCatalogDept(dept);
      setCatalogSearch('');
    }
    if (nextView === 'track') {
      setTrackOrderNumber('');
    }
    if (typeof window !== 'undefined') {
      if (nextView === 'admin' && window.location.pathname !== '/admin') {
        window.history.pushState({}, '', '/admin');
      } else if (nextView !== 'admin' && window.location.pathname === '/admin') {
        window.history.pushState({}, '', '/');
      }
    }
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleTrackOrder = useCallback((orderNumber: string) => {
    setTrackOrderNumber(orderNumber);
    setView('track');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSelectProduct = useCallback((product: Product) => {
    setSelectedProduct(product);
    setView('product');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const addItemToCartCore = useCallback(
    async (
      product: Product,
      size: string,
      qty = 1,
      recommendationId?: number
    ) => {
      const variant =
        product.variants.find((v) => v.size === size) || product.variants[0];
      const chosenSize = variant?.size || size || 'One Size';
      if (recommendationId) {
        setActiveRecIdForCheckout(recommendationId);
      }

      if (idToken && profile) {
        const res = await apiFetch<{ items: CartItem[] }>(
          '/api/cart',
          {
            method: 'POST',
            body: JSON.stringify({
              productId: product.id,
              variantId: variant?.id ?? null,
              size: chosenSize,
              color: product.color,
              quantity: qty,
            }),
          },
          idToken
        );
        setCartItems(res.items);
      } else {
        setCartItems((prev) => {
          const existingIdx = prev.findIndex(
            (i) => i.productId === product.id && i.size === chosenSize
          );
          if (existingIdx >= 0) {
            const copy = [...prev];
            copy[existingIdx] = {
              ...copy[existingIdx],
              quantity: Math.min(20, copy[existingIdx].quantity + qty),
            };
            return copy;
          }
          return [
            {
              id: `guest-${product.id}-${chosenSize}-${Date.now()}`,
              productId: product.id,
              variantId: variant?.id ?? null,
              size: chosenSize,
              color: product.color,
              quantity: qty,
              product: {
                id: product.id,
                name: product.name,
                slug: product.slug,
                department: product.department,
                subcategory: product.subcategory,
                priceCents: product.priceCents,
                imageUrl: product.imageUrl,
                imagePosition: product.imagePosition,
              },
            },
            ...prev,
          ];
        });
      }
    },
    [idToken, profile]
  );

  const handleAddToCart = useCallback(
    async (
      product: Product,
      size: string,
      qtyOrRecId?: number,
      recId?: number
    ) => {
      // Support both (product, size, qty) and (product, size, recommendationId)
      const isQtyCall = typeof qtyOrRecId === 'number' && qtyOrRecId <= 20 && recId === undefined;
      const qty = isQtyCall ? qtyOrRecId : 1;
      const recommendationId = isQtyCall ? recId : qtyOrRecId;

      try {
        await addItemToCartCore(product, size, qty, recommendationId);
        showToast(`${product.name} (${size}) added to bag`);
        setCartOpen(true);
      } catch (err: unknown) {
        showToast(
          err instanceof Error ? err.message : 'Unable to add item to bag.'
        );
      }
    },
    [addItemToCartCore, showToast]
  );

  const handleBuyNow = useCallback(
    async (
      product: Product,
      size: string,
      qtyOrRecId?: number,
      recId?: number
    ) => {
      const isQtyCall = typeof qtyOrRecId === 'number' && qtyOrRecId <= 20 && recId === undefined;
      const qty = isQtyCall ? qtyOrRecId : 1;
      const recommendationId = isQtyCall ? recId : qtyOrRecId;

      try {
        await addItemToCartCore(product, size, qty, recommendationId);
        setCartOpen(false);
        setView('checkout');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (err: unknown) {
        showToast(
          err instanceof Error ? err.message : 'Unable to start express checkout.'
        );
      }
    },
    [addItemToCartCore, showToast]
  );

  const handleAddOutfitToCart = useCallback(
    async (
      outfitProducts: Product[],
      buyNow = false,
      recommendationId?: number
    ) => {
      for (const p of outfitProducts) {
        const defaultSize =
          p.variants.find((v) => v.stockQuantity > 0)?.size ||
          p.variants[0]?.size ||
          'One Size';
        await addItemToCartCore(p, defaultSize, 1, recommendationId);
      }
      if (buyNow) {
        setCartOpen(false);
        setView('checkout');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        showToast(`Complete look (${outfitProducts.length} pieces) added to bag`);
        setCartOpen(true);
      }
    },
    [addItemToCartCore, showToast]
  );

  const handleUpdateCartQuantity = useCallback(
    async (itemId: number | string, quantity: number) => {
      if (idToken && profile && typeof itemId === 'number') {
        const res = await apiFetch<{ items: CartItem[] }>(
          `/api/cart/${itemId}`,
          { method: 'PATCH', body: JSON.stringify({ quantity }) },
          idToken
        );
        setCartItems(res.items);
      } else {
        setCartItems((prev) =>
          prev.map((i) => (i.id === itemId ? { ...i, quantity } : i))
        );
      }
    },
    [idToken, profile]
  );

  const handleRemoveCartItem = useCallback(
    async (itemId: number | string) => {
      if (idToken && profile && typeof itemId === 'number') {
        const res = await apiFetch<{ items: CartItem[] }>(
          `/api/cart/${itemId}`,
          { method: 'DELETE' },
          idToken
        );
        setCartItems(res.items);
      } else {
        setCartItems((prev) => prev.filter((i) => i.id !== itemId));
      }
    },
    [idToken, profile]
  );

  const handleToggleWishlist = useCallback(
    async (productId: number) => {
      if (idToken && profile) {
        try {
          const res = await apiFetch<{ saved: boolean; productIds: number[] }>(
            '/api/wishlist/toggle',
            { method: 'POST', body: JSON.stringify({ productId }) },
            idToken
          );
          setWishlistIds(res.productIds);
          showToast(res.saved ? 'Saved to wishlist' : 'Removed from wishlist');
        } catch (err) {
          console.error('Wishlist toggle error:', err);
        }
      } else {
        setWishlistIds((prev) => {
          const exists = prev.includes(productId);
          showToast(exists ? 'Removed from wishlist' : 'Saved to wishlist');
          return exists
            ? prev.filter((id) => id !== productId)
            : [...prev, productId];
        });
      }
    },
    [idToken, profile, showToast]
  );

  const handleOrderPlaced = useCallback(
    (_order: Order) => {
      setCartItems([]);
      setActiveRecIdForCheckout(undefined);
      loadCatalog();
    },
    [loadCatalog]
  );

  // Curated Homepage Collections derived from live PostgreSQL products
  const showcaseProducts = useMemo(() => {
    switch (showcaseTab) {
      case 'trending_shoes':
        return products
          .filter((p) =>
            ['Sneakers', 'Casual Shoes', 'Formal Shoes'].includes(p.subcategory)
          )
          .slice(0, 4);
      case 'new_arrivals':
        return products.filter((p) => p.isNewArrival).slice(0, 4);
      case 'best_sellers':
        return products.filter((p) => p.isBestSeller).slice(0, 4);
      case 'trending_clothing':
      default:
        return products
          .filter(
            (p) =>
              p.isTrending &&
              !['Sneakers', 'Casual Shoes', 'Formal Shoes'].includes(p.subcategory)
          )
          .slice(0, 4);
    }
  }, [products, showcaseTab]);

  // Pre-assembled Signature Outfits using real live products
  const signatureOutfits = useMemo(() => {
    if (products.length < 6) return [];
    const bySlug = (slug: string) => products.find((p) => p.slug === slug);

    const mensLook = [
      bySlug('vanguard-matte-structured-bomber'),
      bySlug('monolith-heavyweight-tee-white'),
      bySlug('sovereign-charcoal-wool-trousers'),
      bySlug('apex-low-top-nappa-sneakers'),
    ].filter((p): p is Product => Boolean(p));

    const womensLook = [
      bySlug('atelier-structured-blazer-black'),
      bySlug('lumiere-bias-cut-silk-camisole'),
      bySlug('palazzo-wide-leg-wool-trousers'),
      bySlug('sable-sculpted-heel-ankle-boots'),
    ].filter((p): p is Product => Boolean(p));

    const result = [];
    if (mensLook.length >= 3) {
      result.push({
        title: 'The Architectural Smart-Casual Edit',
        occasion: 'Men · College, Studio & Evening',
        summary:
          'Structured matte outerwear balanced over 320gsm chalk cotton, tailored wool trousers, and Nappa leather low-tops.',
        products: mensLook,
        totalCents: mensLook.reduce((s, p) => s + p.priceCents, 0),
      });
    }
    if (womensLook.length >= 3) {
      result.push({
        title: 'The Monochrome Gallery Ensemble',
        occasion: 'Women · Office, Gallery & Cocktail',
        summary:
          'Peak-lapel obsidian tailoring layered over ivory mulberry silk, wide-leg charcoal wool, and sculpted calfskin boots.',
        products: womensLook,
        totalCents: womensLook.reduce((s, p) => s + p.priceCents, 0),
      });
    }
    return result;
  }, [products]);

  const totalBagCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#09090B]">
      {/* Top Navigation */}
      <Navbar
        currentView={view}
        onNavigate={handleNavigate}
        cartCount={totalBagCount}
        wishlistCount={wishlistIds.length}
        onOpenCart={() => setCartOpen(true)}
        onOpenSearch={() => setSearchModalOpen(true)}
        user={profile}
        onSignIn={signInWithGoogle}
        onSignOut={signOut}
      />

      {/* Visible Authentication Error Banner */}
      {authError && (
        <div
          role="alert"
          className="bg-red-50 border-b border-red-200 px-4 sm:px-6 lg:px-10 py-3"
        >
          <div className="mx-auto max-w-[1440px] flex items-center justify-between gap-4 text-xs text-red-800">
            <span>{authError}</span>
            <button
              type="button"
              onClick={clearAuthError}
              className="p-1 text-red-700 hover:text-red-950 shrink-0 cursor-pointer"
              aria-label="Dismiss sign-in error"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Quick Search Overlay */}
      {searchModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-start justify-center pt-20 px-4">
          <div className="w-full max-w-2xl bg-white border border-zinc-200 shadow-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Search URBANFLEX Catalogue
              </span>
              <button
                type="button"
                onClick={() => setSearchModalOpen(false)}
                className="p-1 text-zinc-500 hover:text-black cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setCatalogDept('ALL');
                setCatalogSearch(quickSearchText);
                setSearchModalOpen(false);
                setView('catalog');
              }}
              className="flex gap-2"
            >
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={quickSearchText}
                  onChange={(e) => setQuickSearchText(e.target.value)}
                  placeholder="Try 'bomber jacket', 'sneakers', 'blazer', 'watch'..."
                  className="w-full h-12 pl-10 pr-4 border border-zinc-300 text-sm focus:border-zinc-950 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="h-12 px-6 bg-zinc-950 text-white text-xs font-semibold uppercase tracking-wider cursor-pointer"
              >
                Search
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">
        {view === 'home' && (
          <>
            {/* 1. LUXURY HERO BANNER */}
            <section className="relative bg-[#09090B] text-white overflow-hidden">
              <div className="relative min-h-[78vh] lg:min-h-[84vh] w-full flex items-end">
                <ResilientImage
                  src={STUDIO_MEDIA.hero}
                  alt="URBANFLEX monochrome luxury fashion campaign"
                  objectPosition="50% 22%"
                  darkSurface
                  className="absolute inset-0 h-full w-full object-cover scale-[1.08]"
                />
                {/* Measured Contrast Scrim */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/25" />

                <div className="relative z-10 mx-auto max-w-[1440px] w-full px-4 sm:px-6 lg:px-10 py-14 sm:py-20 lg:py-24">
                  <div className="max-w-2xl">
                    <p className="text-xs tracking-[0.22em] uppercase text-zinc-300 mb-4">
                      Monochrome Luxury · AI-Curated Styling
                    </p>
                    <h1 className="font-display text-4xl sm:text-6xl lg:text-[64px] font-medium text-white leading-[1.05] tracking-tight [text-wrap:balance]">
                      Tailored for Your Presence. Curated by Intelligence.
                    </h1>
                    <p className="mt-5 text-sm sm:text-base text-zinc-200 leading-relaxed max-w-xl">
                      Architectural menswear, womenswear, and Italian leather footwear matched directly to your personality and lifestyle.
                    </p>
                    <div className="mt-8 flex flex-wrap items-center gap-3.5">
                      <button
                        type="button"
                        onClick={() => {
                          const el = document.getElementById('ai-stylist');
                          if (el) el.scrollIntoView({ behavior: 'smooth' });
                          else handleNavigate('stylist');
                        }}
                        className="px-7 py-3.5 bg-white text-zinc-950 text-xs font-semibold tracking-wider uppercase hover:bg-zinc-200 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Discover Your Personal Style
                        <ArrowRight className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleNavigate('catalog', 'ALL')}
                        className="px-7 py-3.5 border border-white/60 text-white text-xs font-semibold tracking-wider uppercase hover:bg-white hover:text-zinc-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Shop Collection
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* 2. SHOP MEN'S, WOMEN'S & FOOTWEAR EDITORIAL GATEWAYS */}
            <section className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 py-16 sm:py-24">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
                <div>
                  <p className="text-xs tracking-[0.2em] uppercase text-zinc-500 mb-2">
                    Departments
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#09090B]">
                    Shop by Collection
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => handleNavigate('catalog', 'ALL')}
                  className="text-xs font-semibold uppercase tracking-wider text-zinc-900 hover:underline underline-offset-4 inline-flex items-center gap-1.5 self-start cursor-pointer"
                >
                  View Full Archive
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
                {/* Men's Collection */}
                <button
                  type="button"
                  onClick={() => handleNavigate('catalog', 'MEN')}
                  className="group relative aspect-[3/4] overflow-hidden bg-zinc-900 text-left cursor-pointer"
                >
                  <ResilientImage
                    src={STUDIO_MEDIA.mens}
                    alt="Shop Men's Collection"
                    objectPosition="50% 20%"
                    darkSurface
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 text-white">
                    <p className="text-[11px] uppercase tracking-[0.2em] text-zinc-300 mb-1">
                      01 · Menswear
                    </p>
                    <h3 className="font-display text-3xl font-medium">
                      Shop Men&apos;s Collection
                    </h3>
                    <p className="text-xs text-zinc-300 mt-2">
                      T-Shirts · Shirts · Trousers · Jackets · Footwear
                    </p>
                  </div>
                </button>

                {/* Women's Collection */}
                <button
                  type="button"
                  onClick={() => handleNavigate('catalog', 'WOMEN')}
                  className="group relative aspect-[3/4] overflow-hidden bg-zinc-900 text-left cursor-pointer"
                >
                  <ResilientImage
                    src={STUDIO_MEDIA.womens}
                    alt="Shop Women's Collection"
                    objectPosition="50% 20%"
                    darkSurface
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 text-white">
                    <p className="text-[11px] uppercase tracking-[0.2em] text-zinc-300 mb-1">
                      02 · Womenswear
                    </p>
                    <h3 className="font-display text-3xl font-medium">
                      Shop Women&apos;s Collection
                    </h3>
                    <p className="text-xs text-zinc-300 mt-2">
                      Tops · Dresses · Blazers · Wide-Leg Trousers · Shoes
                    </p>
                  </div>
                </button>

                {/* Footwear & Shoes */}
                <button
                  type="button"
                  onClick={() => handleNavigate('catalog', 'SHOES')}
                  className="group relative aspect-[3/4] overflow-hidden bg-zinc-900 text-left cursor-pointer"
                >
                  <ResilientImage
                    src={STUDIO_MEDIA.sneakers}
                    alt="Shop Footwear & Shoes"
                    objectPosition="50% 50%"
                    darkSurface
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 text-white">
                    <p className="text-[11px] uppercase tracking-[0.2em] text-zinc-300 mb-1">
                      03 · Footwear
                    </p>
                    <h3 className="font-display text-3xl font-medium">
                      Sneakers, Boots &amp; Shoes
                    </h3>
                    <p className="text-xs text-zinc-300 mt-2">
                      Nappa Sneakers · Chelsea Boots · Calfskin Derbies
                    </p>
                  </div>
                </button>
              </div>
            </section>

            {/* 3. CURATED MERCHANDISING SHOWCASE (Trending Clothing, Trending Shoes, New Arrivals, Best Sellers) */}
            <section className="border-t border-zinc-200 bg-white py-16 sm:py-24">
              <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
                  <div>
                    <p className="text-xs tracking-[0.2em] uppercase text-zinc-500 mb-2">
                      Curated Editions
                    </p>
                    <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#09090B]">
                      {showcaseTab === 'trending_clothing'
                        ? 'Trending Clothing'
                        : showcaseTab === 'trending_shoes'
                          ? 'Trending Shoes'
                          : showcaseTab === 'new_arrivals'
                            ? 'New Arrivals'
                            : 'Best Sellers'}
                    </h2>
                  </div>

                  {/* Interactive Segmented Tabs */}
                  <div className="flex flex-wrap items-center gap-1 bg-zinc-100 p-1">
                    {(
                      [
                        { id: 'trending_clothing', label: 'Trending Clothing' },
                        { id: 'trending_shoes', label: 'Trending Shoes' },
                        { id: 'new_arrivals', label: 'New Arrivals' },
                        { id: 'best_sellers', label: 'Best Sellers' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setShowcaseTab(tab.id)}
                        className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          showcaseTab === tab.id
                            ? 'bg-white text-zinc-950 shadow-xs'
                            : 'text-zinc-600 hover:text-zinc-950'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {catalogError && (
                  <div className="border border-red-200 bg-red-50 p-5 text-xs text-red-800 mb-6 flex items-center justify-between">
                    <span>{catalogError}</span>
                    <button
                      type="button"
                      onClick={loadCatalog}
                      className="underline font-semibold cursor-pointer"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {loadingCatalog ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    {[1, 2, 3, 4].map((n) => (
                      <div key={n} className="border border-zinc-200 p-4 animate-pulse">
                        <div className="aspect-[4/5] bg-zinc-100 mb-4" />
                        <div className="h-4 w-3/4 bg-zinc-200 mb-2" />
                        <div className="h-3 w-1/2 bg-zinc-100" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    {showcaseProducts.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        isWishlisted={wishlistIds.includes(product.id)}
                        onSelectProduct={handleSelectProduct}
                        onAddToCart={(p, size) => handleAddToCart(p, size, 1)}
                        onBuyNow={(p, size) => handleBuyNow(p, size, 1)}
                        onToggleWishlist={handleToggleWishlist}
                      />
                    ))}
                  </div>
                )}

                <div className="mt-10 text-center">
                  <button
                    type="button"
                    onClick={() => handleNavigate('catalog', 'ALL')}
                    className="px-8 py-3.5 border border-zinc-950 text-xs font-semibold uppercase tracking-wider text-zinc-950 hover:bg-zinc-950 hover:text-white transition-colors inline-flex items-center gap-2 cursor-pointer"
                  >
                    Explore All {products.length} Pieces
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </section>

            {/* 4. SIGNATURE AI PERSONAL STYLIST SECTION */}
            <AIStylistSection
              idToken={idToken}
              wishlistIds={wishlistIds}
              latestResult={latestStylistResult}
              onResultChange={setLatestStylistResult}
              onSelectProduct={handleSelectProduct}
              onAddToCart={(p, size, recId) => handleAddToCart(p, size, recId)}
              onBuyNow={(p, size, recId) => handleBuyNow(p, size, recId)}
              onAddOutfitToCart={handleAddOutfitToCart}
              onToggleWishlist={handleToggleWishlist}
            />

            {/* 5. RECOMMENDED COMPLETE OUTFITS */}
            {signatureOutfits.length > 0 && (
              <section className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 py-16 sm:py-24">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
                  <div>
                    <p className="text-xs tracking-[0.2em] uppercase text-zinc-500 mb-2">
                      Ready-to-Wear Ensembles
                    </p>
                    <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#09090B]">
                      Recommended Outfits
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleNavigate('stylist')}
                    className="text-xs font-semibold uppercase tracking-wider text-zinc-900 hover:underline underline-offset-4 inline-flex items-center gap-1.5 self-start cursor-pointer"
                  >
                    Build Custom Outfit with AI
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  {signatureOutfits.map((outfit) => (
                    <div
                      key={outfit.title}
                      className="border border-zinc-200 bg-white p-6 sm:p-8 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-4 mb-3">
                          <div>
                            <p className="text-xs uppercase tracking-wider text-zinc-500">
                              {outfit.occasion}
                            </p>
                            <h3 className="font-display text-2xl sm:text-3xl font-medium text-zinc-950 mt-1">
                              {outfit.title}
                            </h3>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="block text-[11px] uppercase text-zinc-400">
                              Full Set
                            </span>
                            <span className="text-lg font-semibold tabular-nums text-zinc-950">
                              {formatPrice(outfit.totalCents)}
                            </span>
                          </div>
                        </div>

                        <p className="text-sm text-zinc-600 leading-relaxed mb-6">
                          {outfit.summary}
                        </p>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
                          {outfit.products.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleSelectProduct(item)}
                              className="group text-left border border-zinc-200 hover:border-zinc-900 transition-colors cursor-pointer"
                            >
                              <div className="aspect-[4/5] bg-[#F4F4F5] overflow-hidden">
                                <ResilientImage
                                  src={item.imageUrl}
                                  alt={item.name}
                                  objectPosition={item.imagePosition || 'center'}
                                  className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                                />
                              </div>
                              <div className="p-2.5">
                                <p className="text-[10px] uppercase text-zinc-500 truncate">
                                  {item.subcategory}
                                </p>
                                <p className="text-xs font-medium text-zinc-950 truncate mt-0.5">
                                  {item.name}
                                </p>
                                <p className="text-xs text-zinc-600 tabular-nums mt-0.5">
                                  {formatPrice(item.priceCents)}
                                </p>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-zinc-100">
                        <button
                          type="button"
                          onClick={() => handleAddOutfitToCart(outfit.products, false)}
                          className="py-3 px-4 border border-zinc-950 text-xs font-semibold text-zinc-950 hover:bg-zinc-100 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <ShoppingBag className="h-3.5 w-3.5" />
                          Add Complete Outfit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddOutfitToCart(outfit.products, true)}
                          className="py-3 px-4 bg-[#09090B] text-white text-xs font-semibold hover:bg-zinc-800 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Zap className="h-3.5 w-3.5" />
                          Buy Complete Look
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* 6. VERIFIED CUSTOMER REVIEWS */}
            {featuredReviews.length > 0 && (
              <section className="border-t border-zinc-200 bg-white py-16 sm:py-24">
                <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
                  <div className="max-w-2xl mb-12">
                    <p className="text-xs tracking-[0.2em] uppercase text-zinc-500 mb-2">
                      Verified Clients
                    </p>
                    <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#09090B]">
                      Customer Reviews
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    {featuredReviews.slice(0, 3).map((review) => (
                      <article
                        key={review.id}
                        className="border-t border-zinc-200 pt-6 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center gap-1 mb-3">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                className={`h-3.5 w-3.5 ${
                                  s <= review.rating
                                    ? 'fill-zinc-950 text-zinc-950'
                                    : 'text-zinc-300'
                                }`}
                              />
                            ))}
                          </div>
                          <h3 className="text-sm font-semibold text-zinc-950 mb-2">
                            {review.title}
                          </h3>
                          <p className="text-sm text-zinc-600 leading-relaxed mb-5">
                            &ldquo;{review.comment}&rdquo;
                          </p>
                        </div>

                        <div className="text-xs text-zinc-500">
                          <span className="font-semibold text-zinc-950 block">
                            {review.authorName}
                          </span>
                          <span>
                            {review.authorRole}
                            {review.productName ? ` · ${review.productName}` : ''}
                          </span>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              </section>
            )}
          </>
        )}

        {view === 'catalog' && (
          <CatalogView
            key={`${catalogDept}-${catalogSearch}`}
            products={products}
            categories={categories}
            initialDepartment={catalogDept}
            initialSearch={catalogSearch}
            wishlistIds={wishlistIds}
            onSelectProduct={handleSelectProduct}
            onAddToCart={(p, size) => handleAddToCart(p, size, 1)}
            onBuyNow={(p, size) => handleBuyNow(p, size, 1)}
            onToggleWishlist={handleToggleWishlist}
          />
        )}

        {view === 'product' && selectedProduct && (
          <ProductDetailView
            product={selectedProduct}
            idToken={idToken}
            user={profile}
            wishlistIds={wishlistIds}
            onBack={() => handleNavigate('catalog', selectedProduct.department)}
            onSelectProduct={handleSelectProduct}
            onAddToCart={(p, size, qty) => handleAddToCart(p, size, qty)}
            onBuyNow={(p, size, qty) => handleBuyNow(p, size, qty)}
            onToggleWishlist={handleToggleWishlist}
            onRequireSignIn={signInWithGoogle}
          />
        )}

        {view === 'stylist' && (
          <AIStylistSection
            standalone
            idToken={idToken}
            wishlistIds={wishlistIds}
            latestResult={latestStylistResult}
            onResultChange={setLatestStylistResult}
            onSelectProduct={handleSelectProduct}
            onAddToCart={(p, size, recId) => handleAddToCart(p, size, recId)}
            onBuyNow={(p, size, recId) => handleBuyNow(p, size, recId)}
            onAddOutfitToCart={handleAddOutfitToCart}
            onToggleWishlist={handleToggleWishlist}
          />
        )}

        {view === 'wishlist' && (
          <WishlistView
            products={products}
            wishlistIds={wishlistIds}
            onSelectProduct={handleSelectProduct}
            onAddToCart={(p, size) => handleAddToCart(p, size, 1)}
            onBuyNow={(p, size) => handleBuyNow(p, size, 1)}
            onToggleWishlist={handleToggleWishlist}
            onBrowseCatalog={() => handleNavigate('catalog', 'ALL')}
          />
        )}

        {(view === 'checkout' || view === 'orders') && (
          <CheckoutOrdersView
            mode={view}
            user={profile}
            idToken={idToken}
            cartItems={cartItems}
            activeRecommendationId={activeRecIdForCheckout}
            onRequireSignIn={signInWithGoogle}
            onOrderPlaced={handleOrderPlaced}
            onSwitchMode={(m) => setView(m)}
            onTrackOrder={handleTrackOrder}
            onContinueShopping={() => handleNavigate('catalog', 'ALL')}
          />
        )}

        {view === 'track' && (
          <OrderTrackingView
            initialOrderNumber={trackOrderNumber}
            user={profile}
            idToken={idToken}
            onSignIn={signInWithGoogle}
            onBrowseCatalog={() => handleNavigate('catalog', 'ALL')}
          />
        )}

        {view === 'admin' && (
          <AdminDashboard
            user={profile}
            idToken={idToken}
            onCatalogMutated={loadCatalog}
            onSignIn={signInWithGoogle}
            onSignOut={signOut}
            signingIn={signingIn}
            authError={authError}
          />
        )}
      </main>

      {/* Footer */}
      <Footer
        onNavigate={handleNavigate}
        isAdmin={profile?.role === 'admin'}
      />

      {/* Slide-Over Shopping Bag */}
      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cartItems}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveCartItem}
        onCheckout={() => {
          setCartOpen(false);
          setView('checkout');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {/* Floating Storefront Concierge Chatbot */}
      <ChatBotWidget
        hidden={cartOpen}
        onSelectProduct={handleSelectProduct}
        onAddToCart={handleAddToCart}
        onNavigate={handleNavigate}
        onOpenCart={() => setCartOpen(true)}
      />

      {/* Instant Feedback Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#09090B] text-white border border-zinc-700 px-5 py-3 text-xs font-medium shadow-2xl flex items-center gap-2 whitespace-nowrap"
        >
          <Check className="h-3.5 w-3.5" />
          {toast}
        </div>
      )}
    </div>
  );
}
