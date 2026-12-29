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
