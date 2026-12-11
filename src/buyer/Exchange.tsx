import { useState, useEffect } from "react";
import { useApp } from "../context/AppContext";
import { Property } from "../types/property";
import { parseCopiedText } from "../lib/parser/textHeuristicParser";
import { listingUrl } from "./HomeEditor";
import { money } from "./Costs";
import { recordPriceHistory } from "./priceHistory";

type Row = {
  name: string;
  url: string;
  price: number;
  beds: number;
  rating?: number;
  old?: number;
};
function read(hash: string) {
  const watch = hash.startsWith("#watch=");
  if (!watch && !hash.startsWith("#pair=")) return null;
  try {
    if (hash.length > 40000) throw Error();
    const rows: Row[] = JSON.parse(
      decodeURIComponent(hash.slice(hash.indexOf("=") + 1)),
    );
    const seen = new Set<string>();
    const valid = (v: number, max: number) =>
      Number.isInteger(v) && v >= 0 && v <= max;
    if (
      !Array.isArray(rows) ||
      !rows.length ||
      rows.length > 20 ||
      rows.some((r) => {
        if (
          typeof r.name !== "string" ||
          !r.name.trim() ||
          r.name.length > 150 ||
          typeof r.url !== "string" ||
          !r.url ||
          listingUrl(r.url) !== r.url ||
          seen.has(r.url) ||
          !valid(r.price, 100000000) ||
          !valid(r.beds, 100) ||
          !valid(r.rating ?? 0, 5) ||
          !valid(r.old ?? 0, 100000000)
        )
          return true;
        seen.add(r.url);
        return false;
      })
    )
      throw Error();
    return { watch, rows };
  } catch {
    return { watch, rows: [] as Row[] };
  }
}
export function Ratings({ p }: { p: Property }) {
  const { updateListing } = useApp();
  const a = p.myRating,
    b = p.partnerRating;
  return (
    <div className="vote">
      <label>
        My rating
        <select
          value={a || 0}
          onChange={(e) =>
            updateListing({ ...p, myRating: Number(e.target.value) })
          }
        >
          {[
            "Unrated",
            "1 · No",
            "2 · Unlikely",
            "3 · Maybe",
            "4 · Interested",
            "5 · Love it",
          ].map((s, i) => (
            <option key={s} value={i}>
              {s}
            </option>
          ))}
        </select>
      </label>
      {b ? (
        <p>
          Partner {b}/5 ·{" "}
          <strong>
            {!a
              ? "Your turn"
              : Math.min(a, b) >= 4
                ? "Both keen"
                : Math.abs(a - b) >= 2
                  ? "Talk it through"
                  : Math.max(a, b) <= 2
                    ? "Both unlikely"
                    : "Still deciding"}
          </strong>
        </p>
      ) : (
        <small>No partner rating yet</small>
      )}
    </div>
  );
}
export function Exchange() {
  const app = useApp();
  const [incoming, set] = useState(() => read(location.hash));
  const [ids, pick] = useState<string[]>([]);
  const [message, say] = useState("");
  useEffect(() => {
    const change = () => {
      set(read(location.hash));
      say("");
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  const linked = app.listings.filter((p) => listingUrl(p.url || ""));
  const find = (r: Row) => linked.find((p) => listingUrl(p.url!) === r.url);
  const rows = linked
    .filter((p) => ids.includes(p.id))
    .map((p) => ({
      url: listingUrl(p.url!),
      name: (p.displayAddress.trim() || "Saved home").slice(0, 150),
      price: p.price || 0,
      beds: p.bedrooms || 0,
      rating: p.myRating || 0,
    }));
  const hash = "#pair=" + encodeURIComponent(JSON.stringify(rows));
  const link = location.origin + location.pathname + hash;
  function close() {
    history.replaceState(null, "", location.pathname + "#shortlist");
    set(null);
  }
  function accept() {
    if (!incoming) return;
    const now = new Date().toISOString();
    const selected: string[] = [];
    for (const r of incoming.rows) {
      const p = find(r);
      const id = p?.id || crypto.randomUUID();
      selected.push(id);
      if (p) {
        app.updateListing(
          incoming.watch
            ? {
                ...p,
                price: r.price,
                priceHistory: recordPriceHistory(p, r.price, now),
                updatedAt: now,
              }
            : { ...p, partnerRating: r.rating || 0 },
        );
      } else {
        app.addListing({
          ...parseCopiedText("", "manual"),
          id,
          url: r.url,
          displayAddress: r.name,
          price: r.price,
          bedrooms: r.beds,
          addedAt: now,
          updatedAt: now,
          partnerRating: incoming.watch ? 0 : r.rating || 0,
          priceHistory: recordPriceHistory(undefined, r.price, now),
        });
      }
    }
    close();
    if (!incoming.watch) pick(selected);
    say(
      incoming.watch
        ? "Listing saved. You can correct the details in Edit."
        : "Ratings received. Add your own ratings below, then copy a link back.",
    );
  }
  return (
    <section className="exchange">
      {incoming && (
        <div>
          <h2>
            {incoming.watch ? "Check listing details" : "Review shared homes"}
          </h2>
          {!incoming.rows.length ? (
            <p>This link is invalid or incomplete.</p>
          ) : (
            <>
              <p>
                {incoming.watch
                  ? "Check the price against the advert before saving. This replaces any saved price."
                  : "Matching links update only the partner rating. Your own ratings and prices stay unchanged."}
              </p>
              {incoming.rows.map((r) => {
                const old = find(r)?.price || r.old;
                return (
                  <p key={r.url}>
                    <a href={r.url} target="_blank" rel="noreferrer">
                      {r.name}
                    </a>{" "}
                    · {r.beds || "?"} beds ·{" "}
                    {incoming.watch && old && old !== r.price
                      ? money(old) + " → "
                      : ""}
                    {r.price ? money(r.price) : "Price unknown"} ·{" "}
                    {find(r) ? "Already saved" : "New home"}
                  </p>
                );
              })}
              <button onClick={accept}>
                {incoming.watch ? "Save observed price" : "Accept shortlist"}
              </button>
            </>
          )}
          <button onClick={close}>Dismiss</button>
        </div>
      )}
      <details>
        <summary>Compare ratings with a partner</summary>
        <p>
          Rate homes below and choose up to 20 linked listings. Anyone with the
          link can read the addresses, listing links, prices, bedrooms and your
          ratings. Only share it privately. Ask your partner to rate each home
          and send a fresh link back.
        </p>
        {!linked.length && (
          <p>Add a Rightmove or Zoopla link to a home first.</p>
        )}
        {linked.map((p) => (
          <label className="choice" key={p.id}>
            <input
              type="checkbox"
              checked={ids.includes(p.id)}
              disabled={rows.length >= 20 && !ids.includes(p.id)}
              onChange={(e) => {
                pick(
                  e.target.checked
                    ? [...ids, p.id]
                    : ids.filter((id) => id !== p.id),
                );
                say("");
              }}
            />
            {p.displayAddress} · {p.myRating ? p.myRating + "/5" : "Unrated"}
          </label>
        ))}
        {!!rows.length &&
          (read(hash)?.rows.length ? (
            <>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link);
                    say("Link copied. Changes need a new link.");
                  } catch {
                    window.prompt("Copy this private link", link);
                  }
                }}
              >
                Copy private link ({rows.length})
              </button>
            </>
          ) : (
            <p>Check the selected prices or choose fewer homes.</p>
          ))}
      </details>
      <details>
        <summary>Import listings and watch prices</summary>
        <p>
          On desktop Chrome or Edge,{" "}
          <a href="./listing-watch.zip" download>
            download Listing Watch
          </a>
          , unzip it, open Manage extensions, enable Developer mode and choose
          Load unpacked. Select the companion folder and pin the extension.
        </p>
        <p>
          Open a Rightmove or Zoopla sale listing and click the extension to
          review its details here. On future page loads its badge shows UP or
          DOWN since your last click. Reload if you see ?. It checks visible
          asking prices only when you visit, with no background alerts.
        </p>
        <p>
          The extension remembers clicked links and prices locally until
          removed, even if you delete the home here.
        </p>
      </details>
      <div role="status">{message}</div>
    </section>
  );
}
