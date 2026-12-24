"""Only cohort summaries leave memory. All money in integer pence."""
from collections import Counter, defaultdict
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
import json
import ingest

def segment(days, orders, spend):
    if days > 90:
        return 'At risk' if orders >= 2 else 'Lapsed singles'
    if orders == 1:
        return 'Recent singles'
    if orders >= 4 and spend >= 10000 and days <= 45:
        return 'Champions'
    return 'Repeat buyers'

def analyse(rows, products):
    assert next(rows)[6]=='CustomerID'
    start=(ingest.START-date(1899,12,30)).days
    history=defaultdict(lambda:[0,set(),0,set()])
    future=Counter()
    for invoice,sku,_,qty,serial,price,customer in rows:
        if not customer.isdigit() or sku not in products or not invoice or invoice.upper().startswith('C'):
            continue
        day=int(float(serial))-start
        if not 0<=day<364 or int(qty)<=0 or Decimal(price)<=0:
            continue
        amount=int((Decimal(price)*int(qty)*100).quantize(Decimal('1'), rounding=ROUND_HALF_UP))
        if day>=273:
            future[customer]+=amount
            continue
        h=history[customer]
        h[0]=max(h[0],day)
        h[1].add(invoice)
        h[2]+=amount
        h[3].add(sku)
    groups=defaultdict(Counter)
    buyers=Counter()
    pairs=Counter()
    for customer,(last,orders,total,items) in history.items():
        days=273-last
        g=groups[segment(days,len(orders),total)]
        g.update(customers=1,days=days,orders=len(orders),sales=total,returned=int(future[customer]>0),later=future[customer])
        buyers.update(items)
        pairs.update((a,b) for a in items for b in items if a!=b)
    links=[]
    for a in products:
        ranks=[(pairs[a,b]/buyers[b],b) for b in products if pairs[a,b]>=20]
        if ranks:
            _,b=max(ranks)
            links.append([a,b,buyers[a],buyers[b],pairs[a,b]])
    assert all(g['customers']>=20 for g in groups.values())
    return dict(groups=dict(sorted(groups.items())),links=links)

if __name__=='__main__':
    root=Path(__file__).parent
    products=[p['sku'] for p in json.loads((root/'data.json').read_text(encoding='utf8'))]
    import churn
    payload=ingest.fetch()
    churn.run(payload,products)
    data=analyse(ingest.records(payload,'ABCDEFG'),products)
    assert data==json.loads((root/'customers.json').read_text())
    print('Verified customer segments and associations against UCI')
