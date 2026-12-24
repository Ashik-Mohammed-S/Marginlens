"""Forecast absence of a qualifying purchase in the next 13 weeks."""
from collections import defaultdict
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from math import exp, log1p
import json
from pathlib import Path
import ingest

def cohorts(rows,products):
    assert next(rows)[6]=='CustomerID'
    start=(ingest.START-date(1899,12,30)).days
    events=defaultdict(list)
    for inv,sku,_,qty,serial,price,cid in rows:
        if not cid.isdigit() or sku not in products or not inv or inv.upper().startswith('C'):
            continue
        day=int(float(serial))-start
        if 0<=day<364 and int(qty)>0 and Decimal(price)>0:
            pence=int((Decimal(price)*100*int(qty)).quantize(Decimal('1'),rounding=ROUND_HALF_UP))
            events[cid].append((day,inv,pence))
    def sample(end):
        for history in events.values():
            past=[r for r in history if end-182<=r[0]<end]
            if past:
                days=end-max(r[0] for r in past)
                count=len({r[1] for r in past})
                spend=sum(r[2] for r in past)
                absent=int(not any(end<=r[0]<end+91 for r in history))
                yield ((1,days/182,log1p(count),log1p(spend/100)),absent)
    return list(sample(182)),list(sample(273))

def predict(x,w):
    return 1/(1+exp(-sum(a*b for a,b in zip(x,w))))

def fit(train):
    w=[0.0]*4
    for _ in range(500):
        grad=[0.0]*4
        for x,y in train:
            err=predict(x,w)-y
            for j,v in enumerate(x):
                grad[j]+=err*v
        w=[v-0.25*(grad[j]/len(train)+(0.002*v if j else 0)) for j,v in enumerate(w)]
    return w

def auc(pairs):
    positives=sum(y for p,y in pairs)
    return sum((p>q)+0.5*(p==q) for p,y in pairs if y for q,z in pairs if not z)/(positives*(len(pairs)-positives))

def evaluate(train,test):
    w=fit(train)
    scores=[(predict(x,w),y) for x,y in test]
    base=sum(y for x,y in train)/len(train)
    def brier(values):
        return round(sum((p-y)**2 for p,y in values)/len(values),5)
    out=dict(train=len(train),test=len(test),inactive=sum(y for x,y in test),auc=round(auc(scores),5),
             recency=round(auc([(x[1],y) for x,y in test]),5),brier=brier(scores),
             baseline=brier([(base,y) for x,y in test]),weights=[round(v,7) for v in w],bands=[])
    for lo,hi in [(0,.4),(.4,.55),(.55,.65),(.65,.75),(.75,1.01)]:
        group=[(p,y) for p,y in scores if lo<=p<hi]
        if group:
            out['bands'].append([round(lo*100),len(group),sum(y for p,y in group),round(sum(p for p,y in group),3)])
    return out

def run(payload,products):
    result=evaluate(*cohorts(ingest.records(payload,'ABCDEFG'),set(products)))
    assert result==json.loads(Path(__file__).with_suffix('.json').read_text())
    print('Verified churn backtest and score bands')
