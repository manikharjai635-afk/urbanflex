import { useEffect, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Package,
  Smartphone,
  Truck,
  ShieldCheck,
  Search,
  Lock,
} from 'lucide-react';
import type { CartItem, Order, UserProfile } from '../types.ts';
import { apiFetch, formatPrice } from '../lib/api.ts';
import { ResilientImage } from './ResilientImage.tsx';

interface CheckoutOrdersViewProps {
  mode: 'checkout' | 'orders';
  user: UserProfile | null;
  idToken: string | null;
  cartItems: CartItem[];
  activeRecommendationId?: number;
  onRequireSignIn: () => Promise<UserProfile | null>;
  onOrderPlaced: (order: Order) => void;
  onSwitchMode: (mode: 'checkout' | 'orders') => void;
  onTrackOrder: (orderNumber: string) => void;
  onContinueShopping: () => void;
}

const ORDER_STAGES = ['Confirmed', 'Processing', 'Shipped', 'Delivered'] as const;

export function CheckoutOrdersView({
  mode,
  user,
  idToken,
  cartItems,
  activeRecommendationId,
  onRequireSignIn,
  onOrderPlaced,
  onSwitchMode,
  onTrackOrder,
  onContinueShopping,
}: CheckoutOrdersViewProps) {
  const [shippingName, setShippingName] = useState(user?.fullName || '');
  const [shippingPhone, setShippingPhone] = useState(user?.phone || '');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingCity, setShippingCity] = useState('');
  const [shippingPostalCode, setShippingPostalCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<
    'Card' | 'UPI / Instant Pay' | 'Cash on Delivery'
  >('Card');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  // Orders history & tracking
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [trackQuery, setTrackQuery] = useState('');
  const [trackedOrder, setTrackedOrder] = useState<Order | null>(null);
  const [trackError, setTrackError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setShippingName((prev) => prev || user.fullName || '');
      setShippingPhone((prev) => prev || user.phone || '');
    }
  }, [user]);

  useEffect(() => {
    if (mode === 'orders' && idToken) {
      setLoadingOrders(true);
      apiFetch<{ orders: Order[] }>('/api/orders', {}, idToken)
        .then((data) => setOrders(data.orders))
        .catch((err) => console.error('Failed to fetch orders:', err))
        .finally(() => setLoadingOrders(false));
    }
  }, [mode, idToken]);

  const subtotalCents = cartItems.reduce(
    (sum, item) => sum + item.product.priceCents * item.quantity,
    0
  );
  const shippingCents = subtotalCents === 0 || subtotalCents >= 800000 ? 0 : 24900;
  const totalCents = subtotalCents + shippingCents;

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError(null);

    if (!user || !idToken) {
      await onRequireSignIn();
      return;
    }

    if (cartItems.length === 0) {
      setCheckoutError('Your shopping bag is empty.');
      return;
    }

    setPlacingOrder(true);
    try {
      const data = await apiFetch<{ order: Order }>(
        '/api/orders',
        {
          method: 'POST',
          body: JSON.stringify({
            shippingName,
            shippingPhone,
            shippingAddress,
            shippingCity,
            shippingPostalCode,
            paymentMethod,
            ...(activeRecommendationId
              ? { recommendationId: activeRecommendationId }
              : {}),
          }),
        },
        idToken
      );
      setConfirmedOrder(data.order);
      setOrders((prev) => [data.order, ...prev]);
      onOrderPlaced(data.order);
    } catch (err: unknown) {
      setCheckoutError(
        err instanceof Error ? err.message : 'Unable to place order.'
      );
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleTrackLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackQuery.trim() || !idToken) return;
    setTrackError(null);
    setTrackedOrder(null);
    try {
      const data = await apiFetch<{ order: Order }>(
        `/api/orders/track/${encodeURIComponent(trackQuery.trim())}`,
        {},
        idToken
      );
      setTrackedOrder(data.order);
    } catch (err: unknown) {
      setTrackError(
        err instanceof Error ? err.message : 'Order not found.'
      );
    }
  };

  // Sign-in prompt if guest enters checkout or orders
  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <Lock className="h-9 w-9 text-zinc-400 mx-auto mb-4 stroke-[1.25]" />
        <h1 className="font-display text-3xl font-medium text-zinc-950 mb-3">
          {mode === 'checkout' ? 'Sign In to Complete Checkout' : 'Sign In to View Orders'}
        </h1>
        <p className="text-sm text-zinc-600 mb-8">
          Sign in with Google to securely link your bag, save shipping details, place orders, and track shipments in real time.
        </p>
        <button
          type="button"
          onClick={() => onRequireSignIn()}
          className="px-7 py-3.5 bg-zinc-950 text-white text-xs font-semibold tracking-wider uppercase hover:bg-zinc-800 transition-colors cursor-pointer"
        >
          Continue with Google
        </button>
      </div>
    );
  }

  // Order Confirmation Receipt Screen
  if (mode === 'checkout' && confirmedOrder) {
    return (
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-14">
        <div className="border border-zinc-200 bg-white p-8 sm:p-10">
          <div className="flex items-center gap-3 mb-4">
            <CheckCircle2 className="h-7 w-7 text-zinc-950" />
            <div>
              <p className="text-xs uppercase tracking-widest text-zinc-500">
                Order Confirmed — Preparing Shipment
              </p>
              <h1 className="font-display text-3xl font-medium text-zinc-950">
                Order #{confirmedOrder.orderNumber}
              </h1>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-5 border-y border-zinc-200 my-6 text-xs">
            <div>
              <span className="block text-zinc-500 mb-1">Tracking Code</span>
              <span className="font-mono font-medium text-zinc-950">
                {confirmedOrder.trackingCode || 'Generating'}
              </span>
            </div>
            <div>
              <span className="block text-zinc-500 mb-1">Payment</span>
              <span className="font-medium text-zinc-950">
                {confirmedOrder.paymentMethod} ({confirmedOrder.paymentStatus})
              </span>
            </div>
            <div>
              <span className="block text-zinc-500 mb-1">Total Amount</span>
              <span className="font-semibold tabular-nums text-zinc-950">
                {formatPrice(confirmedOrder.totalCents)}
              </span>
            </div>
          </div>

          <div className="space-y-3 mb-8">
            {confirmedOrder.items.map((item) => (
              <div key={item.id} className="flex items-center justify-between text-sm">
                <span>
                  {item.productName} · Size {item.size} × {item.quantity}
                </span>
                <span className="tabular-nums font-medium">
                  {formatPrice(item.unitPriceCents * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                const ordNum = confirmedOrder.orderNumber;
                setConfirmedOrder(null);
                onTrackOrder(ordNum);
              }}
              className="px-6 py-3 bg-zinc-950 text-white text-xs font-semibold tracking-wider uppercase hover:bg-zinc-800 cursor-pointer"
            >
              Track This Shipment
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmedOrder(null);
                onContinueShopping();
              }}
              className="px-6 py-3 border border-zinc-300 text-xs font-medium text-zinc-800 hover:border-zinc-950 cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 py-10 sm:py-14">
      {/* Mode Switcher */}
      <div className="flex items-center justify-between pb-6 border-b border-zinc-200 mb-10">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => onSwitchMode('checkout')}
            className={`text-sm font-medium pb-2 border-b-2 transition-colors cursor-pointer ${
              mode === 'checkout'
                ? 'border-zinc-950 text-zinc-950'
                : 'border-transparent text-zinc-500 hover:text-zinc-900'
            }`}
          >
            Express Checkout
          </button>
          <button
            type="button"
            onClick={() => onSwitchMode('orders')}
            className={`text-sm font-medium pb-2 border-b-2 transition-colors cursor-pointer ${
              mode === 'orders'
                ? 'border-zinc-950 text-zinc-950'
                : 'border-transparent text-zinc-500 hover:text-zinc-900'
            }`}
          >
            Orders & Tracking
          </button>
        </div>
      </div>

      {mode === 'checkout' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Shipping & Payment Form */}
          <form onSubmit={handleCheckoutSubmit} className="lg:col-span-7 space-y-8">
            <div>
              <h1 className="font-display text-3xl font-medium text-zinc-950 mb-1">
                Shipping Details
              </h1>
              <p className="text-xs text-zinc-500">
                Complimentary express delivery on orders above ₹8,000.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={shippingName}
                    onChange={(e) => setShippingName(e.target.value)}
                    placeholder="Alex Mercer"
                    className="w-full h-11 px-3.5 bg-white border border-zinc-300 text-sm focus:border-zinc-950 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={shippingPhone}
                    onChange={(e) => setShippingPhone(e.target.value)}
                    placeholder="+1 (555) 234-5678"
                    className="w-full h-11 px-3.5 bg-white border border-zinc-300 text-sm focus:border-zinc-950 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                    Street Address
                  </label>
                  <input
                    type="text"
                    required
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="420 Mercer Street, Apt 6B"
                    className="w-full h-11 px-3.5 bg-white border border-zinc-300 text-sm focus:border-zinc-950 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                    City
                  </label>
                  <input
                    type="text"
                    required
                    value={shippingCity}
                    onChange={(e) => setShippingCity(e.target.value)}
                    placeholder="New York"
                    className="w-full h-11 px-3.5 bg-white border border-zinc-300 text-sm focus:border-zinc-950 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                    Postal Code
                  </label>
                  <input
                    type="text"
                    required
                    value={shippingPostalCode}
                    onChange={(e) => setShippingPostalCode(e.target.value)}
                    placeholder="10013"
                    className="w-full h-11 px-3.5 bg-white border border-zinc-300 text-sm focus:border-zinc-950 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Payment Method */}
            <div className="pt-6 border-t border-zinc-200">
              <h2 className="font-display text-2xl font-medium text-zinc-950 mb-4">
                Payment &amp; Billing Method
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(['Card', 'UPI / Instant Pay', 'Cash on Delivery'] as const).map(
                  (method) => {
                    const isSelected = paymentMethod === method;
                    const isCod = method === 'Cash on Delivery';
                    const Icon = isCod
                      ? Banknote
                      : method === 'UPI / Instant Pay'
                        ? Smartphone
                        : CreditCard;
                    return (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setPaymentMethod(method)}
                        className={`p-4 border text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-zinc-950 bg-zinc-950 text-white'
                            : 'border-zinc-300 bg-white text-zinc-800 hover:border-zinc-950'
                        }`}
                      >
                        <Icon className="h-4 w-4 mb-2" />
                        <span className="block text-xs font-semibold">
                          {isCod ? 'COD (Cash on Delivery)' : method}
                        </span>
                        <span
                          className={`block text-[11px] mt-0.5 ${
                            isSelected ? 'text-zinc-300' : 'text-zinc-500'
                          }`}
                        >
                          {isCod
                            ? 'Pay cash or UPI on arrival'
                            : method === 'UPI / Instant Pay'
                              ? 'GPay, PhonePe & Paytm'
                              : 'Debit / Credit cards'}
                        </span>
                      </button>
                    );
                  }
                )}
              </div>

              {paymentMethod === 'Cash on Delivery' && (
                <div className="mt-3 p-3.5 border border-zinc-300 bg-zinc-50 flex items-start gap-2.5 text-xs text-zinc-700">
                  <Banknote className="h-4 w-4 shrink-0 text-zinc-950 mt-0.5" />
                  <span>
                    <strong className="font-semibold text-zinc-950">
                      Cash on Delivery (COD) selected:
                    </strong>{' '}
                    Pay {formatPrice(totalCents)} directly to the courier when your order arrives. No extra COD fee.
                  </span>
                </div>
              )}
            </div>

            {checkoutError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-4 py-3">
                {checkoutError}
              </p>
            )}

            <button
              type="submit"
              disabled={placingOrder || cartItems.length === 0}
              className="w-full py-4 bg-[#09090B] text-white text-xs font-semibold tracking-wider uppercase hover:bg-zinc-800 transition-colors disabled:opacity-40 cursor-pointer"
            >
              {placingOrder
                ? 'Confirming Order...'
                : paymentMethod === 'Cash on Delivery'
                  ? `Place COD Order · ${formatPrice(totalCents)}`
                  : `Complete Order · ${formatPrice(totalCents)}`}
            </button>
          </form>

          {/* Order Summary Sidebar */}
          <aside className="lg:col-span-5">
            <div className="border border-zinc-200 bg-white p-6 sm:p-8 sticky top-24">
              <h2 className="font-display text-2xl font-medium text-zinc-950 mb-5">
                Order Summary
              </h2>
              {cartItems.length === 0 ? (
                <p className="text-sm text-zinc-500 py-4">
                  Your bag is currently empty.
                </p>
              ) : (
                <div className="space-y-4 mb-6">
                  {cartItems.map((item) => (
                    <div key={item.id} className="flex gap-3.5">
                      <div className="h-16 w-14 shrink-0 bg-[#F4F4F5] overflow-hidden border border-zinc-200">
                        <ResilientImage
                          src={item.product.imageUrl}
                          alt={item.product.name}
                          objectPosition={item.product.imagePosition || 'center'}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-zinc-950 truncate">
                          {item.product.name}
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          Size {item.size} · Qty {item.quantity}
                        </p>
                      </div>
                      <span className="text-xs font-semibold tabular-nums text-zinc-950">
                        {formatPrice(item.product.priceCents * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="border-t border-zinc-200 pt-4 space-y-2.5 text-xs">
                <div className="flex justify-between text-zinc-600">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatPrice(subtotalCents)}</span>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>Express Delivery</span>
                  <span className="tabular-nums">
                    {shippingCents === 0 ? 'Complimentary' : formatPrice(shippingCents)}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-zinc-600">
                  <span>Payment Mode</span>
                  <span className="font-medium text-zinc-900">
                    {paymentMethod === 'Cash on Delivery'
                      ? 'COD (Cash on Delivery)'
                      : paymentMethod}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-semibold text-zinc-950 pt-3 border-t border-zinc-200">
                  <span>
                    {paymentMethod === 'Cash on Delivery'
                      ? 'Pay on Delivery (COD)'
                      : 'Total Due'}
                  </span>
                  <span className="tabular-nums">{formatPrice(totalCents)}</span>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-zinc-100 space-y-2 text-[11px] text-zinc-500">
                <p className="flex items-center gap-2">
                  <ShieldCheck className="h-3.5 w-3.5 text-zinc-800" />
                  Stock is reserved and decremented upon confirmation.
                </p>
                <p className="flex items-center gap-2">
                  <Truck className="h-3.5 w-3.5 text-zinc-800" />
                  Live order tracking generated immediately after checkout.
                </p>
              </div>
            </div>
          </aside>
        </div>
      ) : (
        /* Orders & Tracking View */
        <div className="space-y-10">
          {/* Quick Order Lookup */}
          <form
            onSubmit={handleTrackLookup}
            className="flex flex-col sm:flex-row gap-3 max-w-xl"
          >
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={trackQuery}
                onChange={(e) => setTrackQuery(e.target.value)}
                placeholder="Track by Order Number (e.g. UF-2026-4821)"
                className="w-full h-11 pl-10 pr-4 bg-white border border-zinc-300 text-xs focus:border-zinc-950 focus:outline-none font-mono"
              />
            </div>
            <button
              type="submit"
              className="h-11 px-6 bg-zinc-950 text-white text-xs font-semibold uppercase tracking-wider hover:bg-zinc-800 cursor-pointer"
            >
              Track Order
            </button>
          </form>

          {trackError && (
            <p className="text-xs text-red-700">{trackError}</p>
          )}

          {trackedOrder && (
            <div className="border border-zinc-950 bg-white p-6">
              <p className="text-xs uppercase tracking-wider text-zinc-500 mb-1">
                Live Tracking Result
              </p>
              <h3 className="font-mono text-base font-semibold text-zinc-950">
                {trackedOrder.orderNumber} — {trackedOrder.status}
              </h3>
              <p className="text-xs text-zinc-600 mt-1">
                Tracking Code: <span className="font-mono">{trackedOrder.trackingCode}</span> · Destination: {trackedOrder.shippingCity}
              </p>
            </div>
          )}

          {loadingOrders ? (
            <p className="text-sm text-zinc-500">Loading your order history...</p>
          ) : orders.length === 0 ? (
            <div className="border border-zinc-200 bg-white py-16 px-6 text-center">
              <Package className="h-10 w-10 text-zinc-300 mx-auto mb-3 stroke-[1.25]" />
              <h2 className="font-display text-2xl text-zinc-950 mb-2">
                No orders placed yet
              </h2>
              <p className="text-xs text-zinc-500 mb-6">
                Once you complete a purchase, your order receipts and shipment milestones will appear here.
              </p>
              <button
                type="button"
                onClick={onContinueShopping}
                className="px-6 py-2.5 bg-zinc-950 text-white text-xs font-semibold uppercase tracking-wider cursor-pointer"
              >
                Explore Collection
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {orders.map((order) => {
                const stageIndex = ORDER_STAGES.indexOf(
                  order.status as (typeof ORDER_STAGES)[number]
                );
                return (
                  <article
                    key={order.id}
                    className="border border-zinc-200 bg-white p-6 sm:p-8"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-zinc-100">
                      <div>
                        <p className="font-mono text-sm font-semibold text-zinc-950">
                          {order.orderNumber}
                        </p>
                        <p className="text-xs text-zinc-500 mt-0.5">
                          Placed {new Date(order.createdAt).toLocaleDateString()} ·{' '}
                          {order.paymentMethod} ({order.paymentStatus}) · Tracking{' '}
                          <span className="font-mono">{order.trackingCode || 'Pending'}</span>
                        </p>
                      </div>
                      <div className="text-right space-y-1">
                        <span className="block text-xs font-semibold text-zinc-950 uppercase tracking-wider">
                          {order.status}
                        </span>
                        <span className="block text-sm font-semibold tabular-nums text-zinc-950">
                          {formatPrice(order.totalCents)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onTrackOrder(order.orderNumber)}
                          className="text-[11px] font-medium text-zinc-700 hover:text-zinc-950 underline underline-offset-4 cursor-pointer"
                        >
                          Live Tracking
                        </button>
                      </div>
                    </div>

                    {/* 4-Step Tracking Bar */}
                    {order.status !== 'Cancelled' && (
                      <div className="grid grid-cols-4 gap-2 py-5 border-b border-zinc-100">
                        {ORDER_STAGES.map((stage, idx) => {
                          const completed = idx <= Math.max(0, stageIndex);
                          return (
                            <div key={stage}>
                              <div
                                className={`h-1 mb-2 ${
                                  completed ? 'bg-zinc-950' : 'bg-zinc-200'
                                }`}
                              />
                              <span
                                className={`text-[11px] font-medium ${
                                  completed ? 'text-zinc-950' : 'text-zinc-400'
                                }`}
                              >
                                {stage}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Order Items */}
                    <div className="pt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {order.items.map((item) => (
                        <div key={item.id} className="flex items-center gap-3">
                          <div className="h-14 w-12 shrink-0 bg-[#F4F4F5] overflow-hidden border border-zinc-200">
                            <ResilientImage
                              src={item.productImage}
                              alt={item.productName}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-zinc-950 truncate">
                              {item.productName}
                            </p>
                            <p className="text-[11px] text-zinc-500 tabular-nums">
                              Size {item.size} × {item.quantity} ·{' '}
                              {formatPrice(item.unitPriceCents)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
