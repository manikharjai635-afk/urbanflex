import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull().default(''),
  role: text('role').notNull().default('customer'), // 'customer' | 'admin'
  phone: text('phone').default(''),
  shippingAddress: text('shipping_address').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  department: text('department').notNull(), // 'MEN' | 'WOMEN' | 'ACCESSORIES'
  description: text('description').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  categoryId: integer('category_id')
    .references(() => categories.id)
    .notNull(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  department: text('department').notNull(), // 'MEN' | 'WOMEN' | 'ACCESSORIES'
  subcategory: text('subcategory').notNull(),
  description: text('description').notNull(),
  priceCents: integer('price_cents').notNull(),
  compareAtCents: integer('compare_at_cents'),
  imageUrl: text('image_url').notNull(),
  imagePosition: text('image_position').notNull().default('center'),
  color: text('color').notNull(),
  styleTags: text('style_tags').notNull().default('[]'), // JSON string[]
  occasions: text('occasions').notNull().default('[]'), // JSON string[]
  isTrending: boolean('is_trending').notNull().default(false),
  isNewArrival: boolean('is_new_arrival').notNull().default(false),
  isBestSeller: boolean('is_best_seller').notNull().default(false),
  isActive: boolean('is_active').notNull().default(true),
  ratingAvg: doublePrecision('rating_avg').notNull().default(4.8),
  reviewCount: integer('review_count').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const productVariants = pgTable('product_variants', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  sku: text('sku').notNull().unique(),
  size: text('size').notNull(),
  color: text('color').notNull(),
  stockQuantity: integer('stock_quantity').notNull().default(15),
  priceOverrideCents: integer('price_override_cents'),
});

export const cart = pgTable('cart', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  variantId: integer('variant_id').references(() => productVariants.id, {
    onDelete: 'set null',
  }),
  size: text('size').notNull(),
  color: text('color').notNull(),
  quantity: integer('quantity').notNull().default(1),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const wishlist = pgTable('wishlist', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  orderNumber: text('order_number').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  status: text('status').notNull().default('Confirmed'), // 'Confirmed' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled'
  paymentMethod: text('payment_method').notNull().default('Card'),
  paymentStatus: text('payment_status').notNull().default('Paid'),
  subtotalCents: integer('subtotal_cents').notNull(),
  shippingCents: integer('shipping_cents').notNull().default(0),
  totalCents: integer('total_cents').notNull(),
  shippingName: text('shipping_name').notNull(),
  shippingPhone: text('shipping_phone').notNull(),
  shippingAddress: text('shipping_address').notNull(),
  shippingCity: text('shipping_city').notNull(),
  shippingPostalCode: text('shipping_postal_code').notNull(),
  trackingCode: text('tracking_code').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id')
    .references(() => products.id)
    .notNull(),
  variantId: integer('variant_id').references(() => productVariants.id, {
    onDelete: 'set null',
  }),
  productName: text('product_name').notNull(),
  productImage: text('product_image').notNull(),
  size: text('size').notNull(),
  color: text('color').notNull(),
  unitPriceCents: integer('unit_price_cents').notNull(),
  quantity: integer('quantity').notNull(),
});

export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  authorName: text('author_name').notNull(),
  authorRole: text('author_role').notNull().default('Verified Buyer'),
  rating: integer('rating').notNull(),
  title: text('title').notNull(),
  comment: text('comment').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const customerPreferences = pgTable('customer_preferences', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  sessionKey: text('session_key').default(''),
  promptText: text('prompt_text').notNull(),
  preferredDepartment: text('preferred_department').default('ALL'),
  parsedAesthetic: text('parsed_aesthetic').default(''),
  parsedStyles: text('parsed_styles').notNull().default('[]'),
  parsedColors: text('parsed_colors').notNull().default('[]'),
  parsedOccasions: text('parsed_occasions').notNull().default('[]'),
  parsedFootwear: text('parsed_footwear').notNull().default('[]'),
  budgetSummary: text('budget_summary').default(''),
  budgetMinCents: integer('budget_min_cents'),
  budgetMaxCents: integer('budget_max_cents'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const aiRecommendations = pgTable('ai_recommendations', {
  id: serial('id').primaryKey(),
  preferenceId: integer('preference_id')
    .references(() => customerPreferences.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  summary: text('summary').notNull(),
  recommendationsJson: text('recommendations_json').notNull().default('[]'),
  outfitsJson: text('outfits_json').notNull().default('[]'),
  clicksCount: integer('clicks_count').notNull().default(0),
  conversionsCount: integer('conversions_count').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const newsletterSubscribers = pgTable('newsletter_subscribers', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  cartItems: many(cart),
  wishlistItems: many(wishlist),
  orders: many(orders),
  reviews: many(reviews),
  preferences: many(customerPreferences),
  aiRecommendations: many(aiRecommendations),
}));

export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, {
    fields: [products.categoryId],
    references: [categories.id],
  }),
  variants: many(productVariants),
  reviews: many(reviews),
}));

export const productVariantsRelations = relations(productVariants, ({ one }) => ({
  product: one(products, {
    fields: [productVariants.productId],
    references: [products.id],
  }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(users, {
    fields: [orders.userId],
    references: [users.id],
  }),
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  product: one(products, {
    fields: [orderItems.productId],
    references: [products.id],
  }),
}));
