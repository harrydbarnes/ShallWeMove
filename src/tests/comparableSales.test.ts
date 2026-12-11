import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { ComparableSales } from "../buyer/ComparableSales";
import { parseCopiedText } from "../lib/parser/textHeuristicParser";
import { fetchNearbySales } from "../lib/services/nearbySales";

vi.mock("../lib/services/nearbySales", () => ({ fetchNearbySales: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
const home = {
  ...parseCopiedText("", "manual"),
  postcode: "CM1 1AA",
  price: 400000,
};
const sales = [
  {
    id: "https://landregistry.data.gov.uk/data/ppi/transaction/A/current",
    address: "1 Oak Road",
    price: 380000,
    date: "2026-01-01",
    propertyType: "terraced",
    newBuild: false,
    distance: 100,
  },
  {
    id: "https://landregistry.data.gov.uk/data/ppi/transaction/B/current",
    address: "2 Elm Road",
    price: 450000,
    date: "2025-01-01",
    propertyType: "detached",
    newBuild: false,
    distance: 200,
  },
];
const result = {
  sales,
  postcodeCount: 4,
  radius: 500,
  fetchedAt: "2026-12-11T12:00:00Z",
  coverageLimited: false,
  truncated: false,
};

describe("comparing sold prices", () => {
  it("only fetches after a search, compares selected prices, and clears hidden selections", async () => {
    vi.mocked(fetchNearbySales).mockResolvedValue(result as never);
    render(React.createElement(ComparableSales, { home }));
    expect(fetchNearbySales).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Sale period"), {
      target: { value: "1" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Find nearby sales" }));
    await screen.findByLabelText(/1 Oak Road/);
    expect(fetchNearbySales).toHaveBeenCalledWith("CM1 1AA", 500, 1, true);
    fireEvent.click(screen.getByLabelText(/1 Oak Road/));
    expect(
      screen.getByText(/Asking price is £20,000 above this sale/),
    ).toBeTruthy();
    expect(screen.getByText(/£400,000/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Property type"), {
      target: { value: "detached" },
    });
    expect(screen.queryByText(/Selected sales compared/)).toBeNull();
    expect(screen.queryByLabelText(/1 Oak Road/)).toBeNull();
    expect(screen.getByLabelText(/2 Elm Road/)).toBeTruthy();
  });
  it("ignores a stale result if the postcode changes while loading", async () => {
    let resolve!: (value: never) => void;
    vi.mocked(fetchNearbySales).mockReturnValue(
      new Promise((r) => {
        resolve = r;
      }),
    );
    render(React.createElement(ComparableSales, { home }));
    fireEvent.click(screen.getByRole("button", { name: "Find nearby sales" }));
    fireEvent.change(screen.getByLabelText("Postcode"), {
      target: { value: "CM2 6AB" },
    });
    resolve(result as never);
    await waitFor(() => expect(screen.queryByText(/1 Oak Road/)).toBeNull());
    expect(
      within(
        screen.getByRole("button", { name: "Find nearby sales" }),
      ).getByText("Find nearby sales"),
    ).toBeTruthy();
  });
});
