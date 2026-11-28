export type Department = 'MEN' | 'WOMEN' | 'ACCESSORIES';

export interface Category {
  id: number;
  name: string;
  slug: string;
  department: Department;
  description: string | null;
}

export interface ProductVariant {
  id: number;
  productId: number;
  sku: string;
  size: string;
  color: string;
  stockQuantity: number;
  priceOverrideCents: number | null;
}

export interface Product {
  id: number;
  categoryId: number;
  name: string;
  slug: string;
  department: Department;
  subcategory: string;
  description: string;
  priceCents: number;
  compareAtCents: number | null;
  imageUrl: string;
  imagePosition: string;
  color: string;
  styleTags: string[];
  occasions: string[];
  isTrending: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
  isActive: boolean;
  ratingAvg: number;
  reviewCount: number;
  totalStock: number;
  variants: ProductVariant[];
}

export interface Review {
  id: number;
  productId: number;
  productName?: string;
  userId: number | null;
  authorName: string;
  authorRole: string;
  rating: number;
  title: string;
  comment: string;
  createdAt: string;
}

export interface CartItem {
  id: number | string;
  productId: number;
  variantId: number | null;
  size: string;
  color: string;
  quantity: number;
  product: {
    id: number;
    name: string;
    slug: string;
    department: Department;
    subcategory: string;
    priceCents: number;
    imageUrl: string;
    imagePosition: string;
  };
}

export interface OrderItem {
  id: number;
  orderId: number;
  productId: number;
  productName: string;
  productImage: string;
  size: string;
  color: string;
  unitPriceCents: number;
  quantity: number;
}

export interface Order {
  id: number;
  orderNumber: string;
  userId: number;
  customerEmail?: string;
  status: 'Confirmed' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled';
  paymentMethod: string;
  paymentStatus: string;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingPostalCode: string;
  trackingCode: string | null;
  createdAt: string;
  items: OrderItem[];
}

export interface ShipmentTimelineEvent {
  stage: string;
  title: string;
  description: string;
  location: string;
  timestamp: string | null;
  completed: boolean;
}

export interface TrackedOrderResponse {
  order: Order;
  carrier: string;
  estimatedDelivery: string;
  isOwnerView: boolean;
  timeline: ShipmentTimelineEvent[];
}

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: 'customer' | 'admin';
  phone: string | null;
  shippingAddress: string | null;
  createdAt: string;
}

export interface StylistProfileAnalysis {
  fashionAesthetic: string;
  preferredStyles: string[];
  preferredColors: string[];
  lifestyleOccasions: string[];
  preferredFootwear: string[];
  budgetSummary: string;
  budgetMinInr: number;
  budgetMaxInr: number;
  stylistNote: string;
}

export interface StylistRecommendationItem {
  productId: number;
  categoryGroup: string;
  matchReason: string;
  product: Product;
}

export interface StylistOutfit {
  title: string;
  occasion: string;
  description: string;
  stylingTip: string;
  totalCents: number;
  products: Product[];
}

export interface StylistResponse {
  recommendationId: number;
  promptText: string;
  preferredDepartment: string;
  profile: StylistProfileAnalysis;
  recommendations: StylistRecommendationItem[];
  outfits: StylistOutfit[];
  createdAt: string;
}

export interface AdminAnalytics {
  kpis: {
    totalRevenueCents: number;
    totalOrders: number;
    totalCustomers: number;
    totalProducts: number;
    lowStockVariants: number;
    aiSessionsCount: number;
    aiClicksTotal: number;
    aiConversionsTotal: number;
  };
  salesByDepartment: Array<{ department: string; revenueInr: number; units: number }>;
  revenueTimeline: Array<{ date: string; revenueInr: number; orders: number }>;
  popularProducts: Array<{
    id: number;
    name: string;
    department: string;
    subcategory: string;
    priceCents: number;
    unitsSold: number;
    revenueCents: number;
    stockRemaining: number;
  }>;
  recentAiSessions: Array<{
    id: number;
    promptText: string;
    aesthetic: string;
    department: string;
    clicksCount: number;
    conversionsCount: number;
    createdAt: string;
  }>;
}
