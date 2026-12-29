// Optional public area lookup. Only a postcode and a fixed category leave the site.
const ORIGIN = 'https://harrydbarnes.github.io';
const categories = {
  supermarkets: 'supermarkets', schools: 'schools', stations: 'train stations',
  parks: 'parks', doctors: 'GP surgeries',
};
const headers = {
  'Access-Control-Allow-Origin': ORIGIN,
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type',
  'Cache-Control': 'no-store',
  'Vary': 'Origin',
};
const reply = (status, body) => Response.json(body, { status, headers });

function normalisePlaces(payload) {
  const data = payload?.data ?? payload;
  if (!Array.isArray(data?.places)) throw new Error('Unrecognised response');
  return data.places.slice(0, 12).flatMap(place => {
    const name = typeof place?.name === 'string' ? place.name.trim().slice(0, 160) :
      typeof place?.title === 'string' ? place.title.trim().slice(0, 160) : '';
    const address = typeof place?.address === 'string' ? place.address.trim().slice(0, 220) : '';
    return name ? [{ name, address }] : [];
  });
}

export async function handle(request, env, upstream = fetch) {
  if (request.headers.get('Origin') !== ORIGIN) return reply(403, { error: 'Unavailable' });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST' || new URL(request.url).pathname !== '/search') return reply(404, { error: 'Unavailable' });
  if (!env.TREG_TOKEN || !env.AMENITY_LIMITER) return reply(503, { error: 'Unavailable' });
  const ip = request.headers.get('CF-Connecting-IP');
  if (!ip) return reply(403, { error: 'Unavailable' });
  try {
    if (!(await env.AMENITY_LIMITER.limit({key: 'visitor:' + ip})).success ||
        !(await env.AMENITY_LIMITER.limit({key: 'all'})).success) return reply(429, { error: 'Please try again later' });
    const text = await request.text();
    if (text.length > 512) return reply(400, { error: 'Invalid search' });
    const data = JSON.parse(text);
    const postcode = typeof data.postcode === 'string' ? data.postcode.trim().toUpperCase().replace(/\s+/g, ' ') : '';
    const category = typeof data.category === 'string' && Object.hasOwn(categories, data.category) ? categories[data.category] : '';
    if (!category || !/^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/.test(postcode)) return reply(400, { error: 'Invalid search' });
    const response = await upstream('https://treg.to/call/treg.google.serp.maps:free', {
      method: 'POST',
      headers: {'X-Treg-Token': env.TREG_TOKEN, 'Content-Type': 'application/json', 'X-Treg-Route-Waterfall': '0'},
      body: JSON.stringify({q: category + ' near ' + postcode}),
      redirect: 'error', signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) return reply(503, { error: 'Free search unavailable' });
    const places = normalisePlaces(await response.json());
    return reply(200, { places });
  } catch {
    return reply(503, { error: 'Free search unavailable' });
  }
}

export default { fetch: handle };
