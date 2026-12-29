import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  MessageSquare,
  RotateCcw,
  Send,
  ShoppingBag,
  X,
} from 'lucide-react';
import type { Product } from '../types.ts';
import { apiFetch, formatPrice } from '../lib/api.ts';
import { ResilientImage } from './ResilientImage.tsx';
import type { AppView } from './Navbar.tsx';

type ChatQuickAction =
  | 'browse_men'
  | 'browse_women'
  | 'browse_shoes'
  | 'track_order'
  | 'open_cart';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  products?: Product[];
  actions?: ChatQuickAction[];
  isError?: boolean;
}

interface ChatBotWidgetProps {
  hidden?: boolean;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, size: string) => Promise<void> | void;
  onNavigate: (view: AppView, department?: string) => void;
  onOpenCart: () => void;
}

const STARTER_PROMPTS = [
  'Show trendy shoes under ₹2,000',
  'Party outfit for men under ₹3,000',
  'Do you accept Cash on Delivery?',
  'How do I track my order?',
];

const ACTION_LABELS: Record<ChatQuickAction, string> = {
  browse_men: 'Shop Men',
  browse_women: 'Shop Women',
  browse_shoes: 'Shop Shoes',
  track_order: 'Track Order',
  open_cart: 'Open Bag',
};

const INITIAL_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: 'Welcome to URBANFLEX. Ask me about clothing, shoes under your budget, COD billing, shipping, returns, or paste your order number (e.g. UF-2026-1234) to check its status.',
};

export function ChatBotWidget({
  hidden = false,
  onSelectProduct,
  onAddToCart,
  onNavigate,
  onOpenCart,
}: ChatBotWidgetProps) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [addedId, setAddedId] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, sending]);

  const handleAction = (action: ChatQuickAction) => {
    if (action === 'browse_men') {
      onNavigate('catalog', 'MEN');
      setOpen(false);
    } else if (action === 'browse_women') {
      onNavigate('catalog', 'WOMEN');
      setOpen(false);
    } else if (action === 'browse_shoes') {
      onNavigate('catalog', 'SHOES');
      setOpen(false);
    } else if (action === 'track_order') {
      onNavigate('track');
      setOpen(false);
    } else if (action === 'open_cart') {
      setOpen(false);
      onOpenCart();
    }
  };

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
    };

    const historyPayload = messages
      .filter((m) => m.id !== 'welcome' && !m.isError)
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const data = await apiFetch<{
        reply: string;
        products: Product[];
        actions: ChatQuickAction[];
      }>('/api/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: text,
          history: historyPayload,
        }),
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply,
          products: data.products,
          actions: data.actions,
        },
      ]);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to reach the assistant right now. Please try again.';
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: msg,
          isError: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleQuickAdd = async (product: Product) => {
    const available =
      product.variants.find((v) => v.stockQuantity > 0)?.size ||
      product.variants[0]?.size ||
      'One Size';
    await onAddToCart(product, available);
    setAddedId(product.id);
    setTimeout(() => setAddedId(null), 1500);
  };

  if (hidden) return null;

  return (
    <>
      {open && (
        <section
          aria-label="URBANFLEX Chat Assistant"
          className="fixed bottom-20 right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] sm:w-[390px] h-[540px] max-h-[calc(100vh-7rem)] bg-white border border-zinc-900 shadow-[0_24px_60px_rgba(9,9,11,0.22)] flex flex-col"
        >
          {/* Header */}
          <div className="bg-[#09090B] text-white px-4 py-3.5 flex items-center justify-between border-b border-zinc-800 shrink-0">
            <div>
              <p className="font-display text-base tracking-[0.06em] uppercase leading-tight">
                URBANFLEX Concierge
              </p>
              <p className="text-[11px] text-zinc-400">
                Style, sizing, COD &amp; order help
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setMessages([INITIAL_MESSAGE])}
                title="Reset conversation"
                aria-label="Reset conversation"
                className="p-1.5 text-zinc-400 hover:text-white transition-colors cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close chat"
                className="p-1.5 text-zinc-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-[#FAFAFA]"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[88%] px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#09090B] text-white'
                      : msg.isError
                        ? 'bg-red-50 border border-red-200 text-red-800'
                        : 'bg-white border border-zinc-200 text-zinc-800'
                  }`}
                >
                  {msg.text}
                </div>

                {/* Inline Product Cards */}
                {msg.products && msg.products.length > 0 && (
                  <div className="mt-2.5 w-full space-y-2">
                    {msg.products.map((product) => (
                      <div
                        key={product.id}
                        className="flex gap-3 p-2.5 bg-white border border-zinc-200 hover:border-zinc-900 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectProduct(product);
                            setOpen(false);
                          }}
                          className="h-16 w-13 shrink-0 bg-[#F4F4F5] overflow-hidden border border-zinc-100 cursor-pointer"
                        >
                          <ResilientImage
                            src={product.imageUrl}
                            alt={product.name}
                            objectPosition={product.imagePosition || 'center'}
                            className="h-full w-full object-cover"
                          />
                        </button>
                        <div className="flex-1 min-w-0 flex flex-col justify-between">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectProduct(product);
                              setOpen(false);
                            }}
                            className="text-left cursor-pointer"
                          >
                            <p className="text-xs font-semibold text-zinc-950 truncate">
                              {product.name}
                            </p>
                            <p className="text-[11px] text-zinc-500">
                              {product.department} · {product.subcategory}
                            </p>
                          </button>
                          <div className="flex items-center justify-between gap-2 mt-1">
                            <span className="text-xs font-semibold tabular-nums text-zinc-950">
                              {formatPrice(product.priceCents)}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectProduct(product);
                                  setOpen(false);
                                }}
                                className="px-2 py-1 border border-zinc-300 text-[10px] font-medium uppercase tracking-wider text-zinc-800 hover:border-zinc-950 cursor-pointer"
                              >
                                View
                              </button>
                              <button
                                type="button"
                                onClick={() => handleQuickAdd(product)}
                                disabled={product.totalStock <= 0}
                                className="px-2 py-1 bg-[#09090B] text-white text-[10px] font-medium uppercase tracking-wider hover:bg-zinc-800 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                              >
                                <ShoppingBag className="h-2.5 w-2.5" />
                                {addedId === product.id ? 'Added' : 'Add'}
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Quick Navigation Actions */}
                {msg.actions && msg.actions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {msg.actions.map((action) => (
                      <button
                        key={action}
                        type="button"
                        onClick={() => handleAction(action)}
                        className="px-2.5 py-1 border border-zinc-300 bg-white text-[11px] font-medium text-zinc-900 hover:bg-zinc-950 hover:text-white hover:border-zinc-950 transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        {ACTION_LABELS[action]}
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {/* Starter Suggestions (only before first user turn) */}
            {messages.length === 1 && !sending && (
              <div className="pt-1 space-y-1.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                  Quick questions
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      className="px-2.5 py-1.5 bg-white border border-zinc-300 text-[11px] text-zinc-800 hover:border-zinc-950 hover:bg-zinc-950 hover:text-white transition-colors text-left cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {sending && (
              <div className="flex items-start">
                <div className="bg-white border border-zinc-200 px-3.5 py-2.5 text-xs text-zinc-500 flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-zinc-400 animate-bounce" />
                  <span className="h-1.5 w-1.5 rounded-full bg-zinc-400 animate-bounce [animation-delay:120ms]" />
                  <span className="h-1.5 w-1.5 rounded-full bg-zinc-400 animate-bounce [animation-delay:240ms]" />
                </div>
              </div>
            )}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-zinc-200 bg-white p-3 flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about shoes, outfits, COD, or orders..."
              maxLength={600}
              className="flex-1 h-10 px-3 border border-zinc-300 text-xs text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              aria-label="Send message"
              className="h-10 w-10 bg-[#09090B] text-white flex items-center justify-center hover:bg-zinc-800 disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>
      )}

      {/* Floating Launcher */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Close chat assistant' : 'Open chat assistant'}
        className="fixed bottom-5 right-4 sm:right-6 z-50 h-12 px-4 bg-[#09090B] text-white border border-zinc-800 shadow-[0_12px_32px_rgba(9,9,11,0.28)] hover:bg-zinc-800 transition-colors flex items-center gap-2 cursor-pointer"
      >
        {open ? (
          <X className="h-4 w-4" />
        ) : (
          <MessageSquare className="h-4 w-4" />
        )}
        <span className="text-xs font-semibold uppercase tracking-[0.12em]">
          {open ? 'Close' : 'Chat'}
        </span>
      </button>
    </>
  );
}
