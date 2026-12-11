import { useEffect, useRef, useState } from "react";
import { fetchNearbySales, NearbySales } from "../lib/services/nearbySales";
import { Property } from "../types/property";
import { money } from "./Costs";

const types = ["detached", "semi-detached", "terraced", "flat"];
const typeName = (type: string) =>
  type === "flat" ? "Flat / maisonette" : type;

export function ComparableSales({ home }: { home: Property }) {
  const [postcode, setPostcode] = useState(
    home.postcode ||
      home.displayAddress.match(
        /\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/i,
      )?.[0] ||
      "",
  );
  const [radius, setRadius] = useState(500);
  const [years, setYears] = useState(2);
  const [type, setType] = useState("all");
  const [data, setData] = useState<NearbySales | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const request = useRef(0);
  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );
  function reset() {
    request.current++;
    setLoading(false);
    setData(null);
    setSelected([]);
    setError("");
  }
  async function load() {
    const id = ++request.current;
    setData(null);
    setSelected([]);
    setError("");
    setLoading(true);
    try {
      const result = await fetchNearbySales(postcode, radius, years, true);
      if (id === request.current) setData(result);
    } catch (err) {
      if (id === request.current)
        setError(
          err instanceof Error ? err.message : "Unable to load nearby sales.",
        );
    } finally {
      if (id === request.current) setLoading(false);
    }
  }
  const visible = (data?.sales || []).filter(
    (sale) => type === "all" || sale.propertyType === type,
  );
  const chosen = visible.filter((sale) => selected.includes(sale.id));
  return (
    <section aria-labelledby="comparable-sales-title">
      <h2 id="comparable-sales-title">Compare nearby sold prices</h2>
      <p>
        Look up completed sales and choose the homes you want to compare with
        this asking price.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void load();
        }}
      >
        <div className="fields">
          <label>
            Postcode
            <input
              value={postcode}
              maxLength={10}
              required
              onChange={(event) => {
                setPostcode(event.target.value);
                reset();
              }}
              placeholder="e.g. CM1 1AA"
            />
          </label>
          <label>
            Distance
            <select
              value={radius}
              onChange={(event) => {
                setRadius(Number(event.target.value));
                reset();
              }}
            >
              <option value={250}>250 metres</option>
              <option value={500}>500 metres</option>
              <option value={1000}>1 kilometre</option>
            </select>
          </label>
          <label>
            Sale period
            <select
              value={years}
              onChange={(event) => {
                setYears(Number(event.target.value));
                reset();
              }}
            >
              <option value={1}>Past year</option>
              <option value={2}>Past 2 years</option>
              <option value={5}>Past 5 years</option>
            </select>
          </label>
        </div>
        <button className="primary" disabled={loading}>
          {loading ? "Loading sales…" : "Find nearby sales"}
        </button>
      </form>
      <p>
        Search sends the postcode to postcodes.io and nearby postcodes to HM
        Land Registry. England and Wales only. Your saved finances are not sent.
      </p>
      {error && <p role="alert">{error}</p>}
      {loading && (
        <p role="status">
          Finding completed sales. This can take up to 45 seconds.
        </p>
      )}
      {data && (
        <>
          <p>
            Checked {new Date(data.fetchedAt).toLocaleString("en-GB")} ·{" "}
            {data.postcodeCount} nearby postcodes · {data.radius}m requested.
          </p>
          <p>
            Land Registry data can lag, and postcode-centre distances are
            approximate. Property size, condition and bedrooms are not supplied
            here, so nearby sales may not be directly comparable. This is not a
            valuation.
          </p>
          {(data.coverageLimited || data.truncated) && (
            <p role="status">
              {data.coverageLimited &&
                `Limited to the nearest 100 postcodes, covering approximately ${Math.round(data.coveredRadius)}m. `}
              {data.truncated &&
                "Only the latest 2,000 transactions were checked. "}
              Try a smaller radius for a fuller sample.
            </p>
          )}
          <label>
            Property type
            <select
              value={type}
              onChange={(event) => {
                setType(event.target.value);
                setSelected([]);
              }}
            >
              <option value="all">All residential types</option>
              {types.map((item) => (
                <option key={item} value={item}>
                  {typeName(item)}
                </option>
              ))}
            </select>
          </label>
          <p>
            {visible.length} recorded {visible.length === 1 ? "sale" : "sales"}.
            Select the homes you want to compare.
          </p>
          {chosen.length > 0 && (
            <div aria-live="polite">
              <h3>Selected sales compared with the asking price</h3>
              <p>
                Asking price:{" "}
                <strong>
                  {home.price > 0 ? money(home.price) : "Not recorded"}
                </strong>
              </p>
              <ul>
                {chosen.map((sale) => {
                  const difference =
                    home.price > 0 ? home.price - sale.price : null;
                  return (
                    <li key={sale.id}>
                      <strong>{sale.address}</strong> · Sold for{" "}
                      {money(sale.price)} on {sale.date}.{" "}
                      {difference !== null &&
                        (difference === 0
                          ? "The same as the asking price."
                          : `Asking price is ${money(Math.abs(difference))} ${difference > 0 ? "above" : "below"} this sale.`)}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {visible.length === 0 ? (
            <p>
              No sales match these filters. Try a wider area, a longer period or
              all property types.
            </p>
          ) : (
            <div className="sales-list">
              {visible.map((sale) => (
                <div key={sale.id} className="sale-option">
                  <label>
                    <input
                      type="checkbox"
                      checked={selected.includes(sale.id)}
                      onChange={(event) =>
                        setSelected(
                          event.target.checked
                            ? [...selected, sale.id]
                            : selected.filter((id) => id !== sale.id),
                        )
                      }
                    />{" "}
                    <span>
                      <strong>{sale.address}</strong>
                      <br />
                      {money(sale.price)} · {sale.date} ·{" "}
                      {typeName(sale.propertyType)}
                      {sale.newBuild ? " · new build" : ""} · approximately{" "}
                      {Math.round(sale.distance)}m
                    </span>
                  </label>
                  <a
                    href={sale.id.replace("http:", "https:")}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Land Registry record (opens a new tab)
                  </a>
                </div>
              ))}
            </div>
          )}
          <p>
            Contains HM Land Registry data © Crown copyright and database right.{" "}
            <a
              href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Open Government Licence v3.0
            </a>
            .
          </p>
        </>
      )}
    </section>
  );
}
