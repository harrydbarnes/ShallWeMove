import { test, expect } from "@playwright/test";
import fs from "node:fs/promises";
const key = "shall_we_move_app_data_v1";
test("import, correct, compare, cost, return and restore", async ({ page }) => {
  const btn = (name) => page.getByRole("button", { name, exact: true });
  const field = (name) => page.getByLabel(name, { exact: true });
  await page.goto("./");
  await btn("Try an example").click();
  await expect(
    page.getByText("Example workspace", { exact: false }),
  ).toBeVisible();
  await btn("Return to my homes").click();
  await expect(page.locator("main article")).toHaveCount(0);
  await btn("Add a property").click();
  await field("Rightmove or Zoopla link").fill(
    "https://www.rightmove.co.uk/properties/12345?utm_source=test",
  );
  await field("Listing description").fill(
    "Oak Road, York\nGuide price £310,000 to £325,000\n3 bedroom terrace with a garden",
  );
  await btn("Read listing details").click();
  await expect(field("Bedrooms")).toHaveValue("3");
  await field("Name for this home").fill("Oak terrace");
  await field("Purchase price (£)").fill("320000");
  await btn("Save property").click();
  await btn("Moving costs").click();
  await page.getByLabel("Where and how").selectOption("supported");
  await field("Stamp duty situation").selectOption("first_time_buyer");
  for (const [label, value] of [
    ["Deposit towards the price (£)", "32000"],
    ["Buying and moving costs (£)", "3000"],
    ["Available savings (£)", "40000"],
    ["Interest rate (%)", "4"],
  ])
    await field(label).fill(value);
  await expect(page.locator(".figures")).toContainText("£36,000");
  await expect(page.locator(".figures")).toContainText("£4,000");
  await expect(page.locator(".figures")).toContainText("£1,520");
  await field("Stamp duty situation").selectOption("moving_home");
  await page.getByLabel("Will you sell").selectOption("yes");
  await field("Expected sale price (£)").fill("200000");
  await field("Mortgage to repay (£)").fill("210000");
  await page.getByLabel("Selling costs including").fill("2000");
  await expect(page.locator(".figures")).toContainText("-£13,000");
  await btn("Viewing questions").click();
  await field("Your viewing notes").fill("Ask about the roof");
  await page.reload();
  await expect(field("Your viewing notes")).toHaveValue("Ask about the roof");
  await btn("Compare homes").click();
  await btn("Add another property").click();
  await field("Rightmove or Zoopla link").fill(
    "https://www.rightmove.co.uk/properties/12345",
  );
  await expect(btn("Open saved home")).toBeVisible();
  await field("Rightmove or Zoopla link").fill(
    "https://www.zoopla.co.uk/for-sale/details/98765/",
  );
  await field("Name for this home").fill("Removed advert");
  await btn("Save property").click();
  await expect(field("Compare with")).toContainText("Oak terrace");
  await expect(page.locator("main")).toContainText("Ask at viewing");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await btn("Shortlist").click();
  await expect(page.locator("main article")).toHaveCount(2);
  await btn("Backup & restore").click();
  const download = page.waitForEvent("download");
  await btn("Download JSON Backup").click();
  const backup = await fs.readFile(await (await download).path());
  await page.locator("input[type=file]").setInputFiles({
    name: "homes.json",
    mimeType: "application/json",
    buffer: backup,
  });
  await expect(page.getByText("Backup restored successfully!")).toBeVisible();
  await page.reload();
  await expect(page.locator("main article")).toHaveCount(2);
  await btn("Map & sold prices").click();
  await page.route(/postcodes\.io|komoot|landregistry|photon/i, (r) =>
    r.abort(),
  );
  await page.getByRole("button", { name: /Locate .*unpinned/ }).click();
  await expect(
    page.getByText(/No further homes could be located/),
  ).toBeVisible();
  await field("Postcode").fill("YO1 7HH");
  await btn("Load nearby sales").click();
  await expect(page.getByRole("alert")).toBeVisible();
});
test("old browser data survives reload", async ({ page }) => {
  const old = JSON.parse(
    await fs.readFile(
      new URL("./previous-version.json", import.meta.url),
      "utf8",
    ),
  );
  await page.addInitScript(
    ([key, old]) => {
      if (!sessionStorage.getItem("seeded")) {
        localStorage.setItem(key, JSON.stringify(old));
        sessionStorage.setItem("seeded", "yes");
      }
    },
    [key, old],
  );
  await page.goto("./");
  await expect(page.locator("main article")).toHaveCount(old.listings.length);
  await page.reload();
  await expect(page.locator("main article")).toHaveCount(old.listings.length);
  const saved = await page.evaluate(
    (k) => JSON.parse(localStorage.getItem(k)),
    key,
  );
  for (const k of ["listings", "wants", "currentHouses"])
    expect(saved[k]).toEqual(old[k]);
});

test("keyboard, browser back, example isolation and duplicate management", async ({
  page,
}) => {
  const button = (name) => page.getByRole("button", { name, exact: true });
  await page.goto("./");
  await button("Add a property").focus();
  await page.keyboard.press("Enter");
  await page.getByLabel("Name for this home").fill("First home");
  await button("Save property").click();
  await button("Viewing questions").click();
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Compare homes" }),
  ).toBeVisible();
  await button("Shortlist").click();
  await button("Try an example").click();
  await button("Duplicate").first().click();
  await button("Return to my homes").click();
  await expect(page.locator("main article")).toHaveCount(1);
  await button("Duplicate").click();
  await expect(page.locator("main article")).toHaveCount(2);
  page.once("dialog", (d) => d.accept());
  await button("Remove").first().click();
  await expect(page.locator("main article")).toHaveCount(1);
  await button("Backup & restore").click();
  await page.getByLabel("Backup contents").fill('{"version":1}');
  await button("Import Pasted JSON").click();
  await expect(page.getByText(/does not match/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(button("Backup & restore")).toBeFocused();
});

test("compare with a current home and retain corrections on a second import", async ({
  page,
}) => {
  const button = (name) => page.getByRole("button", { name, exact: true });
  await page.goto("./");
  await button("Add a property").click();
  await page
    .getByLabel("Listing description")
    .fill("Hill Road, Exeter\n£350,000\n3 bedroom house");
  await button("Read listing details").click();
  await page.getByLabel("Bedrooms", { exact: true }).fill("4");
  await button("Save property").click();
  await button("Edit property").click();
  await page
    .getByLabel("Listing description")
    .fill("Hill Road, Exeter\n£350,000\n3 bedroom house with a garden");
  await button("Read listing details").click();
  await expect(page.getByLabel("Bedrooms", { exact: true })).toHaveValue("4");
  await button("Save property").click();
  await button("Your current home").click();
  await page.getByLabel("Profile Nickname").fill("Our rented home");
  await button("Save Profile").click();
  await expect(page.getByLabel("Compare with", { exact: true })).toContainText(
    "Our rented home",
  );
});

test("manual price changes remain visible after reload", async ({ page }) => {
  const button = (name) => page.getByRole("button", { name, exact: true });
  await page.goto("./");
  await button("Add a property").click();
  await page.getByLabel("Name for this home").fill("Oak house");
  await page.getByLabel("Purchase price (£)").fill("400000");
  await button("Save property").click();
  await button("Edit property").click();
  await page.getByLabel("Purchase price (£)").fill("380000");
  await button("Save property").click();
  await button("Shortlist").click();
  await expect(page.getByText(/Price down £20,000 \(5.0%\)/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Price down £20,000 \(5.0%\)/)).toBeVisible();
  await page.getByText("Saved price history").click();
  await expect(page.getByText(/These are the prices recorded/)).toBeVisible();
});

test("compare selected sold prices and explain match coverage", async ({
  page,
}) => {
  const button = (name) => page.getByRole("button", { name, exact: true });
  let lookupCount = 0;
  await page.route("https://api.postcodes.io/**", async (route) => {
    lookupCount++;
    const point = {
      postcode: "CM1 1AA",
      country: "England",
      latitude: 51.74,
      longitude: 0.47,
      distance: 100,
    };
    await route.fulfill({
      json: {
        result: route.request().url().includes("/nearest") ? [point] : point,
      },
    });
  });
  await page.route("https://landregistry.data.gov.uk/**", async (route) => {
    await route.fulfill({
      json: {
        results: {
          bindings: [
            {
              sale: {
                value:
                  "http://landregistry.data.gov.uk/data/ppi/transaction/A/current",
              },
              price: { value: "380000" },
              date: { value: "2026-01-01" },
              postcode: { value: "CM1 1AA" },
              paon: { value: "1" },
              street: { value: "OAK ROAD" },
              type: {
                value: "http://landregistry.data.gov.uk/def/common/terraced",
              },
              category: {
                value:
                  "http://landregistry.data.gov.uk/def/ppi/standardPricePaidTransaction",
              },
            },
          ],
        },
      },
    });
  });
  await page.goto("./");
  await button("Add a property").click();
  await page.getByLabel("Name for this home").fill("Test home");
  await page.getByLabel("Purchase price (£)").fill("400000");
  await page.getByLabel("Postcode", { exact: true }).fill("CM1 1AA");
  await button("Save property").click();
  await expect(
    page.getByRole("heading", { name: "Match breakdown" }),
  ).toBeVisible();
  await expect(
    page.getByText(/priorities need checking/).first(),
  ).toBeVisible();
  expect(lookupCount).toBe(0);
  await page.getByLabel("Sale period").selectOption("1");
  await button("Find nearby sales").click();
  await page.getByLabel(/1, OAK ROAD/).check();
  await expect(
    page.getByText(/Asking price is £20,000 above this sale/),
  ).toBeVisible();
  await page.getByLabel("Property type").selectOption("detached");
  await expect(page.getByText(/No sales match these filters/)).toBeVisible();
  await expect(page.getByText(/Selected sales compared/)).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("budget and viewing decisions survive reload", async ({ page }) => {
  const click = async (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("./");
  await page.getByText("Plan your search", { exact: false }).click();
  await page.getByLabel("Maximum price (£)").fill("350000");
  await click("Add a property");
  await page.getByLabel("Name for this home").fill("Test terrace");
  await page.getByLabel("Purchase price (£)").fill("360000");
  await click("Save property");
  await expect(page.getByText(/£10,000 over budget/)).toBeVisible();
  await click("Viewing questions");
  await page.getByLabel("Search stage").selectOption("Viewed");
  await page.getByLabel("At least 3 bedrooms").selectOption("failed");
  await click("Shortlist");
  await page.reload();
  await expect(page.getByText("Viewed", { exact: true })).toBeVisible();
  await expect(page.getByText(/0 met · 1 not met/)).toBeVisible();
  await expect(page.getByText(/£10,000 over budget/)).toBeVisible();
});

test("watch updates one home and partner votes preserve local facts", async ({
  page,
}) => {
  const row = {
    url: "https://www.rightmove.co.uk/properties/12345",
    name: "Orchard Road",
    price: 350000,
    beds: 3,
  };
  const visit = async (kind, price, rating = 0) => {
    await page.goto(
      "./#" +
        kind +
        "=" +
        encodeURIComponent(JSON.stringify([{ ...row, price, rating }])),
    );
  };
  await visit("watch", 350000);
  await page.getByRole("button", { name: "Save observed price" }).click();
  await page.getByLabel("My rating").selectOption("4");
  await visit("watch", 330000);
  await page.getByRole("button", { name: "Save observed price" }).click();
  await visit("pair", 380000, 5);
  await page.getByRole("button", { name: "Accept shortlist" }).click();
  await expect(page.getByText("Both keen")).toBeVisible();
  await page.reload();
  await expect(page.locator("main article")).toHaveCount(1);
  await expect(page.getByText("Both keen")).toBeVisible();
  const data = await page.evaluate(
    (k) => JSON.parse(localStorage.getItem(k)),
    key,
  );
  expect(data.listings[0].price).toBe(330000);
  expect(data.listings[0].priceHistory.map((h) => h.price)).toEqual([
    350000, 330000,
  ]);
});
