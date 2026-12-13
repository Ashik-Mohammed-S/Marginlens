"""Build reviewed CMS releases from bounded annual CSV streams."""
import csv
import hashlib
import json
import re
from collections import defaultdict
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PINS = {
    '2025': '967c142333655e00d53b061ca8728bddc0155305aeb10cc1077fe8e2fce6a88a',
    '2026': '54313700c09758bbec0f7bc679b7f68e8446e460dffb065b2a4a90711d9c94a4',
}
HEADER = ('Utilization Type,State,NDC,Labeler Code,Product Code,Package Size,Year,Quarter,'
          'Suppression Used,Product Name,Units Reimbursed,Number of Prescriptions,'
          'Total Amount Reimbursed,Medicaid Amount Reimbursed,Non Medicaid Amount Reimbursed')


def aggregate(path, year):
    counts = defaultdict(lambda: [0]*4)
    drugs = defaultdict(lambda: [0, 0, ''])
    seen = set()
    excluded = invalid = 0
    with path.open(encoding='utf-8-sig', newline='') as stream:
        rows = csv.reader(stream)
        if next(rows) != HEADER.split(','):
            raise ValueError('Schema drift')
        for r in rows:
            if len(r) != 15 or r[6] != year:
                raise ValueError('Malformed source')
            mode, state, ndc = r[:3]
            q, flag = r[7], r[8].lower()
            if state == 'XX':
                excluded += 1
                continue
            if (mode not in ('FFSU', 'MCOU') or not re.fullmatch('[A-Z]{2}', state)
                    or q not in ('1','2','3','4') or flag not in ('true','false')):
                raise ValueError('Unknown dimension')
            if not re.fullmatch('[0-9]{11}', ndc):
                if flag != 'true':
                    raise ValueError('Malformed visible NDC')
                invalid += 1
                continue
            key = q + mode + state + ndc
            if key in seen:
                raise ValueError('Duplicate natural key')
            seen.add(key)
            group = counts[q, state, mode]
            group[0] += 1
            if flag == 'true':
                group[1] += 1
                continue
            if not r[11].isdigit() or not re.fullmatch(r'-?[0-9]+(?:\.[0-9]{1,2})?', r[12]):
                raise ValueError('Invalid prescription count or amount')
            rx, paid = int(r[11]), int(Decimal(r[12])*100)
            group[2] += rx
            group[3] += paid
            item = drugs[q, ndc]
            item[0] += rx
            item[1] += paid
            if not item[2]:
                item[2] = r[9].strip()[:30]
    if not seen or invalid*10000 > len(seen):
        raise ValueError('Missing data or excessive quarantine')
    print('SUMMARY', year, len(seen), 'national excluded', excluded, 'quarantine', invalid)
    result = []
    for (q, state, mode), (n, h, rx, paid) in sorted(counts.items()):
        result.append([year+' Q'+q, state, mode, n, h, rx if n>h else None, paid if n>h else None])
    top = {}
    for q in sorted({k[0] for k in counts}):
        rank = [[ndc, name, rx, paid] for (period, ndc), (rx, paid, name) in drugs.items() if period == q]
        top[year+' Q'+q] = sorted(rank, key=lambda r: (-r[3], r[0]))[:10]
    return result, top


EXPECTED = {
  "2025 Q1": [
    1253487,
    651362,
    183082902,
    2632828800476
  ],
  "2025 Q2": [
    1247886,
    647197,
    176688713,
    2647976745202
  ],
  "2025 Q3": [
    1249793,
    649141,
    180729478,
    2846946335050
  ],
  "2025 Q4": [
    1250103,
    649214,
    178850486,
    2747171341345
  ],
  "2026 Q1": [
    1235854,
    636927,
    177855548,
    2683761990710
  ],
  "2026 Q2": [
    1214106,
    632586,
    160959119,
    2493354611464
  ]
}


def release(stage, cache, output):
    manifest = json.loads((stage/'manifest.json').read_text())
    cache.mkdir(exist_ok=True)
    rows, top = [], {}
    for year, pin in PINS.items():
        path = stage / (year+'.csv')
        with path.open('rb') as stream:
            digest = hashlib.file_digest(stream, 'sha256').hexdigest()
        if digest != pin or manifest[year]['sha256'] != pin:
            raise ValueError('CMS revision needs review: '+year+' '+digest)
        saved = cache / (digest+'.json')
        if not saved.exists():
            block = aggregate(path, year)
            saved.write_text(json.dumps(block))
        groups, ranked = json.loads(saved.read_text())
        rows.extend(groups)
        top.update(ranked)
    if sorted(top) != ['2025 Q1','2025 Q2','2025 Q3','2025 Q4','2026 Q1','2026 Q2']:
        raise ValueError('Check quarter coverage')
    for period in sorted(top):
        subset = [r for r in rows if r[0] == period]
        totals = [sum(r[i] or 0 for r in subset) for i in range(3,7)]
        print('SUMMARY', period, totals)
        if totals != EXPECTED[period]:
            raise ValueError('Quarterly controls failed')
        if len({r[1] for r in subset}) < 30 or not top[period] or min(totals[2:]) <= 0:
            raise ValueError('Incomplete quarter')
    payload = json.dumps([rows,top], ensure_ascii=True).replace('<', r'\u003c')
    template = (ROOT/'explorer.html').read_text(encoding='utf8')
    if template.count('PAYLOAD') != 1:
        raise ValueError('Missing template marker')
    output.mkdir(exist_ok=True)
    (output/'index.html').write_text(template.replace('PAYLOAD', payload), encoding='utf8')
    (output/'manifest.json').write_text(json.dumps(manifest, indent=2))


if __name__ == '__main__':
    release(Path('cms_stage'), Path('annual'), Path('delivery'))
