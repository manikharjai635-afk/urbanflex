import { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { AppView } from './Navbar.tsx';

interface FooterProps {
  onNavigate: (view: AppView, department?: string) => void;
  isAdmin: boolean;
}

export function Footer({ onNavigate, isAdmin }: FooterProps) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus('submitting');
    try {
      const res = await apiFetch<{ message: string }>('/api/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      setStatus('success');
      setMessage(res.message);
      setEmail('');
    } catch (err: unknown) {
      setStatus('error');
      setMessage(err instanceof Error ? err.message : 'Unable to subscribe.');
    }
  };

  return (
    <footer className="bg-[#09090B] text-zinc-300 border-t border-zinc-800">
      {/* Newsletter Band */}
      <div className="border-b border-zinc-800">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6">
            <p className="text-xs tracking-[0.2em] uppercase text-zinc-400 mb-2">
              Private Releases
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-medium text-white">
              Join the URBANFLEX Dispatch
            </h2>
            <p className="text-sm text-zinc-400 mt-2 max-w-lg">
              Receive early access to seasonal monochrome drops, private tailoring capsules, and styling notes.
            </p>
          </div>

          <div className="lg:col-span-6">
            <form
              onSubmit={handleSubscribe}
              className="flex flex-col sm:flex-row gap-3 max-w-xl lg:ml-auto"
            >
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email address"
                className="flex-1 h-12 px-4 bg-black border border-zinc-700 text-sm text-white placeholder:text-zinc-500 focus:border-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={status === 'submitting'}
                className="h-12 px-6 bg-white text-black text-xs font-semibold uppercase tracking-wider hover:bg-zinc-200 transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {status === 'success' ? (
                  <>
                    <Check className="h-4 w-4" />
                    Subscribed
                  </>
                ) : (
                  <>
                    Subscribe
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
            {message && (
              <p className="text-xs text-zinc-400 mt-2.5 lg:text-right">{message}</p>
            )}
          </div>
        </div>
      </div>

      {/* Links Columns */}
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 py-14 grid grid-cols-2 md:grid-cols-4 gap-10">
        <div className="col-span-2 md:col-span-1">
          <span className="font-display text-2xl font-semibold tracking-[0.2em] text-white block mb-4">
            URBANFLEX
          </span>
          <p className="text-xs text-zinc-400 leading-relaxed max-w-xs">
            Architectural monochrome apparel, Italian leather footwear, and intelligent AI personal styling tailored to modern living.
          </p>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">
            Collections
          </h3>
          <ul className="space-y-2.5 text-xs text-zinc-400">
            <li>
              <button
                type="button"
                onClick={() => onNavigate('catalog', 'MEN')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Men&apos;s Collection
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('catalog', 'WOMEN')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Women&apos;s Collection
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('catalog', 'ACCESSORIES')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Luxury Accessories
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('catalog', 'ALL')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Complete Catalogue
              </button>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">
            Styling & Account
          </h3>
          <ul className="space-y-2.5 text-xs text-zinc-400">
            <li>
              <button
                type="button"
                onClick={() => onNavigate('stylist')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                AI Personal Stylist
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('wishlist')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Saved Wishlist
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('track')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Order Tracking
              </button>
            </li>
            {isAdmin && (
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="text-zinc-200 hover:text-white transition-colors cursor-pointer"
                >
                  Admin Dashboard
                </button>
              </li>
            )}
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">
            Client Services
          </h3>
          <ul className="space-y-2.5 text-xs text-zinc-400">
            <li>Complimentary Express Shipping (₹15,000+)</li>
            <li>Cash on Delivery & Instant Pay</li>
            <li>30-Day Tailored Exchanges</li>
            <li>concierge@urbanflex.store</li>
          </ul>
        </div>
      </div>

      {/* Bottom Legal Bar */}
      <div className="border-t border-zinc-900">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-zinc-500">
          <p>© {new Date().getFullYear()} URBANFLEX Atelier. All rights reserved.</p>
          <p>Monochrome Luxury · Crafted for Modern Presence</p>
        </div>
      </div>
    </footer>
  );
}
