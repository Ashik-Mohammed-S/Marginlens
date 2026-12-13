import unittest
from pharmapulse.build import HEADER, ROOT, load, parse


class PharmacyTests(unittest.TestCase):
    def test_snapshot(self):
        rows = load()
        for q, rx, cents in [('1', 181372108, 2455371566091), ('2', 161658664, 2231923709840)]:
            part = [v for k, v in rows.items() if k[0] == q]
            self.assertEqual(sum(v[2] or 0 for v in part), rx)
            self.assertEqual(sum(v[3] or 0 for v in part), cents)

    def test_no_disclosure(self):
        data = load()
        self.assertEqual(data['1', 'NE', 'FFSU'][2:], [None]*4)
        self.assertEqual(sum(v[1] for v in data.values()), 1243478)
        with self.assertRaises(ValueError):
            parse(HEADER+'\n2024,1,NE,FFSU,1,1,0,0.00,0.00,0.00')

    def test_reject_bad_inputs(self):
        valid = '2024,1,AZ,FFSU,2,1,1,1.00,0.50,0.50'
        for bad in [valid+'\n'+valid, valid.replace('AZ','XX'), valid.replace('AZ','<script>'),
                    valid.replace('1.00','NaN'), valid.replace('2,1','2,3')]:
            with self.assertRaises(ValueError):
                parse(HEADER+'\n'+bad)

    def test_offline_boundary(self):
        html = (ROOT/'template.html').read_text(encoding='utf8')
        self.assertIn("default-src 'none'", html)
        for token in ['innerHTML', 'eval(', 'fetch(', '<script src', 'localStorage', 'document.cookie']:
            self.assertNotIn(token, html)
