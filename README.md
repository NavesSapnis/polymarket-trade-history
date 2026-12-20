# Polymarket Trade History

**See how a trader built a position, what they sold, and what they still hold.** This Chrome extension adds a **History** tab next to **Positions** and **Activity** on public Polymarket profiles.

<p align="center">
  <a href="https://github.com/NavesSapnis/polymarket-trade-history/releases/latest/download/Polymarket-Trade-History.zip"><img src="docs/download.svg" width="246" height="52" alt="Download the latest Chrome extension (ZIP)"></a>
  <br>
  <sub>Chrome extension only · <a href="#install-in-chrome">Installation guide</a> · <a href="https://github.com/NavesSapnis/polymarket-trade-history/releases/latest">Release notes</a></sub>
</p>

![History tab with an expanded partial sale, a fully sold position and shares held to resolution](docs/history-demo.png)

*Demo with fictional markets and trades. Expand any row to see the individual transactions.*

## Why use History?

If a trader holds 60 shares today, did they buy 60 or sell part of a larger position? **Positions** shows the current balance. **Activity** lists individual transactions. **History** brings the buys, sales and remaining shares together in one row for each market outcome. Yes and No stay separate.

## How to read a trade

In the London example above, the trader bought **100 Yes shares** in two orders and later sold 40.

| Step | Shares and price | Value |
| :--- | :--- | ---: |
| First buy | 40 × 35¢ | $14 |
| Second buy | 60 × 50¢ | $30 |
| **Total bought** | **100 × 44¢ average** | **$44** |
| Sold | 40 × 65¢ | $26 |
| Still held | 60 × 60¢ | $36 |

The trader received $26 from the sale and still holds $36 worth of shares. Subtract the $44 spent and the position is **up $18** before fees. That figure can change while the remaining shares are open.

- **With sales** finds partial and full exits. **Held to resolution** shows shares kept until settlement.
- **Largest gains** and **Largest losses** sort the results. The totals above the list follow your filters.
- Click a **market title or image** to open it on Polymarket. Click **Details** to check prices, quantities and times.

## Install in Chrome

1. [Download the latest extension ZIP](https://github.com/NavesSapnis/polymarket-trade-history/releases/latest/download/Polymarket-Trade-History.zip) and extract it into a dedicated folder.
2. Open `chrome://extensions` in Chrome and enable **Developer mode**.
3. Click **Load unpacked** and select the extracted folder containing `manifest.json`.
4. Open or reload a public Polymarket profile and select **History** next to **Activity**.

Keep the extension folder in place. To update, replace the files, click **Reload** on the extension card in Chrome, then refresh the profile.

The extension interface is in English. It works on both English and Russian Polymarket profile pages.

## Data and privacy

The extension reads public profile pages and the Polymarket Data API. It stores wallet addresses and activity locally in Chrome’s IndexedDB. When you revisit a profile, History shows cached data while it checks for new transactions and refreshes current positions. There is no separate backend, analytics service or wallet connection.

<details>
<summary><strong>How prices, fees and P&amp;L work</strong></summary>

- Average buy and sell prices are weighted by share count. Purchase and sale totals exclude fees.
- Polymarket supplies P&amp;L, which can include unrealized gains or losses. A dash means the value is unavailable.
- History rounds displayed numbers to two decimal places and hides settlement amounts below $0.10.
- **Other activity or incomplete data** flags a position that may involve transfers, splits, merges or missing records.

</details>

## Development

No build step is required. Run `node test.cjs` to test aggregation and cache updates with synthetic data.
