export function formatPrice(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(paise / 100));
}

export async function apiFetch<T>(
  url: string,
  options: RequestInit = {},
  idToken?: string | null
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (idToken) {
    headers.set('Authorization', `Bearer ${idToken}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const STUDIO_MEDIA = {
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
