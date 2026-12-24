"""Build a Power BI scenario viewer from the same unit allocations as the browser."""
import json, subprocess, sys, zipfile
import powerbi as bi

rows=json.loads(subprocess.check_output(['node','inventory/build.cjs','--scenarios'],cwd=bi.root))
assert len(rows)==180
scenarios=sorted(set(r[0] for r in rows))
for scenario in scenarios:
    group=[r for r in rows if r[0]==scenario]
    assert len({r[1] for r in group})==20
    assert sum(r[6] for r in group)<=int(scenario.split()[0][1:])*100
    assert all(r[5]+r[10]==max(0,r[4]-r[3]) and 0<=r[8]<=r[7] for r in group)
    if scenario=='£3000 / 100%':
        assert [sum(r[i] for r in group) for i in range(5,11)]==[1715,300000,162425,108600,99317,3033]
cols=['ScenarioKey','SKU','Product','OnHand','Projected','Purchase','Outlay','Gain','LowGain','Tied','Shortage']
types=[(c,'string' if i<3 else 'int64') for i,c in enumerate(cols)]
spec=', '.join(c+'='+('text' if i<3 else 'Int64.Type') for i,c in enumerate(cols))
def fmt(row):
    return '{'+','.join(bi.quoted(x) if isinstance(x,str) else str(x) for x in row)+'}'
table=bi.table('Retail',types,['#table(type table ['+spec+'], {',','.join(map(fmt,rows)),'})'])
selector=bi.table('Period',[('Scenario','string')],['#table(type table [Scenario=text], {'+','.join(fmt([s]) for s in scenarios)+'})'])
bi.measures={'Selected plan':'SELECTEDVALUE(Period[Scenario], "£3000 / 100%")'}
mapping={'Demand':'Projected','Stock':'OnHand','Buy':'Purchase','Spend':'Outlay','Added profit':'Gain',
         'Downside profit':'LowGain','Cash in stock':'Tied','Unmet':'Shortage'}
money=['Spend','Added profit','Downside profit','Cash in stock']
for k,col in mapping.items():
    bi.measures[k]=f'VAR S = [Selected plan] RETURN CALCULATE(SUM(Retail[{col}]), Retail[ScenarioKey]=S)'+('/100' if k in money else '')
bi.measures['Coverage']='DIVIDE([Demand]-[Unmet],[Demand])'
table['measures']=[dict(name=k,expression=v,**({} if k=='Selected plan' else {'formatString':'£#,0.00' if k in money else '0.0%' if k=='Coverage' else '#,0'})) for k,v in bi.measures.items()]
files=bi.files
for p in list(files):
    if p.startswith(bi.base+'pages/'): del files[p]
model=bi.model+'model.bim'
meta=json.loads(files[model])
meta['model']['tables']=[table,selector]
bi.write(model,meta)
bi.write(bi.base+'pages/pages.json',dict(**bi.schema('pagesMetadata','1.0.0'),pageOrder=['plan','stress'],activePageName='plan'))
for page,title in [('plan','Replenishment'),('stress','Demand downside')]:
    bi.folder=bi.base+'pages/'+page+'/'
    bi.write(bi.folder+'page.json',dict(**bi.schema('page','2.0.0'),name=page,displayName=title,displayOption='FitToPage',height=850,width=1280,objects={'background':bi.bg('#EDF4F2')}))
    bi.visual('weeks','slicer','Budget / demand',16,16,228,165,Values=['Weeks'])
    path=bi.folder+'visuals/weeks/visual.json'
    bi.write(path,json.loads(files[path].decode().replace('"Weeks"','"Scenario"').replace('Period.Weeks','Period.Scenario')))
    metrics=['Selected plan','Spend','Buy','Coverage','Added profit'] if page=='plan' else ['Selected plan','Spend','Added profit','Downside profit','Cash in stock']
    for i,metric in enumerate(metrics):
        name='card'+str(i)
        bi.visual(name,'card',metric,256+204*i,16,192,165,Values=[metric])
        path=bi.folder+'visuals/'+name+'/visual.json'
        bi.write(path,json.loads(files[path].decode().replace('24D','17D')))
    if page=='plan':
        bi.visual('orders','tableEx','Week of 5 Dec 2011   |   Simulated stock and costs   ·   Profit vs no new order',16,195,1248,636,
            Values=['SKU','Product','Stock','Demand','Buy','Unmet','Spend','Added profit'])
    else:
        bi.visual('stressbars','clusteredBarChart','Fixed orders   |   Gross profit at planned demand vs 20% lower demand',16,195,674,636,
            Category=['Product'],Y=['Added profit','Downside profit'])
        path=bi.folder+'visuals/stressbars/visual.json'
        obj=json.loads(files[path])
        query=obj['visual']['query']
        query['sortDefinition']['sort'][0]['field']=bi.projection('Added profit')['field']
        bi.write(path,obj)
        bi.visual('held','tableEx','Cost of additional unsold purchases',704,195,560,636,Values=['Product','Buy','Cash in stock'])
archive=bi.root/'AnalystAI-Inventory.zip'
if '--check' in sys.argv:
    with zipfile.ZipFile(bi.root/'AnalystAI-Inventory.pbix') as pbix:
        assert pbix.testzip() is None and pbix.getinfo('DataModel').file_size>0
        assert {n.removeprefix('Report/') for n in pbix.namelist() if n.endswith('/visual.json')}=={n.removeprefix(bi.report) for n in files if n.endswith('/visual.json')}
    with zipfile.ZipFile(archive) as z:
        assert set(z.namelist())==set(files)
        for path,data in files.items():assert z.read(path)==data,path
else:
    with zipfile.ZipFile(archive,'w') as z:
        for path,data in files.items():
            z.writestr(zipfile.ZipInfo(path),data,compress_type=zipfile.ZIP_DEFLATED)
            dest=bi.root/'inventory-desktop'/path
            dest.parent.mkdir(parents=True,exist_ok=True)
            dest.write_bytes(data)
print('9 scenarios and 180 allocations verified')
