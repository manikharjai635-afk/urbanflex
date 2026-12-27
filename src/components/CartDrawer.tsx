import { X, Minus, Plus, Trash2, ArrowRight, ShoppingBag } from 'lucide-react';
import type { CartItem } from '../types.ts';
import { formatPrice } from '../lib/api.ts';
import { ResilientImage } from './ResilientImage.tsx';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQuantity: (itemId: number | string, quantity: number) => void;
  onRemoveItem: (itemId: number | string) => void;
  onCheckout: () => void;
}

export function CartDrawer({
  open,
  onClose,
  items,
  onUpdateQuantity,
  onRemoveItem,
  onCheckout,
}: CartDrawerProps) {
  if (!open) return null;

  const subtotalCents = items.reduce(
    (sum, item) => sum + item.product.priceCents * item.quantity,
    0
  );
  const freeShippingThreshold = 800000;
  const remainingForFreeShipping = Math.max(0, freeShippingThreshold - subtotalCents);
  const shippingCents = subtotalCents === 0 || subtotalCents >= freeShippingThreshold ? 0 : 24900;
  const totalCents = subtotalCents + shippingCents;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
        onClick={onClose}
      />

      {/* Slide-over Panel */}
      <aside
        aria-label="Shopping bag"
        className="relative z-10 w-full max-w-md bg-white h-full flex flex-col shadow-2xl border-l border-zinc-200"
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-zinc-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#09090B]">
              Shopping Bag
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
              {items.reduce((sum, i) => sum + i.quantity, 0)} items selected
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="h-10 w-10 flex items-center justify-center text-zinc-500 hover:text-zinc-950 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Complimentary Shipping Progress */}
        {items.length > 0 && (
          <div className="px-6 py-3 bg-[#F4F4F5] border-b border-zinc-200 text-xs text-zinc-700">
            {remainingForFreeShipping === 0 ? (
              <span>You unlocked complimentary express shipping.</span>
            ) : (
              <span>
                Add{' '}
                <strong className="font-semibold tabular-nums text-zinc-950">
                  {formatPrice(remainingForFreeShipping)}
                </strong>{' '}
                more for complimentary express shipping.
              </span>
            )}
          </div>
        )}

        {/* Item List */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="h-10 w-10 text-zinc-300 stroke-[1.25] mb-4" />
              <p className="font-display text-xl text-zinc-900 mb-1">
                Your bag is empty
              </p>
              <p className="text-xs text-zinc-500 max-w-xs mb-6">
                Explore the collection or let our AI Personal Stylist curate pieces tailored to your lifestyle.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 bg-zinc-950 text-white text-xs font-medium hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                Continue Shopping
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="flex gap-4 pb-5 border-b border-zinc-100 last:border-b-0"
              >
                <div className="h-24 w-20 shrink-0 bg-[#F4F4F5] overflow-hidden border border-zinc-200/70">
                  <ResilientImage
                    src={item.product.imageUrl}
                    alt={item.product.name}
                    objectPosition={item.product.imagePosition || 'center'}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-zinc-950 leading-snug truncate">
                        {item.product.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        aria-label={`Remove ${item.product.name}`}
                        className="text-zinc-400 hover:text-zinc-950 p-1 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      Size {item.size} · {item.color}
                    </p>
                  </div>

                  <div className="flex items-center justify-between mt-3">
                    <div className="flex items-center border border-zinc-200">
                      <button
                        type="button"
                        onClick={() =>
                          item.quantity > 1
                            ? onUpdateQuantity(item.id, item.quantity - 1)
                            : onRemoveItem(item.id)
                        }
                        aria-label="Decrease quantity"
                        className="h-7 w-7 flex items-center justify-center text-zinc-600 hover:text-black cursor-pointer"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-7 text-center text-xs font-medium tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateQuantity(item.id, Math.min(20, item.quantity + 1))
                        }
                        aria-label="Increase quantity"
                        className="h-7 w-7 flex items-center justify-center text-zinc-600 hover:text-black cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>

                    <span className="text-sm font-semibold tabular-nums text-zinc-950">
                      {formatPrice(item.product.priceCents * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer Totals */}
        {items.length > 0 && (
          <div className="border-t border-zinc-200 px-6 py-5 bg-[#FAFAFA] space-y-3">
            <div className="flex justify-between text-xs text-zinc-600">
              <span>Subtotal</span>
              <span className="tabular-nums font-medium text-zinc-900">
                {formatPrice(subtotalCents)}
              </span>
            </div>
            <div className="flex justify-between text-xs text-zinc-600">
              <span>Express Shipping</span>
              <span className="tabular-nums font-medium text-zinc-900">
                {shippingCents === 0 ? 'Complimentary' : formatPrice(shippingCents)}
              </span>
            </div>
            <div className="flex justify-between text-sm font-semibold text-zinc-950 pt-2 border-t border-zinc-200">
              <span>Total</span>
              <span className="tabular-nums">{formatPrice(totalCents)}</span>
            </div>

            <button
              type="button"
              onClick={onCheckout}
              className="w-full mt-2 py-3.5 bg-[#09090B] text-white text-xs font-semibold tracking-wider uppercase hover:bg-zinc-800 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              Proceed to Checkout
              <ArrowRight className="h-4 w-4" />
            </button>
            <p className="text-[11px] text-center text-zinc-500">
              Card, UPI &amp; Cash on Delivery (COD) available at billing.
            </p>
          </div>
        )}
      </aside>
    </div>
  );
}
