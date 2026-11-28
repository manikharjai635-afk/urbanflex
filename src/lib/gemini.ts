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

  const systemInstruction = `You are the senior AI Personal Stylist for URBANFLEX, a luxury monochrome fashion house specializing in refined men's clothing, women's clothing, footwear, and accessories. All prices and budgets are in Indian Rupees (₹ / INR).

STRICT RULES:
1. Analyze the customer's personality, lifestyle, occasions, color preferences, clothing styles, footwear preferences, and budget (in ₹ INR).
2. You MUST ONLY recommend products whose exact integer "id" exists in the PROVIDED_CATALOG JSON array below. NEVER invent product IDs, product names, or prices.
3. Recommend between 6 and 10 diverse products covering relevant categories (such as T-shirts/Tops, Shirts/Dresses, Jeans/Trousers, Jackets/Hoodies, Sneakers, Formal/Casual Shoes, and Accessories) matching the customer's preferred department (${params.preferredDepartment}) and description. Accessories are unisex and pair well with any department.
4. Build 2 to 3 complete, wearable outfits from the PROVIDED_CATALOG. Each outfit MUST contain 3 to 4 valid product IDs from the catalog (e.g., Top + Bottom + Footwear + optional Jacket/Accessory).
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
                    'Category label such as T-Shirts, Shirts, Dresses, Jeans, Trousers, Jackets, Sneakers, Formal Shoes, Accessories',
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
