/// <reference types="vite/client" />
import { formatUkPostcode, isUkPostcode } from './addressLookup';

export const amenityCategories = {
  supermarkets: 'Supermarkets', schools: 'Schools', stations: 'Train stations',
  parks: 'Parks', doctors: 'GP surgeries',
} as const;
export type AmenityCategory = keyof typeof amenityCategories;
export type Amenity = { name: string; address: string };

export function amenityEndpoint(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || (url.pathname !== '/' && url.pathname !== '')) return null;
    return url.origin;
  } catch { return null; }
}
export const configuredAmenityEndpoint = amenityEndpoint(import.meta.env.VITE_TREG_AMENITIES_URL);

export async function searchAmenities(endpoint: string, rawPostcode: string, category: AmenityCategory): Promise<Amenity[]> {
  const base = amenityEndpoint(endpoint);
  if (!base || !isUkPostcode(rawPostcode) || !Object.prototype.hasOwnProperty.call(amenityCategories, category)) throw new Error('Enter a full UK postcode and choose a category.');
  const response = await fetch(base + '/search', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ postcode: formatUkPostcode(rawPostcode), category }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error('Area search is unavailable or its free limit has been reached. Please try later.');
  const data = await response.json();
  if (!Array.isArray(data.places)) throw new Error('Area search returned an unexpected response.');
  return data.places.slice(0, 12).flatMap((place: unknown) => {
    if (!place || typeof place !== 'object') return [];
    const p = place as Record<string, unknown>;
    const name = typeof p.name === 'string' ? p.name.trim().slice(0, 160) : '';
    const address = typeof p.address === 'string' ? p.address.trim().slice(0, 220) : '';
    return name ? [{ name, address }] : [];
  });
}
