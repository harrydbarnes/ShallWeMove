import { Property, CurrentHouseProfile } from "../types/property";
import { calculateMonthlyRepayment } from "../lib/finance/mortgageCalculator";
import { calculateSdlt } from "../lib/finance/sdltCalculator";
import { BuyerType } from "../types/finance";
export const money = (n: number) =>
  new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(n);
export function estimate(home: Property, current?: CurrentHouseProfile) {
  const v = {
    price: String(home.price || ""),
    deposit: "",
    savings: "",
    sale: String(current?.estimatedCurrentValue || ""),
    debt: current ? String(current.outstandingMortgage) : "",
    saleFees: "",
    fees: "",
    rate: "",
    term: "25",
    buyer: "",
    region: "",
    selling: "",
    ...home.costInputs,
  };
  const num = (k: keyof typeof v) => Number(v[k]);
  const has = (...keys: (keyof typeof v)[]) =>
    keys.every((k) => v[k] !== "" && Number.isFinite(num(k)) && num(k) >= 0);
  const purchase =
    has("price", "deposit") &&
    num("price") > 0 &&
    num("deposit") <= num("price");
  const tax =
    v.region === "supported" && v.buyer && num("price") > 0
      ? calculateSdlt(num("price"), v.buyer as BuyerType)
      : null;
  const selling = v.buyer === "first_time_buyer" ? "no" : v.selling;
  const needed =
    purchase && tax && has("fees")
      ? num("deposit") + tax.totalSdlt + num("fees")
      : null;
  const equity =
    selling === "no"
      ? 0
      : selling === "yes" && has("sale", "debt", "saleFees")
        ? num("sale") - num("debt") - num("saleFees")
        : null;
  const left =
    needed !== null && equity !== null && has("savings")
      ? num("savings") + equity - needed
      : null;
  const monthly =
    purchase && has("rate", "term") && num("term") > 0
      ? calculateMonthlyRepayment({
          loanAmount: num("price") - num("deposit"),
          annualInterestRatePercent: num("rate"),
          termYears: num("term"),
        })
      : null;
  return { v, num, monthly, left, equity, needed, tax, selling, purchase };
}
export function Costs({
  home,
  current,
  save,
}: {
  home: Property;
  current?: CurrentHouseProfile;
  save: (p: Property) => void;
}) {
  const { v, num, monthly, left, equity, needed, tax, selling, purchase } =
    estimate(home, current);
  const change = (key: string, value: string) =>
    save({ ...home, costInputs: { ...home.costInputs, [key]: value } });
  const field = (k: keyof typeof v, label: string) => (
    <label key={k}>
      {label}
      <input
        type="number"
        min="0"
        step="any"
        value={v[k]}
        onChange={(e) => change(k, e.target.value)}
      />
    </label>
  );
  const select = (k: keyof typeof v, label: string, options: string[][]) => (
    <label>
      {label}
      <select
        aria-label={label}
        value={v[k]}
        onChange={(e) => change(k, e.target.value)}
      >
        <option value="">Choose…</option>
        {options.map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <section>
      <h1>Can we afford to move?</h1>
      <div className="figures" aria-live="polite">
        {[
          ["Cash needed to buy", needed],
          ["Cash left after moving", left],
          ["Monthly repayment", monthly],
        ].map(([l, n]) => (
          <div key={l}>
            <small>{l}</small>
            <strong>
              {typeof n === "number" ? money(n) : "Awaiting details"}
            </strong>
          </div>
        ))}
      </div>
      <p>
        Cash needed includes your deposit, stamp duty and buying costs. Cash
        left adds savings and any sale proceeds, then deducts the cash needed. A
        negative figure is a shortfall.
      </p>
      <h2>One-off costs</h2>
      {select("region", "Where and how are you buying?", [
        [
          "supported",
          "England or Northern Ireland, UK-resident individual, ordinary residential purchase",
        ],
        ["other", "Scotland, Wales, non-resident or special purchase"],
      ])}
      {v.region === "other" && (
        <p>
          This estimate cannot calculate your purchase tax. Check the applicable
          tax authority.
        </p>
      )}
      {select("buyer", "Stamp duty situation", [
        [
          "first_time_buyer",
          "All buyers have never owned a home anywhere and will live here",
        ],
        ["moving_home", "Only home or qualifying replacement main residence"],
        ["additional_property", "Higher rates apply to an additional home"],
      ])}
      <div className="fields">
        {field("price", "Purchase price (£)")}
        {field("deposit", "Deposit towards the price (£)")}
        {field("fees", "Buying and moving costs (£)")}
        {field("savings", "Available savings (£)")}
      </div>
      <p>
        Include legal fees, survey, removals and mortgage fees paid upfront.
        Enter 0 where appropriate.
      </p>
      {v.buyer !== "first_time_buyer" &&
        select("selling", "Will you sell a home for this move?", [
          ["yes", "Yes"],
          ["no", "No"],
        ])}
      {selling === "yes" && (
        <div className="fields">
          {field("sale", "Expected sale price (£)")}
          {field("debt", "Mortgage to repay (£)")}
          {field(
            "saleFees",
            "Selling costs including agent, legal fees and early repayment charges (£)",
          )}
        </div>
      )}
      {equity !== null && selling === "yes" && (
        <p>Equity available after sale costs: {money(equity)}</p>
      )}
      {tax && (
        <details>
          <summary>Stamp duty estimate · {money(tax.totalSdlt)}</summary>
          {tax.bands.map((b) => (
            <p key={b.bandDescription}>
              {money(b.taxableAmountInBand)} at {b.ratePercent.toFixed(0)}%
            </p>
          ))}
        </details>
      )}
      <a href="https://www.gov.uk/stamp-duty-land-tax/residential-property-rates">
        Check HMRC residential rates and eligibility
      </a>
      <h2>Monthly mortgage</h2>
      <div className="fields">
        {field("rate", "Interest rate (%)")}
        {field("term", "Repayment term (years)")}
      </div>
      {purchase && (
        <p>
          Loan-to-value is the share of the price borrowed:{" "}
          {((1 - num("deposit") / num("price")) * 100).toFixed(1)}%. The monthly
          estimate assumes a repayment mortgage at a constant rate and excludes
          household bills.
        </p>
      )}
    </section>
  );
}
