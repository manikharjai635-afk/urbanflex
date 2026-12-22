import { useCallback, useEffect, useState } from 'react';
import {
  Search,
  Package,
  Truck,
  CheckCircle2,
  MapPin,
  Clock,
  ArrowRight,
  AlertCircle,
  Lock,
  XCircle,
} from 'lucide-react';
import type { Order, TrackedOrderResponse, UserProfile } from '../types.ts';
import { apiFetch, formatPrice } from '../lib/api.ts';
import { ResilientImage } from './ResilientImage.tsx';

interface OrderTrackingViewProps {
  initialOrderNumber?: string;
  user: UserProfile | null;
  idToken: string | null;
  onSignIn: () => void;
  onBrowseCatalog: () => void;
}

const SHIPMENT_STAGES = [
  { key: 'Confirmed', label: 'Order Confirmed' },
  { key: 'Processing', label: 'Quality Check' },
  { key: 'Shipped', label: 'In Transit' },
  { key: 'Delivered', label: 'Delivered' },
] as const;

export function OrderTrackingView({
  initialOrderNumber = '',
  user,
  idToken,
  onSignIn,
  onBrowseCatalog,
}: OrderTrackingViewProps) {
  const [orderInput, setOrderInput] = useState(initialOrderNumber);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tracked, setTracked] = useState<TrackedOrderResponse | null>(null);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [loadingRecent, setLoadingRecent] = useState(false);

  const performLookup = useCallback(
    async (rawId: string) => {
      const cleaned = rawId.trim().replace(/^#/, '');
      if (!cleaned) {
        setError('Please enter your Order ID or Tracking Code.');
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch<TrackedOrderResponse>(
          `/api/orders/track/${encodeURIComponent(cleaned)}`,
          {},
          idToken
        );
        setTracked(res);
      } catch (err: unknown) {
        setTracked(null);
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to find a shipment with that Order ID.'
        );
      } finally {
        setLoading(false);
      }
    },
    [idToken]
  );

  useEffect(() => {
    if (initialOrderNumber) {
      setOrderInput(initialOrderNumber);
      performLookup(initialOrderNumber);
    }
  }, [initialOrderNumber, performLookup]);

  useEffect(() => {
    if (!idToken || !user) {
      setRecentOrders([]);
      return;
    }
    setLoadingRecent(true);
    apiFetch<{ orders: Order[] }>('/api/orders', {}, idToken)
      .then((res) => setRecentOrders(res.orders))
      .catch((err) => console.error('Failed to fetch recent orders:', err))
      .finally(() => setLoadingRecent(false));
  }, [idToken, user]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performLookup(orderInput);
  };

  const activeStageIndex = tracked
    ? SHIPMENT_STAGES.findIndex((s) => s.key === tracked.order.status)
    : -1;

  return (
    <div className="min-h-[80vh]">
      {/* Architectural Header & Order ID Lookup Band */}
      <section className="bg-[#09090B] text-white border-b border-zinc-800">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 py-14 sm:py-20">
          <div className="max-w-2xl">
            <p className="text-xs tracking-[0.22em] uppercase text-zinc-400 mb-3">
              URBANFLEX Logistics
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-medium text-white leading-tight [text-wrap:balance]">
              Track Your Shipment
            </h1>
            <p className="mt-3 text-sm text-zinc-300 leading-relaxed">
              Enter your Order ID (for example, <span className="font-mono text-white">UF-2026-4821</span>) or express tracking number to view real-time dispatch and delivery milestones.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="mt-8 flex flex-col sm:flex-row gap-3 max-w-2xl"
          >
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={orderInput}
                onChange={(e) => setOrderInput(e.target.value)}
                placeholder="Enter Order ID (e.g. UF-2026-4821) or Tracking Code"
                aria-label="Order ID or tracking code"
                className="w-full h-13 pl-11 pr-4 bg-black border border-zinc-700 text-sm text-white placeholder:text-zinc-500 font-mono focus:border-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="h-13 px-7 bg-white text-zinc-950 text-xs font-semibold uppercase tracking-wider hover:bg-zinc-200 transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Locating...' : 'Track Shipment'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {error && (
            <div className="mt-5 max-w-2xl flex items-start gap-2.5 border border-red-900/80 bg-red-950/40 px-4 py-3 text-xs text-red-200">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Signed-in Member Quick Select for Recent Orders */}
          {user && recentOrders.length > 0 && (
            <div className="mt-8 pt-6 border-t border-zinc-800/80">
              <p className="text-xs uppercase tracking-wider text-zinc-400 mb-3">
                Your Recent Orders — Select to Track
              </p>
              <div className="flex flex-wrap gap-2.5">
                {recentOrders.slice(0, 6).map((ord) => {
                  const isSelected = tracked?.order.orderNumber === ord.orderNumber;
                  return (
                    <button
                      key={ord.id}
                      type="button"
                      onClick={() => {
                        setOrderInput(ord.orderNumber);
                        performLookup(ord.orderNumber);
                      }}
                      className={`px-4 py-2 text-xs font-mono border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isSelected
                          ? 'bg-white text-black border-white font-semibold'
                          : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-500 hover:text-white'
                      }`}
                    >
                      {ord.orderNumber} · {ord.status}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Results Area */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 py-12 sm:py-16">
        {tracked ? (
          <div className="space-y-8">
            {/* Top Shipment Summary Card */}
            <div className="border border-zinc-200 bg-white p-6 sm:p-8 lg:p-10">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6 pb-8 border-b border-zinc-200">
                <div>
                  <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-zinc-500 mb-2">
                    <span>Order</span>
                    <span className="font-mono font-semibold text-zinc-950">
                      {tracked.order.orderNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{tracked.carrier}</span>
                  </div>
                  <h2 className="font-display text-3xl sm:text-4xl font-medium text-zinc-950 flex items-center gap-3">
                    {tracked.order.status === 'Cancelled' ? (
                      <XCircle className="h-7 w-7 text-zinc-700 shrink-0" />
                    ) : tracked.order.status === 'Delivered' ? (
                      <CheckCircle2 className="h-7 w-7 text-zinc-950 shrink-0" />
                    ) : (
                      <Truck className="h-7 w-7 text-zinc-950 shrink-0" />
                    )}
                    {tracked.order.status === 'Confirmed'
                      ? 'Order Confirmed — Preparing Shipment'
                      : tracked.order.status === 'Processing'
                        ? 'Quality Inspection & Packaging'
                        : tracked.order.status === 'Shipped'
                          ? 'In Transit to Destination'
                          : tracked.order.status === 'Delivered'
                            ? 'Shipment Delivered'
                            : 'Order Cancelled'}
                  </h2>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-6 text-xs lg:text-right">
                  <div>
                    <span className="block text-zinc-500 mb-1">Tracking Code</span>
                    <span className="font-mono font-semibold text-zinc-950">
                      {tracked.order.trackingCode || 'Assigned Soon'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-zinc-500 mb-1">Destination</span>
                    <span className="font-semibold text-zinc-950">
                      {tracked.order.shippingCity}
                    </span>
                  </div>
                  <div>
                    <span className="block text-zinc-500 mb-1">
                      {tracked.order.status === 'Delivered'
                        ? 'Delivered'
                        : 'Estimated Delivery'}
                    </span>
                    <span className="font-semibold text-zinc-950 tabular-nums">
                      {tracked.order.status === 'Cancelled'
                        ? 'N/A'
                        : new Date(tracked.estimatedDelivery).toLocaleDateString(
                            'en-IN',
                            { day: 'numeric', month: 'short', year: 'numeric' }
                          )}
                    </span>
                  </div>
                </div>
              </div>

              {/* 4-Stage Horizontal Progress Stepper */}
              {tracked.order.status !== 'Cancelled' && (
                <div className="py-8 border-b border-zinc-200">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    {SHIPMENT_STAGES.map((stage, idx) => {
                      const completed = idx <= Math.max(0, activeStageIndex);
                      const isCurrent = idx === Math.max(0, activeStageIndex);
                      return (
                        <div key={stage.key} className="space-y-2.5">
                          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                            <span>0{idx + 1}</span>
                            {isCurrent && (
                              <span className="text-zinc-950 font-sans font-semibold uppercase tracking-wider">
                                Current
                              </span>
                            )}
                          </div>
                          <div
                            className={`h-1.5 transition-colors ${
                              completed ? 'bg-zinc-950' : 'bg-zinc-200'
                            }`}
                          />
                          <p
                            className={`text-xs font-medium ${
                              completed ? 'text-zinc-950' : 'text-zinc-400'
                            }`}
                          >
                            {stage.label}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Split: Milestone Timeline + Shipment Contents */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-8">
                {/* Left: Detailed Milestone Feed */}
                <div className="lg:col-span-6">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-900 mb-5">
                    Shipment Activity Log
                  </h3>
                  <div className="space-y-6">
                    {tracked.timeline.map((event, idx) => (
                      <div
                        key={`${event.stage}-${idx}`}
                        className={`flex gap-4 pb-6 border-b border-zinc-100 last:border-b-0 last:pb-0 ${
                          event.completed ? 'opacity-100' : 'opacity-45'
                        }`}
                      >
                        <div className="pt-0.5 shrink-0">
                          {event.completed ? (
                            <CheckCircle2 className="h-4 w-4 text-zinc-950" />
                          ) : (
                            <Clock className="h-4 w-4 text-zinc-400" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <h4 className="text-sm font-semibold text-zinc-950">
                              {event.title}
                            </h4>
                            <span className="text-[11px] font-mono text-zinc-500">
                              {event.timestamp
                                ? new Date(event.timestamp).toLocaleDateString(
                                    'en-IN',
                                    {
                                      day: 'numeric',
                                      month: 'short',
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    }
                                  )
                                : 'Pending'}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-600 mt-1 leading-relaxed">
                            {event.description}
                          </p>
                          <p className="text-[11px] text-zinc-500 mt-1.5 flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {event.location}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right: Shipment Contents & Delivery Details */}
                <div className="lg:col-span-6 space-y-6">
                  <div className="border border-zinc-200 bg-[#FAFAFA] p-6">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-900 mb-4">
                      Items in This Shipment ({tracked.order.items.reduce((s, i) => s + i.quantity, 0)})
                    </h3>
                    <div className="space-y-4">
                      {tracked.order.items.map((item) => (
                        <div key={item.id} className="flex items-center gap-3.5">
                          <div className="h-16 w-14 shrink-0 bg-white border border-zinc-200 overflow-hidden">
                            <ResilientImage
                              src={item.productImage}
                              alt={item.productName}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold text-zinc-950 truncate">
                              {item.productName}
                            </p>
                            <p className="text-[11px] text-zinc-500">
                              Size {item.size} · {item.color} · Qty {item.quantity}
                            </p>
                          </div>
                          <span className="text-xs font-semibold tabular-nums text-zinc-950">
                            {formatPrice(item.unitPriceCents * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-5 pt-4 border-t border-zinc-200 space-y-1.5 text-xs">
                      <div className="flex justify-between text-zinc-600">
                        <span>Payment</span>
                        <span>
                          {tracked.order.paymentMethod} ({tracked.order.paymentStatus})
                        </span>
                      </div>
                      <div className="flex justify-between text-zinc-600">
                        <span>Express Shipping</span>
                        <span className="tabular-nums">
                          {tracked.order.shippingCents === 0
                            ? 'Complimentary'
                            : formatPrice(tracked.order.shippingCents)}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm font-semibold text-zinc-950 pt-2 border-t border-zinc-200">
                        <span>Order Total</span>
                        <span className="tabular-nums">
                          {formatPrice(tracked.order.totalCents)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Delivery Destination / Privacy Guard */}
                  <div className="border border-zinc-200 bg-white p-6">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-900 mb-3">
                      Delivery Details
                    </h3>
                    {tracked.isOwnerView ? (
                      <div className="text-xs text-zinc-600 space-y-1">
                        <p className="font-semibold text-zinc-950">
                          {tracked.order.shippingName}
                        </p>
                        <p>{tracked.order.shippingAddress}</p>
                        <p>
                          {tracked.order.shippingCity} — {tracked.order.shippingPostalCode}
                        </p>
                        <p className="pt-1 text-zinc-500">
                          Phone: {tracked.order.shippingPhone}
                        </p>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-zinc-600">
                        <div>
                          <p className="font-medium text-zinc-950">
                            Destination City: {tracked.order.shippingCity}
                          </p>
                          <p className="text-zinc-500 mt-0.5 flex items-center gap-1.5">
                            <Lock className="h-3 w-3" />
                            Street address and phone are hidden for privacy.
                          </p>
                        </div>
                        {!user && (
                          <button
                            type="button"
                            onClick={onSignIn}
                            className="px-4 py-2 border border-zinc-950 text-zinc-950 text-xs font-medium hover:bg-zinc-950 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Sign In to View Full Address
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Empty / Initial Guidance State */
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="border border-zinc-200 bg-white p-7">
              <Package className="h-5 w-5 text-zinc-950 mb-3 stroke-[1.5]" />
              <h3 className="text-sm font-semibold text-zinc-950 mb-1.5">
                Where to find your Order ID
              </h3>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Your unique Order ID (format <span className="font-mono text-zinc-900">UF-2026-XXXX</span>) is displayed immediately after checkout and saved in your Orders history.
              </p>
            </div>

            <div className="border border-zinc-200 bg-white p-7">
              <Truck className="h-5 w-5 text-zinc-950 mb-3 stroke-[1.5]" />
              <h3 className="text-sm font-semibold text-zinc-950 mb-1.5">
                Real-Time Dispatch Updates
              </h3>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Every stage from Atelier quality inspection to courier handover updates automatically as our fulfillment team processes your parcel.
              </p>
            </div>

            <div className="border border-zinc-200 bg-white p-7 flex flex-col justify-between">
              <div>
                <CheckCircle2 className="h-5 w-5 text-zinc-950 mb-3 stroke-[1.5]" />
                <h3 className="text-sm font-semibold text-zinc-950 mb-1.5">
                  {user
                    ? loadingRecent
                      ? 'Checking your account...'
                      : recentOrders.length === 0
                        ? 'No orders placed yet'
                        : 'Select an order above'
                    : 'View all orders at once'}
                </h3>
                <p className="text-xs text-zinc-600 leading-relaxed mb-4">
                  {user
                    ? recentOrders.length === 0
                      ? 'Place your first order to receive an instant Order ID and live shipment tracking.'
                      : 'Click any of your recent Order IDs in the dark banner above to inspect its live progress.'
                    : 'Sign in with Google to view your complete order history and unlock full shipping address details.'}
                </p>
              </div>
              {!user ? (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="self-start px-5 py-2.5 bg-zinc-950 text-white text-xs font-semibold uppercase tracking-wider hover:bg-zinc-800 cursor-pointer"
                >
                  Sign In with Google
                </button>
              ) : recentOrders.length === 0 ? (
                <button
                  type="button"
                  onClick={onBrowseCatalog}
                  className="self-start px-5 py-2.5 bg-zinc-950 text-white text-xs font-semibold uppercase tracking-wider hover:bg-zinc-800 cursor-pointer"
                >
                  Shop Collection
                </button>
              ) : null}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
