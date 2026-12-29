# Optional nearby amenities search

This Worker powers an optional search from the map using Treg's free Google Maps search. It accepts only a UK postcode and a fixed category, sends them to Treg and its upstream provider, and returns names and addresses. Results are approximate and should be verified. No CV, saved homes, financial information or Treg key is sent to the website visitor. The rate limiter is approximate per Cloudflare location; it is not a global daily quota.

Before enabling it, review the upstream providers' display and attribution terms. Deploy the Worker in a dedicated Cloudflare account with the `AMENITY_LIMITER` binding from `wrangler.toml`, add `TREG_TOKEN` as a Worker secret, and set the GitHub Actions variable `VITE_TREG_AMENITIES_URL` to its HTTPS origin. Redeploy Pages. Never store the key in the repository or in a Vite variable. With no endpoint the panel stays hidden. The server uses only the `:free` route and stops if it fails or free capacity is exhausted.

Run `node --test amenities/worker.test.mjs` before deploying. Verify actual provider response, rate limits, errors, display terms and cost in the Treg activity log before enabling publicly.
