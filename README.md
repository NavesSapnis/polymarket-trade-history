# Polymarket Trade History

A Chrome extension that adds a **History** tab to public Polymarket profiles. Each row groups trades by market and outcome, with weighted average prices, sales, current holdings, settlement value and P&L. Expand a row to inspect individual trades.

## Install

1. Download and extract this repository or clone it.
2. Open `chrome://extensions` in Chrome and enable **Developer mode**.
3. Choose **Load unpacked** and select the `extension` folder.
4. Reload a Polymarket profile and click **History** next to **Activity**.

The interface is in English and supports the English and Russian versions of Polymarket. After updating the files, reload the extension and refresh the profile.

## Data and privacy

The extension reads public profile pages and the Polymarket Data API. It caches wallet addresses and activity locally in Chrome's IndexedDB. Revisiting a profile checks for new activity and refreshes current positions. There is no separate backend, analytics service or wallet connection.

Prices are weighted by shares. Purchase and sale totals exclude fees. P&L comes from Polymarket and may include unrealized gains. Settlement amounts below $0.10 are hidden. Displayed numbers are rounded to two decimal places.

## Development

No build step is required. Run `node test.cjs` to test aggregation and cache updates with synthetic data.
