import { describe, expect, it } from "vitest";
import { latestPriceChange, recordPriceHistory } from "../buyer/priceHistory";
import { parseCopiedText } from "../lib/parser/textHeuristicParser";

const base = {
  ...parseCopiedText("", "manual"),
  price: 400000,
  priceHistory: [],
};
const date = "2026-12-11T12:00:00.000Z";

describe("saved price observations", () => {
  it("records a previous saved price and the new price on the first edit of an older home", () => {
    const priceHistory = recordPriceHistory(base, 380000, date);
    expect(priceHistory.map((entry) => entry.price)).toEqual([400000, 380000]);
    expect(
      latestPriceChange({ ...base, price: 380000, priceHistory }),
    ).toMatchObject({ difference: -20000, percent: 5 });
  });
  it("does not record a change for an unchanged or missing price", () => {
    const priceHistory = recordPriceHistory(base, 400000, date);
    expect(recordPriceHistory({ ...base, priceHistory }, 400000, date)).toEqual(
      priceHistory,
    );
    expect(recordPriceHistory({ ...base, priceHistory }, 0, date)).toEqual(
      priceHistory,
    );
    expect(latestPriceChange({ ...base, price: 0, priceHistory })).toBeNull();
  });
  it("shows increases as well as reductions and preserves previous observations", () => {
    const priceHistory = recordPriceHistory(base, 380000, date);
    const revised = recordPriceHistory(
      { ...base, price: 380000, priceHistory },
      390000,
      date,
    );
    expect(revised.map((entry) => entry.price)).toEqual([
      400000, 380000, 390000,
    ]);
    expect(
      latestPriceChange({ ...base, price: 390000, priceHistory: revised })
        ?.difference,
    ).toBe(10000);
  });
});
