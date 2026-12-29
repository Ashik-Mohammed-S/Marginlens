"""Measure incremental contribution from independent randomized message tests."""
import argparse
import json
import math
import sys
from pathlib import Path
from statistics import NormalDist


def wilson(buyers, size, z):
    """Wilson score interval for one binomial proportion."""
    p = buyers / size
    k = z * z / size
    radius = z * math.sqrt((p * (1 - p) + k / 4) / size)
    return (max(0, (p + k / 2 - radius) / (1 + k)),
            min(1, (p + k / 2 + radius) / (1 + k)))


def evaluate(rows):
    """Return one result per test. Monetary inputs and outputs use minor units."""
    if not isinstance(rows, list) or not rows:
        raise ValueError("Provide a nonempty JSON array of test summaries")
    # Two-sided family error target 5%, Bonferroni across all supplied tests.
    z = NormalDist().inv_cdf(1 - 0.025 / len(rows))
    seen = set()
    results = []
    for i, row in enumerate(rows, 1):
        fields = ("sent", "buyers", "clickers", "holdout", "holdout_buyers",
                  "margin_minor", "cost_minor")
        if not isinstance(row, dict) or set(row) != {"content", *fields}:
            raise ValueError(f"Row {i}: expected content and {fields}")
        name = row["content"]
        if not isinstance(name, str) or not name.strip() or name.strip().casefold() in seen:
            raise ValueError(f"Row {i}: use a unique content label")
        seen.add(name.strip().casefold())
        for key in fields:
            if type(row[key]) is not int or not 0 <= row[key] <= 10**12:
                raise ValueError(f"Row {i}: invalid nonnegative integer for {key}")
        n, b, clicks, m, a, margin, cost = (row[k] for k in fields)
        if not n or not m or not margin or max(b, clicks) > n or a > m:
            raise ValueError(f"Row {i}: check counts, denominators and positive margin")
        p, q = b / n, a / m
        left, right = wilson(b, n, z)
        low, high = wilson(a, m, z)
        # Newcombe hybrid score interval for independent proportions.
        delta = p - q
        lower = delta - math.hypot(p - left, high - q)
        upper = delta + math.hypot(right - p, q - low)
        threshold = cost / (n * margin)
        decision = "review for rollout" if lower > threshold else (
            "below break-even" if upper < threshold else "inconclusive")
        results.append(dict(
            content=name.strip(), click_rate=clicks / n, buyer_rate=p,
            holdout_rate=q, lift=delta, lower=lower, upper=upper,
            break_even=threshold, incremental_buyers=(b * m - a * n) / m,
            net_minor=((b * m - a * n) * margin - cost * m) / m,
            decision=decision))
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("summary", type=Path)
    args = parser.parse_args()
    try:
        results = evaluate(json.loads(args.summary.read_text(encoding="utf-8-sig")))
    except (ValueError, OSError) as error:
        parser.error(str(error))
    json.dump(results, sys.stdout, indent=2, allow_nan=False)
    print()


if __name__ == "__main__":
    main()
