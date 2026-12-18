import json
import tempfile
import unittest
import zipfile
from pathlib import Path
from forecast import ROOT, inputs, run, score


class ForecastTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder = Path(tmp.name)
        (self.folder/"data.json").write_bytes((ROOT/"data.json").read_bytes())
        self.data = inputs(self.folder)

    def test_sample(self):
        metrics, actuals, orders = run(self.data)
        self.assertEqual(metrics["window"], 13)
        self.assertEqual(len(actuals), 160)
        self.assertEqual(sum(row[2] for row in actuals), 79331)
        self.assertEqual(metrics["holdout"][13]["wape"], 0.412252)
        self.assertTrue(metrics["warnings"])
        self.assertEqual(sum(max(0, r[-1]-200) for r in orders), 12933)
        self.assertIsNone(score([(0, 2)])["wape"])

    def test_no_lookahead(self):
        before, history, _ = run(self.data)
        for v in self.data.values():
            v[-1] += 100000
        after, changed, _ = run(self.data)
        self.assertEqual(before["validation"], after["validation"])
        self.assertEqual([r[3:] for r in history], [r[3:] for r in changed])

    def test_feed(self):
        feed = self.folder/"weekly.csv"
        header = "Monday,SKU,Units\n"
        rows = [f"2011-12-05,{sku},7\n" for sku in self.data]
        for bad in [rows[:-1], rows+rows, [rows[0].replace(",7",",-1")]+rows[1:]]:
            feed.write_text(header+"".join(bad), encoding="utf-8")
            with self.assertRaises(ValueError):
                inputs(self.folder)
        feed.write_text(header+"".join(rows), encoding="utf-8")
        self.assertEqual(run(inputs(self.folder))[0]["next_monday"], "2011-12-12")

    def test_report(self):
        with zipfile.ZipFile(ROOT/"AnalystAI-Forecast.pbix") as z:
            self.assertIsNone(z.testzip())
            self.assertGreater(z.getinfo("DataModel").file_size, 0)
            for page, table, count in [("accuracy","comparison",7),("orders","orders",6)]:
                path = f"Report/definition/pages/{page}/visuals/{table}/visual.json"
                visual = json.loads(z.read(path))["visual"]
                self.assertEqual(len(visual["query"]["queryState"]["Values"]["projections"]), count)
