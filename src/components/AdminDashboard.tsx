import { useEffect, useState, useCallback } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  Plus,
  Trash2,
  Upload,
  Check,
  RefreshCw,
  ShieldAlert,
  Save,
} from 'lucide-react';
import {
  AdminAnalytics,
  Department,
  Order,
  Product,
  UserProfile,
} from '../types.ts';
import { apiFetch, formatPrice, STUDIO_MEDIA } from '../lib/api.ts';
import { ResilientImage } from './ResilientImage.tsx';

interface AdminCustomerRow extends UserProfile {
  ordersCount: number;
  totalSpentCents: number;
}

interface AdminDashboardProps {
  user: UserProfile | null;
  idToken: string | null;
  onCatalogMutated: () => void;
  onSignIn: () => void;
}

type AdminTab = 'overview' | 'products' | 'orders' | 'customers' | 'ai';

const SUBCATEGORIES_BY_DEPT: Record<Department, string[]> = {
  MEN: [
    'T-Shirts',
    'Shirts',
    'Jeans',
    'Trousers',
    'Hoodies',
    'Jackets',
    'Sneakers',
    'Casual Shoes',
    'Formal Shoes',
  ],
  WOMEN: [
    'Tops',
    'T-Shirts',
    'Dresses',
    'Jeans',
    'Trousers',
    'Jackets',
    'Sneakers',
    'Casual Shoes',
  ],
  ACCESSORIES: ['Watches', 'Belts', 'Bags', 'Sunglasses'],
};

export function AdminDashboard({
  user,
  idToken,
  onCatalogMutated,
  onSignIn,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<AdminCustomerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Add Product form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDept, setNewDept] = useState<Department>('MEN');
  const [newSubcat, setNewSubcat] = useState('Jackets');
  const [newPriceInr, setNewPriceInr] = useState('16500');
  const [newColor, setNewColor] = useState('Obsidian Black');
  const [newDescription, setNewDescription] = useState('');
  const [newSizesText, setNewSizesText] = useState('S, M, L, XL');
  const [newStock, setNewStock] = useState('15');
  const [newImageUrl, setNewImageUrl] = useState(STUDIO_MEDIA.mens);
  const [creatingProduct, setCreatingProduct] = useState(false);

  // Inline edits map: productId -> { priceInr, variantStocks: { [variantId]: number } }
  const [priceEdits, setPriceEdits] = useState<Record<number, string>>({});
  const [stockEdits, setStockEdits] = useState<Record<number, number>>({});
  const [savingProductId, setSavingProductId] = useState<number | null>(null);

  const loadAllAdminData = useCallback(async () => {
    if (!idToken) return;
    setLoading(true);
    setError(null);
    try {
      const [analyticsRes, productsRes, ordersRes, customersRes] =
        await Promise.all([
          apiFetch<AdminAnalytics>('/api/admin/analytics', {}, idToken),
          apiFetch<{ products: Product[] }>('/api/admin/products', {}, idToken),
          apiFetch<{ orders: Order[] }>('/api/admin/orders', {}, idToken),
          apiFetch<{ customers: AdminCustomerRow[] }>(
            '/api/admin/customers',
            {},
            idToken
          ),
        ]);
      setAnalytics(analyticsRes);
      setProducts(productsRes.products);
      setOrders(ordersRes.orders);
      setCustomers(customersRes.customers);

      const pMap: Record<number, string> = {};
      const sMap: Record<number, number> = {};
      for (const p of productsRes.products) {
        pMap[p.id] = String(Math.round(p.priceCents / 100));
        for (const v of p.variants) {
          sMap[v.id] = v.stockQuantity;
        }
      }
      setPriceEdits(pMap);
      setStockEdits(sMap);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to load admin console.'
      );
    } finally {
      setLoading(false);
    }
  }, [idToken]);

  useEffect(() => {
    if (user?.role === 'admin' && idToken) {
      loadAllAdminData();
    } else {
      setLoading(false);
    }
  }, [user, idToken, loadAllAdminData]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleImageFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('Image must be 2MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setNewImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idToken) return;
    setCreatingProduct(true);
    setError(null);
    try {
      const sizes = newSizesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await apiFetch(
        '/api/admin/products',
        {
          method: 'POST',
          body: JSON.stringify({
            name: newName,
            department: newDept,
            subcategory: newSubcat,
            description: newDescription,
            priceInr: Number(newPriceInr),
            color: newColor,
            imageUrl: newImageUrl,
            sizes: sizes.length > 0 ? sizes : ['One Size'],
            initialStockPerSize: Number(newStock) || 10,
            isNewArrival: true,
          }),
        },
        idToken
      );

      setNewName('');
      setNewDescription('');
      setShowAddForm(false);
      showToast('New product added to the live catalogue.');
      await loadAllAdminData();
      onCatalogMutated();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create product.');
    } finally {
      setCreatingProduct(false);
    }
  };

  const handleSaveProductEdits = async (product: Product) => {
    if (!idToken) return;
    setSavingProductId(product.id);
    try {
      const variantStocks = product.variants.map((v) => ({
        variantId: v.id,
        stockQuantity: Number(stockEdits[v.id] ?? v.stockQuantity),
      }));
      await apiFetch(
        `/api/admin/products/${product.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            priceInr: Number(priceEdits[product.id] ?? product.priceCents / 100),
            variantStocks,
          }),
        },
        idToken
      );
      showToast(`Updated ${product.name} pricing and inventory.`);
      await loadAllAdminData();
      onCatalogMutated();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSavingProductId(null);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    if (!idToken) return;
    try {
      await apiFetch(`/api/admin/products/${product.id}`, { method: 'DELETE' }, idToken);
      showToast(`Removed ${product.name} from active catalogue.`);
      await loadAllAdminData();
      onCatalogMutated();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleUpdateOrderStatus = async (
    orderId: number,
    status: Order['status']
  ) => {
    if (!idToken) return;
    try {
      await apiFetch(
        `/api/admin/orders/${orderId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        },
        idToken
      );
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status } : o))
      );
      showToast(`Order status updated to ${status}.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update order.');
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <ShieldAlert className="h-10 w-10 text-zinc-400 mx-auto mb-4 stroke-[1.25]" />
        <h1 className="font-display text-3xl text-zinc-950 mb-2">
          Admin Access Required
        </h1>
        <p className="text-sm text-zinc-600 mb-6">
          Sign in with the URBANFLEX owner Google account to manage inventory, orders, customers, and AI stylist analytics.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="px-6 py-3 bg-zinc-950 text-white text-xs font-semibold uppercase tracking-wider cursor-pointer"
        >
          Sign In with Google
        </button>
      </div>
    );
  }

  if (user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <ShieldAlert className="h-10 w-10 text-zinc-400 mx-auto mb-4 stroke-[1.25]" />
        <h1 className="font-display text-3xl text-zinc-950 mb-2">
          Restricted Executive Portal
        </h1>
        <p className="text-sm text-zinc-600">
          Your account ({user.email}) is registered as a customer. Admin permissions are restricted to store owners.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 py-10 sm:py-14">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-zinc-200 mb-8">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-zinc-500 mb-1.5">
            URBANFLEX Executive Console
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-medium text-zinc-950">
            Admin Dashboard
          </h1>
        </div>

        <button
          type="button"
          onClick={loadAllAdminData}
          className="px-4 py-2.5 border border-zinc-300 bg-white text-xs font-medium text-zinc-800 hover:border-zinc-950 flex items-center gap-2 self-start cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Data
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 bg-zinc-100 p-1 mb-8 w-fit">
        {(
          [
            { id: 'overview', label: 'Sales & Overview' },
            { id: 'products', label: `Products & Inventory (${products.length})` },
            { id: 'orders', label: `Orders (${orders.length})` },
            { id: 'customers', label: `Customers (${customers.length})` },
            { id: 'ai', label: 'AI Stylist Performance' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === tab.id
                ? 'bg-white text-zinc-950 shadow-xs'
                : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div className="mb-6 border border-zinc-900 bg-zinc-950 text-white px-4 py-3 text-xs flex items-center gap-2">
          <Check className="h-4 w-4" />
          {feedback}
        </div>
      )}

      {error && (
        <div className="mb-6 border border-red-200 bg-red-50 text-red-800 px-4 py-3 text-xs">
          {error}
        </div>
      )}

      {/* TAB 1: OVERVIEW & SALES ANALYTICS */}
      {activeTab === 'overview' && analytics && (
        <div className="space-y-10">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="border border-zinc-200 bg-white p-5">
              <span className="text-xs text-zinc-500">Total Revenue</span>
              <p className="text-2xl sm:text-3xl font-semibold tabular-nums text-zinc-950 mt-2">
                {formatPrice(analytics.kpis.totalRevenueCents)}
              </p>
              <span className="text-[11px] text-zinc-500 tabular-nums mt-1 block">
                {analytics.kpis.totalOrders} total orders
              </span>
            </div>
            <div className="border border-zinc-200 bg-white p-5">
              <span className="text-xs text-zinc-500">Registered Customers</span>
              <p className="text-2xl sm:text-3xl font-semibold tabular-nums text-zinc-950 mt-2">
                {analytics.kpis.totalCustomers}
              </p>
              <span className="text-[11px] text-zinc-500 mt-1 block">
                Verified Firebase members
              </span>
            </div>
            <div className="border border-zinc-200 bg-white p-5">
              <span className="text-xs text-zinc-500">Active Products</span>
              <p className="text-2xl sm:text-3xl font-semibold tabular-nums text-zinc-950 mt-2">
                {analytics.kpis.totalProducts}
              </p>
              <span className="text-[11px] text-zinc-500 tabular-nums mt-1 block">
                {analytics.kpis.lowStockVariants} low-stock size variants
              </span>
            </div>
            <div className="border border-zinc-200 bg-white p-5">
              <span className="text-xs text-zinc-500">AI Stylist Sessions</span>
              <p className="text-2xl sm:text-3xl font-semibold tabular-nums text-zinc-950 mt-2">
                {analytics.kpis.aiSessionsCount}
              </p>
              <span className="text-[11px] text-zinc-500 tabular-nums mt-1 block">
                {analytics.kpis.aiClicksTotal} clicks · {analytics.kpis.aiConversionsTotal} bag adds
              </span>
            </div>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="border border-zinc-200 bg-white p-6">
              <h2 className="text-sm font-semibold text-zinc-950 mb-1">
                Sales by Department (INR)
              </h2>
              <p className="text-xs text-zinc-500 mb-6">
                Revenue distribution across Men, Women, and Accessories
              </p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.salesByDepartment}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" />
                    <XAxis dataKey="department" tick={{ fontSize: 11, fill: '#52525B' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#52525B' }} />
                    <Tooltip />
                    <Bar dataKey="revenueInr" fill="#09090B" name="Revenue (₹)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="border border-zinc-200 bg-white p-6">
              <h2 className="text-sm font-semibold text-zinc-950 mb-1">
                Popular Products & Inventory
              </h2>
              <p className="text-xs text-zinc-500 mb-4">
                Top-performing items ranked by units sold and stock depth
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 text-zinc-500">
                      <th className="py-2 font-medium">Product</th>
                      <th className="py-2 font-medium text-right">Price</th>
                      <th className="py-2 font-medium text-right">Sold</th>
                      <th className="py-2 font-medium text-right">Stock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 tabular-nums">
                    {analytics.popularProducts.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-3">
                          <span className="font-medium text-zinc-950 block">
                            {p.name}
                          </span>
                          <span className="text-[11px] text-zinc-500">
                            {p.department} · {p.subcategory}
                          </span>
                        </td>
                        <td className="py-2.5 text-right">{formatPrice(p.priceCents)}</td>
                        <td className="py-2.5 text-right">{p.unitsSold}</td>
                        <td className="py-2.5 text-right font-medium">{p.stockRemaining}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PRODUCTS & INVENTORY MANAGER */}
      {activeTab === 'products' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl text-zinc-950">
              Catalogue & Inventory Control
            </h2>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="px-5 py-2.5 bg-zinc-950 text-white text-xs font-semibold uppercase tracking-wider hover:bg-zinc-800 flex items-center gap-2 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {showAddForm ? 'Close Form' : 'Add New Product'}
            </button>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleCreateProduct}
              className="border border-zinc-300 bg-white p-6 sm:p-8 space-y-5"
            >
              <h3 className="text-sm font-semibold text-zinc-950">
                Create New Product
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs text-zinc-600 mb-1">
                    Product Name
                  </label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Eclipse Cashmere Overcoat"
                    className="w-full h-10 px-3 border border-zinc-300 text-xs focus:border-zinc-950 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-600 mb-1">
                    Department
                  </label>
                  <select
                    value={newDept}
                    onChange={(e) => {
                      const d = e.target.value as Department;
                      setNewDept(d);
                      setNewSubcat(SUBCATEGORIES_BY_DEPT[d][0]);
                    }}
                    className="w-full h-10 px-3 border border-zinc-300 text-xs bg-white focus:border-zinc-950 focus:outline-none"
                  >
                    <option value="MEN">MEN</option>
                    <option value="WOMEN">WOMEN</option>
                    <option value="ACCESSORIES">ACCESSORIES</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-zinc-600 mb-1">
                    Category
                  </label>
                  <select
                    value={newSubcat}
                    onChange={(e) => setNewSubcat(e.target.value)}
                    className="w-full h-10 px-3 border border-zinc-300 text-xs bg-white focus:border-zinc-950 focus:outline-none"
                  >
                    {SUBCATEGORIES_BY_DEPT[newDept].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-zinc-600 mb-1">
                    Price (₹ INR)
                  </label>
                  <input
                    type="number"
                    required
                    min={100}
                    value={newPriceInr}
                    onChange={(e) => setNewPriceInr(e.target.value)}
                    className="w-full h-10 px-3 border border-zinc-300 text-xs focus:border-zinc-950 focus:outline-none tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-600 mb-1">
                    Primary Colour
                  </label>
                  <input
                    type="text"
                    required
                    value={newColor}
                    onChange={(e) => setNewColor(e.target.value)}
                    className="w-full h-10 px-3 border border-zinc-300 text-xs focus:border-zinc-950 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-600 mb-1">
                    Sizes (comma-separated) & Initial Stock
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newSizesText}
                      onChange={(e) => setNewSizesText(e.target.value)}
                      className="flex-1 h-10 px-3 border border-zinc-300 text-xs focus:border-zinc-950 focus:outline-none"
                    />
                    <input
                      type="number"
                      min={0}
                      value={newStock}
                      onChange={(e) => setNewStock(e.target.value)}
                      className="w-20 h-10 px-2.5 border border-zinc-300 text-xs tabular-nums focus:border-zinc-950 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-600 mb-1">
                  Product Description
                </label>
                <textarea
                  rows={3}
                  required
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Describe fabrication, silhouette, and ideal styling occasions..."
                  className="w-full p-3 border border-zinc-300 text-xs focus:border-zinc-950 focus:outline-none"
                />
              </div>

              {/* Image Upload or Studio Preset */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-5">
                  <label className="block text-xs text-zinc-600 mb-1.5">
                    Upload Product Image (PNG / JPG / WebP, max 2MB)
                  </label>
                  <label className="flex items-center justify-center gap-2 h-10 px-4 border border-dashed border-zinc-400 text-xs text-zinc-700 hover:border-zinc-950 cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    Choose Image File
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleImageFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>
                <div className="md:col-span-5">
                  <label className="block text-xs text-zinc-600 mb-1.5">
                    Or Select Studio Photography Asset
                  </label>
                  <select
                    value={
                      Object.values(STUDIO_MEDIA).includes(newImageUrl)
                        ? newImageUrl
                        : ''
                    }
                    onChange={(e) => {
                      if (e.target.value) setNewImageUrl(e.target.value);
                    }}
                    className="w-full h-10 px-3 border border-zinc-300 text-xs bg-white"
                  >
                    <option value="">Custom Uploaded Image</option>
                    <option value={STUDIO_MEDIA.mens}>Men&apos;s Studio Look</option>
                    <option value={STUDIO_MEDIA.womens}>Women&apos;s Studio Look</option>
                    <option value={STUDIO_MEDIA.sneakers}>Luxury Sneakers Studio</option>
                    <option value={STUDIO_MEDIA.formalShoes}>Formal & Boots Studio</option>
                    <option value={STUDIO_MEDIA.accessories}>Accessories Still Life</option>
                  </select>
                </div>
                <div className="md:col-span-2 flex justify-end">
                  <div className="h-16 w-14 border border-zinc-200 bg-zinc-100 overflow-hidden">
                    <ResilientImage
                      src={newImageUrl}
                      alt="Preview"
                      className="h-full w-full object-cover"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-5 py-2.5 border border-zinc-300 text-xs font-medium text-zinc-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingProduct}
                  className="px-6 py-2.5 bg-zinc-950 text-white text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  {creatingProduct ? 'Saving...' : 'Publish Product'}
                </button>
              </div>
            </form>
          )}

          {/* Product Inventory Table */}
          <div className="border border-zinc-200 bg-white overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50 text-zinc-500">
                  <th className="py-3 px-4 font-medium">Product</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium">Price (₹ INR)</th>
                  <th className="py-3 px-4 font-medium">Variant Stock</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {products.map((product) => (
                  <tr key={product.id} className={!product.isActive ? 'opacity-50' : ''}>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-10 shrink-0 bg-zinc-100 overflow-hidden border border-zinc-200">
                          <ResilientImage
                            src={product.imageUrl}
                            alt={product.name}
                            objectPosition={product.imagePosition || 'center'}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div>
                          <p className="font-semibold text-zinc-950">{product.name}</p>
                          <p className="text-[11px] text-zinc-500">
                            {product.color} · {product.isActive ? 'Active' : 'Archived'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-zinc-600 whitespace-nowrap">
                      {product.department} / {product.subcategory}
                    </td>
                    <td className="py-3 px-4">
                      <input
                        type="number"
                        min={5}
                        value={priceEdits[product.id] ?? ''}
                        onChange={(e) =>
                          setPriceEdits((prev) => ({
                            ...prev,
                            [product.id]: e.target.value,
                          }))
                        }
                        className="w-24 h-8 px-2 border border-zinc-300 text-xs tabular-nums focus:border-zinc-950 focus:outline-none"
                      />
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-2">
                        {product.variants.map((v) => (
                          <label
                            key={v.id}
                            className="inline-flex items-center gap-1 border border-zinc-200 px-1.5 py-0.5"
                          >
                            <span className="text-[10px] font-medium text-zinc-600">
                              {v.size}:
                            </span>
                            <input
                              type="number"
                              min={0}
                              value={stockEdits[v.id] ?? v.stockQuantity}
                              onChange={(e) =>
                                setStockEdits((prev) => ({
                                  ...prev,
                                  [v.id]: Number(e.target.value),
                                }))
                              }
                              className="w-11 text-[11px] text-center tabular-nums focus:outline-none"
                            />
                          </label>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={savingProductId === product.id}
                          onClick={() => handleSaveProductEdits(product)}
                          className="px-3 py-1.5 bg-zinc-950 text-white text-[11px] font-medium hover:bg-zinc-800 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Save className="h-3 w-3" />
                          {savingProductId === product.id ? 'Saving' : 'Save'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(product)}
                          aria-label={`Delete ${product.name}`}
                          className="p-1.5 border border-zinc-200 text-zinc-500 hover:text-red-700 hover:border-red-300 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: ORDERS MANAGEMENT */}
      {activeTab === 'orders' && (
        <div className="border border-zinc-200 bg-white overflow-x-auto">
          {orders.length === 0 ? (
            <p className="p-8 text-sm text-zinc-500">
              No customer orders have been placed yet.
            </p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50 text-zinc-500">
                  <th className="py-3 px-4 font-medium">Order</th>
                  <th className="py-3 px-4 font-medium">Customer</th>
                  <th className="py-3 px-4 font-medium">Items</th>
                  <th className="py-3 px-4 font-medium">Payment</th>
                  <th className="py-3 px-4 font-medium text-right">Total</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 tabular-nums">
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td className="py-3.5 px-4">
                      <span className="font-mono font-semibold text-zinc-950 block">
                        {order.orderNumber}
                      </span>
                      <span className="text-[11px] text-zinc-500">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-medium text-zinc-950 block">
                        {order.shippingName}
                      </span>
                      <span className="text-[11px] text-zinc-500">
                        {order.customerEmail} · {order.shippingCity}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-zinc-600">
                      {order.items.map((i) => `${i.productName} (${i.size}×${i.quantity})`).join(', ')}
                    </td>
                    <td className="py-3.5 px-4 text-zinc-600 whitespace-nowrap">
                      {order.paymentMethod}
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-zinc-950">
                      {formatPrice(order.totalCents)}
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        value={order.status}
                        onChange={(e) =>
                          handleUpdateOrderStatus(
                            order.id,
                            e.target.value as Order['status']
                          )
                        }
                        className="h-8 px-2 border border-zinc-300 bg-white text-xs focus:border-zinc-950 focus:outline-none cursor-pointer"
                      >
                        <option value="Confirmed">Confirmed</option>
                        <option value="Processing">Processing</option>
                        <option value="Shipped">Shipped</option>
                        <option value="Delivered">Delivered</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* TAB 4: CUSTOMERS */}
      {activeTab === 'customers' && (
        <div className="border border-zinc-200 bg-white overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50 text-zinc-500">
                <th className="py-3 px-4 font-medium">Member</th>
                <th className="py-3 px-4 font-medium">Role</th>
                <th className="py-3 px-4 font-medium">Joined</th>
                <th className="py-3 px-4 font-medium text-right">Orders</th>
                <th className="py-3 px-4 font-medium text-right">Lifetime Spend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 tabular-nums">
              {customers.map((c) => (
                <tr key={c.id}>
                  <td className="py-3.5 px-4">
                    <span className="font-semibold text-zinc-950 block">
                      {c.fullName || 'Member'}
                    </span>
                    <span className="text-[11px] text-zinc-500">{c.email}</span>
                  </td>
                  <td className="py-3.5 px-4 uppercase text-[11px] tracking-wider text-zinc-600">
                    {c.role}
                  </td>
                  <td className="py-3.5 px-4 text-zinc-600">
                    {new Date(c.createdAt).toLocaleDateString()}
                  </td>
                  <td className="py-3.5 px-4 text-right">{c.ordersCount}</td>
                  <td className="py-3.5 px-4 text-right font-semibold text-zinc-950">
                    {formatPrice(c.totalSpentCents)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 5: AI STYLIST PERFORMANCE */}
      {activeTab === 'ai' && analytics && (
        <div className="border border-zinc-200 bg-white overflow-x-auto">
          {analytics.recentAiSessions.length === 0 ? (
            <p className="p-8 text-sm text-zinc-500">
              No AI Personal Stylist sessions recorded yet. Try generating recommendations on the storefront to populate telemetry.
            </p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50 text-zinc-500">
                  <th className="py-3 px-4 font-medium">Customer Style Brief</th>
                  <th className="py-3 px-4 font-medium">Detected Aesthetic</th>
                  <th className="py-3 px-4 font-medium">Department</th>
                  <th className="py-3 px-4 font-medium text-right">Clicks</th>
                  <th className="py-3 px-4 font-medium text-right">Bag / Order Adds</th>
                  <th className="py-3 px-4 font-medium text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 tabular-nums">
                {analytics.recentAiSessions.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3.5 px-4 max-w-md">
                      <p className="text-zinc-900 line-clamp-2">{s.promptText}</p>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-zinc-950">
                      {s.aesthetic}
                    </td>
                    <td className="py-3.5 px-4 text-zinc-600">{s.department}</td>
                    <td className="py-3.5 px-4 text-right">{s.clicksCount}</td>
                    <td className="py-3.5 px-4 text-right font-semibold text-zinc-950">
                      {s.conversionsCount}
                    </td>
                    <td className="py-3.5 px-4 text-right text-zinc-500 whitespace-nowrap">
                      {new Date(s.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
