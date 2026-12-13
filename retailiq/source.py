"""Acquire the UCI Online Retail archive outside the checkout."""
import hashlib
import io
import zipfile
import urllib.request

from collections import Counter, defaultdict
from datetime import date, timedelta
from xml.etree import ElementTree as ET
import re

START = date(2010, 12, 6)
NS = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'


def records(payload):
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
                    if column not in 'ABCDEF':
                        continue
                    value = cell.findtext(NS+'v', '')
                    fields[column] = strings[int(value)] if cell.get('t') == 's' else value
                row.clear()
                yield tuple(fields.get(k, '').strip() for k in 'ABCDEF')


def prepare(rows):
    if tuple(next(rows)) != ('InvoiceNo','StockCode','Description','Quantity','InvoiceDate','UnitPrice'):
        raise ValueError('Schema mismatch')
    audit, names = Counter(), {}
    weekly = defaultdict(lambda: [0]*52)
    baskets = defaultdict(set)
    for invoice, sku, description, qty, serial, price in rows:
        if invoice.upper().startswith('C') or int(qty) <= 0:
            audit['cancelled_or_negative'] += 1
            continue
        if not invoice or not re.fullmatch('[0-9]{5}[A-Za-z]*', sku) or float(price) <= 0:
            audit['non_merchandise_or_free'] += 1
            continue
        day = date(1899,12,30)+timedelta(days=int(float(serial)))
        week = (day-START).days//7
        if not 0 <= week < 52:
            audit['partial_weeks'] += 1
            continue
        audit['included'] += 1
        weekly[sku][week] += int(qty)
        baskets[week,invoice].add(sku)
        if week < 44 and description:
            names[sku] = description.title()
    return weekly, baskets, names, audit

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
