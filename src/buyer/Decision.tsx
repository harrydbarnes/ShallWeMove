import { Property, CurrentHouseProfile } from "../types/property";
import { useApp } from "../context/AppContext";
import { estimate, money } from "./Costs";
import { calculateFitScore } from "../lib/scoring/fitScore";
import { homeName } from "../lib/utils/homePresentation";
export function Brief() {
  const { brief: b, setBrief } = useApp();
  const q = encodeURIComponent(
    [
      b.area,
      b.beds && b.beds + " bedroom",
      b.limit && "under £" + b.limit,
      "homes for sale",
    ]
      .filter(Boolean)
      .join(" "),
  );
  return (
    <details className="brief">
      <summary>Plan your search {b.area && " · " + b.area}</summary>
      <div className="fields">
        {Object.entries({
          area: "Town or postcode",
          beds: "Minimum bedrooms",
          limit: "Maximum price (£)",
          payment: "Monthly mortgage limit (£)",
          reserve: "Cash to keep after moving (£)",
        }).map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              type={key === "area" ? "text" : "number"}
              min="0"
              value={b[key] || ""}
              onChange={(e) => setBrief({ ...b, [key]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <p>
        Search Google for adverts matching your brief, then save the ones you
        like here. Check prices and availability on the portal.
      </p>
      {[
        "rightmove.co.uk/properties",
        "zoopla.co.uk/for-sale/details",
        "onthemarket.com/details",
      ].map((site, i) => (
        <a
          key={site}
          target="_blank"
          rel="noreferrer"
          href={"https://www.google.co.uk/search?q=site:" + site + "+" + q}
        >
          {["Rightmove", "Zoopla", "OnTheMarket"][i]} ↗{" "}
        </a>
      ))}
    </details>
  );
}
export function Decision({
  p,
  current,
}: {
  p: Property;
  current?: CurrentHouseProfile;
}) {
  const { brief: b, wants } = useApp();
  const { monthly, left, v } = estimate(p, current);
  const results = calculateFitScore(p, wants).evaluations;
  const base = current ? calculateFitScore(current, wants).evaluations : [];
  const changes = (from: string, to: string) =>
    results
      .filter((e, i) => e.status === to && base[i]?.status === from)
      .map((e) => e.title);
  const gains = changes("failed", "met"),
    loss = changes("met", "failed");
  const issues = results
    .filter((e) => e.isDealBreakerHit)
    .map((e) => "Deal breaker · " + e.title);
  const checks = results
    .filter(
      (e) =>
        e.status === "unknown" &&
        ["deal_breaker", "must_have"].includes(e.importance),
    )
    .map((e) => e.title);
  if (+b.limit > 0 && p.price > +b.limit)
    issues.push(money(p.price - Number(b.limit)) + " over budget");
  if (+b.beds > 0 && p.bedrooms && p.bedrooms < +b.beds)
    issues.push("Too few bedrooms");
  if (left !== null && left < (+b.reserve || 0))
    issues.push(
      money((+b.reserve || 0) - left) +
        " short of " +
        (+b.reserve ? "your cash reserve" : "moving costs"),
    );
  if (monthly !== null && +b.payment > 0 && monthly > +b.payment)
    issues.push(
      money(monthly - Number(b.payment)) + " above your monthly limit",
    );
  if (!p.price) checks.push("Asking price");
  if (!p.bedrooms && +b.beds) checks.push("Bedroom count");
  if (+v.price !== p.price)
    checks.push("Costs model a different price of " + money(+v.price));
  const now = current?.monthlyCosts.monthlyMortgageOrRent;
  return (
    <div className="decision">
      <strong>
        {issues.length
          ? "Review before proceeding"
          : checks.length
            ? "Check before deciding"
            : monthly === null || left === null
              ? "Complete your moving costs"
              : loss.length
                ? "Weigh up the compromises"
                : gains.length
                  ? "Potential upgrade"
                  : "Review your priorities"}
      </strong>
      {issues.length > 0 && <p className="risk">{issues.join(" · ")}</p>}
      {current ? (
        <>
          <p>Compared with {homeName(current)}</p>
          {gains.length > 0 && <p>Gain · {gains.join(", ")}</p>}
          {loss.length > 0 && <p>Lose · {loss.join(", ")}</p>}
          {!gains.length && !loss.length && (
            <p>No confirmed change across priorities known for both homes.</p>
          )}
        </>
      ) : (
        <p>Add your current home in Compare to see what changes.</p>
      )}
      {checks.length > 0 && <p>Check · {checks.join(", ")}</p>}
      <div className="figures">
        <div>
          Mortgage per month
          <strong>{monthly === null ? "Incomplete" : money(monthly)}</strong>
          {monthly !== null &&
            !!now &&
            money(monthly - now) + " vs current rent or mortgage"}
        </div>
        <div>
          Cash after moving
          <strong>{left === null ? "Incomplete" : money(left)}</strong>
        </div>
      </div>
    </div>
  );
}
export function Viewing({ p }: { p: Property }) {
  const { updateListing, wants } = useApp();
  return (
    <>
      <label>
        Search stage
        <select
          value={p.stage || "Saved"}
          onChange={(e) => updateListing({ ...p, stage: e.target.value })}
        >
          {[
            "Saved",
            "Viewing booked",
            "Viewed",
            "Second viewing",
            "Offer made",
            "Ruled out",
          ].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <h2>Check your priorities</h2>
      <p>Your answers override the advert and update your match immediately.</p>
      <div className="fields">
        {wants
          .filter((w) => w.importance !== "dont_care")
          .map((w) => {
            const key = JSON.stringify([w.id, w.fieldKey, w.targetValue]);
            return (
              <label key={key}>
                {w.title}
                <select
                  value={p.checks?.[key] || ""}
                  onChange={(e) =>
                    updateListing({
                      ...p,
                      checks: { ...p.checks, [key]: e.target.value },
                    })
                  }
                >
                  <option value="">Use listing details</option>
                  <option value="met">Confirmed</option>
                  <option value="failed">Not met</option>
                  <option value="unknown">Check again</option>
                </select>
              </label>
            );
          })}
      </div>
      <h2>Questions for the agent</h2>
    </>
  );
}
