# Retention Lift

Which message earns enough repeat purchases to pay for itself? Compare each piece of content with its own randomized no-message group. This Python module works offline with aggregate counts and has no runtime dependencies.

## Run in two minutes

From the repository root with Python 3.10 or later:

```sh
cd retention_lift
python retention_lift.py example.json
python -m unittest -v
```

For use in another project, run `python -m pip install ./retention_lift` from the repository root. Import `evaluate` from `retention_lift` or run `retention-lift path/to/summary.json`. The CLI prints JSON to standard output. Rates are fractions. Multiply lift by 100 to report percentage points.

## A synthetic retail experiment

Three independent audiences each receive one randomized test over a fixed 30-day purchase window. Assume £12 contribution per extra buyer after variable costs. These are invented examples. They do not measure the effect of any live campaign.

| Content | Click rate | Buyer lift (pp) | Adjusted interval (pp) | Break-even (pp) | Net estimate | Decision |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Recipe email | 17.0% | +3.0 | 1.47 to 4.53 | 0.50 | £1,500 | Review for rollout |
| Coupon banner | 30.4% | +0.5 | −0.95 to 1.95 | 2.50 | −£1,200 | Below break-even |
| Restock alert | 15.0% | +1.5 | −1.72 to 4.65 | 0.83 | £96 | Inconclusive |

The coupon banner drew the most clicks. Its 25 estimated additional buyers contributed £300 against £1,500 of costs. Review discount expense before testing again. For the restock alert, even the sign of the effect remains uncertain. Plan a new adequately sized trial before increasing spend.

## Prepare your own test

Copy [example.json](example.json) outside the repository. Use one object per independent test and one currency throughout. Never include identifiers, customer text or confidential content labels.

| Field | Meaning |
| --- | --- |
| content | Unique, non-sensitive label |
| sent, holdout | Distinct customers randomly assigned to treatment and control, including failed deliveries |
| buyers, holdout_buyers | Distinct assigned customers who purchased within the same fixed window in each group |
| clickers | Distinct treatment customers who clicked, including those who never bought |
| margin_minor | Expected contribution per incremental buyer in minor units, such as pence or paise |
| cost_minor | Total incremental campaign cost including send fees and discounts, counted once |

Use integer inputs. The estimator subtracts the control purchase rate from the treatment rate, scales the difference by treatment size and multiplies by contribution per buyer. It then subtracts campaign cost. Break-even lift equals cost divided by treatment size times unit contribution, with both factors in the denominator.

The interval combines Wilson bounds using Newcombe’s independent-proportions method. A Bonferroni adjustment targets approximate 95% simultaneous coverage for the supplied batch. Include every preplanned comparison. Review for rollout only when the entire interval clears break-even. An upper bound below break-even flags a loss. All other outcomes are inconclusive.

This requires independent assignments, complete follow-up and a fixed analysis date. Avoid repeated looks, overlapping customers and observational comparisons. The bounds exclude uncertainty in margins and costs. Test alternative assumptions separately. If the offer changes basket economics materially, measure customer-level contribution directly. Do not rank messages across different audiences by their estimated lift.

## Contribute

Reproduce a problem with minimal invented counts, describe the expected result and add a regression test. Useful contributions include independent checks of interval coverage and adapters for aggregate experiment exports. Keep customer data out of commits, issues and test logs.

The [MIT licence](LICENSE) covers this directory only. Other repository content retains its existing terms.
