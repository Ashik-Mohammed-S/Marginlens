# PharmaPulse | Medicaid reimbursement explorer

## Current release · 2025 Q1 through 2026 Q2

On the PharmaPulse delivery **push** or scheduled run, download **pharmapulse-2025-2026** and open index.html. The standalone file provides six quarters of published state amounts, coverage, a national top-ten NDC ranking per quarter and a quarter-over-quarter change decomposition and three exploratory forecasts. The package includes a manifest and browser previews. The separate pharmapulse-offline artifact contains only the older 2024 study.

Source: CMS [2025](https://data.medicaid.gov/dataset/158a1baa-5506-400a-8ec3-97756f0b0536) and [2026](https://data.medicaid.gov/dataset/2957a7f9-9a15-453e-9afd-3bbdcbac8fd3), files dated November 24, 2026. Data is quarterly, subject to reporting revisions and incomplete because of suppression. For example, 2026 Q2 has 160,959,119 published prescriptions versus 177,855,548 in Q1. Do not infer demand or margin from this difference.

Run from the root with Python 3.12, network access and at least 2 GB of free disk space:

    python pharmapulse/catalog.py
    python pharmapulse/refresh.py

The raw downloads stay in cms_stage/. Annual aggregates in annual/ are cached by SHA-256. Both CSVs are downloaded for verification on each check. In CI, unchanged years reuse their aggregates. Revisions require updating the reviewed pins, quarter controls and labels. Delete the local aggregate cache before changing transformation logic. The Monday 02:17 UTC schedule starts only once merged into the default branch. No automatic public deployment or production access.

Records are unique by quarter, state, delivery system and NDC within each year. XX totals are excluded. Suppressed records count toward coverage only. Malformed suppressed NDCs are counted separately with a 0.01% ceiling. Suppression changes can distort the quarterly comparison. Review flags use a 15% payment move, a five percentage point suppression shift, or a deviation from the prior median of more than three scaled median absolute deviations (scale 1.4826, at least four prior quarters with no gaps and nonzero dispersion). These are descriptive screens. Changes in published volumes are valued at the prior quarter’s average payment. The residual combines changes in average reimbursement and product mix.

The three forecasts use the last uninterrupted segment through the chosen quarter. After two warm-up observations, compare last value, two-quarter mean and exponential smoothing (alpha 0.5, initial level equal to the first value) on identical one-step rolling origins. At least three errors are required. Ranking by mean absolute error is exploratory because there is no independent holdout. Run node pharmapulse/analytics.test.cjs for regression checks.

The dbt model pharmapulse_quarters independently checks the 2024 baseline using the existing MarginLens dbt build. The new 2025–26 release uses the streaming Python path.

## Historical study · 2024 H1

How did published Medicaid reimbursements change from Q1 to Q2 2024? Explore by state and delivery system. This is a historical extract, independent of the synthetic MarginLens dashboard.

From the repository root with Python 3.12 and Node 22 or later:

    python -m unittest discover -s tests -p test_pharmapulse.py -v
    python pharmapulse/build.py
    node pharmapulse/smoke.cjs

Open the generated pharmapulse/dist/index.html offline. No API keys, uploads or external dependencies. The smoke test uses a small DOM substitute, not a browser. Only run reviewed repository code.

## Evidence

The original MarginLens Power BI export produced 184 state / quarter / delivery system groups from 2,393,136 state rows. Published reimbursements decreased from $24.55B to $22.32B. Prescription counts fell from 181.37M to 161.66M. Compare cautiously: suppression and reporting coverage can change. Published amounts exclude suppressed cells, include dispensing fees and precede rebates. They cannot establish profit, acquisition cost, contract savings or causality.

The 2024 slice of medicaid_summary.csv preserves blanks for fully suppressed groups. FFSU means fee for service and MCOU means managed care. Counts include suppressed rows in the denominator. Dollar calculations use integer cents and the per-prescription KPI is a ratio of sums. National XX rows are excluded. The published total is retained separately from the payment components.

## Reproduction and release

The inherited source.json covers four historical files. Per-file accepted_rows precedes national exclusion. Only 2024 Q1 and Q2 are used here. With the matching original public file, run python pharmapulse/build.py /path/to/sdud2024.csv to reconcile all six measures in every group. Source revisions require separate review, new hashes and regression baselines. Never commit raw exports, employer data or credentials.

Source: [CMS State Drug Utilization Data](https://data.medicaid.gov/dataset/61729e5a-7aa8-448c-8903-ba3e0cd0ea3c) via [HHS-Official mirror](https://huggingface.co/datasets/HHS-Official/state-drug-utilization-data-2024). Derived database 2024.csv is shared under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Retain credit and database license when redistributing. The snapshot date refers to extraction, not a live reporting period.
