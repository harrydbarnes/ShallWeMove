import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HomeEditor } from "../buyer/HomeEditor";
import { parseCopiedText } from "../lib/parser/textHeuristicParser";

afterEach(cleanup);

describe("editing a saved listing", () => {
  it("retains history when reading another description and saves a changed price", () => {
    const home = {
      ...parseCopiedText("", "manual"),
      displayAddress: "Oak Road",
      price: 400000,
      priceHistory: [
        { price: 410000, date: "2026-12-01T12:00:00Z" },
        { price: 400000, date: "2026-12-02T12:00:00Z" },
      ],
    };
    const save = vi.fn();
    render(
      React.createElement(HomeEditor, {
        home,
        homes: [home],
        save,
        open: vi.fn(),
      }),
    );
    fireEvent.change(screen.getByLabelText("Listing description"), {
      target: { value: "A lovely three-bedroom home with a garden" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Read listing details" }),
    );
    fireEvent.change(screen.getByLabelText("Purchase price (£)"), {
      target: { value: "380000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save property" }));
    expect(save).toHaveBeenCalledOnce();
    expect(
      save.mock.calls[0][0].priceHistory.map(
        (entry: { price: number }) => entry.price,
      ),
    ).toEqual([410000, 400000, 380000]);
  });
});
