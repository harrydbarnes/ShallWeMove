import { describe, expect, it, vi } from 'vitest';
import { amenityEndpoint, searchAmenities } from '../lib/services/amenities';

describe('optional area search', () => {
  it('accepts only an HTTPS origin without credentials or a path', () => {
    expect(amenityEndpoint('https://example.workers.dev')).toBe('https://example.workers.dev');
    for (const url of ['http://example.com', 'https://u:p@example.com', 'https://example.com/path', 'https://example.com/?q=1']) {
      expect(amenityEndpoint(url)).toBeNull();
    }
  });
  it('sends only the chosen postcode and category and handles failures', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ places: [{ name: 'Park', address: 'Road' }] }), {status: 200}));
    vi.stubGlobal('fetch', fetcher);
    expect(await searchAmenities('https://example.workers.dev', 'cm2 7aa', 'parks')).toEqual([{name: 'Park', address: 'Road'}]);
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({postcode:'CM2 7AA', category:'parks'});
    fetcher.mockResolvedValueOnce(new Response('', {status: 429}));
    await expect(searchAmenities('https://example.workers.dev', 'CM2 7AA', 'parks')).rejects.toThrow('free limit');
    vi.unstubAllGlobals();
  });
});
