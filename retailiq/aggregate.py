"""Create anonymous SKU time series and evaluate basket completion."""
import json
from collections import Counter
from pathlib import Path
from source import prepare, records, fetch


def recommend(baskets, selected):
    support = Counter()
    pairs = {sku:Counter() for sku in selected}
    train = 0
    for (week,_), items in baskets.items():
        if week >= 44:
            continue
        train += 1
        support.update(sorted(items))
        for sku in items.intersection(selected):
            pairs[sku].update(sorted(items-{sku}))
    output = {}
    for sku in selected:
        def score(other):
            # Cosine similarity avoids always returning the most popular item.
            return pairs[sku][other]/(support[sku]*support[other])**0.5
        candidates = [other for other,n in pairs[sku].items() if n>=10]
        ranked = sorted(candidates,key=lambda k:(-score(k), k))[:3]
        popular = sorted((k for k in support if k!=sku),key=lambda k:(-support[k],k))[:3]
        trials = [items for (w,_),items in baskets.items() if w>=44 and sku in items and len(items)>1]
        def hits(options):
            return sum(bool(items.intersection(options)) for items in trials)
        output[sku] = dict(links=[[k,pairs[sku][k],round(100*pairs[sku][k]/support[sku],1),
                                    round(pairs[sku][k]*train/support[sku]/support[k],2)] for k in ranked],
                           tests=len(trials),hits=hits(ranked),popular=hits(popular))
    return output


def build():
    weekly, baskets, names, audit = prepare(records(fetch()))
    if sum(audit.values()) != 541909:
        raise ValueError('Source line count changed')
    freq = Counter(s for (w,_),items in baskets.items() if w<36 for s in items)
    selected = sorted(freq, key=lambda k:(-freq[k],k))[:20]
    results = recommend(baskets, set(selected))
    summary = dict(audit=dict(audit),baskets=len(baskets),products=len(weekly))
    print('PUBLIC_TOTALS',json.dumps(summary))
    products = []
    for sku in selected:
        result = results[sku]
        for link in result['links']:
            link.append(names.get(link[0],link[0]))
        item = dict(sku=sku,name=names.get(sku,sku),units=weekly[sku],**result)
        products.append(item)
        print('PUBLIC_SKU',json.dumps(item))
    return dict(**summary,items=products)


if __name__ == '__main__':
    Path('summary.json').write_text(json.dumps(build(),indent=2)+'\n', encoding='utf8')
