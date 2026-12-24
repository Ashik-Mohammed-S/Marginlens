import unittest
from customers import analyse,segment
from ingest import START
from datetime import date

class CustomerTest(unittest.TestCase):
    def test_boundaries(self):
        self.assertEqual(segment(45,4,10000),'Champions')
        self.assertEqual(segment(46,4,10000),'Repeat buyers')
        self.assertEqual(segment(45,4,9999),'Repeat buyers')
        self.assertEqual(segment(90,1,100),'Recent singles')
        self.assertEqual(segment(91,1,100),'Lapsed singles')
        self.assertEqual(segment(91,2,100),'At risk')

    def test_split_and_privacy(self):
        start=(START-date(1899,12,30)).days
        rows=[['']*6+['CustomerID']]
        for i in range(20):
            for invoice,sku,day in [('1','A',272),('1','B',272),('2','A',273),('3','A',364),('C4','A',271)]:
                rows.append((invoice,sku,'','1',str(start+day),'1.00',str(900000+i)))
        rows.extend([('4','A','','1',str(start),'1',''),('5','A','','1',str(start+275),'1','999999')])
        data=analyse(iter(rows),['A','B'])
        self.assertEqual(data['groups'],{'Recent singles':dict(customers=20,orders=20,sales=4000,days=20,returned=20,later=2000)})
        self.assertEqual(data['links'],[['A','B',20,20,20],['B','A',20,20,20]])
