import unittest
from datetime import date
from churn import cohorts, auc, fit, predict
from ingest import START

class Backtest(unittest.TestCase):
    def test_boundaries(self):
        start=(START-date(1899,12,30)).days
        rows=[['']*6+['CustomerID']]
        for i in [0,90,91,181,182,272,273,363,364]:
            rows.append((str(i),'X','','1',str(start+i),'1','777'))
        rows.extend([('C1','X','','1',str(start+271),'1','999'),('2','X','','1',str(start+270),'1','')])
        train,test=cohorts(iter(rows),{'X'})
        self.assertEqual(len(train),1)
        self.assertEqual(len(test),1)
        self.assertEqual(train,test)
        self.assertEqual(train[0][1],0)
        self.assertEqual(train[0][0][1],1/182)
        self.assertEqual(cohorts(iter(rows[:7]),{'X'})[1][0][1],1)

    def test_rank(self):
        self.assertEqual(auc([(0,0),(1,1)]),1)
        self.assertEqual(auc([(0,0),(0,1)]),.5)
        self.assertEqual(auc([(1,0),(0,1)]),0)

    def test_direction(self):
        a,b=(1,0,1,1),(1,1,1,1)
        w=fit([(a,0),(b,1)])
        self.assertLess(predict(a,w),predict(b,w))
