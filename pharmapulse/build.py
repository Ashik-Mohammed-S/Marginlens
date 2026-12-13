"""Validate the pinned CMS extract and build an offline dashboard."""
import csv
import hashlib
import json
import re
import sys
from collections import defaultdict
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PIN = "b963a5dd901157bd294bd9b14cf2e50333a403fe855c8994bb566904e2511b91"
HEADER = ("year,quarter,state,utilization_type,source_rows,suppressed_rows,"
          "prescriptions,total_reimbursed,medicaid_reimbursed,other_reimbursed")


def parse(text):
    lines = text.splitlines()
    if not lines or lines[0] != HEADER:
        raise ValueError("Unexpected schema")
    data = {}
    for line in lines[1:]:
        year, q, state, mode, total, hidden, rx, paid, med, other = line.split(',')
        key = q, state, mode
        if (year != '2024' or q not in ('1', '2') or state == 'XX'
                or not re.fullmatch('[A-Z]{2}', state)
                or mode not in ('FFSU', 'MCOU') or key in data):
            raise ValueError("Invalid or duplicate group")
        n, h = int(total), int(hidden)
        if not 0 <= h <= n or not n:
            raise ValueError("Bad suppression count")
        if h == n:
            if any((rx, paid, med, other)):
                raise ValueError("Suppressed amount disclosed")
            values = [None] * 4
        else:
            if not rx.isdecimal() or not all(re.fullmatch(r'-?[0-9]+\.[0-9]{2}', a)
                                             for a in (paid, med, other)):
                raise ValueError("Invalid numeric data")
            values = [int(rx)] + [int(Decimal(a)*100) for a in (paid, med, other)]
        data[key] = [n, h, *values]
    return data


def load():
    raw = (ROOT / '2024.csv').read_bytes().replace(b'\r\n', b'\n')
    if hashlib.sha256(raw).hexdigest() != PIN:
        raise ValueError("Unreviewed snapshot")
    data = parse(raw.decode('ascii'))
    if len(data) != 184 or sum(v[0] for v in data.values()) != 2393136:
        raise ValueError("Incomplete extract")
    return data


def reconcile(path, data):
    source = json.loads((ROOT / 'source.json').read_text())['sources'][-1]
    with path.open('rb') as stream:
        if hashlib.file_digest(stream, 'sha256').hexdigest() != source['sha256']:
            raise ValueError("Raw snapshot hash mismatch")
    groups = defaultdict(lambda: [0]*6)
    with path.open(encoding='utf-8-sig', newline='') as stream:
        rows = csv.reader(stream)
        next(rows)
        for r in rows:
            if r[1] == 'XX':
                continue
            if not re.fullmatch('[0-9]{11}', r[2]):
                if r[8].lower() != 'true':
                    raise ValueError("Unexpected NDC")
                continue
            group = groups[r[7], r[1], r[0]]
            group[0] += 1
            if r[8].lower() == 'true':
                group[1] += 1
            else:
                group[2] += int(r[11])
                for i in range(3, 6):
                    group[i] += int(Decimal(r[i+9])*100)
    for v in groups.values():
        if v[0] == v[1]:
            v[2:] = [None]*4
    if groups != data:
        raise ValueError(f"Reconciliation failed: {len(groups)} groups, "
                         f"{sum(groups.get(k) != v for k,v in data.items())} differences")
    print("All 184 groups match the raw file")


def build():
    data = load()
    if len(sys.argv) > 1:
        reconcile(Path(sys.argv[1]), data)
    rows = [[*k, *v] for k, v in data.items()]
    page = (ROOT / 'template.html').read_text(encoding='utf8')
    if page.count('DATA_HERE') != 1:
        raise ValueError("Template marker missing")
    out = ROOT / 'dist'
    out.mkdir(exist_ok=True)
    (out / 'index.html').write_text(page.replace('DATA_HERE', json.dumps(rows)), encoding='utf8')


if __name__ == '__main__':
    build()
