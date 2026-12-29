# Shall We Move?

[Open the home comparison tool](https://harrydbarnes.github.io/ShallWeMove/)

1. Choose **Add a property**. Paste an individual Rightmove or Zoopla link. Copy the price, address and description from the advert, then choose **Read listing details**. You can also type a name and save a home with missing details.
2. Check the extracted price and rooms. For a guide price or range, enter the amount you want to model. Save the property, then choose **Compare homes**, **Viewing questions** or **Moving costs**.
3. Add another property or enter your current home when you want a comparison. Set your own priorities. Open **Shortlist** to edit, copy or remove a home. Viewing notes save as you type.

**Try an example** opens a temporary workspace. Returning to your own homes discards example edits. Earlier versions could save sample homes alongside real ones. Existing shortlists are preserved.

### Listing imports

The static site keeps the link and reads text locally. It cannot fetch a live advert from its URL. This also lets you keep removed or sold adverts with a name and the details you remember. Tracking parameters and fragments are ignored when checking for duplicate portal links. The advanced clipboard bookmarklet, page-model JSON and supported HTML can supply extra fields when available. Review any inferred features with the agent.

### Saved price changes

When you edit a saved home's price, the shortlist shows the latest change and a history of prices recorded in this browser. These are your own observations, not a live feed: check the original advert for its current price. The history is included in your backup. For homes saved before this feature, the previous price is first recorded when you change it.

### Comparing homes and nearby sales

Match scores show the weighted share of known priorities that are met. Unconfirmed priorities are excluded, with separate counts and weighted coverage so a high score based on little evidence is clear. Confirmed deal breakers are flagged. No score is shown until a priority has a known result.

From a home's comparison screen, search completed sales by postcode, distance and period. Filter by property type, then select sales to compare with the asking price. Results come from HM Land Registry for England and Wales, can be delayed or incomplete, and do not include bedrooms, floor area or condition. Distances use postcode centres. They are evidence to review, not a valuation. The postcode lookup only runs when requested.

### Optional nearby places

When the optional [area-search service](amenities/README.md) is configured, the map can look for supermarkets, schools, stations, parks or GP surgeries around a postcode. You choose when to search. The postcode and category go to Treg and its search provider; other home and financial details do not. Results are approximate, may be incomplete, and are not a measure of travel time, school admissions or whether a surgery accepts patients.

### Moving costs

The estimate covers straightforward residential purchases by UK-resident individuals in England or Northern Ireland. Choose the applicable tax situation. Wales, Scotland, non-resident surcharges, shared ownership, mixed use, new lease rent and special reliefs require a separate calculation. [HMRC guidance](https://www.gov.uk/stamp-duty-land-tax/residential-property-rates).

Cash needed equals the deposit plus stamp duty and buying costs. Cash left equals savings plus sale proceeds after mortgage repayment and selling costs, less cash needed. Enter actual or estimated fees, including any early repayment charge. Figures update when you change the price, rate or expected sale proceeds. The repayment estimate excludes bills and assumes a constant interest rate.

For example, eligible first-time buyers paying £320,000 with a £32,000 deposit, £3,000 buying costs and £40,000 savings need £36,000, including £1,000 stamp duty. They retain £4,000. A £288,000 repayment mortgage over 25 years at 4% costs approximately £1,520 per month.

### Privacy and backups

This browser stores homes, priorities, viewing notes and financial assumptions locally. **Backup & restore** downloads a readable JSON file. Keep it private. Restoring replaces local data. Clearing site data removes the shortlist. The map loads OpenStreetMap tiles. Explicit postcode/address and nearby-sales lookups contact public data providers. No accounts or analytics.

### Development and release

Use Node 24. From the repository root:

```sh
npm ci
npm run dev
npm run lint
npm test
npm run build
npx playwright install --with-deps chromium
npm run smoke
```

The production smoke tests serve the built files under /ShallWeMove/ and exercise desktop and mobile Chromium. Set CHROMIUM_PATH to use a compatible installed browser. SITE_URL can point the tests at a deployment with a trailing slash. Browser tests use isolated local data. CI also installs WebKit and exercises an emulated iPhone layout. The old-version fixture was generated by the previous build using its example workspace.

Pull requests run the checks. Main deploys the verified dist directory through GitHub Actions to Pages. Set the repository Pages source to GitHub Actions. Relative assets and fragment navigation allow refreshes on a project site. Navigation uses screen names only.
