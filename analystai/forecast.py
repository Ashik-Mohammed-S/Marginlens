"""Rolling one-step demand forecasts and a one-week inventory scenario."""
import csv
import datetime as dt
import json
import math
from pathlib import Path
from statistics import mean

ROOT = Path(__file__).resolve().parent
START = dt.date(2010, 12, 6)
WINDOWS = (1, 4, 8, 13)


def inputs(folder=ROOT):
    items = json.loads((folder / "data.json").read_text(encoding="utf-8"))
    series = {i["sku"]: i["units"][:] for i in items}
    if len(series) != 20 or len(items) != 20 or any(
        len(v) != 52 or any(type(u) is not int or u < 0 for u in v)
        for v in series.values()
    ):
        raise ValueError("Expected 20 unique products with 52 nonnegative integer sales")
    feed = folder / "weekly.csv"
    if feed.exists():
        with feed.open(encoding="utf-8-sig", newline="") as stream:
            reader = csv.DictReader(stream)
            if reader.fieldnames != ["Monday", "SKU", "Units"]:
                raise ValueError("Invalid weekly.csv header")
            for r in reader:
                values = series[r["SKU"]]
                expected = START + dt.timedelta(weeks=len(values))
                if (None in r or r["Monday"] != expected.isoformat()
                        or not r["Units"].isascii() or not r["Units"].isdigit()
                        or int(r["Units"]) > 10**8):
                    raise ValueError(f"Invalid or out-of-order row {reader.line_num}")
                values.append(int(r["Units"]))
    if len(set(map(len, series.values()))) != 1:
        raise ValueError("Incomplete weekly feed")
    return series


def predict(history, w):
    return mean(history[-w:])


def score(rows):
    actual = sum(a for a, p in rows)
    error = sum(abs(p-a) for a, p in rows)
    return dict(mae=round(error/len(rows), 3),
                wape=round(error/actual, 6) if actual else None,
                bias_units=round(sum(p-a for a, p in rows), 2))


def run(series):
    n = len(next(iter(series.values())))
    cut = n - 8
    def pairs(w, weeks):
        return [(v[t], predict(v[:t], w)) for v in series.values() for t in weeks]
    validation = {w: pairs(w, range(cut-8, cut)) for w in WINDOWS}
    winner = min(WINDOWS, key=lambda w: sum(abs(a-p) for a, p in validation[w]))
    results = {w: score(pairs(w, range(cut, n))) for w in WINDOWS}
    baseline, chosen = results[1], results[winner]
    warnings = []
    if chosen["mae"] > baseline["mae"]:
        warnings.append("Holdout MAE exceeds the last-week benchmark")
    if chosen["wape"] is None or chosen["wape"] > 0.30:
        warnings.append("Holdout WAPE undefined or above the 30% review threshold")
    detail, plans = [], []
    for sku, v in series.items():
        for t in range(cut, n):
            detail.append([sku, START+dt.timedelta(weeks=t), v[t],
                           predict(v[:t], winner), v[t-1]])
        errors = sorted(v[t]-predict(v[:t], winner) for t in range(n-16, n))
        buffer = max(0, errors[math.ceil(.9*len(errors))-1])
        forecast = predict(v, winner)
        plans.append([sku, forecast, buffer, math.ceil(forecast + buffer)])
    metrics = dict(next_monday=str(START+dt.timedelta(weeks=n)), window=winner,
                   validation={w: score(rows) for w, rows in validation.items()},
                   holdout=results, warnings=warnings)
    return metrics, detail, plans


if __name__ == "__main__":
    metrics, detail, plans = run(inputs())
    output = ROOT / "forecast-output"
    output.mkdir(exist_ok=True)
    (output / "metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    for name, header, rows in [
        ("history", ["SKU","Monday","Actual","Forecast","Naive"], detail),
        ("orders", ["SKU","Forecast","Buffer","Target"], plans)
    ]:
        with (output / (name+".csv")).open("w", newline="", encoding="utf-8") as stream:
            writer = csv.writer(stream)
            writer.writerow(header)
            writer.writerows(rows)
    print(json.dumps(metrics, indent=2))
    for warning in metrics["warnings"]:
        print("::warning::"+warning)
