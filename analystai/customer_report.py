"""Rebuild the two-page Power BI customer project from public aggregates."""
import json,zipfile,sys
import powerbi as bi

data=json.loads((bi.root/'customers.json').read_text())
names={p['sku']:p['name'] for p in bi.source}
groups=data['groups']
n=sum(g['customers'] for g in groups.values())
files=bi.files
for p in list(files):
    if p.startswith(bi.base+'pages/') and not p.endswith('/pages.json'):del files[p]
tables=[]
project=bi.projection

def build(key,label,columns,rows,metrics):
    entity='Retail' if key=='overview' else 'Period'
    fields=[(c,'string' if isinstance(x,str) else 'int64') for c,x in zip(columns,rows[0])]
    spec=', '.join(c+'='+('text' if t=='string' else 'Int64.Type') for c,t in fields)
    body=','.join('{'+','.join(bi.quoted(x) if isinstance(x,str) else str(x) for x in row)+'}' for row in rows)
    table=bi.table(entity,fields,['#table(type table ['+spec+'], {',body,'})'])
    bi.measures=metrics
    table['measures']=[dict(name=k,expression=v,formatString=f) for k,(v,f) in metrics.items()]
    tables.append(table)
    bi.projection=lambda name:json.loads(json.dumps(project(name)).replace('"Retail"','"'+entity+'"').replace('Retail.',entity+'.'))
    bi.folder=bi.base+'pages/'+key+'/'
    bi.write(bi.folder+'page.json',dict(**bi.schema('page','2.0.0'),name=key,displayName=label,displayOption='FitToPage',height=810,width=1280,objects={'background':bi.bg('#EDF4F2')}))

count='#,0'
cash='£#,0.00'
rate='0.0%'
build('overview','Customer retention',['Segment','People','Elapsed','Invoices','Pence','Repeaters','FuturePence'],
      [[k]+[g[x] for x in ('customers','days','orders','sales','returned','later')] for k,g in groups.items()],{
    'Customers':('SUM(Retail[People])',count),
    'Avg days':('DIVIDE(SUM(Retail[Elapsed]),[Customers])','0.0'),
    'Orders per buyer':('DIVIDE(SUM(Retail[Invoices]),[Customers])','0.00'),
    'Spend per buyer':('DIVIDE(SUM(Retail[Pence]),100*[Customers])',cash),
    'Returned':('SUM(Retail[Repeaters])',count),
    'Return rate':('DIVIDE([Returned],[Customers])',rate),
    'Holdout sales':('SUM(Retail[FuturePence])/100',cash),
    '12m CLV proxy':('DIVIDE([Holdout sales],[Customers])*0.35*(1+0.8+0.64+0.512)',cash)})
for i,k in enumerate(['Customers','Returned','Return rate','Holdout sales','12m CLV proxy']):
    bi.visual('card'+str(i),'card',k,16+i*252,16,240,132,Values=[k])
bi.visual('rates','clusteredBarChart','Bought again   |   5 Sep – 4 Dec 2011',16,160,618,330,Category=['Segment'],Y=['Return rate'])
bi.visual('sales','clusteredBarChart','Gross sales in the 13-week holdout',646,160,618,330,Category=['Segment'],Y=['Holdout sales'])
bi.visual('rfm','tableEx','39 weeks to 4 Sep 2011   |   20 products   ·   CLV scenario uses 35% margin and 80% quarterly spend persistence',16,502,1248,292,Values=['Segment','Customers','Avg days','Orders per buyer','Spend per buyer','Returned','Return rate','12m CLV proxy'])
build('detail','Product affinities',['Purchased','Suggestion','BaseCount','TargetCount','Overlap'],
      [[names[a],names[b],x,y,z] for a,b,x,y,z in data['links']],{
    'Buyers':('SUM(Period[BaseCount])',count),
    'Both':('SUM(Period[Overlap])',count),
    'Co-purchase':('DIVIDE([Both],[Buyers])',rate),
    'Lift':(f'DIVIDE([Co-purchase]*{n},SUM(Period[TargetCount]))','0.00')})
bi.visual('choose','slicer','Select a purchased item',16,16,460,245,Values=['Purchased'])
bi.visual('ranking','clusteredBarChart','Lift vs all buyers   |   Higher means stronger association',488,16,776,245,Category=['Purchased'],Y=['Lift'])
bi.visual('pairs','tableEx','Top association per product   |   At least 20 shared buyers across the 39 weeks, including separate orders',16,273,1248,521,Values=['Purchased','Suggestion','Buyers','Both','Co-purchase','Lift'])
path=bi.folder+'visuals/pairs/visual.json'
obj=json.loads(files[path])
obj['visual']['objects']['total']=[{'properties':{'totals':bi.literal('false')}}]
bi.write(path,obj)
model=bi.model+'model.bim'
meta=json.loads(files[model])
meta['model']['tables']=tables
bi.write(model,meta)
archive=bi.root/'AnalystAI-Customers.zip'
if '--check' in sys.argv:
    assert bi.base+'pages/pages.json' in files
    with zipfile.ZipFile(bi.root/'AnalystAI-Customers.pbix') as pbix:
        assert pbix.testzip() is None and pbix.getinfo('DataModel').file_size>0
        assert {n.removeprefix('Report/') for n in pbix.namelist() if n.endswith('/visual.json')}=={n.removeprefix(bi.report) for n in files if n.endswith('/visual.json')}
    with zipfile.ZipFile(archive) as z:
        assert set(z.namelist())==set(files)
        for path,data in files.items():assert z.read(path)==data,path
else:
    with zipfile.ZipFile(archive,'w') as z:
        for path,data in files.items():
            z.writestr(zipfile.ZipInfo(path),data,compress_type=zipfile.ZIP_DEFLATED)
            dest=bi.root/'customer-release'/path
            dest.parent.mkdir(parents=True,exist_ok=True)
            dest.write_bytes(data)
print('Verified',n,'buyers and',len(names),'product associations')
