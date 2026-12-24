# AnalystAI · Retail unit sales

[Open AnalystAI on GitHub Pages](https://ashik-mohammed-s.github.io/Marginlens/) · [Excel, Power BI and editable projects](https://ashik-mohammed-s.github.io/Marginlens/reports.html) · [Verified sample totals](https://ashik-mohammed-s.github.io/Marginlens/performance.json)

Ask a question, inspect the ranking, and reconcile the result with weekly and SKU totals. The app runs offline in one HTML file. No account, API key, package install or database required.

## Churn risk and retention tests

[Choose a threshold](https://ashik-mohammed-s.github.io/Marginlens/churn.html) · [Power BI](https://ashik-mohammed-s.github.io/Marginlens/AnalystAI-Churn.pbix) · [Editable project](https://ashik-mohammed-s.github.io/Marginlens/AnalystAI-Churn.zip)

Logistic regression predicts no qualifying purchase across 20 products in 13 weeks. Features use 26 weeks of recency, distinct invoices and gross spend. Train on 1,939 buyers as of 6 June 2011 and test on 2,017 as of 5 September. Buyers may recur. The final 13 weeks supply only test outcomes. The fixed product list and one seasonal holdout limit generalisation.

ROC-AUC reached 0.706 versus 0.632 for recency alone. Brier score was 0.217 versus 0.253 for the training prevalence. The model overpredicted inactivity in the upper bands. Compare thresholds before testing a randomised reminder campaign. No intervention effect has been measured.

Run `python customers.py` to retrain and check aggregate outputs, `python -m unittest test_churn` for window and metric tests, and `python churn_report.py --check` to check report integrity. To regenerate the project, run `python churn_report.py`, open churn-release/AnalystAI.pbip in Power BI Desktop and refresh the embedded summary tables. Save the PBIX separately.

## Customer retention and cross-selling

[Interactive dashboard](https://ashik-mohammed-s.github.io/Marginlens/customers.html) · [Power BI](https://ashik-mohammed-s.github.io/Marginlens/AnalystAI-Customers.pbix) · [Project](https://ashik-mohammed-s.github.io/Marginlens/AnalystAI-Customers.zip)

The 20-product sample covers 2,381 identified buyers in the 39 weeks ending 4 September 2011. Of these, 1,128 purchased again in the following 13 weeks, generating £186,975.14 in gross sales. No customer IDs are exported. The [UCI Online Retail workbook by Daqing Chen](https://doi.org/10.24432/C5BW33) is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Recency, distinct invoices and gross spend determine five groups. The 12-month CLV proxy applies 35% gross margin and 80% quarterly spend persistence to sales per original buyer in the 13-week holdout. The web sliders change these assumptions. This seasonal extrapolation is illustrative. Product suggestions rank items by co-purchase lift over the first 39 weeks, requiring 20 shared buyers. They reflect associations across visits, with no measured causal uplift.

Run `python customers.py` to reconcile the pinned source, `python -m unittest test_customers` to check boundaries and `python customer_report.py --check` to validate the Power BI files. To rebuild the project run `python customer_report.py`, open customer-release/AnalystAI.pbip and refresh the embedded tables. Save the PBIX separately from Desktop after checking both pages.

## Weekly replenishment under a fixed budget

[Plan inventory](https://ashik-mohammed-s.github.io/Marginlens/inventory.html) · [Power BI report](https://ashik-mohammed-s.github.io/Marginlens/AnalystAI-Inventory.pbix) · [Editable Power BI project](https://ashik-mohammed-s.github.io/Marginlens/AnalystAI-Inventory.zip)

This historical exercise uses the week of 5 December 2011. For each of 20 products, the starting stock is half the unrounded 13-week forecast rounded to whole units. Initial inbound units are zero. Price is gross sales divided by units over the same 13 weeks. Simulated cost is 65% of the rounded selling price, rounded to pence. Actual stock and procurement costs are unavailable. Review assumptions before using the scenario. No orders are placed.

The bounded knapsack solver maximises incremental gross profit against buying nothing, constrained by whole units, the cash budget and demand gaps. A sliding maximum per cost remainder keeps runtime proportional to product count times budget in pence. Unit costs at or above selling price receive no orders. Similar margin rates and rounding can produce equally profitable allocations. The objective does not enforce minimum fill rates or supplier packs. Demand is rounded by product, so totals can differ from the headline by one unit.

The downside keeps purchases fixed and reduces planned demand by 20%. Existing inventory sells first. Unsold purchases remain at cost. Gross profit excludes distribution, carrying costs and write-downs. The CSV reflects only the last calculated inputs. Edits stay in memory.

Extract the ZIP, open AnalystAI.pbip and select Refresh. Each page has its own budget / demand selector. Nine precomputed cases span £1,500, £3,000 and £6,000 at 80%, 100% and 120% demand. The default is £3,000 at 100%. Use the web version for custom inputs. Rebuild with `python inventory_report.py` and verify with `python inventory_report.py --check` and `node --test inventory/test.cjs`.

## EU retail in Power BI

[Open the October 2026 PBIX](https://ashik-mohammed-s.github.io/Marginlens/AnalystAI-EU.pbix) · [Download the editable project](https://ashik-mohammed-s.github.io/Marginlens/AnalystAI-EU-Project.zip)

Use EU retail outlook to compare the index with its rolling forecast and the previous month. Forecast accuracy compares mean absolute error, signed bias and the preceding year. Read monthly rows individually. A small projected change within typical forecast error calls for holding the base plan. The recommendations are planning prompts based on aggregate volumes.

The PBIX contains a saved snapshot. The market job rebuilds the project in the analystai-market artifact from the latest validated Eurostat pull. Extract the project ZIP into a new folder, open AnalystAI.pbip and select Refresh to calculate the embedded series. Desktop refresh uses that package's data. Replacing the published PBIX requires saving a new copy from Desktop. No Power BI Service schedule is configured.

Run `python eu_report.py --snapshot` to reproduce the bundled project or pass `--input market-output/series.json` to use the latest pull. The experimental direct web connector in market/retail.pq requires anonymous access and has not been verified end to end in Desktop. The packaged reports do not depend on that connection.

## Monthly EU retail volume

[Open the forecast and download the CSV](https://ashik-mohammed-s.github.io/Marginlens/market.html). This separate market view checks [Eurostat sts_trtu_m](https://ec.europa.eu/eurostat/databrowser/view/sts_trtu_m/) when opened. It uses adjusted EU27 retail sales volume excluding vehicles, indexed to 2021. No uploaded data is used. The saved series covers January 2019 through October 2026 and remains available if the API fails.

The one-month forecast selects the best trailing mean over 1, 3, 6 or 12 months using only the prior 12 forecast errors. The first 24 months provide history. The monitor compares the latest 12 months of mean absolute error with a last-value baseline and the previous 12 months. It flags worse performance than the baseline or deterioration above 25%. The backtest uses revised observations. Monthly revisions can change historical results.

Run `node --test market/test.mjs` and `node market/pull.mjs` from analystai. The market job saves the series, rolling forecast CSV and metrics. It rejects missing months, a shorter series and releases older than 120 days from month start. To refresh the bundled fallback, review the series.json artifact, copy it to market/snapshot.json, update coverage here and rebuild Pages. Scheduled runs require the workflow on the default branch. Opening the live page refreshes independently.

## From weekly sales to a stock review

GitHub Pages serves a static dashboard with SQL totals verified at build time. It works independently of the optional cloud service. The separate D1 deployment checks [four reporting windows](https://analystai-retail.mohammedsashik57.chatgpt.site/api/performance) against a hosted D1 database. The first request loads the 1,040 public product-weeks. Subsequent requests check row counts, current units and current and prior gross sales in pence. A failed check returns HTTP 503 from the API and leaves the embedded dashboard available. Visitor imports stay in the browser.

The overview flags up to three products with the largest absolute gaps between next week's ridge estimate and the recent four-week mean. The stock review uses fixed action rules and per-product holdout error. Above 30% weighted absolute error or with zero actual volume, investigate data quality first. The headline forecast separately selects a model on validation data. These are historical scenarios, with no inventory, lead times or purchase orders.

### Reproduce the warehouse

From this directory with Node 24 and the repository's Python dependencies installed, run the following commands.

```sh
node build.cjs
node --test test.cjs
node warehouse/prepare.cjs
node cloud/check.mjs
node cloud/build.cjs
cd warehouse
dbt build --profiles-dir .
python verify.py
```

GitHub Actions builds DuckDB from the public snapshot, runs dbt tests and independently compares SQL totals and alert counts with the browser logic. Download **analystai-warehouse** from the successful run for DuckDB, Parquet and the quality report. The cloud build emits a separate ES module in cloud/generated. Bind D1 as DB and apply cloud/drizzle/0000_sales.sql to a new database before deployment. The offline build requires neither service. Weekly checks revalidate the historical snapshot.

## Gross sales and unusual demand

[Download the four-page Power BI monitor](https://github.com/Ashik-Mohammed-S/Marginlens/raw/refs/heads/feature/analystai/analystai/AnalystAI-Monitor.pbix) · [Editable project](https://github.com/Ashik-Mohammed-S/Marginlens/raw/refs/heads/feature/analystai/analystai/AnalystAI-Monitor.zip)

For the four weeks ending 4 December 2011, gross sales across 20 products rose from £71,960.63 to **£99,029.31 (+37.6%)**. Volume rose 41.1%, so average sales per unit fell from £2.19 to £2.13. Changes in product mix can affect that average.

**Gross sales** sum positive merchandise lines at their recorded prices, rounded half up to pence per line. Cancellations, returns and free lines are excluded. The figures do not measure net revenue or profit. GitHub Actions runs `python3 ingest.py --check` against the pinned UCI workbook, checks its SHA-256 digest and reconciles every product-week with data.json and pence.json. Only weekly aggregates reach the dashboard. The archive is historical. The scheduled job rechecks that archive after merge and cannot obtain newer weeks from it.

**Demand alerts** compare each product-week with its preceding eight weeks. An absolute change must exceed five units, 25% of the median and 3.5 times the median absolute deviation scaled by 1.4826. These are review thresholds. The default period has nine alerts across 80 product-weeks. On 7 November, Popcorn Holder sold 3,900 units against a baseline of 1,020.

Power BI opens on Gross sales. Choose Demand alerts to review individual exceptions. Product and period selections are local to each page. In the extracted ZIP, open AnalystAI.pbip and refresh once. Run `python3 monitor_report.py` to rebuild the project and save a new PBIX from Desktop after source changes.

## Executive overview and forecast questions

Open **Overview** to compare the latest 4, 8, 13 or 26 weeks against the previous equal period. The line chart aligns weeks within each period. The five largest absolute changes include both gains and losses. Select **Download brief** to save an offline HTML report with the current comparison, recommendations and forecast review flag. Open the file in a browser to print or save as PDF. The report contains product names and sales figures. Review imported data before sharing.

In **Sales analysis**, try “Forecast next week for SKU 22197”. In **Forecast**, follow with “Use ridge”, “How accurate is it?” or “For all products”. The forecast supports one week ahead, uses the full available history and keeps the current product and model between follow-ups. These are predefined question patterns. Imports clear the previous selection. Use **Import data** to access the template and restore the demo.

## Forecast and basket recommendations in the browser

Choose **Forecast** to compare five one-week estimates, switch products and inspect weekly misses. For the historical demo, the 13-week mean won the validation period and predicts 9,496 units for the week of 5 December 2011. Log ridge regression estimates 10,049 units. The Power BI snapshot below follows the original moving-average selection.

The pooled ridge model fits log(1 + units / scale) against similarly transformed lags 1–3 and four- and eight-week means. Scale is the trailing 13-week mean with a floor of one. The intercept is unpenalized and the ridge penalty is 10. The browser refits from prior rows before each prediction and clips output to the supported unit range. Selection minimizes total validation absolute error across products. For 28–35 weeks of history each evaluation window uses floor((weeks − 20) / 2) weeks. Longer inputs use eight weeks per window.

Log ridge achieved 39.1% WAPE against 41.2% for the validation winner on the last eight demo weeks. These weeks were reviewed during model development. This comparison is exploratory and needs fresh observations before changing the default.

Choose **Bought together** for three suggestions per sample product. [RetailIQ basket aggregates](https://github.com/Ashik-Mohammed-S/Marginlens/blob/8a116fcc3514dfa01d4346bf990f16c955040643/retailiq/summary.json) cover 44 training weeks. Candidates appeared together at least ten times and are ranked by cosine similarity of basket membership. Lift divides the conditional purchase rate by the suggested product's overall basket frequency. Across 5,097 eligible product–basket cases in the remaining eight weeks, the top three matched another item in 2,818 cases (55.3%), versus 2,385 (46.8%) for popularity. One basket can contribute multiple cases. These matches do not measure incremental sales.

Imported weekly sales support forecasts from 28 weeks. Basket suggestions are hidden for imports because weekly totals contain no transaction IDs. All calculations run in the tab.

## Forecasting and stock planning

[Open the Power BI forecast](https://github.com/Ashik-Mohammed-S/Marginlens/raw/refs/heads/feature/analystai/analystai/AnalystAI-Forecast.pbix) · [Download the editable project](https://github.com/Ashik-Mohammed-S/Marginlens/raw/refs/heads/feature/analystai/analystai/AnalystAI-Forecast.zip)

**What would a buyer have expected before each week began?** The selected model predicted 69,909 units across eight weeks. Actual sales reached 79,331. The shortfall of 9,422 units warrants a review before purchasing. These are historical estimates for 20 products. The report does not send orders.

| Forecast | Validation WAPE | Final eight weeks WAPE |
| --- | ---: | ---: |
| Previous week | 50.6% | 49.7% |
| Four-week mean | 45.8% | 40.4% |
| Eight-week mean | 41.6% | 39.7% |
| **13-week mean** | **40.9%** | **41.2%** |

The first 36 weeks define the product cohort. Weeks 37–44 select a single averaging window by minimum total absolute error. Each forecast uses only prior observations, including earlier actuals as the test progresses. The eight-week mean performed best in weeks 45–52, a result only visible after selection. WAPE divides total absolute error across product-weeks by total actual units. MAE averages absolute error in units. Bias sums forecast minus actual units.

In **Forecast vs actual**, filter by product and inspect the weekly line chart and product errors. In **Stock scenario**, select the assumed inventory position per SKU. The same assumption applies to every selected product. A 200-unit assumption gives a combined simulated order of 12,933 units for the week of 5 December 2011. Clear the selection to leave order quantities blank.

The one-week target rounds up forecast plus a buffer. The buffer uses the nonnegative part of each product's nearest-rank 90th percentile of actual minus forecast over the last 16 weeks. This is a planning heuristic with limited history. Each order is the greater of zero and target minus inventory position. Actual stock, supplier constraints, promotions and lead times are unavailable.

### Refresh and monitoring

GitHub Actions rebuilds the forecast on relevant pushes and pull requests. The Monday schedule runs on the default branch after merge. The source is the committed historical sample plus any complete public weekly observations appended to `weekly.csv` in this directory. Use the header `Monday,SKU,Units` and one row per existing SKU per week, starting 2011-12-05 in chronological order. Only use public data in this repository. With no new rows, the sample stays unchanged. Browser uploads are separate.

Run `python3 -m unittest -v test_forecast`, `python3 forecast.py` and `python3 forecast_report.py` from this directory. CI reports validation and holdout metrics and flags WAPE above 30%, undefined WAPE or MAE worse than the previous-week benchmark. The 30% limit is a demo review threshold. Invalid weekly data fails the build.

Download the workflow artifact for refreshed CSVs, metrics and the regenerated project ZIP. Extract the ZIP separately, open AnalystAI.pbip in Power BI Desktop and select Refresh now. The PBIX is a saved sample snapshot. To replace it, save the refreshed project as AnalystAI-Forecast.pbix and verify both pages. The workflow leaves committed files unchanged.

## Executive summary and chart selection

The summary uses the current product scope and comparison window. Download a plain text brief with the periods, totals and selected finding. A zero baseline has no percentage change. Unit changes describe the data and do not establish causes.

Recommended view pairs corresponding weeks for product comparisons up to 13 weeks. Volume, peak and 26-week views use a chronological chart. Switch views without changing the underlying calculation. The Excel link opens the public demo workbook.

The optional on-device follow-up uses the browser LanguageModel API only when already available. It receives the sales direction and analysis type. The app sends no workbook contents or typed questions to a remote model. Treat generated questions as hypotheses. The standard calculations, follow-ups and export work without that API.

## Power BI report

Open [AnalystAI.pbix](https://github.com/Ashik-Mohammed-S/Marginlens/raw/refs/heads/feature/analystai/analystai/AnalystAI.pbix) in Power BI Desktop. Start with **Sales performance** and select **Product comparison** to see each SKU's contribution. Choose one period length on each page. The default is four weeks. Both pages have independent product filters.

For the 20 products in the historical sample, the four weeks ending 4 December 2011 recorded **46,426 units**, up **13,521 (+41.1%)** from the preceding four weeks. Select eight weeks to compare 79,331 with 67,337 (+17.8%). The longer window shows how much the result depends on the comparison period.

The [editable project](https://github.com/Ashik-Mohammed-S/Marginlens/raw/refs/heads/feature/analystai/analystai/AnalystAI-PowerBI.zip) includes the report, DAX measures and an embedded Power Query table. Extract the entire archive, open `AnalystAI.pbip` and refresh on first use. The report uses the historical sample independently of files imported into the browser.

Run `python3 powerbi.py` in this directory to rebuild the archive and the generated `report/` directory from data.json. Save edits elsewhere before regenerating. Refresh the rebuilt project in Desktop and use Save As to update the PBIX separately. Run `python3 powerbi.py --check` to compare the project files, check the PBIX model and visual structure, and verify all seven table fields are present by count. Check the displayed totals in Desktop after changes.

## Excel dashboard

[Download AnalystAI.xlsx](https://github.com/Ashik-Mohammed-S/Marginlens/raw/refs/heads/feature/analystai/analystai/AnalystAI.xlsx) or [browse the workbook](AnalystAI.xlsx). The Excel file opens independently of the web app. It contains the public demo data only.

![Excel dashboard with sales trend and unit changes](Dashboard.png)

Select 4, 8, 13 or 26 weeks in Dashboard C5. The two equal periods end on 4 December 2011. The comparison chart and the top and bottom three changes follow the selection. The trend chart always shows the final 13 weeks. Products shows the complete ranking. Sales contains the editable 52 × 20 matrix. Use the existing SKU order and enter whole nonnegative unit counts. An upload in the web app does not modify this file.

Run `python3 check_excel.py` from this folder to check the saved release against data.json using the Python standard library. The optional dashboard.mjs authoring script needs a runtime with @oai/artifact-tool. Run `node dashboard.mjs` then `python3 finish_excel.py outputs/analystai/AnalystAI.xlsx` to generate a fresh copy and populate chart caches. No authoring libraries are required to use the workbook.

## Run

The complete browser app is tracked in [dist/index.html](dist/index.html). Download the raw file and open it directly, or serve the dist directory on any static HTTPS host. No localhost service is required. The GitHub Actions workflow runs the build, tests and Chrome checks, then packages the HTML, Excel workbook, PBIX and project ZIP in the analystai-offline artifact.

GitHub Pages serves the root of the gh-pages branch. To reproduce the release after building the app and running warehouse/prepare.cjs, set GITHUB_SHA to the full source commit and run `node pages.mjs`, then `node browser.cjs pages`. The release contains the dashboard, market forecast, downloads page, inventory planner, customer retention, churn risk, fifteen public report files, verified sample totals and .nojekyll. Check the source_commit in performance.json to identify the build.

Use the analystai-pages artifact from a successful push after both verify and warehouse pass. Publish its contents at the root of gh-pages. Pull requests never replace the live site. The optional main-branch deployment requires switching the Pages source to GitHub Actions and setting ANALYSTAI_PAGES=true. Keep that option off for branch publishing.

To rebuild from this directory with Node 24 or newer, run `node build.cjs`, then open `dist/index.html`. Run `node --test test.cjs` and `node browser.cjs` to verify the build. Set CHROME_BIN if Chrome is outside the default location.

## Follow-up questions and SQL

Ask “What drove growth?” then “What about 8 weeks?” then “For SKU 22197”. Ask “Best week?” to retain that product or “For all products” to reset scope. Changing datasets clears context. Scope is visible above the result. Invalid prompts leave the last valid scope in place.

**View read-only SQL** shows a parameterized SQLite statement and bindings for the current question. The table is weekly_sales(week TEXT, sku TEXT, product TEXT, units INTEGER) with ISO Monday dates. The UI computes the equivalent result in memory with no database connection. The optional Node runner executes the exact generated statement against the demo in an isolated SQLite database with query_only enabled after loading values.

Run `node sqlite.cjs "Best week for the last 8 weeks"` or `node sqlite.cjs "Top products by units"`. Arbitrary SQL input is unsupported. The test suite compares SQL results to browser calculations across five question types, four windows and two SKU scopes. The demo and source are public. Imported files and question history are not sent to GitHub.

## Bring your own weekly sales

Download the CSV template from the dashboard. Save as UTF-8 CSV or a standard single-sheet XLSX workbook, then choose **Import CSV or Excel**. Files are processed in browser memory. Restore demo switches back to the original data. Failed imports leave the prior dashboard active.

| Week | SKU | Product | Units |
| --- | --- | --- | ---: |
| 2025-01-06 | A1 | Notebook | 10 |
| 2025-01-06 | B2 | Pen | 15 |

Supply one row per SKU per Monday across 8–52 consecutive weeks. Use 1–100 distinct SKUs, consistent names and nonnegative integer counts up to 100 million per row. Enter zero only for confirmed zero sales. SKU codes are case-sensitive letters, digits, dots, hyphens or underscores. Store leading-zero codes as text. Dates must be ISO YYYY-MM-DD or native whole Excel dates using the 1900 system. Only windows with two complete periods are available.

Optionally include a fifth RevenueGBP column with nonnegative weekly totals per SKU in pounds, up to two decimal places. Enter 0 for zero units. Without this column the app shows unit alerts only. Limit 2 MiB per file, 4 MB per expanded XML part, 12 MB total and 128 ZIP entries. No formulas, macros, encrypted files or external workbook links. Copy values to a fresh template or export CSV for unsupported formats. Hidden and filtered rows are included. Numeric cell formatting is ignored.

## Example analysis

Choose the last four weeks and ask “What drove growth?” Across the selected products, 7 Nov–4 Dec 2011 recorded 46,426 units versus 32,905 in the preceding four weeks (+41.1%). Popcorn Holder (22197) rose from 5,979 to 13,275 units, contributing 7,296 of the 13,521 net increase. Check order concentration before increasing replenishment. These aggregates cannot distinguish a bulk order from broad demand.

## Boundaries

A small TF-IDF cosine matcher routes English prompts to five calculations (volume, leaders, unit gains, unit losses and peak week). Unknown vocabulary, weak matches and close ties trigger clarification. Matching can still misinterpret phrasing. Check the displayed interpretation and evidence. Select 4, 8, 13 or 26 weeks using the control. Demo comparisons end on 4 Dec 2011. Imports end on the Sunday of the final supplied week. The sales question matcher covers units. Overview shows gross sales and the Forecast tab handles next-week estimates. No free-form SQL or causal inference. Rankings show up to five results with SKU order breaking product ties and chronological order breaking week ties. Peak dates include ties.

## Data and reproducibility

[D. Chen, Online Retail, UCI Machine Learning Repository](https://doi.org/10.24432/C5BW33), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Adapted from the [RetailIQ snapshot](https://github.com/Ashik-Mohammed-S/Marginlens/blob/8a116fcc3514dfa01d4346bf990f16c955040643/retailiq/summary.json) by projecting items to sku, name and units. The upstream pipeline filters cancellations, nonpositive quantities, free items and non-merchandise, then aggregates 52 Monday–Sunday weeks starting 6 Dec 2010. The 20 products were selected by distinct basket frequency in the first 36 weeks. Findings describe this cohort only. No customer identifiers.

The test suite pins the normalized input checksum. The build escapes embedded data and pins the script hash in a restrictive content security policy. Question text stays in memory. External attribution links open only on click.
