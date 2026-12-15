# AnalystAI · Retail unit sales

Ask a question, inspect the ranking, and reconcile the result with weekly and SKU totals. The app runs offline in one HTML file. No account, API key, package install or database required.

## Run

From this directory with Node 22 or newer, run `node build.cjs`, then open `dist/index.html`. Run `node --test test.cjs` and `node browser.cjs` to verify the build. Set CHROME_BIN if Chrome is outside the default location. GitHub Actions packages the tested HTML as an artifact.

## Bring your own weekly sales

Download the CSV template from the dashboard. Save as UTF-8 CSV or a standard single-sheet XLSX workbook, then choose **Import CSV or Excel**. Files are processed in browser memory. Restore demo switches back to the original data. Failed imports leave the prior dashboard active.

| Week | SKU | Product | Units |
| --- | --- | --- | ---: |
| 2025-01-06 | A1 | Notebook | 10 |
| 2025-01-06 | B2 | Pen | 15 |

Supply one row per SKU per Monday across 8–52 consecutive weeks. Use 1–100 distinct SKUs, consistent names and nonnegative integer counts up to 100 million per row. Enter zero only for confirmed zero sales. SKU codes are case-sensitive letters, digits, dots, hyphens or underscores. Store leading-zero codes as text. Dates must be ISO YYYY-MM-DD or native whole Excel dates using the 1900 system. Only windows with two complete periods are available.

The local reader is for this four-column template, not arbitrary workbooks. Limit 2 MiB per file, 4 MB per expanded XML part, 12 MB total and 128 ZIP entries. No formulas, macros, encrypted files or external workbook links. Copy values to a fresh template or export CSV for unsupported formats. Hidden and filtered rows are included. Numeric cell formatting is ignored.

## Example analysis

Choose the last four weeks and ask “What drove growth?” Across the selected products, 7 Nov–4 Dec 2011 recorded 46,426 units versus 32,905 in the preceding four weeks (+41.1%). Popcorn Holder (22197) rose from 5,979 to 13,275 units, contributing 7,296 of the 13,521 net increase. Check order concentration before increasing replenishment. These aggregates cannot distinguish a bulk order from broad demand.

## Boundaries

A small TF-IDF cosine matcher routes English prompts to five calculations (volume, leaders, unit gains, unit losses and peak week). Unknown vocabulary, weak matches and close ties trigger clarification. Matching can still misinterpret phrasing. Check the displayed interpretation and evidence. Select 4, 8, 13 or 26 weeks using the control. Demo comparisons end on 4 Dec 2011. Imports end on the Sunday of the final supplied week. No generative model, free-form SQL, revenue, forecasts or causal inference. Rankings show up to five results with source order breaking ties. Peak dates include ties.

## Data and reproducibility

[D. Chen, Online Retail, UCI Machine Learning Repository](https://doi.org/10.24432/C5BW33), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Adapted from the [RetailIQ snapshot](https://github.com/Ashik-Mohammed-S/Marginlens/blob/8a116fcc3514dfa01d4346bf990f16c955040643/retailiq/summary.json) by projecting items to sku, name and units. The upstream pipeline filters cancellations, nonpositive quantities, free items and non-merchandise, then aggregates 52 Monday–Sunday weeks starting 6 Dec 2010. The 20 products were selected by distinct basket frequency in the first 36 weeks. Findings describe this cohort only. No customer identifiers.

The test suite pins the normalized input checksum. The build escapes embedded data and pins the script hash in a restrictive content security policy. Question text stays in memory. External attribution links open only on click.
