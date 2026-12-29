import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import { z } from 'zod';
import { and, desc, eq, inArray, or, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  aiRecommendations,
  cart,
  categories,
  customerPreferences,
  newsletterSubscribers,
  orderItems,
  orders,
  products,
  productVariants,
  reviews,
  users,
  wishlist,
} from '../db/schema.ts';
import { ensureCatalogSeeded, STUDIO_IMAGES } from '../db/seed.ts';
import {
  type AuthRequest,
  optionalAuth,
  requireAdmin,
  requireAuth,
} from '../middleware/auth.ts';
import {
  generateStylistRecommendations,
  generateChatbotReply,
  type OrderLookupForChat,
} from '../lib/gemini.ts';

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '5mb' }));

// Normalize Netlify Functions proxy paths (/.netlify/functions/api/* -> /api/*)
app.use((req, _res, next) => {
  if (req.url.startsWith('/.netlify/functions/api')) {
    req.url = req.url.replace(/^\/\.netlify\/functions\/api/, '/api') || '/api';
  }
  next();
});

app.get('/api/health', async (_req: Request, res: Response) => {
  const hasDbConfig = Boolean(
    process.env.DATABASE_URL?.trim() ||
      process.env.SQL_HOST?.trim() ||
      process.env.PGHOST?.trim()
  );
  if (!hasDbConfig) {
    return res.status(503).json({
      status: 'degraded',
      database: 'disconnected',
      code: 'MISSING_DB_CONFIG',
    });
  }
  try {
    await db.execute(sql`SELECT 1`);
    res.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    const errObj = error as { code?: string; message?: string; cause?: { code?: string; message?: string } } | null;
    const code = errObj?.code || errObj?.cause?.code || 'DB_CONNECTION_ERROR';
    const detail = errObj?.cause?.message || errObj?.message || 'Unknown error';
    console.error(`Health check failed [${code}]: ${detail}`);
    res.status(503).json({
      status: 'degraded',
      database: 'disconnected',
      code: String(code),
    });
  }
});

// Helper to safely parse JSON string arrays from DB
function parseStringArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

// Validate image URLs (blocks javascript:, arbitrary data types, etc.)
function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/images/')) return true;
  if (trimmed.startsWith('https://')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed.length <= 3_000_000;
  }
  return false;
}

// Hydrate product rows with variants and parsed tags
async function hydrateProducts(
  productRows: Array<typeof products.$inferSelect>
) {
  if (productRows.length === 0) return [];
  const productIds = productRows.map((p) => p.id);
  const variantRows = await db
    .select()
    .from(productVariants)
    .where(inArray(productVariants.productId, productIds));

  const variantsByProduct = new Map<number, Array<typeof productVariants.$inferSelect>>();
  for (const v of variantRows) {
    const list = variantsByProduct.get(v.productId) ?? [];
    list.push(v);
    variantsByProduct.set(v.productId, list);
  }

  return productRows.map((p) => {
    const variants = variantsByProduct.get(p.id) ?? [];
    const totalStock = variants.reduce((sum, v) => sum + v.stockQuantity, 0);
    return {
      ...p,
      styleTags: parseStringArray(p.styleTags),
      occasions: parseStringArray(p.occasions),
      totalStock,
      variants,
    };
  });
}

// ============================================================================
// PUBLIC CATALOG & PRODUCT ROUTES
// ============================================================================

app.get('/api/catalog', async (_req: Request, res: Response) => {
  try {
    await ensureCatalogSeeded();
    const [allCategories, activeProducts, latestReviews] = await Promise.all([
      db.select().from(categories).orderBy(categories.department, categories.name),
      db
        .select()
        .from(products)
        .where(eq(products.isActive, true))
        .orderBy(desc(products.isBestSeller), desc(products.createdAt)),
      db
        .select({
          id: reviews.id,
          productId: reviews.productId,
          productName: products.name,
          userId: reviews.userId,
          authorName: reviews.authorName,
          authorRole: reviews.authorRole,
          rating: reviews.rating,
          title: reviews.title,
          comment: reviews.comment,
          createdAt: reviews.createdAt,
        })
        .from(reviews)
        .innerJoin(products, eq(reviews.productId, products.id))
        .orderBy(desc(reviews.createdAt))
        .limit(6),
    ]);

    const hydrated = await hydrateProducts(activeProducts);
    res.json({
      categories: allCategories,
      products: hydrated,
      reviews: latestReviews,
    });
  } catch (error) {
    console.error('GET /api/catalog failed:', error);
    res.status(500).json({ error: 'Unable to load catalog at this time.' });
  }
});

app.get('/api/products', async (req: Request, res: Response) => {
  try {
    await ensureCatalogSeeded();
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const department =
      typeof req.query.department === 'string' ? req.query.department.trim().toUpperCase() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim().toLowerCase() : '';
    const size = typeof req.query.size === 'string' ? req.query.size.trim().toLowerCase() : '';
    const color = typeof req.query.color === 'string' ? req.query.color.trim().toLowerCase() : '';
    const minPrice = req.query.minPrice ? Number(req.query.minPrice) * 100 : null;
    const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) * 100 : null;
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'featured';

    const activeProducts = await db
      .select()
      .from(products)
      .where(eq(products.isActive, true));

    let hydrated = await hydrateProducts(activeProducts);

    if (department && department !== 'ALL') {
      hydrated = hydrated.filter((p) => p.department === department);
    }
    if (category && category !== 'all') {
      hydrated = hydrated.filter(
        (p) =>
          p.subcategory.toLowerCase() === category ||
          p.slug.toLowerCase().includes(category)
      );
    }
    if (search) {
      hydrated = hydrated.filter(
        (p) =>
          p.name.toLowerCase().includes(search) ||
          p.description.toLowerCase().includes(search) ||
          p.subcategory.toLowerCase().includes(search) ||
          p.color.toLowerCase().includes(search) ||
          p.styleTags.some((t) => t.toLowerCase().includes(search)) ||
          p.occasions.some((o) => o.toLowerCase().includes(search))
      );
    }
    if (size && size !== 'all') {
      hydrated = hydrated.filter((p) =>
        p.variants.some(
          (v) => v.size.toLowerCase() === size && v.stockQuantity > 0
        )
      );
    }
    if (color && color !== 'all') {
      hydrated = hydrated.filter((p) => p.color.toLowerCase().includes(color));
    }
    if (minPrice !== null && !Number.isNaN(minPrice)) {
      hydrated = hydrated.filter((p) => p.priceCents >= minPrice);
    }
    if (maxPrice !== null && !Number.isNaN(maxPrice)) {
      hydrated = hydrated.filter((p) => p.priceCents <= maxPrice);
    }

    switch (sort) {
      case 'price_asc':
        hydrated.sort((a, b) => a.priceCents - b.priceCents);
        break;
      case 'price_desc':
        hydrated.sort((a, b) => b.priceCents - a.priceCents);
        break;
      case 'newest':
        hydrated.sort(
          (a, b) =>
            Number(b.isNewArrival) - Number(a.isNewArrival) ||
            b.id - a.id
        );
        break;
      case 'rating':
        hydrated.sort((a, b) => b.ratingAvg - a.ratingAvg);
        break;
      default:
        hydrated.sort(
          (a, b) =>
            Number(b.isBestSeller) - Number(a.isBestSeller) ||
            Number(b.isTrending) - Number(a.isTrending)
        );
    }

    res.json({ products: hydrated });
  } catch (error) {
    console.error('GET /api/products failed:', error);
    res.status(500).json({ error: 'Unable to fetch products.' });
  }
});

app.get('/api/products/:id', async (req: Request, res: Response) => {
  try {
    await ensureCatalogSeeded();
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }

    const rows = await db
      .select()
      .from(products)
      .where(eq(products.id, id))
      .limit(1);

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const [hydrated] = await hydrateProducts(rows);
    const productReviews = await db
      .select()
      .from(reviews)
      .where(eq(reviews.productId, id))
      .orderBy(desc(reviews.createdAt));

    const relatedRows = await db
      .select()
      .from(products)
      .where(
        and(
          eq(products.isActive, true),
          eq(products.department, hydrated.department)
        )
      )
      .limit(5);

    const relatedHydrated = (await hydrateProducts(relatedRows))
      .filter((p) => p.id !== id)
      .slice(0, 4);

    res.json({
      product: hydrated,
      reviews: productReviews,
      related: relatedHydrated,
    });
  } catch (error) {
    console.error('GET /api/products/:id failed:', error);
    res.status(500).json({ error: 'Unable to load product details.' });
  }
});

const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(2).max(120),
  comment: z.string().trim().min(5).max(1000),
});

app.post(
  '/api/products/:id/reviews',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    try {
      const productId = Number(req.params.id);
      if (!Number.isInteger(productId) || productId <= 0) {
        return res.status(400).json({ error: 'Invalid product ID.' });
      }
      const parsed = reviewSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Please provide a valid rating, title, and review.' });
      }

      const [created] = await db
        .insert(reviews)
        .values({
          productId,
          userId: req.dbUser!.id,
          authorName: req.dbUser!.fullName || req.dbUser!.email.split('@')[0],
          authorRole: 'Verified Member',
          rating: parsed.data.rating,
          title: parsed.data.title,
          comment: parsed.data.comment,
        })
        .returning();

      // Recalculate product rating
      const allProdReviews = await db
        .select({ rating: reviews.rating })
        .from(reviews)
        .where(eq(reviews.productId, productId));

      const reviewCount = allProdReviews.length;
      const avg =
        reviewCount > 0
          ? Number(
              (
                allProdReviews.reduce((s, r) => s + r.rating, 0) / reviewCount
              ).toFixed(1)
            )
          : 4.8;

      await db
        .update(products)
        .set({ ratingAvg: avg, reviewCount })
        .where(eq(products.id, productId));

      res.status(201).json({ review: created, ratingAvg: avg, reviewCount });
    } catch (error) {
      console.error('POST /api/products/:id/reviews failed:', error);
      res.status(500).json({ error: 'Unable to submit review.' });
    }
  }
);

// ============================================================================
// AI PERSONAL STYLIST ENGINE
// ============================================================================

const stylistRequestSchema = z.object({
  description: z.string().trim().min(10, 'Please describe your style in at least 10 characters.').max(1500),
  preferredDepartment: z.enum(['ALL', 'MEN', 'WOMEN']).default('ALL'),
  budgetMaxInr: z.number().int().min(1000).max(500000).optional(),
  sessionKey: z.string().max(120).optional(),
});

app.post(
  '/api/stylist/recommend',
  optionalAuth,
  async (req: AuthRequest, res: Response) => {
    try {
      await ensureCatalogSeeded();
      const parsed = stylistRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid style preference input.',
        });
      }

      const { description, preferredDepartment, budgetMaxInr, sessionKey } = parsed.data;

      // 1. Load live available catalog from PostgreSQL
      const activeRows = await db
        .select()
        .from(products)
        .where(eq(products.isActive, true));
      const hydratedAll = await hydrateProducts(activeRows);

      // Strictly keep ONLY in-stock products
      let eligibleProducts = hydratedAll.filter((p) => p.totalStock > 0);
      if (preferredDepartment !== 'ALL') {
        eligibleProducts = eligibleProducts.filter(
          (p) => p.department === preferredDepartment
        );
      }

      if (eligibleProducts.length === 0) {
        return res.status(404).json({
          error: 'No in-stock products match this department right now.',
        });
      }

      const productMap = new Map(eligibleProducts.map((p) => [p.id, p]));

      // 2. Call Gemini AI Stylist with real database inventory
      const aiResult = await generateStylistRecommendations({
        customerDescription: description,
        preferredDepartment,
        budgetMaxInr,
        catalog: eligibleProducts.map((p) => ({
          id: p.id,
          name: p.name,
          department: p.department,
          subcategory: p.subcategory,
          priceInr: Math.round(p.priceCents / 100),
          color: p.color,
          styleTags: p.styleTags,
          occasions: p.occasions,
          description: p.description,
          availableSizes: p.variants
            .filter((v) => v.stockQuantity > 0)
            .map((v) => v.size),
        })),
      });

      // 3. Strictly filter recommendations against live PostgreSQL productMap (zero hallucinations)
      const seenIds = new Set<number>();
      const verifiedRecommendations = [];
      for (const rec of aiResult.recommendations) {
        const realProduct = productMap.get(rec.productId);
        if (!realProduct || seenIds.has(rec.productId)) continue;
        seenIds.add(rec.productId);
        verifiedRecommendations.push({
          productId: realProduct.id,
          categoryGroup: rec.categoryGroup || realProduct.subcategory,
          matchReason: rec.matchReason,
          product: realProduct,
        });
      }

      // Verify outfits strictly reference real in-stock products
      const verifiedOutfits = aiResult.outfits
        .map((outfit) => {
          const validProducts = Array.from(new Set(outfit.productIds))
            .map((pid) => productMap.get(pid))
            .filter((p): p is NonNullable<typeof p> => Boolean(p));
          return {
            title: outfit.title,
            occasion: outfit.occasion,
            description: outfit.description,
            stylingTip: outfit.stylingTip,
            totalCents: validProducts.reduce((sum, p) => sum + p.priceCents, 0),
            products: validProducts,
          };
        })
        .filter((o) => o.products.length >= 2);

      // 4. Persist preference & AI recommendation record in PostgreSQL
      const [prefRow] = await db
        .insert(customerPreferences)
        .values({
          userId: req.dbUser?.id ?? null,
          sessionKey: sessionKey ?? '',
          promptText: description,
          preferredDepartment,
          parsedAesthetic: aiResult.profile.fashionAesthetic,
          parsedStyles: JSON.stringify(aiResult.profile.preferredStyles),
          parsedColors: JSON.stringify(aiResult.profile.preferredColors),
          parsedOccasions: JSON.stringify(aiResult.profile.lifestyleOccasions),
          parsedFootwear: JSON.stringify(aiResult.profile.preferredFootwear),
          budgetSummary: aiResult.profile.budgetSummary,
          budgetMinCents: (aiResult.profile.budgetMinInr || 2500) * 100,
          budgetMaxCents: (aiResult.profile.budgetMaxInr || 20000) * 100,
        })
        .returning();

      const [recRow] = await db
        .insert(aiRecommendations)
        .values({
          preferenceId: prefRow.id,
          userId: req.dbUser?.id ?? null,
          summary: aiResult.profile.stylistNote,
          recommendationsJson: JSON.stringify(
            verifiedRecommendations.map((r) => ({
              productId: r.productId,
              categoryGroup: r.categoryGroup,
              matchReason: r.matchReason,
            }))
          ),
          outfitsJson: JSON.stringify(
            verifiedOutfits.map((o) => ({
              title: o.title,
              occasion: o.occasion,
              description: o.description,
              stylingTip: o.stylingTip,
              productIds: o.products.map((p) => p.id),
            }))
          ),
        })
        .returning();

      res.json({
        recommendationId: recRow.id,
        promptText: description,
        preferredDepartment,
        profile: aiResult.profile,
        recommendations: verifiedRecommendations,
        outfits: verifiedOutfits,
        createdAt: recRow.createdAt,
      });
    } catch (error: unknown) {
      console.error('POST /api/stylist/recommend failed:', error);
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to generate style recommendations right now.';
      res.status(500).json({ error: message });
    }
  }
);

app.post(
  '/api/stylist/:id/track',
  optionalAuth,
  async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      const action = req.body?.action;
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid recommendation ID.' });
      }
      if (action === 'click') {
        await db
          .update(aiRecommendations)
          .set({ clicksCount: sql`${aiRecommendations.clicksCount} + 1` })
          .where(eq(aiRecommendations.id, id));
      } else if (action === 'conversion') {
        await db
          .update(aiRecommendations)
          .set({ conversionsCount: sql`${aiRecommendations.conversionsCount} + 1` })
          .where(eq(aiRecommendations.id, id));
      }
      res.json({ ok: true });
    } catch (error) {
      console.error('POST /api/stylist/:id/track failed:', error);
      res.status(500).json({ error: 'Unable to track event.' });
    }
  }
);

app.get(
  '/api/stylist/history',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    try {
      const history = await db
        .select({
          id: aiRecommendations.id,
          promptText: customerPreferences.promptText,
          preferredDepartment: customerPreferences.preferredDepartment,
          parsedAesthetic: customerPreferences.parsedAesthetic,
          summary: aiRecommendations.summary,
          createdAt: aiRecommendations.createdAt,
        })
        .from(aiRecommendations)
        .innerJoin(
          customerPreferences,
          eq(aiRecommendations.preferenceId, customerPreferences.id)
        )
        .where(eq(aiRecommendations.userId, req.dbUser!.id))
        .orderBy(desc(aiRecommendations.createdAt))
        .limit(8);

      res.json({ history });
    } catch (error) {
      console.error('GET /api/stylist/history failed:', error);
      res.status(500).json({ error: 'Unable to load styling history.' });
    }
  }
);

// ============================================================================
// AUTH & USER PROFILE ROUTES
// ============================================================================

app.get('/api/auth/me', requireAuth, (req: AuthRequest, res: Response) => {
  res.json({ user: req.dbUser });
});

const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(40).optional(),
  shippingAddress: z.string().trim().max(300).optional(),
});

app.put('/api/auth/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please enter valid profile details.' });
    }

    const [updated] = await db
      .update(users)
      .set({
        fullName: parsed.data.fullName,
        phone: parsed.data.phone ?? '',
        shippingAddress: parsed.data.shippingAddress ?? '',
      })
      .where(eq(users.id, req.dbUser!.id))
      .returning();

    res.json({ user: updated });
  } catch (error) {
    console.error('PUT /api/auth/profile failed:', error);
    res.status(500).json({ error: 'Unable to update profile.' });
  }
});

// ============================================================================
// SHOPPING CART ROUTES
// ============================================================================

async function fetchHydratedCart(userId: number) {
  const rows = await db
    .select({
      id: cart.id,
      productId: cart.productId,
      variantId: cart.variantId,
      size: cart.size,
      color: cart.color,
      quantity: cart.quantity,
      productName: products.name,
      productSlug: products.slug,
      productDepartment: products.department,
      productSubcategory: products.subcategory,
      productPriceCents: products.priceCents,
      productImageUrl: products.imageUrl,
      productImagePosition: products.imagePosition,
    })
    .from(cart)
    .innerJoin(products, eq(cart.productId, products.id))
    .where(eq(cart.userId, userId))
    .orderBy(desc(cart.createdAt));

  return rows.map((r) => ({
    id: r.id,
    productId: r.productId,
    variantId: r.variantId,
    size: r.size,
    color: r.color,
    quantity: r.quantity,
    product: {
      id: r.productId,
      name: r.productName,
      slug: r.productSlug,
      department: r.productDepartment,
      subcategory: r.productSubcategory,
      priceCents: r.productPriceCents,
      imageUrl: r.productImageUrl,
      imagePosition: r.productImagePosition,
    },
  }));
}

app.get('/api/cart', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const items = await fetchHydratedCart(req.dbUser!.id);
    res.json({ items });
  } catch (error) {
    console.error('GET /api/cart failed:', error);
    res.status(500).json({ error: 'Unable to load shopping bag.' });
  }
});

const addCartSchema = z.object({
  productId: z.number().int().positive(),
  variantId: z.number().int().positive().nullable().optional(),
  size: z.string().trim().min(1).max(30),
  color: z.string().trim().min(1).max(50),
  quantity: z.number().int().min(1).max(20).default(1),
});

app.post('/api/cart', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = addCartSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid bag item data.' });
    }

    const { productId, variantId, size, color, quantity } = parsed.data;
    const existing = await db
      .select()
      .from(cart)
      .where(
        and(
          eq(cart.userId, req.dbUser!.id),
          eq(cart.productId, productId),
          eq(cart.size, size),
          eq(cart.color, color)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(cart)
        .set({ quantity: Math.min(20, existing[0].quantity + quantity) })
        .where(eq(cart.id, existing[0].id));
    } else {
      await db.insert(cart).values({
        userId: req.dbUser!.id,
        productId,
        variantId: variantId ?? null,
        size,
        color,
        quantity,
      });
    }

    const items = await fetchHydratedCart(req.dbUser!.id);
    res.status(201).json({ items });
  } catch (error) {
    console.error('POST /api/cart failed:', error);
    res.status(500).json({ error: 'Unable to add item to bag.' });
  }
});

app.post('/api/cart/sync', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const syncSchema = z.object({ items: z.array(addCartSchema).max(30) });
    const parsed = syncSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid cart sync payload.' });
    }

    for (const item of parsed.data.items) {
      const existing = await db
        .select()
        .from(cart)
        .where(
          and(
            eq(cart.userId, req.dbUser!.id),
            eq(cart.productId, item.productId),
            eq(cart.size, item.size),
            eq(cart.color, item.color)
          )
        )
        .limit(1);

      if (existing.length > 0) {
        await db
          .update(cart)
          .set({ quantity: Math.min(20, existing[0].quantity + item.quantity) })
          .where(eq(cart.id, existing[0].id));
      } else {
        await db.insert(cart).values({
          userId: req.dbUser!.id,
          productId: item.productId,
          variantId: item.variantId ?? null,
          size: item.size,
          color: item.color,
          quantity: item.quantity,
        });
      }
    }

    const items = await fetchHydratedCart(req.dbUser!.id);
    res.json({ items });
  } catch (error) {
    console.error('POST /api/cart/sync failed:', error);
    res.status(500).json({ error: 'Unable to sync bag.' });
  }
});

app.patch('/api/cart/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const quantity = Number(req.body?.quantity);
    if (!Number.isInteger(id) || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      return res.status(400).json({ error: 'Invalid quantity.' });
    }

    await db
      .update(cart)
      .set({ quantity })
      .where(and(eq(cart.id, id), eq(cart.userId, req.dbUser!.id)));

    const items = await fetchHydratedCart(req.dbUser!.id);
    res.json({ items });
  } catch (error) {
    console.error('PATCH /api/cart/:id failed:', error);
    res.status(500).json({ error: 'Unable to update bag quantity.' });
  }
});

app.delete('/api/cart/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid bag item ID.' });
    }

    await db
      .delete(cart)
      .where(and(eq(cart.id, id), eq(cart.userId, req.dbUser!.id)));

    const items = await fetchHydratedCart(req.dbUser!.id);
    res.json({ items });
  } catch (error) {
    console.error('DELETE /api/cart/:id failed:', error);
    res.status(500).json({ error: 'Unable to remove bag item.' });
  }
});

// ============================================================================
// WISHLIST ROUTES
// ============================================================================

app.get('/api/wishlist', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const saved = await db
      .select({ productId: wishlist.productId })
      .from(wishlist)
      .where(eq(wishlist.userId, req.dbUser!.id))
      .orderBy(desc(wishlist.createdAt));

    const ids = saved.map((s) => s.productId);
    if (ids.length === 0) {
      return res.json({ productIds: [], products: [] });
    }

    const rows = await db
      .select()
      .from(products)
      .where(inArray(products.id, ids));
    const hydrated = await hydrateProducts(rows);

    res.json({ productIds: ids, products: hydrated });
  } catch (error) {
    console.error('GET /api/wishlist failed:', error);
    res.status(500).json({ error: 'Unable to load wishlist.' });
  }
});

app.post('/api/wishlist/toggle', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const productId = Number(req.body?.productId);
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }

    const existing = await db
      .select()
      .from(wishlist)
      .where(
        and(eq(wishlist.userId, req.dbUser!.id), eq(wishlist.productId, productId))
      )
      .limit(1);

    let saved = false;
    if (existing.length > 0) {
      await db.delete(wishlist).where(eq(wishlist.id, existing[0].id));
      saved = false;
    } else {
      await db.insert(wishlist).values({
        userId: req.dbUser!.id,
        productId,
      });
      saved = true;
    }

    const allSaved = await db
      .select({ productId: wishlist.productId })
      .from(wishlist)
      .where(eq(wishlist.userId, req.dbUser!.id));

    res.json({ saved, productIds: allSaved.map((w) => w.productId) });
  } catch (error) {
    console.error('POST /api/wishlist/toggle failed:', error);
    res.status(500).json({ error: 'Unable to update wishlist.' });
  }
});

// ============================================================================
// CHECKOUT & ORDER TRACKING ROUTES
// ============================================================================

const createOrderSchema = z.object({
  shippingName: z.string().trim().min(2).max(120),
  shippingPhone: z.string().trim().min(6).max(30),
  shippingAddress: z.string().trim().min(5).max(250),
  shippingCity: z.string().trim().min(2).max(100),
  shippingPostalCode: z.string().trim().min(3).max(20),
  paymentMethod: z.enum(['Card', 'UPI / Instant Pay', 'Cash on Delivery']),
  recommendationId: z.number().int().positive().optional(),
});

app.post('/api/orders', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Please complete all required shipping and payment details.',
      });
    }

    const userId = req.dbUser!.id;
    const bagItems = await fetchHydratedCart(userId);
    if (bagItems.length === 0) {
      return res.status(400).json({ error: 'Your shopping bag is empty.' });
    }

    const subtotalCents = bagItems.reduce(
      (sum, item) => sum + item.product.priceCents * item.quantity,
      0
    );
    const shippingCents = subtotalCents >= 800000 ? 0 : 24900;
    const totalCents = subtotalCents + shippingCents;

    const suffix = Math.floor(1000 + Math.random() * 9000);
    const orderNumber = `UF-${new Date().getFullYear()}-${suffix}`;
    const trackingCode = `UFX${Date.now().toString().slice(-8)}`;
    const paymentStatus =
      parsed.data.paymentMethod === 'Cash on Delivery' ? 'Pay on Delivery' : 'Paid';

    const [createdOrder] = await db
      .insert(orders)
      .values({
        orderNumber,
        userId,
        status: 'Confirmed',
        paymentMethod: parsed.data.paymentMethod,
        paymentStatus,
        subtotalCents,
        shippingCents,
        totalCents,
        shippingName: parsed.data.shippingName,
        shippingPhone: parsed.data.shippingPhone,
        shippingAddress: parsed.data.shippingAddress,
        shippingCity: parsed.data.shippingCity,
        shippingPostalCode: parsed.data.shippingPostalCode,
        trackingCode,
      })
      .returning();

    const itemsToInsert = bagItems.map((item) => ({
      orderId: createdOrder.id,
      productId: item.productId,
      variantId: item.variantId,
      productName: item.product.name,
      productImage: item.product.imageUrl,
      size: item.size,
      color: item.color,
      unitPriceCents: item.product.priceCents,
      quantity: item.quantity,
    }));

    const insertedItems = await db
      .insert(orderItems)
      .values(itemsToInsert)
      .returning();

    // Decrement variant stock safely
    for (const item of bagItems) {
      if (item.variantId) {
        await db
          .update(productVariants)
          .set({
            stockQuantity: sql`GREATEST(0, ${productVariants.stockQuantity} - ${item.quantity})`,
          })
          .where(eq(productVariants.id, item.variantId));
      } else {
        await db
          .update(productVariants)
          .set({
            stockQuantity: sql`GREATEST(0, ${productVariants.stockQuantity} - ${item.quantity})`,
          })
          .where(
            and(
              eq(productVariants.productId, item.productId),
              eq(productVariants.size, item.size)
            )
          );
      }
    }

    // Track AI conversion if applicable
    if (parsed.data.recommendationId) {
      await db
        .update(aiRecommendations)
        .set({ conversionsCount: sql`${aiRecommendations.conversionsCount} + 1` })
        .where(eq(aiRecommendations.id, parsed.data.recommendationId));
    }

    // Clear user's cart
    await db.delete(cart).where(eq(cart.userId, userId));

    // Save shipping address to user profile for convenience
    await db
      .update(users)
      .set({
        phone: parsed.data.shippingPhone,
        shippingAddress: `${parsed.data.shippingAddress}, ${parsed.data.shippingCity} ${parsed.data.shippingPostalCode}`,
      })
      .where(eq(users.id, userId));

    res.status(201).json({
      order: {
        ...createdOrder,
        items: insertedItems,
      },
    });
  } catch (error) {
    console.error('POST /api/orders failed:', error);
    res.status(500).json({ error: 'Unable to process checkout right now.' });
  }
});

app.get('/api/orders', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userOrders = await db
      .select()
      .from(orders)
      .where(eq(orders.userId, req.dbUser!.id))
      .orderBy(desc(orders.createdAt));

    if (userOrders.length === 0) {
      return res.json({ orders: [] });
    }

    const orderIds = userOrders.map((o) => o.id);
    const items = await db
      .select()
      .from(orderItems)
      .where(inArray(orderItems.orderId, orderIds));

    const itemsByOrder = new Map<number, Array<typeof orderItems.$inferSelect>>();
    for (const item of items) {
      const list = itemsByOrder.get(item.orderId) ?? [];
      list.push(item);
      itemsByOrder.set(item.orderId, list);
    }

    res.json({
      orders: userOrders.map((o) => ({
        ...o,
        items: itemsByOrder.get(o.id) ?? [],
      })),
    });
  } catch (error) {
    console.error('GET /api/orders failed:', error);
    res.status(500).json({ error: 'Unable to fetch order history.' });
  }
});

app.get('/api/orders/track/:orderNumber', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const rawParam = String(req.params.orderNumber || '').trim().replace(/^#/, '').toUpperCase();
    if (!/^[A-Z0-9-]{3,40}$/.test(rawParam)) {
      return res.status(400).json({
        error: 'Please enter a valid Order ID (for example, UF-2026-4821) or tracking code.',
      });
    }

    const rows = await db
      .select()
      .from(orders)
      .where(or(eq(orders.orderNumber, rawParam), eq(orders.trackingCode, rawParam)))
      .limit(1);

    if (rows.length === 0) {
      return res.status(404).json({
        error: `No shipment found for "${rawParam}". Check your confirmation receipt and try again.`,
      });
    }

    const found = rows[0];
    const isOwnerOrAdmin = Boolean(
      req.dbUser && (req.dbUser.id === found.userId || req.dbUser.role === 'admin')
    );

    const items = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, found.id));

    const placedAt = new Date(found.createdAt);
    const estDelivery = new Date(placedAt.getTime() + 5 * 24 * 60 * 60 * 1000);

    const stageOrder = ['Confirmed', 'Processing', 'Shipped', 'Delivered'] as const;
    const currentStageIdx = stageOrder.indexOf(found.status as (typeof stageOrder)[number]);

    const timeline =
      found.status === 'Cancelled'
        ? [
            {
              stage: 'Cancelled',
              title: 'Order Cancelled',
              description: 'This shipment was cancelled and will not be dispatched.',
              location: 'URBANFLEX Client Services',
              timestamp: placedAt.toISOString(),
              completed: true,
            },
            {
              stage: 'Confirmed',
              title: 'Order Placed',
              description: `Order ${found.orderNumber} was originally received.`,
              location: 'URBANFLEX Atelier Hub',
              timestamp: placedAt.toISOString(),
              completed: true,
            },
          ]
        : [
            {
              stage: 'Confirmed',
              title: 'Order Confirmed',
              description: 'Payment verified and pieces reserved from atelier inventory.',
              location: 'URBANFLEX Atelier Hub',
              timestamp: placedAt.toISOString(),
              completed: currentStageIdx >= 0,
            },
            {
              stage: 'Processing',
              title: 'Quality Check & Packaging',
              description: 'Garments inspected, steamed, and sealed in protective monochrome packaging.',
              location: 'URBANFLEX Fulfillment Centre',
              timestamp:
                currentStageIdx >= 1
                  ? new Date(placedAt.getTime() + 12 * 60 * 60 * 1000).toISOString()
                  : null,
              completed: currentStageIdx >= 1,
            },
            {
              stage: 'Shipped',
              title: 'Dispatched via Express Courier',
              description: `Handed over to URBANFLEX Express Logistics (${found.trackingCode || 'AWB assigned'}).`,
              location: 'Regional Dispatch Hub',
              timestamp:
                currentStageIdx >= 2
                  ? new Date(placedAt.getTime() + 36 * 60 * 60 * 1000).toISOString()
                  : null,
              completed: currentStageIdx >= 2,
            },
            {
              stage: 'Delivered',
              title: 'Delivered to Destination',
              description: `Delivered in ${found.shippingCity}.`,
              location: found.shippingCity,
              timestamp:
                currentStageIdx >= 3
                  ? new Date(placedAt.getTime() + 96 * 60 * 60 * 1000).toISOString()
                  : null,
              completed: currentStageIdx >= 3,
            },
          ];

    res.json({
      order: {
        id: found.id,
        orderNumber: found.orderNumber,
        userId: isOwnerOrAdmin ? found.userId : 0,
        status: found.status,
        paymentMethod: found.paymentMethod,
        paymentStatus: found.paymentStatus,
        subtotalCents: found.subtotalCents,
        shippingCents: found.shippingCents,
        totalCents: found.totalCents,
        shippingName: isOwnerOrAdmin ? found.shippingName : '',
        shippingPhone: isOwnerOrAdmin ? found.shippingPhone : '',
        shippingAddress: isOwnerOrAdmin ? found.shippingAddress : '',
        shippingCity: found.shippingCity,
        shippingPostalCode: isOwnerOrAdmin ? found.shippingPostalCode : '',
        trackingCode: found.trackingCode,
        createdAt: found.createdAt,
        items,
      },
      carrier: 'URBANFLEX Express Logistics',
      estimatedDelivery: estDelivery.toISOString(),
      isOwnerView: isOwnerOrAdmin,
      timeline,
    });
  } catch (error) {
    console.error('GET /api/orders/track failed:', error);
    res.status(500).json({ error: 'Unable to look up order right now.' });
  }
});

// ============================================================================
// STOREFRONT CONCIERGE CHATBOT ROUTE
// ============================================================================

const chatRequestSchema = z.object({
  message: z.string().trim().min(1).max(600),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().trim().min(1).max(1200),
      })
    )
    .max(12)
    .optional(),
});

app.post('/api/chat', async (req: Request, res: Response) => {
  try {
    await ensureCatalogSeeded();
    const parsed = chatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please enter a valid message.' });
    }

    const activeProducts = await db
      .select()
      .from(products)
      .where(eq(products.isActive, true));
    const hydrated = await hydrateProducts(activeProducts);
    const hydratedById = new Map(hydrated.map((p) => [p.id, p]));

    const catalogForAI = hydrated.map((p) => ({
      id: p.id,
      name: p.name,
      department: p.department,
      subcategory: p.subcategory,
      priceInr: Math.round(p.priceCents / 100),
      color: p.color,
      styleTags: p.styleTags,
      occasions: p.occasions,
      description: p.description,
      availableSizes: p.variants
        .filter((v) => v.stockQuantity > 0)
        .map((v) => v.size),
    }));

    // Optional live order status lookup when customer pastes UF-YYYY-XXXX
    let orderLookup: OrderLookupForChat | null = null;
    const orderMatch = parsed.data.message.toUpperCase().match(/\bUF-\d{4}-\d{4}\b/);
    if (orderMatch) {
      const [found] = await db
        .select()
        .from(orders)
        .where(eq(orders.orderNumber, orderMatch[0]))
        .limit(1);
      if (found) {
        orderLookup = {
          orderNumber: found.orderNumber,
          status: found.status,
          paymentMethod: found.paymentMethod,
          paymentStatus: found.paymentStatus,
          totalInr: Math.round(found.totalCents / 100),
          shippingCity: found.shippingCity,
          trackingCode: found.trackingCode,
        };
      }
    }

    const result = await generateChatbotReply({
      message: parsed.data.message,
      history: parsed.data.history ?? [],
      catalog: catalogForAI,
      orderLookup,
    });

    const suggestedProducts = result.suggestedProductIds
      .map((id) => hydratedById.get(id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .slice(0, 3);

    res.json({
      reply: result.reply,
      products: suggestedProducts,
      actions: result.suggestedActions.slice(0, 2),
    });
  } catch (error) {
    console.error('POST /api/chat failed:', error);
    const msg =
      error instanceof Error
        ? error.message
        : 'Unable to reach the assistant right now. Please try again.';
    res.status(502).json({ error: msg });
  }
});

// ============================================================================
// NEWSLETTER ROUTE
// ============================================================================

app.post('/api/newsletter', async (req: Request, res: Response) => {
  try {
    const parsed = z
      .object({ email: z.string().trim().email('Please enter a valid email address.') })
      .safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message });
    }

    await db
      .insert(newsletterSubscribers)
      .values({ email: parsed.data.email.toLowerCase() })
      .onConflictDoNothing({ target: newsletterSubscribers.email });

    res.status(201).json({ message: 'Subscribed to URBANFLEX Private Releases.' });
  } catch (error) {
    console.error('POST /api/newsletter failed:', error);
    res.status(500).json({ error: 'Unable to subscribe right now.' });
  }
});

// ============================================================================
// ADMIN DASHBOARD ROUTES (Owner / Admin Only)
// ============================================================================

app.get('/api/admin/analytics', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    await ensureCatalogSeeded();
    const [
      allOrders,
      allOrderItems,
      allUsers,
      allProducts,
      allVariants,
      allAiRecs,
      allPrefs,
    ] = await Promise.all([
      db.select().from(orders).orderBy(desc(orders.createdAt)),
      db.select().from(orderItems),
      db.select().from(users),
      db.select().from(products),
      db.select().from(productVariants),
      db.select().from(aiRecommendations).orderBy(desc(aiRecommendations.createdAt)),
      db.select().from(customerPreferences),
    ]);

    const totalRevenueCents = allOrders
      .filter((o) => o.status !== 'Cancelled')
      .reduce((sum, o) => sum + o.totalCents, 0);

    const lowStockVariants = allVariants.filter((v) => v.stockQuantity <= 5).length;
    const aiClicksTotal = allAiRecs.reduce((s, r) => s + r.clicksCount, 0);
    const aiConversionsTotal = allAiRecs.reduce((s, r) => s + r.conversionsCount, 0);

    // Sales by department
    const productById = new Map(allProducts.map((p) => [p.id, p]));
    const deptMap = new Map<string, { revenueCents: number; units: number }>([
      ['MEN', { revenueCents: 0, units: 0 }],
      ['WOMEN', { revenueCents: 0, units: 0 }],
    ]);

    const productSales = new Map<number, { units: number; revenueCents: number }>();
    for (const item of allOrderItems) {
      const prod = productById.get(item.productId);
      const rev = item.unitPriceCents * item.quantity;
      if (prod) {
        const currentDept = deptMap.get(prod.department) ?? { revenueCents: 0, units: 0 };
        currentDept.revenueCents += rev;
        currentDept.units += item.quantity;
        deptMap.set(prod.department, currentDept);
      }
      const curProd = productSales.get(item.productId) ?? { units: 0, revenueCents: 0 };
      curProd.units += item.quantity;
      curProd.revenueCents += rev;
      productSales.set(item.productId, curProd);
    }

    const salesByDepartment = Array.from(deptMap.entries()).map(([department, stats]) => ({
      department,
      revenueInr: Math.round(stats.revenueCents / 100),
      units: stats.units,
    }));

    // Revenue timeline (grouped by date)
    const dateMap = new Map<string, { revenueCents: number; orders: number }>();
    for (const o of allOrders) {
      if (o.status === 'Cancelled') continue;
      const day = new Date(o.createdAt).toISOString().slice(0, 10);
      const existing = dateMap.get(day) ?? { revenueCents: 0, orders: 0 };
      existing.revenueCents += o.totalCents;
      existing.orders += 1;
      dateMap.set(day, existing);
    }
    const revenueTimeline = Array.from(dateMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, stats]) => ({
        date,
        revenueInr: Math.round(stats.revenueCents / 100),
        orders: stats.orders,
      }));

    // Popular products
    const stockByProduct = new Map<number, number>();
    for (const v of allVariants) {
      stockByProduct.set(v.productId, (stockByProduct.get(v.productId) ?? 0) + v.stockQuantity);
    }

    const popularProducts = allProducts
      .map((p) => {
        const s = productSales.get(p.id) ?? { units: 0, revenueCents: 0 };
        return {
          id: p.id,
          name: p.name,
          department: p.department,
          subcategory: p.subcategory,
          priceCents: p.priceCents,
          unitsSold: s.units,
          revenueCents: s.revenueCents,
          stockRemaining: stockByProduct.get(p.id) ?? 0,
        };
      })
      .sort((a, b) => b.unitsSold - a.unitsSold || b.revenueCents - a.revenueCents)
      .slice(0, 8);

    const prefById = new Map(allPrefs.map((p) => [p.id, p]));
    const recentAiSessions = allAiRecs.slice(0, 10).map((r) => {
      const pref = prefById.get(r.preferenceId);
      return {
        id: r.id,
        promptText: pref?.promptText ?? '',
        aesthetic: pref?.parsedAesthetic ?? 'Monochrome Luxury',
        department: pref?.preferredDepartment ?? 'ALL',
        clicksCount: r.clicksCount,
        conversionsCount: r.conversionsCount,
        createdAt: r.createdAt,
      };
    });

    res.json({
      kpis: {
        totalRevenueCents,
        totalOrders: allOrders.length,
        totalCustomers: allUsers.length,
        totalProducts: allProducts.filter((p) => p.isActive).length,
        lowStockVariants,
        aiSessionsCount: allAiRecs.length,
        aiClicksTotal,
        aiConversionsTotal,
      },
      salesByDepartment,
      revenueTimeline,
      popularProducts,
      recentAiSessions,
    });
  } catch (error) {
    console.error('GET /api/admin/analytics failed:', error);
    res.status(500).json({ error: 'Unable to load admin analytics.' });
  }
});

app.get('/api/admin/products', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    await ensureCatalogSeeded();
    const [allProducts, allCategories] = await Promise.all([
      db.select().from(products).orderBy(desc(products.createdAt)),
      db.select().from(categories).orderBy(categories.department, categories.name),
    ]);
    const hydrated = await hydrateProducts(allProducts);
    res.json({ products: hydrated, categories: allCategories });
  } catch (error) {
    console.error('GET /api/admin/products failed:', error);
    res.status(500).json({ error: 'Unable to load products.' });
  }
});

const adminCreateProductSchema = z.object({
  name: z.string().trim().min(2).max(160),
  department: z.enum(['MEN', 'WOMEN']),
  subcategory: z.string().trim().min(2).max(80),
  description: z.string().trim().min(10).max(2000),
  priceInr: z.number().min(100).max(5000000),
  compareAtInr: z.number().min(100).max(5000000).nullable().optional(),
  color: z.string().trim().min(2).max(60),
  imageUrl: z.string().trim().optional(),
  sizes: z.array(z.string().trim().min(1)).min(1),
  initialStockPerSize: z.number().int().min(0).max(1000).default(15),
  styleTags: z.array(z.string()).default(['minimalist', 'luxury']),
  occasions: z.array(z.string()).default(['casual', 'party']),
  isTrending: z.boolean().default(false),
  isNewArrival: z.boolean().default(true),
  isBestSeller: z.boolean().default(false),
});

app.post('/api/admin/products', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = adminCreateProductSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid product details.',
      });
    }

    const d = parsed.data;
    const defaultImg = d.subcategory.toLowerCase().includes('sneaker')
      ? STUDIO_IMAGES.sneakers
      : d.subcategory.toLowerCase().includes('shoe')
        ? STUDIO_IMAGES.formalShoes
        : d.department === 'WOMEN'
          ? STUDIO_IMAGES.womens
          : STUDIO_IMAGES.mens;

    const finalImg = d.imageUrl && d.imageUrl.length > 0 ? d.imageUrl : defaultImg;
    if (!isSafeImageUrl(finalImg)) {
      return res.status(400).json({
        error: 'Invalid image format. Upload a PNG/JPG/WebP image or provide an HTTPS URL.',
      });
    }

    // Match or create category
    const catSlug = `${d.department.toLowerCase()}-${d.subcategory.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    let catRow = (
      await db.select().from(categories).where(eq(categories.slug, catSlug)).limit(1)
    )[0];

    if (!catRow) {
      const [insertedCat] = await db
        .insert(categories)
        .values({
          name: d.subcategory,
          slug: catSlug,
          department: d.department,
          description: `${d.department} ${d.subcategory}`,
        })
        .returning();
      catRow = insertedCat;
    }

    const slug = `${d.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString().slice(-5)}`;
    const [created] = await db
      .insert(products)
      .values({
        categoryId: catRow.id,
        name: d.name,
        slug,
        department: d.department,
        subcategory: d.subcategory,
        description: d.description,
        priceCents: Math.round(d.priceInr * 100),
        compareAtCents: d.compareAtInr ? Math.round(d.compareAtInr * 100) : null,
        imageUrl: finalImg,
        imagePosition: 'center',
        color: d.color,
        styleTags: JSON.stringify(d.styleTags),
        occasions: JSON.stringify(d.occasions),
        isTrending: d.isTrending,
        isNewArrival: d.isNewArrival,
        isBestSeller: d.isBestSeller,
        isActive: true,
      })
      .returning();

    const variantValues = d.sizes.map((size, idx) => ({
      productId: created.id,
      sku: `UF-${created.id}-${size.replace(/[^A-Za-z0-9]/g, '').toUpperCase()}-${idx + 1}`,
      size,
      color: d.color,
      stockQuantity: d.initialStockPerSize,
    }));

    await db.insert(productVariants).values(variantValues);
    const [hydrated] = await hydrateProducts([created]);
    res.status(201).json({ product: hydrated });
  } catch (error) {
    console.error('POST /api/admin/products failed:', error);
    res.status(500).json({ error: 'Unable to create product.' });
  }
});

const adminUpdateProductSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  priceInr: z.number().min(100).max(5000000).optional(),
  description: z.string().trim().min(5).max(2000).optional(),
  imageUrl: z.string().trim().optional(),
  isActive: z.boolean().optional(),
  isTrending: z.boolean().optional(),
  isNewArrival: z.boolean().optional(),
  isBestSeller: z.boolean().optional(),
  variantStocks: z
    .array(
      z.object({
        variantId: z.number().int().positive(),
        stockQuantity: z.number().int().min(0).max(5000),
      })
    )
    .optional(),
});

app.patch('/api/admin/products/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }
    const parsed = adminUpdateProductSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid product update payload.' });
    }

    const d = parsed.data;
    if (d.imageUrl && !isSafeImageUrl(d.imageUrl)) {
      return res.status(400).json({ error: 'Invalid image URL.' });
    }

    const updateFields: Partial<typeof products.$inferInsert> = {};
    if (d.name !== undefined) updateFields.name = d.name;
    if (d.priceInr !== undefined) updateFields.priceCents = Math.round(d.priceInr * 100);
    if (d.description !== undefined) updateFields.description = d.description;
    if (d.imageUrl !== undefined) updateFields.imageUrl = d.imageUrl;
    if (d.isActive !== undefined) updateFields.isActive = d.isActive;
    if (d.isTrending !== undefined) updateFields.isTrending = d.isTrending;
    if (d.isNewArrival !== undefined) updateFields.isNewArrival = d.isNewArrival;
    if (d.isBestSeller !== undefined) updateFields.isBestSeller = d.isBestSeller;

    if (Object.keys(updateFields).length > 0) {
      await db.update(products).set(updateFields).where(eq(products.id, id));
    }

    if (d.variantStocks) {
      for (const vs of d.variantStocks) {
        await db
          .update(productVariants)
          .set({ stockQuantity: vs.stockQuantity })
          .where(
            and(
              eq(productVariants.id, vs.variantId),
              eq(productVariants.productId, id)
            )
          );
      }
    }

    const updated = await db.select().from(products).where(eq(products.id, id)).limit(1);
    if (updated.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    const [hydrated] = await hydrateProducts(updated);
    res.json({ product: hydrated });
  } catch (error) {
    console.error('PATCH /api/admin/products/:id failed:', error);
    res.status(500).json({ error: 'Unable to update product.' });
  }
});

app.delete('/api/admin/products/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid product ID.' });
    }

    const referencedInOrders = await db
      .select({ id: orderItems.id })
      .from(orderItems)
      .where(eq(orderItems.productId, id))
      .limit(1);

    if (referencedInOrders.length > 0) {
      await db.update(products).set({ isActive: false }).where(eq(products.id, id));
      return res.json({ archived: true, id });
    }

    await db.delete(products).where(eq(products.id, id));
    res.json({ deleted: true, id });
  } catch (error) {
    console.error('DELETE /api/admin/products/:id failed:', error);
    res.status(500).json({ error: 'Unable to delete product.' });
  }
});

app.get('/api/admin/orders', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const allOrders = await db
      .select({
        order: orders,
        customerEmail: users.email,
      })
      .from(orders)
      .innerJoin(users, eq(orders.userId, users.id))
      .orderBy(desc(orders.createdAt));

    if (allOrders.length === 0) {
      return res.json({ orders: [] });
    }

    const orderIds = allOrders.map((r) => r.order.id);
    const items = await db
      .select()
      .from(orderItems)
      .where(inArray(orderItems.orderId, orderIds));

    const itemsByOrder = new Map<number, Array<typeof orderItems.$inferSelect>>();
    for (const item of items) {
      const list = itemsByOrder.get(item.orderId) ?? [];
      list.push(item);
      itemsByOrder.set(item.orderId, list);
    }

    res.json({
      orders: allOrders.map((row) => ({
        ...row.order,
        customerEmail: row.customerEmail,
        items: itemsByOrder.get(row.order.id) ?? [],
      })),
    });
  } catch (error) {
    console.error('GET /api/admin/orders failed:', error);
    res.status(500).json({ error: 'Unable to load customer orders.' });
  }
});

const adminOrderStatusSchema = z.object({
  status: z.enum(['Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled']),
  trackingCode: z.string().trim().max(80).optional(),
});

app.patch('/api/admin/orders/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }
    const parsed = adminOrderStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid order status.' });
    }

    const [updated] = await db
      .update(orders)
      .set({
        status: parsed.data.status,
        ...(parsed.data.trackingCode !== undefined
          ? { trackingCode: parsed.data.trackingCode }
          : {}),
      })
      .where(eq(orders.id, id))
      .returning();

    if (!updated) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    res.json({ order: updated });
  } catch (error) {
    console.error('PATCH /api/admin/orders/:id failed:', error);
    res.status(500).json({ error: 'Unable to update order.' });
  }
});

app.get('/api/admin/customers', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const [allUsers, allOrders] = await Promise.all([
      db.select().from(users).orderBy(desc(users.createdAt)),
      db.select().from(orders),
    ]);

    const orderStats = new Map<number, { count: number; totalCents: number }>();
    for (const o of allOrders) {
      const s = orderStats.get(o.userId) ?? { count: 0, totalCents: 0 };
      s.count += 1;
      if (o.status !== 'Cancelled') s.totalCents += o.totalCents;
      orderStats.set(o.userId, s);
    }

    res.json({
      customers: allUsers.map((u) => {
        const stats = orderStats.get(u.id) ?? { count: 0, totalCents: 0 };
        return {
          ...u,
          ordersCount: stats.count,
          totalSpentCents: stats.totalCents,
        };
      }),
    });
  } catch (error) {
    console.error('GET /api/admin/customers failed:', error);
    res.status(500).json({ error: 'Unable to load customers.' });
  }
});

export { app };
export default app;
