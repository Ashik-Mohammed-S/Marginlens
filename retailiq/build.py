"""Rolling-origin selection and evaluation on observed weekly unit sales."""
import json
from pathlib import Path
from statistics import mean, median

ROOT = Path(__file__).resolve().parent


def forecasts(history):
    level = history[0]
    for x in history[1:]:
        level = .3*x + .7*level
    return {'Last week':history[-1], '4-week mean':mean(history[-4:]),
            '8-week median':median(history[-8:]), 'Smoothing':level}


def evaluate(y):
    if len(y)!=52 or any(type(u) is not int or u<0 for u in y):
        raise ValueError('Expected 52 nonnegative integers')
    validation = [forecasts(y[:i]) for i in range(36,44)]
    method = min(validation[0],key=lambda k:sum(abs(row[k]-a) for row,a in zip(validation,y[36:44])))
    predictions = [forecasts(y[:i])[method] for i in range(44,52)]
    errors = sum(abs(p-a) for p,a in zip(predictions,y[44:]))
    baseline = sum(abs(y[i-1]-y[i]) for i in range(44,52))
    return dict(method=method,forecast=round(forecasts(y)[method],1),
                predicted=[round(x,1) for x in predictions],error=errors,naive=baseline)


def report(data):
    items=data['items']
    if len(items)!=20 or len({s['sku'] for s in items})!=20:
        raise ValueError('Expected 20 unique products')
    for item in items:
        item.update(evaluate(item['units']))
    volume=sum(sum(i['units'][44:]) for i in items)
    trials=sum(i['tests'] for i in items)
    if min(volume,trials)<=0:
        raise ValueError('No holdout observations')
    data['scores']={k:round(100*sum(i[k] for i in items)/denom,2)
                    for k,denom in [('error',volume),('naive',volume),('hits',trials),('popular',trials)]}
    data['trials']=trials
    return data


def publish(data):
    result=report(data)
    print('SUMMARY',result['scores'],result['trials'])
    page=(ROOT/'template.html').read_text(encoding='utf8')
    if page.count('RETAIL_DATA')!=1:
        raise ValueError('Missing data slot')
    safe=json.dumps(result,ensure_ascii=True).replace('<',r'\u003c')
    output=ROOT/'dist'
    output.mkdir(exist_ok=True)
    (output/'index.html').write_text(page.replace('RETAIL_DATA',safe),encoding='utf8')


if __name__=='__main__':
    publish(json.loads((ROOT/'summary.json').read_text(encoding='utf8')))
