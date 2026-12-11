import { useState } from "react";
import { recordPriceHistory } from "./priceHistory";
import { Property } from "../types/property";
import { parseListingInput } from "../lib/parser";
import { parseCopiedText } from "../lib/parser/textHeuristicParser";
import { generateBookmarkletJs } from "../lib/bookmarklet/bookmarkletCode";

export function listingUrl(value: string) {
  try {
    const url = new URL(value);
    if (!/^https?:$/.test(url.protocol)) return "";
    const host = url.hostname.replace(/^www\./, "");
    const match =
      host === "rightmove.co.uk"
        ? url.pathname.match(/^\/properties\/(\d+)(?:\/|$)/)
        : host === "zoopla.co.uk"
          ? url.pathname.match(/^\/for-sale\/details\/(\d+)(?:\/|$)/)
          : null;
    return match ? "https://www." + host + match[0].replace(/\/$/, "") : "";
  } catch {
    return "";
  }
}

export function HomeEditor({
  home,
  homes,
  save,
  open,
}: {
  home?: Property;
  homes: Property[];
  save: (p: Property) => void;
  open: (p: Property) => void;
}) {
  const [draft, set] = useState<Property>(
    () =>
      home ?? {
        ...parseCopiedText("", "manual"),
        id: crypto.randomUUID(),
        displayAddress: "",
      },
  );
  const [url, setUrl] = useState(home?.url ?? "");
  const [text, setText] = useState("");
  const [dirty, setDirty] = useState<Set<string>>(
    new Set(
      home?.editedFields ??
        (home
          ? [
              "displayAddress",
              "nickname",
              "price",
              "bedrooms",
              "bathrooms",
              "postcode",
            ].filter((k) => !!home[k as keyof Property])
          : []),
    ),
  );
  const [message, setMessage] = useState("");
  const duplicate = homes.find(
    (p) =>
      p.id !== draft.id &&
      listingUrl(url) &&
      listingUrl(p.url ?? "") === listingUrl(url),
  );
  function change(key: keyof Property, value: string | number) {
    set({ ...draft, [key]: value });
    setDirty(new Set([...dirty, key]));
  }
  function read() {
    try {
      const parsed = parseListingInput(text).property;
      const kept = Object.fromEntries(
        [...dirty].map((k) => [k, draft[k as keyof Property]]),
      );
      set({
        ...draft,
        ...parsed,
        ...kept,
        id: draft.id,
        displayAddress: dirty.has("displayAddress")
          ? draft.displayAddress
          : /^Address not/.test(parsed.displayAddress)
            ? ""
            : parsed.displayAddress,
      });
      if (!url && parsed.url) setUrl(listingUrl(parsed.url));
      setMessage("Details copied. Check the fields below before saving.");
    } catch {
      setMessage("Enter the details you know below.");
    }
  }
  return (
    <section>
      <h1>{home ? "Edit property" : "Add a property"}</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (duplicate) return;
          if (url && !listingUrl(url)) {
            setMessage(
              "Use an individual Rightmove or Zoopla property link, or clear the link.",
            );
            return;
          }
          const savedAt = new Date().toISOString();
          save({
            ...draft,
            priceHistory: recordPriceHistory(home, draft.price, savedAt),
            editedFields: [...dirty],
            url: listingUrl(url) || undefined,
            displayAddress:
              draft.displayAddress.trim() ||
              draft.nickname?.trim() ||
              "Saved property",
            updatedAt: savedAt,
          });
        }}
      >
        <label>
          Rightmove or Zoopla link
          <input
            type="url"
            autoCapitalize="none"
            spellCheck={false}
            value={url}
            onChange={(e) => setUrl(e.target.value.trim())}
            placeholder="Paste the property link"
          />
        </label>
        {duplicate ? (
          <p role="status">
            Already on your shortlist.{" "}
            <button type="button" onClick={() => open(duplicate)}>
              Open saved home
            </button>
          </p>
        ) : (
          <p>
            Keep the link for later. To fill in details, copy the price, address
            and description from the advert, or enter what you know below.
          </p>
        )}
        <label>
          Listing description
          <textarea
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              "Oak Road, York\nGuide price £310,000 to £325,000\n3 bedroom terrace with a garden"
            }
          />
        </label>
        <button type="button" disabled={!text.trim()} onClick={read}>
          Read listing details
        </button>
        <details>
          <summary>Advanced import</summary>
          <p>
            The description box also accepts copied page source and listing
            JSON. Save the following code as a bookmark and run it on an open
            advert to copy its details.
          </p>
          <textarea
            aria-label="Clipboard bookmarklet"
            readOnly
            value={generateBookmarkletJs()}
          />
        </details>
        <p role="status">{message}</p>
        <div className="fields">
          {(
            [
              "nickname",
              "displayAddress",
              "price",
              "bedrooms",
              "bathrooms",
              "postcode",
            ] as const
          ).map((k, i) => (
            <label key={k}>
              {
                [
                  "Name for this home",
                  "Address",
                  "Purchase price (£)",
                  "Bedrooms",
                  "Bathrooms",
                  "Postcode",
                ][i]
              }
              <input
                type={i >= 2 && i <= 4 ? "number" : "text"}
                min="0"
                inputMode={i >= 2 && i <= 4 ? "numeric" : undefined}
                autoCapitalize={k === "postcode" ? "characters" : undefined}
                spellCheck={k === "postcode" ? false : undefined}
                value={draft[k] || ""}
                onChange={(e) =>
                  change(
                    k,
                    i >= 2 && i <= 4 ? Number(e.target.value) : e.target.value,
                  )
                }
              />
            </label>
          ))}
        </div>
        {draft.priceQualifier && (
          <p>{draft.priceQualifier}. Confirm the price you want to use.</p>
        )}
        <p>
          You can fill in missing details later. When you update a saved price,
          we record the change in this browser. Check the advert yourself for
          the latest price.
        </p>
        <button
          className="primary"
          disabled={
            !!duplicate ||
            !(
              url ||
              draft.nickname ||
              draft.displayAddress ||
              draft.price ||
              text
            )
          }
        >
          Save property
        </button>
      </form>
    </section>
  );
}
