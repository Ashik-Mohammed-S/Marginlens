"""Verify the shipped workbook against the reviewed AnalystAI snapshot."""
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree as ET
import json

root = Path(__file__).resolve().parent
items = json.loads((root / 'data.json').read_text(encoding='utf8'))
with ZipFile(root / 'AnalystAI.xlsx') as book:
    assert book.testzip() is None
    assert not any('vbaproject' in n.lower() or 'externalLinks' in n for n in book.namelist())
    strings = [''.join(x.itertext()) for x in ET.fromstring(book.read('xl/sharedStrings.xml'))]

    def sheet(i):
        xml = ET.fromstring(book.read(f'xl/worksheets/sheet{i}.xml'))
        cells = {}
        for c in xml.iterfind('.//{*}c'):
            assert c.get('t') != 'e', c.get('r')
            value = c.findtext('{*}v')
            cells[c.get('r')] = strings[int(value)] if c.get('t') == 's' else value
        return cells

    dashboard, products, sales = map(sheet, (1, 2, 3))
    for i, item in enumerate(items):
        col = chr(68+i)
        assert sales[col+'7'] == item['sku']
        assert products['C'+str(i+8)] == item['name']
        assert [int(sales[col+str(j)]) for j in range(8,60)] == item['units']
    n = int(dashboard['C5'])
    prior = sum(sum(x['units'][-2*n:-n]) for x in items)
    current = sum(sum(x['units'][-n:]) for x in items)
    assert [int(dashboard[k]) for k in ('D8','E8','F8')] == [prior,current,current-prior]
    assert abs(float(dashboard['G8'])-(current-prior)/prior)<1e-10
    for i, expected in [(1,[13,13]),(2,[6,6,6,6])]:
        chart = ET.fromstring(book.read(f'xl/drawings/charts/chart{i}.xml'))
        assert [int(t.get('val')) for t in chart.iterfind('.//{*}ptCount')] == expected
        assert len(chart.findall('.//{*}pt')) == sum(expected)
    print('Verified weekly inputs, comparison totals and both chart caches.')
