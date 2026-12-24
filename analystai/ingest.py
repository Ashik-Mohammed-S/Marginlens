"""Acquire the UCI Online Retail archive outside the checkout."""
import hashlib
import io
import zipfile
import urllib.request

from pathlib import Path
from decimal import Decimal, ROUND_HALF_UP
import sys, json
from datetime import date, timedelta
from xml.etree import ElementTree as ET

START = date(2010, 12, 6)
NS = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'


def records(payload, columns='ABCDEF'):
    with zipfile.ZipFile(io.BytesIO(payload)) as book:
        if sum(x.file_size for x in book.infolist()) > 600_000_000:
            raise ValueError('Workbook exceeds expansion limit')
        strings = [''.join(si.itertext()) for si in ET.fromstring(book.read('xl/sharedStrings.xml'))]
        with book.open('xl/worksheets/sheet1.xml') as sheet:
            for _, row in ET.iterparse(sheet):
                if row.tag != NS+'row':
                    continue
                fields = {}
                for cell in row:
                    column = cell.get('r')[0]
                    if column not in columns:
                        continue
                    value = cell.findtext(NS+'v', '')
                    fields[column] = strings[int(value)] if cell.get('t') == 's' else value
                row.clear()
                yield tuple(fields.get(k, '').strip() for k in columns)


URL = 'https://archive.ics.uci.edu/static/public/352/online+retail.zip'


def fetch():
    with urllib.request.urlopen(URL, timeout=90) as source:
        if source.geturl() != URL:
            raise ValueError('Unexpected source URL')
        body = source.read(25_000_001)
    if len(body) > 25_000_000:
        raise ValueError('Archive exceeds limit')
    with zipfile.ZipFile(io.BytesIO(body)) as archive:
        entry = archive.getinfo('Online Retail.xlsx')
        if entry.file_size > 30_000_000:
            raise ValueError('Unexpected workbook size')
        payload = archive.read(entry)
    digest = hashlib.sha256(payload).hexdigest()
    print('SUMMARY workbook SHA256', digest)
    if digest != '43465a06f2ccf7c8b5bd2892bc7defb52f97487934fe93b16ae4c3936424676d':
        raise ValueError('Unreviewed UCI revision')
    return payload

def ingest(rows, items):
    if tuple(next(rows)) != ('InvoiceNo','StockCode','Description','Quantity','InvoiceDate','UnitPrice'):
        raise ValueError('Unexpected schema')
    revenue = {p['sku']: [0]*52 for p in items}
    units = {k: [0]*52 for k in revenue}
    for invoice, sku, _, qty, serial, price in rows:
        if sku not in revenue or not invoice or invoice.upper().startswith('C'):
            continue
        quantity, value = int(qty), Decimal(price)
        if quantity <= 0 or value <= 0:
            continue
        day = date(1899,12,30)+timedelta(days=int(float(serial)))
        week = (day-START).days//7
        if 0 <= week < 52:
            units[sku][week] += quantity
            revenue[sku][week] += int((value*quantity*100).quantize(Decimal('1'), rounding=ROUND_HALF_UP))
    if any(units[p['sku']] != p['units'] for p in items):
        raise ValueError('Unit reconciliation failed')
    return revenue


if __name__ == '__main__':
    root = Path(__file__).resolve().parent
    source = json.loads((root/'data.json').read_text(encoding='utf8'))
    result = ingest(records(fetch()), source)
    path = root/'pence.json'
    if '--check' in sys.argv:
        if result != json.loads(path.read_text()):
            raise ValueError('Gross sales changed. Review source before release.')
    else:
        path.write_text(json.dumps(result, separators=(',',':'))+'\n')
        for sku, totals in result.items():
            print('PUBLIC_PENCE', sku, json.dumps(totals))
    print('Reconciled', len(result)*52, 'SKU-weeks')
