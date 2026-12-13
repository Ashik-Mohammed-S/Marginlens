# RetailIQ | Weekly merchandise review

A standalone planning dashboard for a historical online retailer. Explore 20 frequently purchased products, inspect weekly errors, change coverage and cost assumptions, and see complementary products. No customer-level exports or external runtime packages.

## Run locally

From the repository root with Python 3.12:

    python -m unittest discover -s retailiq -v
    python retailiq/build.py

Open retailiq/dist/index.html in a browser. The RetailIQ Actions artifact includes this page and two Chrome previews. On pushes, CI separately runs python retailiq/aggregate.py and compares its output with the reviewed summary.json. The source workbook stays in memory. A hash mismatch or changed aggregates block delivery. PR builds run offline against the reviewed summary.

## Results and boundaries

- 541,909 input lines; 500,377 positive merchandise lines across 18,840 invoices and 3,882 stock codes. The 52 Monday–Sunday weeks start 6 December 2010. No currency conversion or geographic filter. Buyers include wholesalers.
- Weeks 1–36 rank products by invoice frequency. Weeks 37–44 choose a method per SKU by total absolute error. Weeks 45–52 compare rolling one-week forecasts with the prior week. Combined WAPE was 43.08% vs 49.69%. Selection and evaluation are separate. This is a narrow seasonal test on high-frequency products, with no observations of lost demand.
- The calculator optimises an empirical single-period shortage/overage cost using 26 recent weeks and overlapping windows of 1–4 weeks. The one-week prediction is separate. Inventory, lead time and costs are illustrative assumptions; no actual savings or service-level improvements are claimed.
- Training baskets through week 44 determine cosine similarity and popularity. Require ten co-purchases for a pair, exclude the seed product, and test against multi-item invoices in weeks 45–52. Top-three hit rate was 55.29% against 46.79% for popularity across 5,097 seed-invoice cases. Multiple seeds can come from the same invoice. Association is not incremental lift from an intervention.

## Attribution

D. Chen (2015). [Online Retail](https://doi.org/10.24432/C5BW33). UCI Machine Learning Repository. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Derived data was filtered and aggregated by product, week and basket. Repeated positive invoice lines count toward sales and repeated codes count once per basket. See source.py for screening and aggregate.py for recommendation metrics.
