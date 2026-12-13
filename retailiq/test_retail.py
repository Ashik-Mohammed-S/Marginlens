import unittest
from aggregate import recommend
from source import prepare
from build import evaluate, forecasts

class RetailTest(unittest.TestCase):
    def test_no_lookahead(self):
        a=evaluate(list(range(52)))
        b=evaluate(list(range(44))+[999]*8)
        self.assertEqual(a['method'],b['method'])
        self.assertEqual(a['predicted'][0],b['predicted'][0])
        self.assertEqual(a['naive'],8)

    def test_constant(self):
        self.assertEqual(evaluate([10]*52)['error'],0)
        self.assertEqual(forecasts([2]*8)['8-week median'],2)
        with self.assertRaises(ValueError):
            evaluate([-1]+[1]*51)

    def test_baskets(self):
        carts={(0,i):{'A','B'} for i in range(10)}
        carts.update({(45,i):{'A','C'} for i in range(20)})
        carts[50,1]={'A'}
        rec=recommend(carts,{'A'})['A']
        self.assertEqual(rec['links'][0][:2],['B',10])
        self.assertEqual((rec['tests'],rec['hits']),(20,0))

    def test_filters(self):
        head=('InvoiceNo','StockCode','Description','Quantity','InvoiceDate','UnitPrice')
        sale=('1','12345','Mug','4','40518','2')
        rows=[head,sale,sale,('C1',*sale[1:]),('3','POST',*sale[2:])]
        weekly,baskets,_,counts=prepare(iter(rows))
        self.assertEqual(sum(weekly['12345']),8)
        self.assertEqual(len(baskets),1)
        self.assertEqual(counts['included'],2)
