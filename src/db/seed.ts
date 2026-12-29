import { count } from 'drizzle-orm';
import { db } from './index.ts';
import { ensureSchemaExists } from './bootstrap.ts';
import { categories, products, productVariants, reviews } from './schema.ts';

export const STUDIO_IMAGES = {
  hero: '/src/assets/images/hero_urbanflex_campaign_1795844882913.jpg',
  mens: '/src/assets/images/mens_luxury_collection_1795844884549.jpg',
  womens: '/src/assets/images/womens_luxury_collection_1795844885862.jpg',
  sneakers: '/src/assets/images/urbanflex_sneakers_studio_1795844886301.jpg',
  formalShoes: '/src/assets/images/urbanflex_formal_shoes_1795844887074.jpg',
  chunkySneakers: '/src/assets/images/fancy_chunky_sneakers_1798349440952.jpg',
  partyShirt: '/src/assets/images/fancy_party_shirt_1798349440858.jpg',
  womenCoord: '/src/assets/images/fancy_women_coord_1798349441756.jpg',
  blockHeels: '/src/assets/images/fancy_block_heels_1798349439946.jpg',
  suedeLoafers: '/src/assets/images/fancy_suede_loafers_1798349442171.jpg',
  satinDress: '/src/assets/images/fancy_satin_dress_1798349441195.jpg',
};

const SEED_CATEGORIES = [
  // MEN
  { name: 'T-Shirts', slug: 'men-t-shirts', department: 'MEN', description: 'Heavyweight architectural jersey tees' },
  { name: 'Shirts', slug: 'men-shirts', department: 'MEN', description: 'Crisp tailored shirting and overshirts' },
  { name: 'Jeans', slug: 'men-jeans', department: 'MEN', description: 'Selvedge and washed monochrome denim' },
  { name: 'Trousers', slug: 'men-trousers', department: 'MEN', description: 'Pleated wool and technical tailored trousers' },
  { name: 'Hoodies', slug: 'men-hoodies', department: 'MEN', description: 'Structured 480gsm loopback fleece' },
  { name: 'Jackets', slug: 'men-jackets', department: 'MEN', description: 'Architectural bombers, coats, and outerwear' },
  { name: 'Sneakers', slug: 'men-sneakers', department: 'MEN', description: 'Minimalist Italian leather low-tops' },
  { name: 'Casual Shoes', slug: 'men-casual-shoes', department: 'MEN', description: 'Chelsea boots and modern loafers' },
  { name: 'Formal Shoes', slug: 'men-formal-shoes', department: 'MEN', description: 'Calfskin derbies and evening oxfords' },
  // WOMEN
  { name: 'Tops', slug: 'women-tops', department: 'WOMEN', description: 'Silk camisoles and sculpted knitwear' },
  { name: 'T-Shirts', slug: 'women-t-shirts', department: 'WOMEN', description: 'Refined organic pima cotton silhouettes' },
  { name: 'Dresses', slug: 'women-dresses', department: 'WOMEN', description: 'Architectural midi and evening dresses' },
  { name: 'Jeans', slug: 'women-jeans', department: 'WOMEN', description: 'High-rise tailored straight and wide denim' },
  { name: 'Trousers', slug: 'women-trousers', department: 'WOMEN', description: 'Fluid wide-leg wool and crepe trousers' },
  { name: 'Jackets', slug: 'women-jackets', department: 'WOMEN', description: 'Structured blazers and minimalist wool coats' },
  { name: 'Sneakers', slug: 'women-sneakers', department: 'WOMEN', description: 'Monochrome court and sculptural leather trainers' },
  { name: 'Casual Shoes', slug: 'women-casual-shoes', department: 'WOMEN', description: 'Architectural ankle boots and sleek mules' },
];

interface SeedProduct {
  categorySlug: string;
  name: string;
  slug: string;
  department: 'MEN' | 'WOMEN';
  subcategory: string;
  description: string;
  priceCents: number;
  compareAtCents?: number;
  imageUrl: string;
  imagePosition: string;
  color: string;
  sizes: string[];
  styleTags: string[];
  occasions: string[];
  isTrending?: boolean;
  isNewArrival?: boolean;
  isBestSeller?: boolean;
}

const SEED_PRODUCTS: SeedProduct[] = [
  // MEN (12 items covering all 9 categories)
  {
    categorySlug: 'men-t-shirts',
    name: 'Monolith 320gsm Heavyweight Tee',
    slug: 'monolith-heavyweight-tee-white',
    department: 'MEN',
    subcategory: 'T-Shirts',
    description:
      'Cut from combed 320gsm organic cotton jersey with a structured mock-rib collar and clean boxy drape. Designed to anchor layered evening looks or stand alone with tailored trousers.',
    priceCents: 329900,
    imageUrl: STUDIO_IMAGES.mens,
    imagePosition: '50% 25%',
    color: 'Chalk White',
    sizes: ['S', 'M', 'L', 'XL'],
    styleTags: ['minimalist', 'modern', 'streetwear', 'classic'],
    occasions: ['college', 'casual', 'party', 'everyday'],
    isBestSeller: true,
    isTrending: true,
  },
  {
    categorySlug: 'men-t-shirts',
    name: 'Obsidian Mercerised Crew Tee',
    slug: 'obsidian-mercerised-crew-tee',
    department: 'MEN',
    subcategory: 'T-Shirts',
    description:
      'Ultra-smooth mercerised Pima cotton in deep matte obsidian with a subtle tonal sheen. Holds a crisp silhouette from morning lectures to late-night dinners.',
    priceCents: 349900,
    imageUrl: STUDIO_IMAGES.hero,
    imagePosition: '42% 24%',
    color: 'Obsidian Black',
    sizes: ['S', 'M', 'L', 'XL'],
    styleTags: ['minimalist', 'classy', 'luxury', 'smart-casual'],
    occasions: ['college', 'casual', 'date', 'party'],
    isNewArrival: true,
  },
  {
    categorySlug: 'men-shirts',
    name: 'Atelier Poplin Concealed-Placket Shirt',
    slug: 'atelier-poplin-shirt-white',
    department: 'MEN',
    subcategory: 'Shirts',
    description:
      'High-density Italian cotton poplin engineered with a clean concealed button placket and architectural French cuffs. Crisp enough for formal evenings and sharp under a bomber.',
    priceCents: 649900,
    imageUrl: STUDIO_IMAGES.mens,
    imagePosition: '50% 30%',
    color: 'Pure White',
    sizes: ['S', 'M', 'L', 'XL'],
    styleTags: ['classy', 'tailored', 'minimalist', 'luxury'],
    occasions: ['office', 'formal', 'party', 'date'],
    isBestSeller: true,
  },
  {
    categorySlug: 'men-shirts',
    name: 'Graphite Technical Overshirt',
    slug: 'graphite-technical-overshirt',
    department: 'MEN',
    subcategory: 'Shirts',
    description:
      'Matte water-repellent Japanese twill overshirt finished with concealed matte silver snaps. Built for effortless transitional layering over monochrome basics.',
    priceCents: 799900,
    imageUrl: STUDIO_IMAGES.hero,
    imagePosition: '42% 30%',
    color: 'Charcoal',
    sizes: ['S', 'M', 'L', 'XL'],
    styleTags: ['modern', 'urban', 'smart-casual', 'minimalist'],
    occasions: ['college', 'casual', 'travel', 'office'],
    isNewArrival: true,
    isTrending: true,
  },
  {
    categorySlug: 'men-jeans',
    name: 'Noir Selvedge Tapered Denim',
    slug: 'noir-selvedge-tapered-denim',
    department: 'MEN',
    subcategory: 'Jeans',
    description:
      '13.5oz sulfur-dyed black selvedge denim cut with a refined slim-tapered leg and satin silver rivets. Breaks in cleanly while preserving its deep pitch-black finish.',
    priceCents: 749900,
    imageUrl: STUDIO_IMAGES.mens,
    imagePosition: '50% 72%',
    color: 'Obsidian Black',
    sizes: ['30', '32', '34', '36'],
    styleTags: ['modern', 'streetwear', 'minimalist', 'casual'],
    occasions: ['college', 'casual', 'party', 'weekend'],
    isBestSeller: true,
    isTrending: true,
  },
  {
    categorySlug: 'men-trousers',
    name: 'Sovereign Charcoal Wool Trousers',
    slug: 'sovereign-charcoal-wool-trousers',
    department: 'MEN',
    subcategory: 'Trousers',
    description:
      'Virgin Merino wool blend tailored with a sharp single front crease, clean waistband tab, and subtle ankle taper. Elevates sneakers and formal shoes alike.',
    priceCents: 899900,
    compareAtCents: 1099900,
    imageUrl: STUDIO_IMAGES.mens,
    imagePosition: '50% 68%',
    color: 'Charcoal Grey',
    sizes: ['30', '32', '34', '36'],
    styleTags: ['classy', 'tailored', 'luxury', 'smart-casual'],
    occasions: ['office', 'formal', 'party', 'date'],
    isTrending: true,
    isBestSeller: true,
  },
  {
    categorySlug: 'men-hoodies',
    name: 'Sculpted 480gsm Architectural Hoodie',
    slug: 'sculpted-architectural-hoodie-black',
    department: 'MEN',
    subcategory: 'Hoodies',
    description:
      'Double-lined hood with zero drawcords and dropped architectural shoulders crafted from 480gsm French terry. Delivers refined luxury presence to relaxed days.',
    priceCents: 699900,
    imageUrl: STUDIO_IMAGES.hero,
    imagePosition: '42% 35%',
    color: 'Obsidian Black',
    sizes: ['S', 'M', 'L', 'XL'],
    styleTags: ['streetwear', 'minimalist', 'modern', 'relaxed'],
    occasions: ['college', 'casual', 'travel', 'weekend'],
    isNewArrival: true,
    isTrending: true,
  },
  {
    categorySlug: 'men-jackets',
    name: 'Vanguard Matte Structured Bomber',
    slug: 'vanguard-matte-structured-bomber',
    department: 'MEN',
    subcategory: 'Jackets',
    description:
      'Clean-lined matte wool-tech bomber jacket featuring brushed gunmetal two-way hardware and structured rib trims. Effortless polish from campus to evening cocktails.',
    priceCents: 1299900,
    compareAtCents: 1549900,
    imageUrl: STUDIO_IMAGES.mens,
    imagePosition: '50% 22%',
    color: 'Obsidian Black',
    sizes: ['S', 'M', 'L', 'XL'],
    styleTags: ['luxury', 'modern', 'classy', 'urban'],
    occasions: ['party', 'college', 'casual', 'date'],
    isBestSeller: true,
    isTrending: true,
  },
  {
    categorySlug: 'men-jackets',
    name: 'Architectural Double-Faced Wool Overcoat',
    slug: 'architectural-wool-overcoat-black',
    department: 'MEN',
    subcategory: 'Jackets',
    description:
      'Full-length tailored overcoat in double-faced Italian wool-cashmere with crisp notched lapels and clean horn buttons. A signature silhouette for commanding presence.',
    priceCents: 1899900,
    imageUrl: STUDIO_IMAGES.hero,
    imagePosition: '42% 28%',
    color: 'Obsidian Black',
    sizes: ['S', 'M', 'L', 'XL'],
    styleTags: ['luxury', 'classy', 'tailored', 'formal'],
    occasions: ['formal', 'office', 'party', 'winter'],
    isNewArrival: true,
  },
  {
    categorySlug: 'men-sneakers',
    name: 'Apex Low-Top Nappa Sneakers',
    slug: 'apex-low-top-nappa-sneakers',
    department: 'MEN',
    subcategory: 'Sneakers',
    description:
      'Hand-lasted matte black Italian Nappa leather upper set on a contrast chalk white Margom rubber sole with a brushed silver heel stabilizer.',
    priceCents: 1099900,
    imageUrl: STUDIO_IMAGES.sneakers,
    imagePosition: '50% 50%',
    color: 'Black & White',
    sizes: ['40', '41', '42', '43', '44', '45'],
    styleTags: ['minimalist', 'luxury', 'modern', 'streetwear'],
    occasions: ['college', 'casual', 'party', 'everyday'],
    isTrending: true,
    isBestSeller: true,
  },
  {
    categorySlug: 'men-casual-shoes',
    name: 'Mercer Calfskin Chelsea Boots',
    slug: 'mercer-calfskin-chelsea-boots',
    department: 'MEN',
    subcategory: 'Casual Shoes',
    description:
      'Sleek matte black box-calf Chelsea boots engineered on a streamlined Blake-stitched leather-and-rubber lug sole. Pairs seamlessly with tapered denim or wool trousers.',
    priceCents: 1349900,
    imageUrl: STUDIO_IMAGES.formalShoes,
    imagePosition: '78% 55%',
    color: 'Matte Black',
    sizes: ['40', '41', '42', '43', '44'],
    styleTags: ['classy', 'modern', 'smart-casual', 'luxury'],
    occasions: ['party', 'date', 'casual', 'office'],
    isTrending: true,
    isNewArrival: true,
  },
  {
    categorySlug: 'men-formal-shoes',
    name: 'Belgravia Gloss Calfskin Derby',
    slug: 'belgravia-gloss-calfskin-derby',
    department: 'MEN',
    subcategory: 'Formal Shoes',
    description:
      'Hand-burnished full-grain Italian calfskin formal derbies with a chiselled almond toe and leather-stacked heel. Crafted for boardrooms, galas, and formal celebrations.',
    priceCents: 1449900,
    imageUrl: STUDIO_IMAGES.formalShoes,
    imagePosition: '24% 58%',
    color: 'Obsidian Black',
    sizes: ['40', '41', '42', '43', '44', '45'],
    styleTags: ['formal', 'classy', 'luxury', 'tailored'],
    occasions: ['formal', 'office', 'wedding', 'party'],
    isBestSeller: true,
  },

  // WOMEN (10 items covering all 8 categories)
  {
    categorySlug: 'women-tops',
    name: 'Lumiere Bias-Cut Silk Camisole',
    slug: 'lumiere-bias-cut-silk-camisole',
    department: 'WOMEN',
    subcategory: 'Tops',
    description:
      'Fluid 22-momme mulberry silk top in luminous alabaster ivory with an architectural scoop neckline. Effortlessly layers beneath structured blazers or stands alone for evening.',
    priceCents: 549900,
    imageUrl: STUDIO_IMAGES.womens,
    imagePosition: '50% 34%',
    color: 'Alabaster White',
    sizes: ['XS', 'S', 'M', 'L'],
    styleTags: ['luxury', 'classy', 'minimalist', 'chic'],
    occasions: ['party', 'date', 'office', 'formal'],
    isBestSeller: true,
    isTrending: true,
  },
  {
    categorySlug: 'women-t-shirts',
    name: 'Forma Sculpted Pima Cotton Tee',
    slug: 'forma-sculpted-pima-tee',
    department: 'WOMEN',
    subcategory: 'T-Shirts',
    description:
      'Tailored crewneck tee crafted from crisp Peruvian Pima cotton with softly structured shoulders and a clean tuck-ready hem.',
    priceCents: 299900,
    imageUrl: STUDIO_IMAGES.hero,
    imagePosition: '58% 28%',
    color: 'Chalk White',
    sizes: ['XS', 'S', 'M', 'L'],
    styleTags: ['minimalist', 'modern', 'casual', 'clean'],
    occasions: ['college', 'casual', 'office', 'everyday'],
    isNewArrival: true,
  },
  {
    categorySlug: 'women-dresses',
    name: 'Nocturne Architectural Midi Dress',
    slug: 'nocturne-architectural-midi-dress',
    department: 'WOMEN',
    subcategory: 'Dresses',
    description:
      'Sculptural black compact-knit column midi dress featuring razor-clean seaming, a refined square neckline, and a subtle back vent for effortless evening movement.',
    priceCents: 1199900,
    compareAtCents: 1449900,
    imageUrl: STUDIO_IMAGES.womens,
    imagePosition: '50% 42%',
    color: 'Obsidian Black',
    sizes: ['XS', 'S', 'M', 'L'],
    styleTags: ['luxury', 'classy', 'minimalist', 'evening'],
    occasions: ['party', 'formal', 'date', 'cocktail'],
    isTrending: true,
    isBestSeller: true,
  },
  {
    categorySlug: 'women-jeans',
    name: 'Kinetix High-Rise Noir Straight Jeans',
    slug: 'kinetix-high-rise-noir-jeans',
    department: 'WOMEN',
    subcategory: 'Jeans',
    description:
      'Clean-wash pitch black organic cotton denim engineered with a waist-defining high rise, elongated straight leg, and matte silver hardware.',
    priceCents: 699900,
    imageUrl: STUDIO_IMAGES.hero,
    imagePosition: '58% 66%',
    color: 'Obsidian Black',
    sizes: ['24', '26', '28', '30', '32'],
    styleTags: ['modern', 'minimalist', 'streetwear', 'casual'],
    occasions: ['college', 'casual', 'weekend', 'party'],
    isNewArrival: true,
  },
  {
    categorySlug: 'women-trousers',
    name: 'Palazzo Wide-Leg Charcoal Wool Trousers',
    slug: 'palazzo-wide-leg-wool-trousers',
    department: 'WOMEN',
    subcategory: 'Trousers',
    description:
      'High-waisted wide-leg tailored trousers draped in fine charcoal virgin wool with deep front pleats and floor-skimming architectural volume.',
    priceCents: 949900,
    imageUrl: STUDIO_IMAGES.womens,
    imagePosition: '50% 70%',
    color: 'Charcoal Grey',
    sizes: ['XS', 'S', 'M', 'L'],
    styleTags: ['classy', 'tailored', 'luxury', 'modern'],
    occasions: ['office', 'formal', 'party', 'date'],
    isTrending: true,
    isBestSeller: true,
  },
  {
    categorySlug: 'women-jackets',
    name: 'Atelier Structured Peak-Lapel Blazer',
    slug: 'atelier-structured-blazer-black',
    department: 'WOMEN',
    subcategory: 'Jackets',
    description:
      'Single-breasted obsidian wool-crepe blazer tailored with architectural shoulders, satin lining, and clean jetted pockets. Transitions seamlessly from boardroom to cocktail hour.',
    priceCents: 1399900,
    compareAtCents: 1699900,
    imageUrl: STUDIO_IMAGES.womens,
    imagePosition: '50% 25%',
    color: 'Obsidian Black',
    sizes: ['XS', 'S', 'M', 'L'],
    styleTags: ['luxury', 'classy', 'tailored', 'modern'],
    occasions: ['office', 'party', 'formal', 'college'],
    isBestSeller: true,
    isTrending: true,
  },
  {
    categorySlug: 'women-jackets',
    name: 'Slate Cropped Architectural Wool Jacket',
    slug: 'slate-cropped-wool-jacket',
    department: 'WOMEN',
    subcategory: 'Jackets',
    description:
      'Boxy cropped jacket in brushed charcoal melton wool with concealed silver snap closures. Pairs sharply with high-rise trousers or denim.',
    priceCents: 1149900,
    imageUrl: STUDIO_IMAGES.hero,
    imagePosition: '58% 34%',
    color: 'Charcoal',
    sizes: ['XS', 'S', 'M', 'L'],
    styleTags: ['minimalist', 'modern', 'urban', 'smart-casual'],
    occasions: ['college', 'casual', 'office', 'travel'],
    isNewArrival: true,
  },
  {
    categorySlug: 'women-sneakers',
    name: 'Vela Monochrome Court Leather Sneakers',
    slug: 'vela-monochrome-court-sneakers',
    department: 'WOMEN',
    subcategory: 'Sneakers',
    description:
      'Supple Italian calfskin low-top trainers finished with tonal stitched paneling, a crisp chalk sole, and a satin silver heel clip.',
    priceCents: 999900,
    imageUrl: STUDIO_IMAGES.sneakers,
    imagePosition: '50% 50%',
    color: 'Black & White',
    sizes: ['36', '37', '38', '39', '40', '41'],
    styleTags: ['minimalist', 'modern', 'luxury', 'casual'],
    occasions: ['college', 'casual', 'travel', 'everyday'],
    isTrending: true,
    isNewArrival: true,
  },
  {
    categorySlug: 'women-casual-shoes',
    name: 'Sable Sculpted Heel Ankle Boots',
    slug: 'sable-sculpted-heel-ankle-boots',
    department: 'WOMEN',
    subcategory: 'Casual Shoes',
    description:
      'Glove-soft black calfskin ankle boots elevated on an architectural 55mm architectural block heel. Built for all-day poise and understated edge.',
    priceCents: 1249900,
    imageUrl: STUDIO_IMAGES.formalShoes,
    imagePosition: '76% 52%',
    color: 'Obsidian Black',
    sizes: ['36', '37', '38', '39', '40'],
    styleTags: ['classy', 'luxury', 'modern', 'chic'],
    occasions: ['party', 'office', 'date', 'casual'],
    isBestSeller: true,
  },

  // BUDGET FANCY COLLECTION — MEN (6 items, ₹699–₹1,999)
  {
    categorySlug: 'men-sneakers',
    name: 'RetroFlex Chunky Mesh Sneakers',
    slug: 'retroflex-chunky-mesh-sneakers',
    department: 'MEN',
    subcategory: 'Sneakers',
    description:
      'Breathable sculpted mesh and faux-suede chunky runner sneakers with cushioned EVA outsole for all-day street comfort. Trending dad-shoe silhouette at an everyday price.',
    priceCents: 149900,
    compareAtCents: 349900,
    imageUrl: STUDIO_IMAGES.chunkySneakers,
    imagePosition: '50% 52%',
    color: 'Chalk, Sand & Charcoal',
    sizes: ['40', '41', '42', '43', '44'],
    styleTags: ['trendy', 'streetwear', 'casual', 'budget'],
    occasions: ['college', 'casual', 'travel', 'everyday'],
    isTrending: true,
    isNewArrival: true,
    isBestSeller: true,
  },
  {
    categorySlug: 'men-shirts',
    name: 'SatinLine Mandarin Party Shirt',
    slug: 'satinline-mandarin-party-shirt',
    department: 'MEN',
    subcategory: 'Shirts',
    description:
      'Slim-fit stretch cotton-satin party shirt featuring tonal sheen front panels and a crisp mandarin collar. Ready for club nights, weddings, and festive dinners.',
    priceCents: 99900,
    compareAtCents: 229900,
    imageUrl: STUDIO_IMAGES.partyShirt,
    imagePosition: '50% 24%',
    color: 'Matte Black & Graphite',
    sizes: ['S', 'M', 'L', 'XL'],
    styleTags: ['fancy', 'party', 'modern', 'budget'],
    occasions: ['party', 'wedding', 'date', 'cocktail'],
    isTrending: true,
    isNewArrival: true,
    isBestSeller: true,
  },
  {
    categorySlug: 'men-casual-shoes',
    name: 'Sovereign Tan Suede Penny Loafers',
    slug: 'sovereign-tan-suede-penny-loafers',
    department: 'MEN',
    subcategory: 'Casual Shoes',
    description:
      'Soft brushed-suede slip-on penny loafers with crisp contrast stitching, padded memory insole, and flexible low stacked sole. Instant upgrade for chinos, jeans, or ethnic wear.',
    priceCents: 179900,
    compareAtCents: 399900,
    imageUrl: STUDIO_IMAGES.suedeLoafers,
    imagePosition: '50% 54%',
    color: 'Espresso Tan',
    sizes: ['40', '41', '42', '43', '44'],
    styleTags: ['fancy', 'classic', 'smart-casual', 'budget'],
    occasions: ['party', 'office', 'wedding', 'casual'],
    isTrending: true,
    isNewArrival: true,
  },
  {
    categorySlug: 'men-t-shirts',
    name: 'Ribbed Luxe Stretch Polo Tee',
    slug: 'ribbed-luxe-stretch-polo-tee',
    department: 'MEN',
    subcategory: 'T-Shirts',
    description:
      'Soft breathable cotton-blend slim polo tee with subtle silky sheen and neat stand collar. Pairs effortlessly with denim or dress trousers for smart everyday outings.',
    priceCents: 69900,
    compareAtCents: 159900,
    imageUrl: STUDIO_IMAGES.partyShirt,
    imagePosition: '50% 20%',
    color: 'Obsidian Black',
    sizes: ['S', 'M', 'L', 'XL'],
    styleTags: ['smart-casual', 'modern', 'trendy', 'budget'],
    occasions: ['college', 'casual', 'date', 'office'],
    isNewArrival: true,
  },
  {
    categorySlug: 'men-trousers',
    name: 'Metro Tapered Stretch Chino Trousers',
    slug: 'metro-tapered-stretch-chino-trousers',
    department: 'MEN',
    subcategory: 'Trousers',
    description:
      'Wrinkle-resistant four-way stretch slim-tapered trousers with clean flat front and deep side pockets. Tailored office-to-evening fit without breaking the budget.',
    priceCents: 119900,
    compareAtCents: 249900,
    imageUrl: STUDIO_IMAGES.partyShirt,
    imagePosition: '50% 72%',
    color: 'Charcoal Grey',
    sizes: ['30', '32', '34', '36'],
    styleTags: ['tailored', 'smart-casual', 'classic', 'budget'],
    occasions: ['office', 'casual', 'party', 'travel'],
    isNewArrival: true,
    isBestSeller: true,
  },
  {
    categorySlug: 'men-formal-shoes',
    name: 'Club Classic Matte Suede Loafers',
    slug: 'club-classic-matte-suede-loafers',
    department: 'MEN',
    subcategory: 'Formal Shoes',
    description:
      'Lightweight dress slip-on loafers crafted in velvety mocha suede with cushioned heel collar and anti-slip outsole. Sharp choice for receptions, office days, and smart parties.',
    priceCents: 199900,
    compareAtCents: 449900,
    imageUrl: STUDIO_IMAGES.suedeLoafers,
    imagePosition: '50% 50%',
    color: 'Walnut Brown',
    sizes: ['40', '41', '42', '43', '44'],
    styleTags: ['formal', 'fancy', 'classic', 'budget'],
    occasions: ['wedding', 'office', 'formal', 'party'],
    isNewArrival: true,
  },

  // BUDGET FANCY COLLECTION — WOMEN (6 items, ₹649–₹1,599)
  {
    categorySlug: 'women-tops',
    name: 'Aura Pearl Ribbed Knit Top',
    slug: 'aura-pearl-ribbed-knit-top',
    department: 'WOMEN',
    subcategory: 'Tops',
    description:
      'Figure-flattering soft ribbed knit mock-neck top in radiant pearl ivory with elbow-length sleeves. Easy tuck-in staple that looks styled for brunch, work, or evenings.',
    priceCents: 89900,
    compareAtCents: 199900,
    imageUrl: STUDIO_IMAGES.womenCoord,
    imagePosition: '50% 24%',
    color: 'Ivory Pearl',
    sizes: ['XS', 'S', 'M', 'L'],
    styleTags: ['fancy', 'chic', 'trendy', 'budget'],
    occasions: ['office', 'casual', 'date', 'party'],
    isTrending: true,
    isNewArrival: true,
    isBestSeller: true,
  },
  {
    categorySlug: 'women-casual-shoes',
    name: 'Champagne Strappy Block-Heel Sandals',
    slug: 'champagne-strappy-block-heel-sandals',
    department: 'WOMEN',
    subcategory: 'Casual Shoes',
    description:
      'Metallic champagne-gold crisscross strappy sandals set on a sturdy cushioned 2.5-inch block heel. Glides from festive dinners to wedding dance floors in comfort.',
    priceCents: 129900,
    compareAtCents: 299900,
    imageUrl: STUDIO_IMAGES.blockHeels,
    imagePosition: '50% 52%',
    color: 'Champagne Gold',
    sizes: ['36', '37', '38', '39', '40', '41'],
    styleTags: ['fancy', 'party', 'chic', 'budget'],
    occasions: ['wedding', 'party', 'date', 'cocktail'],
    isTrending: true,
    isNewArrival: true,
    isBestSeller: true,
  },
  {
    categorySlug: 'women-dresses',
    name: 'VelvetGlow Satin Cowl-Neck Midi Dress',
    slug: 'velvetglow-satin-cowl-neck-midi-dress',
    department: 'WOMEN',
    subcategory: 'Dresses',
    description:
      'Lustrous emerald-black bias-cut satin midi dress featuring a soft draped cowl neckline and fluid flared hem. Effortless evening glamour at an unbeatable value.',
    priceCents: 159900,
    compareAtCents: 349900,
    imageUrl: STUDIO_IMAGES.satinDress,
    imagePosition: '50% 34%',
    color: 'Emerald Noir',
    sizes: ['XS', 'S', 'M', 'L'],
    styleTags: ['fancy', 'evening', 'party', 'budget'],
    occasions: ['party', 'date', 'cocktail', 'wedding'],
    isTrending: true,
    isNewArrival: true,
    isBestSeller: true,
  },
  {
    categorySlug: 'women-sneakers',
    name: 'AeroChic Chunky Platform Sneakers',
    slug: 'aerochic-chunky-platform-sneakers',
    department: 'WOMEN',
    subcategory: 'Sneakers',
    description:
      'Trendy lightweight mesh-and-suede platform sneakers in neutral sand, ivory, and slate grey. Extra bounce footbed pairs effortlessly with jeans, dresses, or co-ords.',
    priceCents: 139900,
    compareAtCents: 319900,
    imageUrl: STUDIO_IMAGES.chunkySneakers,
    imagePosition: '50% 52%',
    color: 'Sand & Ivory',
    sizes: ['36', '37', '38', '39', '40', '41'],
    styleTags: ['trendy', 'casual', 'streetwear', 'budget'],
    occasions: ['college', 'casual', 'travel', 'everyday'],
    isTrending: true,
    isNewArrival: true,
  },
  {
    categorySlug: 'women-trousers',
    name: 'LuxePleat High-Waist Wide Trousers',
    slug: 'luxepleat-high-waist-wide-trousers',
    department: 'WOMEN',
    subcategory: 'Trousers',
    description:
      'Flowy high-rise wide-leg pleated trousers in crease-resistant pearl beige crepe fabric. Elongating tailored drape ideal for office wear, brunch dates, and airport looks.',
    priceCents: 109900,
    compareAtCents: 239900,
    imageUrl: STUDIO_IMAGES.womenCoord,
    imagePosition: '50% 66%',
    color: 'Pearl Beige',
    sizes: ['XS', 'S', 'M', 'L'],
    styleTags: ['chic', 'tailored', 'trendy', 'budget'],
    occasions: ['office', 'casual', 'date', 'travel'],
    isNewArrival: true,
    isBestSeller: true,
  },
  {
    categorySlug: 'women-t-shirts',
    name: 'BreezeFit Soft Ribbed Crew Tee',
    slug: 'breezefit-soft-ribbed-crew-tee',
    department: 'WOMEN',
    subcategory: 'T-Shirts',
    description:
      'Ultra-soft stretchy cotton-ribbed slim tee in clean cream ivory designed to resist pilling and fading. An affordable everyday hero layered under jackets or worn solo.',
    priceCents: 64900,
    compareAtCents: 139900,
    imageUrl: STUDIO_IMAGES.womenCoord,
    imagePosition: '50% 22%',
    color: 'Cream Ivory',
    sizes: ['XS', 'S', 'M', 'L'],
    styleTags: ['minimalist', 'casual', 'trendy', 'budget'],
    occasions: ['college', 'casual', 'everyday', 'weekend'],
    isNewArrival: true,
  },
];

let seedPromise: Promise<void> | null = null;

export async function ensureCatalogSeeded(): Promise<void> {
  if (seedPromise) {
    return seedPromise;
  }

  seedPromise = (async () => {
    try {
      await ensureSchemaExists();
      const [{ value: existingProductsCount }] = await db
        .select({ value: count() })
        .from(products);

      if (Number(existingProductsCount) > 0) {
        return;
      }

      // 1. Seed categories idempotently
      await db
        .insert(categories)
        .values(SEED_CATEGORIES)
        .onConflictDoNothing({ target: categories.slug });

      const allCategories = await db.select().from(categories);
      const categoryBySlug = new Map(allCategories.map((c) => [c.slug, c.id]));

      // 2. Seed products and variants
      const insertedProducts: Array<{ id: number; slug: string }> = [];

      for (const item of SEED_PRODUCTS) {
        const categoryId = categoryBySlug.get(item.categorySlug);
        if (!categoryId) continue;

        const [created] = await db
          .insert(products)
          .values({
            categoryId,
            name: item.name,
            slug: item.slug,
            department: item.department,
            subcategory: item.subcategory,
            description: item.description,
            priceCents: item.priceCents,
            compareAtCents: item.compareAtCents ?? null,
            imageUrl: item.imageUrl,
            imagePosition: item.imagePosition,
            color: item.color,
            styleTags: JSON.stringify(item.styleTags),
            occasions: JSON.stringify(item.occasions),
            isTrending: Boolean(item.isTrending),
            isNewArrival: Boolean(item.isNewArrival),
            isBestSeller: Boolean(item.isBestSeller),
            isActive: true,
            ratingAvg: 4.8,
            reviewCount: 0,
          })
          .onConflictDoNothing({ target: products.slug })
          .returning({ id: products.id, slug: products.slug });

        if (created) {
          insertedProducts.push(created);
          const variantsToInsert = item.sizes.map((size, idx) => ({
            productId: created.id,
            sku: `UF-${created.id}-${size.replace(/[^A-Za-z0-9]/g, '').toUpperCase()}-${idx + 1}`,
            size,
            color: item.color,
            stockQuantity: 12 + ((created.id * 3 + idx * 5) % 18),
          }));

          await db
            .insert(productVariants)
            .values(variantsToInsert)
            .onConflictDoNothing({ target: productVariants.sku });
        }
      }

      // 3. Seed authentic customer reviews
      const productBySlug = new Map(insertedProducts.map((p) => [p.slug, p.id]));
      const seedReviews = [
        {
          slug: 'vanguard-matte-structured-bomber',
          authorName: 'Arjun Mehta',
          authorRole: 'Product Designer, Mumbai',
          rating: 5,
          title: 'Sharp drape and zero visual noise',
          comment:
            'The AI Personal Stylist paired this bomber with the Charcoal Wool Trousers and Apex Sneakers for my daily studio-to-dinner schedule. The matte finish looks twice its price.',
        },
        {
          slug: 'atelier-structured-blazer-black',
          authorName: 'Elena Rostova',
          authorRole: 'Creative Director, London',
          rating: 5,
          title: 'Architectural tailoring that holds all day',
          comment:
            'Replaced three average blazers in my closet with this single piece. Clean shoulder line, crisp lapels, and it transitions effortlessly over the silk camisole.',
        },
        {
          slug: 'apex-low-top-nappa-sneakers',
          authorName: 'Devon Brooks',
          authorRole: 'Architecture Fellow, Chicago',
          rating: 5,
          title: 'My go-to pair for campus and evenings',
          comment:
            'Zero break-in time. The brushed silver heel clip gives just enough contrast against the matte black Nappa leather without shouting for attention.',
        },
        {
          slug: 'nocturne-architectural-midi-dress',
          authorName: 'Clara Chen',
          authorRole: 'Gallery Curator, Singapore',
          rating: 5,
          title: 'Sculpted fit with genuine comfort',
          comment:
            'Compact knit feels substantial and never creases during travel. Wore it straight from an exhibition opening to dinner with the Sable Ankle Boots.',
        },
        {
          slug: 'sovereign-charcoal-wool-trousers',
          authorName: 'Marcus Vance',
          authorRole: 'Brand Strategist, New York',
          rating: 5,
          title: 'Tailored right out of the box',
          comment:
            'The pleat drape and ankle taper hit right on the top of my sneakers and Chelsea boots. Easily the most versatile trousers I own.',
        },
      ];

      for (const r of seedReviews) {
        const pid = productBySlug.get(r.slug);
        if (!pid) continue;
        await db.insert(reviews).values({
          productId: pid,
          authorName: r.authorName,
          authorRole: r.authorRole,
          rating: r.rating,
          title: r.title,
          comment: r.comment,
        });
      }
    } catch (error) {
      seedPromise = null;
      console.error('Catalog seed error:', error);
      throw error;
    }
  })();

  return seedPromise;
}
