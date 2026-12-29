import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle } from './worker.mjs';

const request = (body, origin = 'https://harrydbarnes.github.io') => new Request('https://worker.example/search', {
  method: 'POST', headers: { Origin: origin, 'CF-Connecting-IP': '203.0.113.1' }, body: JSON.stringify(body),
});
const env = { TREG_TOKEN: 'sample-token', AMENITY_LIMITER: {limit: async () => ({success: true})} };

test('uses one free endpoint and never returns the key', async () => {
  let calls = 0;
  const res = await handle(request({postcode: 'CM2 7AA', category: 'parks'}), env, async (url, init) => {
    calls++;
    assert.equal(url, 'https://treg.to/call/treg.google.serp.maps:free');
    assert.equal(init.redirect, 'error');
    assert.equal(JSON.parse(init.body).q, 'parks near CM2 7AA');
    return Response.json({places: [{name: 'Park', address: 'Example Road'}]});
  });
  assert.equal(res.status, 200);
  const body = await res.text();
  assert.equal(body.includes(env.TREG_TOKEN), false);
  assert.deepEqual(JSON.parse(body).places, [{name: 'Park', address: 'Example Road'}]);
  assert.equal(calls, 1);
});

test('rejects arbitrary origins, invalid input and exhausted limits without calling Treg', async () => {
  let calls = 0; const upstream = async () => { calls++; throw Error(); };
  assert.equal((await handle(request({}, 'https://other.example'), env, upstream)).status, 403);
  assert.equal((await handle(request({postcode:'CM2 7AA', category:'anything'}), env, upstream)).status, 400);
  assert.equal((await handle(request({postcode:'CM2 7AA', category:'parks'}), { ...env, AMENITY_LIMITER: {limit: async () => ({success: false})} }, upstream)).status, 429);
  assert.equal(calls, 0);
});

test('does not fall back to a paid provider on a failed free call', async () => {
  let calls = 0;
  const result = await handle(request({postcode:'CM2 7AA', category:'parks'}), env, async () => {calls++; return new Response('', {status: 429});});
  assert.equal(result.status, 503); assert.equal(calls, 1);
});
