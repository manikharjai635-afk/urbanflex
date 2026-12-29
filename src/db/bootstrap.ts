import { sql } from 'drizzle-orm';
import { db } from './index.ts';

let bootstrapPromise: Promise<void> | null = null;

/**
 * Idempotently creates core PostgreSQL tables matching src/db/schema.ts when
 * deploying to a fresh database (e.g. Hostinger + Neon/Supabase) where
 * `npm run db:push` has not been executed manually yet.
 */
export async function ensureSchemaExists(): Promise<void> {
  if (bootstrapPromise) {
    return bootstrapPromise;
  }

  bootstrapPromise = (async () => {
    try {
      const check = await db.execute(sql`
        SELECT
          to_regclass('public.users') AS users_tbl,
          to_regclass('public.categories') AS categories_tbl,
          to_regclass('public.products') AS products_tbl,
          to_regclass('public.orders') AS orders_tbl,
          to_regclass('public.newsletter_subscribers') AS newsletter_tbl;
      `);
      const row = (check.rows?.[0] ?? {}) as Record<string, unknown>;
      if (
        row.users_tbl &&
        row.categories_tbl &&
        row.products_tbl &&
        row.orders_tbl &&
        row.newsletter_tbl
      ) {
        return;
      }

      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS "users" (
          "id" serial PRIMARY KEY NOT NULL,
          "uid" text NOT NULL UNIQUE,
          "email" text NOT NULL UNIQUE,
          "full_name" text DEFAULT '' NOT NULL,
          "role" text DEFAULT 'customer' NOT NULL,
          "phone" text DEFAULT '',
          "shipping_address" text DEFAULT '',
          "created_at" timestamp DEFAULT now() NOT NULL
        );
      `);

      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS "categories" (
          "id" serial PRIMARY KEY NOT NULL,
          "name" text NOT NULL,
          "slug" text NOT NULL UNIQUE,
          "department" text NOT NULL,
          "description" text DEFAULT '',
          "created_at" timestamp DEFAULT now() NOT NULL
        );
      `);

      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS "products" (
          "id" serial PRIMARY KEY NOT NULL,
          "category_id" integer NOT NULL REFERENCES "categories"("id"),
          "name" text NOT NULL,
          "slug" text NOT NULL UNIQUE,
          "department" text NOT NULL,
          "subcategory" text NOT NULL,
          "description" text NOT NULL,
          "price_cents" integer NOT NULL,
          "compare_at_cents" integer,
          "image_url" text NOT NULL,
          "image_position" text DEFAULT 'center' NOT NULL,
          "color" text NOT NULL,
          "style_tags" text DEFAULT '[]' NOT NULL,
          "occasions" text DEFAULT '[]' NOT NULL,
          "is_trending" boolean DEFAULT false NOT NULL,
          "is_new_arrival" boolean DEFAULT false NOT NULL,
          "is_best_seller" boolean DEFAULT false NOT NULL,
          "is_active" boolean DEFAULT true NOT NULL,
          "rating_avg" double precision DEFAULT 4.8 NOT NULL,
          "review_count" integer DEFAULT 0 NOT NULL,
          "created_at" timestamp DEFAULT now() NOT NULL
        );
      `);

      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS "product_variants" (
          "id" serial PRIMARY KEY NOT NULL,
          "product_id" integer NOT NULL REFERENCES "products"("id") ON DELETE cascade,
          "sku" text NOT NULL UNIQUE,
          "size" text NOT NULL,
          "color" text NOT NULL,
          "stock_quantity" integer DEFAULT 15 NOT NULL,
          "price_override_cents" integer
        );
      `);

      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS "cart" (
          "id" serial PRIMARY KEY NOT NULL,
          "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE cascade,
          "product_id" integer NOT NULL REFERENCES "products"("id") ON DELETE cascade,
          "variant_id" integer REFERENCES "product_variants"("id") ON DELETE set null,
          "size" text NOT NULL,
          "color" text NOT NULL,
          "quantity" integer DEFAULT 1 NOT NULL,
          "created_at" timestamp DEFAULT now() NOT NULL
        );
      `);

      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS "wishlist" (
          "id" serial PRIMARY KEY NOT NULL,
          "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE cascade,
          "product_id" integer NOT NULL REFERENCES "products"("id") ON DELETE cascade,
          "created_at" timestamp DEFAULT now() NOT NULL
        );
      `);

      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS "orders" (
          "id" serial PRIMARY KEY NOT NULL,
          "order_number" text NOT NULL UNIQUE,
          "user_id" integer NOT NULL REFERENCES "users"("id"),
          "status" text DEFAULT 'Confirmed' NOT NULL,
          "payment_method" text DEFAULT 'Card' NOT NULL,
          "payment_status" text DEFAULT 'Paid' NOT NULL,
          "subtotal_cents" integer NOT NULL,
          "shipping_cents" integer DEFAULT 0 NOT NULL,
          "total_cents" integer NOT NULL,
          "shipping_name" text NOT NULL,
          "shipping_phone" text NOT NULL,
          "shipping_address" text NOT NULL,
          "shipping_city" text NOT NULL,
          "shipping_postal_code" text NOT NULL,
          "tracking_code" text DEFAULT '',
          "created_at" timestamp DEFAULT now() NOT NULL
        );
      `);

      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS "order_items" (
          "id" serial PRIMARY KEY NOT NULL,
          "order_id" integer NOT NULL REFERENCES "orders"("id") ON DELETE cascade,
          "product_id" integer NOT NULL REFERENCES "products"("id"),
          "variant_id" integer REFERENCES "product_variants"("id") ON DELETE set null,
          "product_name" text NOT NULL,
          "product_image" text NOT NULL,
          "size" text NOT NULL,
          "color" text NOT NULL,
          "unit_price_cents" integer NOT NULL,
          "quantity" integer NOT NULL
        );
      `);

      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS "reviews" (
          "id" serial PRIMARY KEY NOT NULL,
          "product_id" integer NOT NULL REFERENCES "products"("id") ON DELETE cascade,
          "user_id" integer REFERENCES "users"("id") ON DELETE set null,
          "author_name" text NOT NULL,
          "author_role" text DEFAULT 'Verified Buyer' NOT NULL,
          "rating" integer NOT NULL,
          "title" text NOT NULL,
          "comment" text NOT NULL,
          "created_at" timestamp DEFAULT now() NOT NULL
        );
      `);

      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS "customer_preferences" (
          "id" serial PRIMARY KEY NOT NULL,
          "user_id" integer REFERENCES "users"("id") ON DELETE set null,
          "session_key" text DEFAULT '',
          "prompt_text" text NOT NULL,
          "preferred_department" text DEFAULT 'ALL',
          "parsed_aesthetic" text DEFAULT '',
          "parsed_styles" text DEFAULT '[]' NOT NULL,
          "parsed_colors" text DEFAULT '[]' NOT NULL,
          "parsed_occasions" text DEFAULT '[]' NOT NULL,
          "parsed_footwear" text DEFAULT '[]' NOT NULL,
          "budget_summary" text DEFAULT '',
          "budget_min_cents" integer,
          "budget_max_cents" integer,
          "created_at" timestamp DEFAULT now() NOT NULL
        );
      `);

      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS "ai_recommendations" (
          "id" serial PRIMARY KEY NOT NULL,
          "preference_id" integer NOT NULL REFERENCES "customer_preferences"("id") ON DELETE cascade,
          "user_id" integer REFERENCES "users"("id") ON DELETE set null,
          "summary" text NOT NULL,
          "recommendations_json" text DEFAULT '[]' NOT NULL,
          "outfits_json" text DEFAULT '[]' NOT NULL,
          "clicks_count" integer DEFAULT 0 NOT NULL,
          "conversions_count" integer DEFAULT 0 NOT NULL,
          "created_at" timestamp DEFAULT now() NOT NULL
        );
      `);

      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS "newsletter_subscribers" (
          "id" serial PRIMARY KEY NOT NULL,
          "email" text NOT NULL UNIQUE,
          "created_at" timestamp DEFAULT now() NOT NULL
        );
      `);
    } catch (error) {
      bootstrapPromise = null;
      throw error;
    }
  })();

  return bootstrapPromise;
}
