"""Build the editable business monitor with embedded weekly gross sales."""
import json
import sys
import zipfile
from statistics import median
import powerbi as bi

pence = json.loads((bi.root/'pence.json').read_text())
data = []
flags = []
for product in bi.source:
    sku = product['sku']
    units = product['units']
    for i, value in enumerate(units):
        history = units[i-8:i] if i >= 8 else []
        base = median(history) if history else 0
        mad = median(abs(v-base) for v in history) if history else 0
        flag = int(i >= 8 and abs(value-base) > max(5, base*.25, 3.5*1.4826*mad))
        flags.append((i,flag))
        row = bi.rows[len(data)]
        data.append(row[:-1]+f',{pence[sku][i]},{base},{flag}}}')
assert sum(flag for i,flag in flags if i>=48)==9
assert sum(sum(values[-4:]) for values in pence.values())==9902931
sales = bi.sales
for name, dtype in [('Pence','int64'),('Usual','double'),('Flag','int64')]:
    sales['columns'].append(dict(name=name,dataType=dtype,sourceColumn=name,summarizeBy='none'))
source = sales['partitions'][0]['source']
header = source['expression'][0].replace('Units=Int64.Type','Units=Int64.Type, Pence=Int64.Type, Usual=number, Flag=Int64.Type')
source['expression'] = [header]+[row+(',' if i<len(data)-1 else '') for i,row in enumerate(data)]+['})']
current = 'VAR N = [Window weeks] RETURN CALCULATE(SUM(Retail[{}]), Retail[Week] > 52 - N)'
extra = {
    'Gross GBP': current.format('Pence')+' / 100',
    'Prior GBP': 'VAR N = [Window weeks] RETURN CALCULATE(SUM(Retail[Pence]), Retail[Week] > 52 - 2 * N, Retail[Week] <= 52 - N) / 100',
    'Sales growth': 'DIVIDE([Gross GBP] - [Prior GBP], [Prior GBP])',
    'GBP per unit': 'DIVIDE([Gross GBP], [Current units])',
    'Alerts': current.format('Flag'),
    'Weekly GBP': 'VAR N = [Window weeks] RETURN IF(MAX(Retail[Week]) > 52 - 2 * N, SUM(Retail[Pence]) / 100)',
    'Alert units': 'VAR N = [Window weeks] RETURN SUMX(FILTER(Retail, Retail[Week] > 52 - N && Retail[Flag] = 1), Retail[Units])',
    'Median units': 'VAR N = [Window weeks] RETURN SUMX(FILTER(Retail, Retail[Week] > 52 - N && Retail[Flag] = 1), Retail[Usual])',
    'Deviation': 'IF([Alerts]>0, [Alert units] - [Median units])'
}
bi.measures.update(extra)
for name, expression in extra.items():
    fmt = '0.0%;(0.0%);0.0%' if name=='Sales growth' else '£#,0.00' if 'GBP' in name else '#,0.##'
    sales['measures'].append(dict(name=name,expression=expression,formatString=fmt))
path = bi.model+'model.bim'
metadata = json.loads(bi.files[path])
metadata['model']['tables'] = [sales,bi.period]
bi.write(path,metadata)
pages = bi.base+'pages/pages.json'
metadata = json.loads(bi.files[pages])
metadata.update(pageOrder=['monitor','exceptions','overview','detail'],activePageName='monitor')
bi.write(pages,metadata)
for page,title in [('monitor','Gross sales'),('exceptions','Demand alerts')]:
    bi.folder = bi.base+'pages/'+page+'/'
    bi.write(bi.folder+'page.json',dict(**bi.schema('page','2.0.0'),name=page,displayName=title,
             displayOption='FitToPage',height=800,width=1280,objects={'background':bi.bg('#EAF2EF')}))
    bi.visual('weeks','slicer','Weeks per period',16,16,176,162,Values=['Weeks'])
    bi.visual('products','slicer','Product filter',204,16,290,162,Values=['Product'])
    for i,name in enumerate(['Gross GBP','Sales growth','GBP per unit','Alerts']):
        bi.visual('kpi'+str(i),'card',name,506+i*191,16,182,162,Values=[name])
    if page=='monitor':
        bi.visual('trend','lineChart','Weekly gross sales in GBP across both periods ending 4 Dec 2011',
                  16,190,1248,295,Category=['Monday'],Y=['Weekly GBP'])
        bi.visual('amounts','tableEx','Product performance   |   Positive sales only, returns excluded',
                  16,497,1248,289,Values=['SKU','Product','Gross GBP','Prior GBP','Sales growth','Current units','GBP per unit','Alerts'])
    else:
        bi.visual('alerts','tableEx','Flagged weeks   |   Deviation from the preceding eight-week median in units',
                  16,190,1248,596,Values=['Monday','SKU','Product','Alert units','Median units','Deviation'])
archive=bi.root/'AnalystAI-Monitor.zip'
if '--check' in sys.argv:
    with zipfile.ZipFile(archive) as z:
        assert set(z.namelist())==set(bi.files)
        for name,content in bi.files.items():
            assert z.read(name)==content,name
else:
    with zipfile.ZipFile(archive,'w') as z:
        for name,content in bi.files.items():
            z.writestr(zipfile.ZipInfo(name),content,compress_type=zipfile.ZIP_DEFLATED)
print('Verified',len(data),'weekly rows and',len(bi.files),'project files')
