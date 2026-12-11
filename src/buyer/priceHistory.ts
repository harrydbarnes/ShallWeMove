import { PriceHistoryEntry, Property } from "../types/property";

/** Records prices observed by the user, not a verified portal price history. */
export function recordPriceHistory(
  previous: Property | undefined,
  nextPrice: number,
  observedAt: string,
): PriceHistoryEntry[] {
  const history = Array.isArray(previous?.priceHistory)
    ? [...previous.priceHistory]
    : [];
  if (!Number.isFinite(nextPrice) || nextPrice <= 0) return history;
  const previousPrice = previous?.price;
  if (
    previousPrice &&
    Number.isFinite(previousPrice) &&
    previousPrice > 0 &&
    previousPrice !== nextPrice
  ) {
    if (history[history.length - 1]?.price !== previousPrice)
      history.push({ price: previousPrice, date: observedAt });
  }
  if (history[history.length - 1]?.price !== nextPrice)
    history.push({ price: nextPrice, date: observedAt });
  return history;
}

export function latestPriceChange(property: Property): {
  previous: number;
  current: number;
  difference: number;
  percent: number;
} | null {
  const history = Array.isArray(property.priceHistory)
    ? property.priceHistory
    : [];
  if (!property.price || history.length < 2) return null;
  const current = history[history.length - 1];
  const previous = history[history.length - 2];
  if (
    current.price !== property.price ||
    !Number.isFinite(previous.price) ||
    previous.price <= 0 ||
    current.price === previous.price
  )
    return null;
  const difference = current.price - previous.price;
  return {
    previous: previous.price,
    current: current.price,
    difference,
    percent: Math.abs((difference / previous.price) * 100),
  };
}
