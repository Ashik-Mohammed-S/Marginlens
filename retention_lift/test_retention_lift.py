import json
import unittest
from pathlib import Path

from retention_lift import evaluate, wilson


class CampaignTests(unittest.TestCase):
    def setUp(self):
        self.rows = json.loads(Path(__file__).with_name("example.json").read_text())
        self.base = self.rows[0]

    def test_example(self):
        results = evaluate(self.rows)
        self.assertEqual([r["net_minor"] for r in results], [150000, -120000, 9600])
        self.assertEqual([r["decision"] for r in results],
                         ["review for rollout", "below break-even", "inconclusive"])

    def test_unequal_groups(self):
        result = evaluate(self.rows)[2]
        self.assertEqual(result["incremental_buyers"], 18)
        self.assertAlmostEqual(result["lift"], 0.015)

    def test_clicks_do_not_drive_profit(self):
        first, = evaluate([self.base])
        other, = evaluate([dict(self.base, clickers=0)])
        self.assertEqual(first["net_minor"], other["net_minor"])

    def test_cost_boundary(self):
        result, = evaluate([dict(self.base, cost_minor=180000)])
        self.assertEqual(result["net_minor"], 0)
        self.assertEqual(result["decision"], "inconclusive")

    def test_more_comparisons_widen_bounds(self):
        single, = evaluate([self.base])
        batch = evaluate(self.rows)[0]
        self.assertLess(batch["lower"], single["lower"])
        self.assertGreater(batch["upper"], single["upper"])

    def test_zero_events(self):
        r, = evaluate([dict(self.base, buyers=0, holdout_buyers=0, cost_minor=0)])
        self.assertLess(r["lower"], 0)
        self.assertGreater(r["upper"], 0)
        self.assertAlmostEqual(wilson(0, 100, 2)[1], 4 / 104)

    def test_all_buyers(self):
        r, = evaluate([dict(self.base, buyers=5000, holdout_buyers=5000)])
        self.assertAlmostEqual(r["lift"], 0)
        self.assertTrue(r["lower"] < 0 < r["upper"])

    def test_invalid_input(self):
        for change in ({"sent": 0}, {"holdout": 0}, {"margin_minor": 0},
                       {"buyers": 5001}, {"holdout_buyers": 5001}, {"cost_minor": -1},
                       {"clickers": True}, {"sent": 2.5}, {"content": " "}, {"id": 1}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                evaluate([dict(self.base, **change)])

    def test_duplicate_or_empty_batch(self):
        for rows in ([], [self.base, dict(self.base, content=" Recipe EMAIL ")]):
            with self.assertRaises(ValueError):
                evaluate(rows)



class ExportTests(unittest.TestCase):
    def run_cli(self, *args):
        import subprocess
        import sys
        return subprocess.run([sys.executable, "retention_lift.py", *args],
                              cwd=Path(__file__).parent, capture_output=True, text=True)

    def test_csv_matches_json(self):
        source = self.run_cli("example.json")
        export = self.run_cli("example.csv")
        self.assertEqual(export.returncode, 0, export.stderr)
        self.assertEqual(json.loads(source.stdout), json.loads(export.stdout))

    def test_net_range(self):
        result = self.run_cli("example.csv", "--net-range")
        rows = json.loads(result.stdout)
        for row in rows:
            self.assertLess(row["net_lower_minor"], row["net_minor"])
            self.assertLess(row["net_minor"], row["net_upper_minor"])
        self.assertGreater(rows[0]["net_lower_minor"], 0)
        self.assertLess(rows[1]["net_upper_minor"], 0)
        self.assertLess(rows[2]["net_lower_minor"], 0)
        self.assertGreater(rows[2]["net_upper_minor"], 0)
        self.assertAlmostEqual(rows[2]["net_lower_minor"], rows[2]["lower"] * 1440000 - 12000)

    def test_bad_csv_has_no_partial_output(self):
        import tempfile
        header, first, *_ = Path(__file__).with_name("example.csv").read_text().splitlines()
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "test.csv"
            for bad in [header + ",sent", header + ",email", header.replace("buyers", "x"),
                        header + "\n" + first + ",extra", header + "\nshort",
                        header + "\n" + first.replace("5000", "1.2"),
                        header + "\n" + first.replace("5000", "=1+2"),
                        header + "\n" + first + "\n" + first, header]:
                with self.subTest(case=bad):
                    path.write_text(bad)
                    result = self.run_cli(path, "--format", "csv")
                    self.assertEqual(result.returncode, 2)
                    self.assertEqual(result.stdout, "")
                    self.assertNotIn("Traceback", result.stderr)

    def test_bom_quoted_labels_and_formula_prefixes(self):
        import csv
        import io
        import tempfile
        header, first, *_ = Path(__file__).with_name("example.csv").read_text().splitlines()
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "example.CSV"
            labels = ["A, B", "=1+1", "-3", "+4", "@x"]
            lines = [first.replace("Recipe email", f'"{label}"') for label in labels]
            path.write_text("\n".join([header] + lines), encoding="utf-8-sig")
            result = self.run_cli(path, "--format", "csv", "--net-range")
            rows = list(csv.DictReader(io.StringIO(result.stdout)))
            self.assertEqual([r["content"] for r in rows], ["A, B", "'=1+1", "'-3", "'+4", "'@x"])
            self.assertEqual(float(rows[0]["net_minor"]), 150000)
            self.assertIn("net_upper_minor", rows[0])
