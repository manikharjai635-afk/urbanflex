import { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import type { Category, Product } from '../types.ts';
import { ProductCard } from './ProductCard.tsx';

interface CatalogViewProps {
  products: Product[];
  categories: Category[];
  initialDepartment?: string;
  initialSearch?: string;
  wishlistIds: number[];
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, size: string) => Promise<void> | void;
  onBuyNow: (product: Product, size: string) => Promise<void> | void;
  onToggleWishlist: (productId: number) => void;
}

export function CatalogView({
  products,
  categories,
  initialDepartment = 'ALL',
  initialSearch = '',
  wishlistIds,
  onSelectProduct,
  onAddToCart,
  onBuyNow,
  onToggleWishlist,
}: CatalogViewProps) {
  const [department, setDepartment] = useState<string>(initialDepartment);
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>(initialSearch);
  const [selectedSize, setSelectedSize] = useState<string>('ALL');
  const [selectedColor, setSelectedColor] = useState<string>('ALL');
  const [maxPriceInr, setMaxPriceInr] = useState<number>(25000);
  const [sortBy, setSortBy] = useState<string>('featured');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const visibleCategories = useMemo(() => {
    const filtered =
      department === 'SHOES'
        ? categories.filter((c) =>
            ['Sneakers', 'Casual Shoes', 'Formal Shoes'].includes(c.name)
          )
        : department === 'ALL'
          ? categories
          : categories.filter((c) => c.department === department);
    return Array.from(new Set(filtered.map((c) => c.name)));
  }, [categories, department]);

  const availableColors = useMemo(() => {
    return Array.from(new Set(products.map((p) => p.color))).sort();
  }, [products]);

  const availableSizes = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (department === 'SHOES') {
        if (!['Sneakers', 'Casual Shoes', 'Formal Shoes'].includes(p.subcategory)) continue;
      } else if (department !== 'ALL' && p.department !== department) {
        continue;
      }
      for (const v of p.variants) {
        if (v.stockQuantity > 0) set.add(v.size);
      }
    }
    return Array.from(set);
  }, [products, department]);

  const filteredProducts = useMemo(() => {
    let list = [...products];
    if (department === 'SHOES') {
      list = list.filter((p) =>
        ['Sneakers', 'Casual Shoes', 'Formal Shoes'].includes(p.subcategory)
      );
    } else if (department !== 'ALL') {
      list = list.filter((p) => p.department === department);
    }
    if (selectedSubcategory !== 'ALL') {
      list = list.filter(
        (p) => p.subcategory.toLowerCase() === selectedSubcategory.toLowerCase()
      );
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.subcategory.toLowerCase().includes(q) ||
          p.color.toLowerCase().includes(q) ||
          p.styleTags.some((t) => t.toLowerCase().includes(q))
      );
    }
    if (selectedSize !== 'ALL') {
      list = list.filter((p) =>
        p.variants.some((v) => v.size === selectedSize && v.stockQuantity > 0)
      );
    }
    if (selectedColor !== 'ALL') {
      list = list.filter((p) => p.color === selectedColor);
    }
    list = list.filter((p) => p.priceCents <= maxPriceInr * 100);

    switch (sortBy) {
      case 'price_asc':
        list.sort((a, b) => a.priceCents - b.priceCents);
        break;
      case 'price_desc':
        list.sort((a, b) => b.priceCents - a.priceCents);
        break;
      case 'newest':
        list.sort(
          (a, b) => Number(b.isNewArrival) - Number(a.isNewArrival) || b.id - a.id
        );
        break;
      default:
        list.sort(
          (a, b) =>
            Number(b.isBestSeller) - Number(a.isBestSeller) ||
            Number(b.isTrending) - Number(a.isTrending)
        );
    }
    return list;
  }, [
    products,
    department,
    selectedSubcategory,
    searchQuery,
    selectedSize,
    selectedColor,
    maxPriceInr,
    sortBy,
  ]);

  const resetFilters = () => {
    setDepartment('ALL');
    setSelectedSubcategory('ALL');
    setSearchQuery('');
    setSelectedSize('ALL');
    setSelectedColor('ALL');
    setMaxPriceInr(25000);
    setSortBy('featured');
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 py-10 sm:py-14">
      {/* Header & Search */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-zinc-200">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-zinc-500 mb-2">
            URBANFLEX Archive
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-medium text-[#09090B]">
            {department === 'MEN'
              ? "Men's Collection"
              : department === 'WOMEN'
                ? "Women's Collection"
                : department === 'SHOES'
                  ? 'Footwear Collection'
                  : 'Complete Catalogue'}
          </h1>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
          <div className="relative flex-1 sm:w-72">
            <Search className="h-4 w-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search garments, shoes, colours..."
              className="w-full h-11 pl-10 pr-9 bg-white border border-zinc-300 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="h-11 px-3.5 bg-white border border-zinc-300 text-xs font-medium text-zinc-900 focus:border-zinc-950 focus:outline-none cursor-pointer"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="newest">Newest Arrivals</option>
          </select>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen((o) => !o)}
            className="lg:hidden h-11 px-4 border border-zinc-300 bg-white text-xs font-medium flex items-center justify-center gap-2 cursor-pointer"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters
          </button>
        </div>
      </div>

      {/* Department Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 py-5 border-b border-zinc-200">
        <div className="flex flex-wrap items-center gap-2">
          {(['ALL', 'MEN', 'WOMEN', 'SHOES'] as const).map((dept) => (
            <button
              key={dept}
              type="button"
              onClick={() => {
                setDepartment(dept);
                setSelectedSubcategory('ALL');
                setSelectedSize('ALL');
              }}
              className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                department === dept
                  ? 'bg-[#09090B] text-white'
                  : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
              }`}
            >
              {dept === 'ALL'
                ? 'All Pieces'
                : dept === 'MEN'
                  ? 'Men'
                  : dept === 'WOMEN'
                    ? 'Women'
                    : 'Shoes'}
            </button>
          ))}
        </div>

        <p className="text-xs text-zinc-500 tabular-nums">
          Showing {filteredProducts.length} of {products.length} pieces
        </p>
      </div>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-8">
        {/* Sidebar Filters */}
        <aside
          className={`lg:col-span-3 space-y-8 ${
            mobileFiltersOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          {/* Category Filter */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-900 mb-3">
              Category
            </h3>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setSelectedSubcategory('ALL')}
                className={`block w-full text-left py-1.5 text-sm transition-colors cursor-pointer ${
                  selectedSubcategory === 'ALL'
                    ? 'font-semibold text-zinc-950 underline underline-offset-4'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                All Categories
              </button>
              {visibleCategories.map((catName) => (
                <button
                  key={catName}
                  type="button"
                  onClick={() => setSelectedSubcategory(catName)}
                  className={`block w-full text-left py-1.5 text-sm transition-colors cursor-pointer ${
                    selectedSubcategory === catName
                      ? 'font-semibold text-zinc-950 underline underline-offset-4'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  {catName}
                </button>
              ))}
            </div>
          </div>

          {/* Price Filter */}
          <div className="pt-6 border-t border-zinc-200">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-900">
                Max Price
              </h3>
              <span className="text-xs font-semibold tabular-nums text-zinc-950">
                Up to ₹{maxPriceInr.toLocaleString('en-IN')}
              </span>
            </div>
            <input
              type="range"
              min={2000}
              max={25000}
              step={500}
              value={maxPriceInr}
              onChange={(e) => setMaxPriceInr(Number(e.target.value))}
              className="w-full accent-zinc-950 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-zinc-400 tabular-nums mt-1">
              <span>₹2,000</span>
              <span>₹12,000</span>
              <span>₹25,000</span>
            </div>
          </div>

          {/* Size Filter */}
          <div className="pt-6 border-t border-zinc-200">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-900 mb-3">
              Size
            </h3>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedSize('ALL')}
                className={`px-2.5 py-1.5 text-xs border transition-colors cursor-pointer ${
                  selectedSize === 'ALL'
                    ? 'bg-zinc-950 text-white border-zinc-950'
                    : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-900'
                }`}
              >
                All
              </button>
              {availableSizes.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setSelectedSize(sz)}
                  className={`px-2.5 py-1.5 text-xs border transition-colors cursor-pointer ${
                    selectedSize === sz
                      ? 'bg-zinc-950 text-white border-zinc-950'
                      : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-900'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>

          {/* Colour Filter */}
          <div className="pt-6 border-t border-zinc-200">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-900 mb-3">
              Colour
            </h3>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setSelectedColor('ALL')}
                className={`block w-full text-left py-1 text-sm cursor-pointer ${
                  selectedColor === 'ALL'
                    ? 'font-semibold text-zinc-950'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                All Colours
              </button>
              {availableColors.map((clr) => (
                <button
                  key={clr}
                  type="button"
                  onClick={() => setSelectedColor(clr)}
                  className={`block w-full text-left py-1 text-sm cursor-pointer ${
                    selectedColor === clr
                      ? 'font-semibold text-zinc-950 underline underline-offset-4'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  {clr}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="w-full py-2.5 border border-zinc-300 text-xs font-medium text-zinc-700 hover:border-zinc-950 hover:text-zinc-950 transition-colors cursor-pointer"
          >
            Reset All Filters
          </button>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9">
          {filteredProducts.length === 0 ? (
            <div className="border border-zinc-200 bg-white p-14 text-center">
              <p className="font-display text-2xl text-zinc-900 mb-2">
                No pieces match your current filters
              </p>
              <p className="text-sm text-zinc-500 mb-6">
                Adjust your price ceiling, size, or category selection to explore more of the collection.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="px-6 py-2.5 bg-zinc-950 text-white text-xs font-medium hover:bg-zinc-800 cursor-pointer"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  isWishlisted={wishlistIds.includes(product.id)}
                  onSelectProduct={onSelectProduct}
                  onAddToCart={onAddToCart}
                  onBuyNow={onBuyNow}
                  onToggleWishlist={onToggleWishlist}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
