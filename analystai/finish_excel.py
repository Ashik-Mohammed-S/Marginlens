"""Populate native chart caches for file viewers and add the source hyperlink."""
from pathlib import Path
import re
import sys
from zipfile import ZipFile, ZIP_DEFLATED
from xml.etree import ElementTree as ET
from xml.sax.saxutils import escape

path = Path(sys.argv[1])
with ZipFile(path) as archive:
    parts = {n: archive.read(n) for n in archive.namelist()}
for i, sheet in [(1, 3), (2, 1)]:
    key = f'xl/drawings/charts/chart{i}.xml'
    xml = parts[key].decode()
    cells = {c.get('r'): c.findtext('{*}v') for c in ET.fromstring(
        parts[f'xl/worksheets/sheet{sheet}.xml']).iterfind('.//{*}c')}

    def cache(m):
        col, start, end = m.group(2, 3, 4)
        values = [cells[col + str(r)] for r in range(int(start), int(end)+1)]
        points = ''.join(f'<c:pt idx="{j}"><c:v>{escape(v)}</c:v></c:pt>' for j, v in enumerate(values))
        return m.group(1) + f'<c:ptCount val="{len(values)}"/>' + points

    xml = re.sub(r'(<c:f>[^!]+!\$([A-Z]+)\$(\d+):\$[A-Z]+\$(\d+)</c:f><c:(?:str|num)Cache>(?:<c:formatCode>.*?</c:formatCode>)?)<c:ptCount val="0" ?/>', cache, xml)
    xml = re.sub(r'(<c:catAx>.*?)<c:majorGridlines>.*?</c:majorGridlines>(?=[^<]*<c:)',lambda m:m[1] if '</c:catAx>' not in m[1] else m[0],xml)
    parts[key] = xml.encode()
rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
key = 'xl/worksheets/sheet3.xml'
if b'<x:hyperlinks' not in parts[key]:
    link = f'<x:hyperlinks><x:hyperlink xmlns:r="{rel}" ref="B5" r:id="rIdSource"/></x:hyperlinks>'
    parts[key] = parts[key].replace(b'<x:pageMargins',link.encode()+b'<x:pageMargins')
    parts['xl/worksheets/_rels/sheet3.xml.rels'] = (
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        f'<Relationship Id="rIdSource" Type="{rel}/hyperlink" Target="https://doi.org/10.24432/C5BW33" TargetMode="External"/></Relationships>').encode()
for k,v in parts.items():
    if k.endswith(('.xml','.rels')):
        ET.fromstring(v)
with ZipFile(path,'w',ZIP_DEFLATED) as archive:
    for key, value in parts.items():
        archive.writestr(key,value)
