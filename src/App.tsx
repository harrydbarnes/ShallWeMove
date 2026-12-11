import { Exchange, Ratings } from "./buyer/Exchange";
import { Brief, Decision, Viewing } from "./buyer/Decision";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { AppProvider, useApp } from "./context/AppContext";
import { PlannerHandoffModal } from "./components/export/PlannerHandoffModal";
import { HomeEditor, listingUrl } from "./buyer/HomeEditor";
import { Costs, money } from "./buyer/Costs";
import { ComparableSales } from "./buyer/ComparableSales";
import { FitSummary } from "./buyer/FitSummary";
import { Property } from "./types/property";
import { homeName } from "./lib/utils/homePresentation";
import { latestPriceChange } from "./buyer/priceHistory";
import { calculateFitScore } from "./lib/scoring/fitScore";
import { generateAgentQuestions } from "./lib/analyser/agentQuestions";
import { CurrentHouseModal } from "./components/currentHouse/CurrentHouseModal";
import { WantsManagerModal } from "./components/wants/WantsManagerModal";
import { BackupModal } from "./components/export/BackupModal";
import { SAMPLE_CURRENT_HOUSE } from "./lib/parser/sampleListings";
const MapPage = lazy(() =>
  import("./components/map/HomesMapPage").then((m) => ({
    default: m.HomesMapPage,
  })),
);
const pages = [
  "shortlist",
  "add",
  "edit",
  "compare",
  "costs",
  "viewing",
  "map",
] as const;
type Page = (typeof pages)[number];
function route(): Page {
  const value = location.hash.slice(1) as Page;
  return pages.includes(value) ? value : "shortlist";
}
export function App() {
  const [example, setExample] = useState(false);
  return (
    <AppProvider key={String(example)} example={example}>
      <Journey
        example={example}
        toggle={() => {
          history.replaceState(null, "", location.pathname);
          setExample(!example);
        }}
      />
    </AppProvider>
  );
}
function Journey({
  example,
  toggle,
}: {
  example: boolean;
  toggle: () => void;
}) {
  const app = useApp();
  const home = app.activeListing;
  const [page, setPage] = useState<Page>(route);
  const [modal, setModal] = useState("");
  const [other, setOther] = useState("");
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    const update = () => {
      setPage(route());
      main.current?.focus();
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  const go = (p: Page) => {
    location.hash = p;
    setPage(p);
  };
  const open = (p: Property, target: Page) => {
    app.setActiveListingId(p.id);
    go(target);
  };
  const current = app.currentHouses.find(
    (p) => p.id === app.activeCurrentHouse.id,
  );
  const legacyExample =
    !example &&
    current?.id === SAMPLE_CURRENT_HOUSE.id &&
    JSON.stringify(current) === JSON.stringify(SAMPLE_CURRENT_HOUSE);
  const own = current && !legacyExample ? current : undefined;
  const candidates = [
    ...(own ? [own] : []),
    ...app.listings.filter((p) => p.id !== home?.id),
  ];
  const second = candidates.find((p) => p.id === other) ?? candidates[0];
  const [search, filter] = useState("");
  const [sort, order] = useState("Match");
  const ranked = app.listings
    .map((p) => ({ p, score: calculateFitScore(p, app.wants) }))
    .sort(
      (a, b) =>
        Number(a.p.stage === "Ruled out") - Number(b.p.stage === "Ruled out") ||
        (sort === "Price"
          ? (a.p.price || Infinity) - (b.p.price || Infinity)
          : sort === "Newest"
            ? Date.parse(b.p.addedAt) - Date.parse(a.p.addedAt)
            : 0) ||
        Number(a.score.isDealBreakerHit) - Number(b.score.isDealBreakerHit) ||
        Number(b.score.knownCount > 0) - Number(a.score.knownCount > 0) ||
        Number(b.score.coveragePercent >= 50) -
          Number(a.score.coveragePercent >= 50) ||
        b.score.overallScore - a.score.overallScore ||
        b.score.coveragePercent - a.score.coveragePercent,
    );
  const shown = ranked.filter(({ p }) =>
    [
      homeName(p),
      p.displayAddress,
      p.postcode,
      p.stage || "Saved",
      p.descriptionText,
    ]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase().trim()),
  );
  const btn = (label: string, action: () => void) => (
    <button
      onClick={(event) => {
        event.currentTarget.focus();
        action();
      }}
    >
      {label}
    </button>
  );
  return (
    <div className="buyer">
      <header>
        <a className="brand" href="#shortlist">
          Shall We Move?
        </a>
        <nav>
          {btn("Shortlist", () => go("shortlist"))}
          {btn("Map & sold prices", () => go("map"))}
          {!example && btn("Backup & restore", () => setModal("backup"))}
        </nav>
      </header>
      <main tabIndex={-1} ref={main}>
        {example && (
          <aside>
            Example workspace · Changes are temporary.{" "}
            {btn("Return to my homes", toggle)}
          </aside>
        )}
        {page === "add" || (page === "edit" && home) ? (
          <HomeEditor
            key={page + (page === "edit" ? home?.id : "")}
            home={page === "edit" ? (home ?? undefined) : undefined}
            homes={app.listings}
            open={(p) => open(p, "edit")}
            save={(p) => {
              app.addListing(p);
              go("compare");
            }}
          />
        ) : page === "map" ? (
          <Suspense fallback={<p>Loading map…</p>}>
            <MapPage
              onCompare={(id) => {
                app.setActiveListingId(id);
                go("compare");
              }}
            />
          </Suspense>
        ) : !home || page === "shortlist" ? (
          <section className="board">
            <div className="hero">
              <span className="eyebrow">Your home search</span>
              <h1>
                {ranked.length ? "Your shortlist" : "Is it worth moving?"}
              </h1>
              <p>
                {ranked.length
                  ? "Match order puts ruled-out homes last, then flags deal breakers. Homes with at least half their weighted priorities known rank ahead within each group."
                  : "Find homes, compare them with where you live and see what a move would cost each month."}
              </p>
              <button className="primary" onClick={() => go("add")}>
                Add a property
              </button>{" "}
              {!example && btn("Try an example", toggle)}
            </div>
            {!example && <Exchange />}
            <Brief />
            {btn("Set priorities", () => setModal("wants"))}
            {btn("Your current home", () => setModal("current"))}
            {ranked.length > 0 && (
              <div className="fields">
                <label>
                  Search {ranked.length} saved homes
                  <input
                    type="search"
                    placeholder="Area, feature or stage"
                    value={search}
                    onChange={(e) => filter(e.target.value)}
                  />
                </label>
                <label>
                  Sort by
                  <select value={sort} onChange={(e) => order(e.target.value)}>
                    <option>Match</option>
                    <option>Price</option>
                    <option>Newest</option>
                  </select>
                </label>
              </div>
            )}
            {!shown.length && !!ranked.length && (
              <button onClick={() => filter("")}>
                No matches · Clear search
              </button>
            )}
            {shown.map(({ p, score }) => (
              <article key={p.id}>
                <span className="eyebrow">{p.stage || "Saved"}</span>
                <h2>{homeName(p)}</h2>
                <p>{p.price ? money(p.price) : "Price to confirm"}</p>
                <Decision p={p} current={own} />
                <Ratings p={p} />
                <FitSummary score={score} />
                {btn("Viewing", () => open(p, "viewing"))}
                {btn("Calculate costs", () => open(p, "costs"))}
                {latestPriceChange(p) &&
                  (() => {
                    const change = latestPriceChange(p)!;
                    return (
                      <p>
                        {change.difference < 0 ? "Price down" : "Price up"}{" "}
                        {money(Math.abs(change.difference))} (
                        {change.percent.toFixed(1)}%) from{" "}
                        {money(change.previous)}. Based on prices you saved.
                      </p>
                    );
                  })()}
                {p.priceHistory?.length > 1 && (
                  <details>
                    <summary>Saved price history</summary>
                    <p>
                      These are the prices recorded in this browser, not an
                      automatic listing history.
                    </p>
                    <ul>
                      {p.priceHistory.map((entry, index) => (
                        <li key={index}>
                          {money(entry.price)} · recorded{" "}
                          {Number.isNaN(Date.parse(entry.date))
                            ? "date unknown"
                            : new Date(entry.date).toLocaleDateString("en-GB")}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
                {p.url && listingUrl(p.url) && (
                  <p>
                    <a
                      href={listingUrl(p.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Check original advert (opens a new tab)
                    </a>
                  </p>
                )}
                {btn("Compare", () => open(p, "compare"))}
                {btn("Edit", () => open(p, "edit"))}
                {btn("Duplicate", () => {
                  app.addListing({
                    ...p,
                    id: crypto.randomUUID(),
                    stage: undefined,
                    checks: undefined,
                    viewingNotes: undefined,
                    addedAt: new Date().toISOString(),
                    nickname: homeName(p) + " (copy)",
                    url: undefined,
                  });
                })}
                {btn("Remove", () => {
                  if (confirm("Remove " + homeName(p) + " from this browser?"))
                    app.deleteListing(p.id);
                })}
              </article>
            ))}
          </section>
        ) : (
          <>
            <h2>{homeName(home)}</h2>
            <nav>
              {btn("Compare homes", () => go("compare"))}
              {btn("Moving costs", () => go("costs"))}
              {btn("Viewing questions", () => go("viewing"))}
              {btn("Edit property", () => go("edit"))}
              {btn("Home Move Planner", () => setModal("planner"))}
            </nav>
            {page === "costs" ? (
              <Costs home={home} current={own} save={app.updateListing} />
            ) : page === "viewing" ? (
              <section>
                <h1>Viewing questions</h1>
                <Viewing p={home} />
                <FitSummary score={calculateFitScore(home, app.wants)} />
                {generateAgentQuestions(home).map((q) => (
                  <article key={q.id}>{q.question}</article>
                ))}
                <label>
                  Your viewing notes
                  <textarea
                    aria-label="Your viewing notes"
                    value={home.viewingNotes ?? ""}
                    onChange={(e) =>
                      app.updateListing({
                        ...home,
                        viewingNotes: e.target.value,
                      })
                    }
                  />
                </label>
              </section>
            ) : (
              <section>
                <h1>Compare homes</h1>
                <Decision p={home} current={own} />
                {btn("Set priorities", () => setModal("wants"))}
                {btn("Your current home", () => setModal("current"))}
                {app.currentHouses.length > 1 && (
                  <label>
                    Current home profile
                    <select
                      aria-label="Current home profile"
                      value={app.activeCurrentHouse.id}
                      onChange={(e) =>
                        app.setActiveCurrentHouseId(e.target.value)
                      }
                    >
                      {app.currentHouses.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.profileName}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {btn("Add another property", () => go("add"))}
                {second && (
                  <label>
                    Compare with
                    <select
                      aria-label="Compare with"
                      value={second.id}
                      onChange={(e) => setOther(e.target.value)}
                    >
                      {candidates.map((p) => (
                        <option key={p.id} value={p.id}>
                          {homeName(p)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {!second && (
                  <p>
                    Add your current home or another property to see them side
                    by side.
                  </p>
                )}
                <h2>Match breakdown</h2>
                <div className="fields">
                  {[home, ...(second ? [second] : [])].map((property) => (
                    <article key={property.id}>
                      <h3>{homeName(property)}</h3>
                      <FitSummary
                        score={calculateFitScore(property, app.wants)}
                      />
                    </article>
                  ))}
                </div>
                <ComparableSales key={home.id} home={home} />
                {app.wants
                  .filter((w) => w.importance !== "dont_care")
                  .sort(
                    (a, b) =>
                      [
                        "deal_breaker",
                        "must_have",
                        "important",
                        "nice_to_have",
                      ].indexOf(a.importance) -
                      [
                        "deal_breaker",
                        "must_have",
                        "important",
                        "nice_to_have",
                      ].indexOf(b.importance),
                  )
                  .map((w) => (
                    <article key={w.id}>
                      <h3>{w.title}</h3>
                      <small>{w.importance.replace(/_/g, " ")}</small>
                      <div className="fields">
                        {[home, ...(second ? [second] : [])].map((p) => {
                          const e = calculateFitScore(p, [w]).evaluations[0];
                          return (
                            <div key={p.id}>
                              <b>{homeName(p)}</b>
                              <p>
                                {e.status === "unknown"
                                  ? "Ask at viewing"
                                  : e.detail}
                              </p>
                              {e.evidence && <q>{e.evidence}</q>}
                            </div>
                          );
                        })}
                      </div>
                    </article>
                  ))}
                <h2>Property details</h2>
                <div className="fields">
                  {[home, ...(second ? [second] : [])].map((p) => (
                    <article key={p.id}>
                      <h3>{homeName(p)}</h3>
                      <p>{p.displayAddress}</p>
                      <p>{p.price ? money(p.price) : "Price to confirm"}</p>
                      <p>
                        Bedrooms: {p.bedrooms || "To confirm"} · Bathrooms:{" "}
                        {p.bathrooms || "To confirm"}
                      </p>
                      <p>
                        Tenure: {p.tenure} · EPC: {p.epcRating}
                      </p>
                      {p.floorAreaSqFt && <p>{p.floorAreaSqFt} sq ft</p>}
                      {p.detectedFeatures
                        .filter((f) => f.evidence)
                        .map((f) => (
                          <p key={f.key}>
                            <b>{f.label}</b> <q>{f.evidence}</q>
                          </p>
                        ))}
                    </article>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
        <footer>
          Homes, finances and notes stay in this browser. Download a backup
          before clearing browser data. Opening the map loads map tiles.
          Location and sold-price searches send location details to public data
          services.
        </footer>
      </main>
      {modal && (
        <Dialog close={() => setModal("")} name={modal}>
          {modal === "planner" && (
            <PlannerHandoffModal listing={home} onClose={() => setModal("")} />
          )}
          {modal === "current" && (
            <CurrentHouseModal
              startBlank={legacyExample}
              isOpen
              onClose={() => setModal("")}
            />
          )}
          {modal === "wants" && (
            <WantsManagerModal isOpen onClose={() => setModal("")} />
          )}
          {modal === "backup" && (
            <BackupModal isOpen onClose={() => setModal("")} />
          )}
        </Dialog>
      )}
    </div>
  );
}

function Dialog({
  children,
  close,
  name,
}: {
  children: React.ReactNode;
  close: () => void;
  name: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const trigger = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (trigger instanceof HTMLElement) trigger.focus();
    };
  }, []);
  return (
    <dialog ref={ref} aria-label={name} onCancel={close}>
      {children}
    </dialog>
  );
}
