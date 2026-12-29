"""Measure incremental contribution from independent randomized message tests."""
import argparse
import csv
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


def read_summary(path):
    """Read a JSON array or a comma-separated aggregate export."""
    if path.suffix.lower() != ".csv":
        return json.loads(path.read_text(encoding="utf-8-sig"))
    with path.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream, strict=True)
        headers = reader.fieldnames or []
        expected = {"content", "sent", "buyers", "clickers", "holdout",
                    "holdout_buyers", "margin_minor", "cost_minor"}
        if set(headers) != expected or len(headers) != len(expected):
            raise ValueError("CSV needs exactly these columns: " + ", ".join(sorted(expected)))
        rows = []
        for index, row in enumerate(reader, 1):
            if None in row or None in row.values():
                raise ValueError(f"Row {index}: wrong number of columns")
            for key in headers:
                if key != "content":
                    value = row[key].strip()
                    if not (value.isascii() and value.isdecimal() and len(value) <= 13):
                        raise ValueError(f"Row {index}: expected integer for {key}")
                    row[key] = int(value)
            rows.append(row)
        return rows


def write_csv(results, stream):
    """Quote labels and escape spreadsheet formula prefixes."""
    writer = csv.DictWriter(stream, fieldnames=list(results[0]), lineterminator="\n",
                            quoting=csv.QUOTE_ALL)
    writer.writeheader()
    for result in results:
        label = result["content"]
        if label.startswith(("=", "+", "-", "@")):
            label = "'" + label
        writer.writerow(dict(result, content=label))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("summary", type=Path)
    parser.add_argument("--format", choices=("json", "csv"), default="json")
    parser.add_argument("--net-range", action="store_true",
                        help="include net contribution bounds in minor units")
    args = parser.parse_args()
    try:
        rows = read_summary(args.summary)
        results = evaluate(rows)
    except (ValueError, OSError, csv.Error) as error:
        parser.error(str(error))
    if args.net_range:
        for row, result in zip(rows, results):
            scale = row["sent"] * row["margin_minor"]
            for bound in ("lower", "upper"):
                result[f"net_{bound}_minor"] = result[bound] * scale - row["cost_minor"]
    if args.format == "csv":
        write_csv(results, sys.stdout)
        return
    json.dump(results, sys.stdout, indent=2, allow_nan=False)
    print()


if __name__ == "__main__":
    main()
