# PharmaPulse | Medicaid reimbursement explorer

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
