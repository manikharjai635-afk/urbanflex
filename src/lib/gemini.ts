import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

export interface CatalogItemForAI {
  id: number;
  name: string;
  department: string;
  subcategory: string;
  priceInr: number;
  color: string;
  styleTags: string[];
  occasions: string[];
  description: string;
  availableSizes: string[];
}

export interface AIStylistResult {
  profile: {
    fashionAesthetic: string;
    preferredStyles: string[];
    preferredColors: string[];
    lifestyleOccasions: string[];
    preferredFootwear: string[];
    budgetSummary: string;
    budgetMinInr: number;
    budgetMaxInr: number;
    stylistNote: string;
  };
  recommendations: Array<{
    productId: number;
    categoryGroup: string;
    matchReason: string;
  }>;
  outfits: Array<{
    title: string;
    occasion: string;
    description: string;
    stylingTip: string;
    productIds: number[];
  }>;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please attach your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function generateStylistRecommendations(params: {
  customerDescription: string;
  preferredDepartment: string;
  budgetMaxInr?: number;
  catalog: CatalogItemForAI[];
}): Promise<AIStylistResult> {
  const ai = getGeminiClient();

  const catalogPayload = params.catalog.map((item) => ({
    id: item.id,
    name: item.name,
    dept: item.department,
    cat: item.subcategory,
    priceInr: item.priceInr,
    color: item.color,
    styles: item.styleTags,
    occasions: item.occasions,
    sizes: item.availableSizes,
  }));

  const systemInstruction = `You are the senior AI Personal Stylist for URBANFLEX, a monochrome fashion house specializing in refined men's and women's clothing and footwear. All prices and budgets are in Indian Rupees (₹ / INR).

STRICT RULES:
1. Analyze the customer's personality, lifestyle, occasions, color preferences, clothing styles, footwear preferences, and budget (in ₹ INR).
2. You MUST ONLY recommend products whose exact integer "id" exists in the PROVIDED_CATALOG JSON array below. NEVER invent product IDs, product names, or prices.
3. Recommend between 6 and 10 diverse clothing and footwear products covering relevant categories (such as T-shirts/Tops, Shirts/Dresses, Jeans/Trousers, Jackets/Hoodies, Sneakers, and Formal/Casual Shoes) matching the customer's preferred department (${params.preferredDepartment}) and description.
4. Build 2 to 3 complete, wearable outfits from the PROVIDED_CATALOG. Each outfit MUST contain 3 to 4 valid product IDs from the catalog (e.g., Top + Bottom + Footwear + optional Jacket).
5. Write concise, bespoke, high-fashion "matchReason" explanations (1-2 sentences) linking each product directly to the customer's personality, lifestyle, or aesthetic.
6. If a maximum budget was specified or mentioned by the customer, prioritize items fitting that range while clearly expressing budgetSummary in Indian Rupees (₹).`;

  const userPrompt = `CUSTOMER DESCRIPTION:
"${params.customerDescription}"

PREFERRED DEPARTMENT FILTER: ${params.preferredDepartment}
${params.budgetMaxInr ? `TARGET MAX ITEM BUDGET: ₹${params.budgetMaxInr.toLocaleString('en-IN')}` : 'TARGET BUDGET: Infer from description or recommend refined luxury value in Indian Rupees (₹).'}

PROVIDED_CATALOG (ONLY pick IDs from this exact list; prices are in ₹ INR):
${JSON.stringify(catalogPayload)}`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: userPrompt,
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          profile: {
            type: Type.OBJECT,
            properties: {
              fashionAesthetic: {
                type: Type.STRING,
                description: 'Concise 2-5 word overall fashion aesthetic title',
              },
              preferredStyles: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3 to 5 clothing style descriptors',
              },
              preferredColors: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Preferred color palette names',
              },
              lifestyleOccasions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Key occasions and lifestyle contexts',
              },
              preferredFootwear: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Recommended footwear silhouettes',
              },
              budgetSummary: {
                type: Type.STRING,
                description: 'Concise budget tier summary in Indian Rupees (₹)',
              },
              budgetMinInr: { type: Type.INTEGER },
              budgetMaxInr: { type: Type.INTEGER },
              stylistNote: {
                type: Type.STRING,
                description: '2-3 sentence tailored personal stylist editorial summary',
              },
            },
            required: [
              'fashionAesthetic',
              'preferredStyles',
              'preferredColors',
              'lifestyleOccasions',
              'preferredFootwear',
              'budgetSummary',
              'budgetMinInr',
              'budgetMaxInr',
              'stylistNote',
            ],
          },
          recommendations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                productId: {
                  type: Type.INTEGER,
                  description: 'Exact integer id from PROVIDED_CATALOG',
                },
                categoryGroup: {
                  type: Type.STRING,
                  description:
                    'Category label such as T-Shirts, Tops, Shirts, Dresses, Jeans, Trousers, Hoodies, Jackets, Sneakers, Casual Shoes, Formal Shoes',
                },
                matchReason: {
                  type: Type.STRING,
                  description: 'Tailored reason explaining why this item fits the customer',
                },
              },
              required: ['productId', 'categoryGroup', 'matchReason'],
            },
          },
          outfits: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                occasion: { type: Type.STRING },
                description: { type: Type.STRING },
                stylingTip: { type: Type.STRING },
                productIds: {
                  type: Type.ARRAY,
                  items: { type: Type.INTEGER },
                },
              },
              required: ['title', 'occasion', 'description', 'stylingTip', 'productIds'],
            },
          },
        },
        required: ['profile', 'recommendations', 'outfits'],
      },
    },
  });

  const text = (response.text ?? '').trim();
  if (!text) {
    throw new Error('The AI Stylist returned an empty response. Please try again.');
  }

  return JSON.parse(text) as AIStylistResult;
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export type ChatQuickAction =
  | 'browse_men'
  | 'browse_women'
  | 'browse_shoes'
  | 'track_order'
  | 'open_cart';

export interface ChatBotResult {
  reply: string;
  suggestedProductIds: number[];
  suggestedActions: ChatQuickAction[];
}

export interface OrderLookupForChat {
  orderNumber: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  totalInr: number;
  shippingCity: string;
  trackingCode: string | null;
}

export async function generateChatbotReply(params: {
  message: string;
  history: ChatTurn[];
  catalog: CatalogItemForAI[];
  orderLookup?: OrderLookupForChat | null;
}): Promise<ChatBotResult> {
  const ai = getGeminiClient();

  const compactCatalog = params.catalog.map((item) => ({
    id: item.id,
    name: item.name,
    dept: item.department,
    cat: item.subcategory,
    priceInr: item.priceInr,
    color: item.color,
    sizes: item.availableSizes,
    styles: item.styleTags.slice(0, 4),
    occasions: item.occasions.slice(0, 4),
  }));

  const systemInstruction = `You are the URBANFLEX Shopping & Support Concierge for an Indian clothing and footwear online store.
Tone: Crisp, warm, concise, and helpful (2 to 4 short sentences max per reply unless listing options). Plain text only (no markdown headings or bold asterisks). Always quote prices in ₹ (INR).

STORE FACTS:
- Catalogue: Men's and Women's clothing and shoes ONLY (no accessories).
- Shipping: Free express shipping on orders ₹8,000 and above; flat ₹249 shipping under ₹8,000.
- Billing / Payments: Debit/Credit Card, UPI / Instant Pay (GPay, PhonePe, Paytm), and Cash on Delivery (COD) with zero extra COD fee.
- Returns & Exchanges: 7-day easy size exchange or return on unworn items with tags.
- Order Tracking: Customers can track using their order number (format UF-YYYY-XXXX) on the Track Order page or by pasting it here in chat.
- Admin Panel: Store owner manages products at /admin using the owner Google account.

STRICT RULES:
1. Only mention or recommend products whose exact integer "id" exists in STORE_CATALOG. NEVER invent products, IDs, prices, or policies.
2. Put up to 3 most relevant matching product IDs in "suggestedProductIds" (use [] if the question is purely about shipping, COD, returns, or tracking).
3. Put 0 to 2 relevant navigation chips in "suggestedActions" from: browse_men, browse_women, browse_shoes, track_order, open_cart.
4. If ORDER_LOOKUP data is provided below, report that exact live status, payment mode, total in ₹, city, and tracking code clearly. If the user pasted an order number that was not found, say so politely and suggest checking the order number or opening Track Order.

STORE_CATALOG:
${JSON.stringify(compactCatalog)}${
    params.orderLookup
      ? `\n\nORDER_LOOKUP_RESULT:\n${JSON.stringify(params.orderLookup)}`
      : ''
  }`;

  const priorHistory = params.history.slice(-8).map((turn) => ({
    type: turn.role === 'user' ? ('user_input' as const) : ('model_output' as const),
    content: [{ type: 'text' as const, text: turn.text }],
  }));

  const input =
    priorHistory.length > 0
      ? [
          ...priorHistory,
          { type: 'user_input' as const, content: [{ type: 'text' as const, text: params.message }] },
        ]
      : params.message;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input,
    system_instruction: systemInstruction,
    generation_config: { thinking_level: 'low' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          reply: {
            type: 'string',
            description: 'Helpful concise plain-text reply to the shopper.',
          },
          suggestedProductIds: {
            type: 'array',
            items: { type: 'integer' },
            description: '0 to 3 exact integer product IDs from STORE_CATALOG.',
          },
          suggestedActions: {
            type: 'array',
            items: {
              type: 'string',
              enum: [
                'browse_men',
                'browse_women',
                'browse_shoes',
                'track_order',
                'open_cart',
              ],
            },
            description: '0 to 2 quick navigation action chips.',
          },
        },
        required: ['reply', 'suggestedProductIds', 'suggestedActions'],
      },
    },
  });

  const text = (interaction.output_text ?? '').trim();
  if (!text) {
    throw new Error('The chat assistant returned an empty response. Please try again.');
  }

  const parsed = JSON.parse(text) as Partial<ChatBotResult>;
  return {
    reply: typeof parsed.reply === 'string' && parsed.reply.trim()
      ? parsed.reply.trim()
      : 'How can I help you find clothing or shoes today?',
    suggestedProductIds: Array.isArray(parsed.suggestedProductIds)
      ? parsed.suggestedProductIds.filter((id): id is number => typeof id === 'number')
      : [],
    suggestedActions: Array.isArray(parsed.suggestedActions)
      ? parsed.suggestedActions.filter((a): a is ChatQuickAction =>
          ['browse_men', 'browse_women', 'browse_shoes', 'track_order', 'open_cart'].includes(a)
        )
      : [],
  };
}

