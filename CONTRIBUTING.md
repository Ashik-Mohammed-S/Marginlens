# Contributing to Retention Lift

The [MIT licence](retention_lift/LICENSE) covers the retention_lift directory only. Please keep code contributions within that directory. The wider MarginLens portfolio has separate terms.

## Reproduce the baseline

Fork the repository, create a branch from main and use Python 3.10 or later. No account keys or data services are required.

```sh
cd retention_lift
python -m unittest -v
python retention_lift.py example.csv --net-range
```

Look for three estimates in minor units, 150000, −120000 and 9600. JSON and CSV inputs should give identical results.

## Where help would be useful

- Check the interval against an independent implementation for zero buyers, full conversion and unequal arm sizes. Include the method, confidence level, reference version and tolerance.
- Test a reordered CSV header with quoted labels and verify that the estimates match example.json.
- Improve the worked example for a currency with a different minor-unit scale.

## Review checklist

Open an issue with the smallest synthetic example that reproduces the problem, the command, Python version, expected result and observed result. Leave out customer records, private exports, credentials and employer information.

For a pull request, explain the decision affected, add a regression test and include the test command and result. Keep the default JSON output compatible. Discuss estimator changes before implementation so reviewers can check statistical assumptions separately from file handling.
