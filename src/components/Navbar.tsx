import { useState } from 'react';
import {
  Search,
  Heart,
  ShoppingBag,
  User,
  Menu,
  X,
  Shield,
  Package,
  LogOut,
} from 'lucide-react';
import type { UserProfile } from '../types.ts';

export type AppView =
  | 'home'
  | 'catalog'
  | 'product'
  | 'stylist'
  | 'wishlist'
  | 'checkout'
  | 'orders'
  | 'track'
  | 'admin';

interface NavbarProps {
  currentView: AppView;
  onNavigate: (view: AppView, department?: string) => void;
  cartCount: number;
  wishlistCount: number;
  onOpenCart: () => void;
  onOpenSearch: () => void;
  user: UserProfile | null;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function Navbar({
  currentView,
  onNavigate,
  cartCount,
  wishlistCount,
  onOpenCart,
  onOpenSearch,
  user,
  onSignIn,
  onSignOut,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const navItems: Array<{ label: string; view: AppView; dept?: string }> = [
    { label: 'Men', view: 'catalog', dept: 'MEN' },
    { label: 'Women', view: 'catalog', dept: 'WOMEN' },
    { label: 'Shoes', view: 'catalog', dept: 'SHOES' },
    { label: 'AI Stylist', view: 'stylist' },
    { label: 'Track Order', view: 'track' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-zinc-200">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onNavigate('home');
          }}
          className="font-display text-2xl sm:text-[26px] font-semibold tracking-[0.2em] text-[#09090B] whitespace-nowrap shrink-0 cursor-pointer"
        >
          URBANFLEX
        </button>

        {/* Zone 2: 5 Concise Single-Line Navigation Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-8 text-sm font-medium text-zinc-600"
        >
          {navItems.map((item) => {
            const isActive =
              (item.view === 'stylist' && currentView === 'stylist') ||
              (item.view === 'track' && currentView === 'track');
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => onNavigate(item.view, item.dept)}
                className={`py-1 transition-colors hover:text-[#09090B] hover:underline underline-offset-8 decoration-zinc-900 whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive ? 'text-[#09090B] underline' : ''
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Utility Icons + Primary Bag Action */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {user?.role === 'admin' && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className={`hidden md:inline-flex items-center gap-1.5 h-9 px-3 border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                currentView === 'admin'
                  ? 'border-zinc-950 bg-zinc-950 text-white'
                  : 'border-zinc-300 bg-white text-zinc-900 hover:border-zinc-950'
              }`}
            >
              <Shield className="h-3.5 w-3.5" />
              Admin
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Search catalog"
            className="h-10 w-10 flex items-center justify-center text-zinc-700 hover:text-[#09090B] transition-colors cursor-pointer"
          >
            <Search className="h-[18px] w-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('wishlist')}
            aria-label="Wishlist"
            className="relative h-10 w-10 flex items-center justify-center text-zinc-700 hover:text-[#09090B] transition-colors cursor-pointer"
          >
            <Heart className="h-[18px] w-[18px]" />
            {wishlistCount > 0 && (
              <span className="absolute top-1.5 right-1 text-[10px] font-semibold tabular-nums text-zinc-950">
                {wishlistCount}
              </span>
            )}
          </button>

          {/* Account Dropdown */}
          <div className="relative">
            {user ? (
              <button
                type="button"
                onClick={() => setAccountMenuOpen((o) => !o)}
                aria-label="Account menu"
                className="h-10 px-2.5 flex items-center gap-2 text-xs font-medium text-zinc-700 hover:text-[#09090B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <User className="h-[18px] w-[18px]" />
                <span className="hidden sm:inline max-w-[96px] truncate">
                  {user.fullName || user.email.split('@')[0]}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="h-10 px-3 flex items-center gap-1.5 text-xs font-medium text-zinc-700 hover:text-[#09090B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <User className="h-[18px] w-[18px]" />
                <span className="hidden sm:inline">Sign In</span>
              </button>
            )}

            {accountMenuOpen && user && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setAccountMenuOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-56 bg-white border border-zinc-200 shadow-xl z-50 py-1.5">
                  <div className="px-4 py-2.5 border-b border-zinc-100">
                    <p className="text-xs font-semibold text-zinc-950 truncate">
                      {user.fullName || 'Member'}
                    </p>
                    <p className="text-[11px] text-zinc-500 truncate">{user.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      onNavigate('orders');
                    }}
                    className="w-full px-4 py-2.5 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-50 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Package className="h-3.5 w-3.5" />
                    Orders & Tracking
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      onNavigate('wishlist');
                    }}
                    className="w-full px-4 py-2.5 text-left text-xs font-medium text-zinc-700 hover:bg-zinc-50 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Heart className="h-3.5 w-3.5" />
                    Saved Wishlist
                  </button>
                  {user.role === 'admin' && (
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onNavigate('admin');
                      }}
                      className="w-full px-4 py-2.5 text-left text-xs font-semibold text-zinc-950 hover:bg-zinc-50 flex items-center gap-2.5 border-t border-zinc-100 cursor-pointer"
                    >
                      <Shield className="h-3.5 w-3.5" />
                      Admin Dashboard
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      onSignOut();
                    }}
                    className="w-full px-4 py-2.5 text-left text-xs font-medium text-zinc-500 hover:bg-zinc-50 hover:text-zinc-950 flex items-center gap-2.5 border-t border-zinc-100 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Primary CTA: Bag */}
          <button
            type="button"
            onClick={onOpenCart}
            className="h-10 px-4 bg-[#09090B] text-white text-xs font-medium hover:bg-zinc-800 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span className="tabular-nums">Bag ({cartCount})</span>
          </button>

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="lg:hidden h-10 w-10 flex items-center justify-center text-zinc-800 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-zinc-200 bg-white px-6 py-4 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate(item.view, item.dept);
              }}
              className="block w-full text-left py-2.5 text-sm font-medium text-zinc-800 hover:text-black cursor-pointer"
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onNavigate('orders');
            }}
            className="block w-full text-left py-2.5 text-sm font-medium text-zinc-800 hover:text-black cursor-pointer"
          >
            Orders & Tracking
          </button>
          {user?.role === 'admin' && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('admin');
              }}
              className="block w-full text-left py-2.5 text-sm font-semibold text-zinc-950 border-t border-zinc-100 cursor-pointer"
            >
              Admin Dashboard
            </button>
          )}
        </div>
      )}
    </header>
  );
}
