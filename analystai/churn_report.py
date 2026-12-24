"""Rebuild the two-page Power BI churn project from public aggregates."""
import json,zipfile,sys
import powerbi as bi

data=json.loads((bi.root/'churn.json').read_text())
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
rows=[]
for i,(lo,total,actual,expected) in enumerate(data['bands']):
    upper=data['bands'][i+1][0] if i+1<len(data['bands']) else 100
    rows.append([f'{lo:02d}–{upper}% ',total,actual,round(expected*1000)])
build('overview','Risk calibration',['RiskBand','People','Absent','ExpectedMilli'],rows,{
    'Buyers':('SUM(Retail[People])',count),
    'Inactive':('SUM(Retail[Absent])',count),
    'Observed':('DIVIDE([Inactive],[Buyers])',rate),
    'Predicted':('DIVIDE(SUM(Retail[ExpectedMilli]),1000*[Buyers])',rate),
    'Model AUC':(str(data['auc']),'0.000'),
    'Recency AUC':(str(data['recency']),'0.000')})
for i,k in enumerate(['Buyers','Inactive','Observed','Model AUC','Recency AUC']):
    bi.visual('card'+str(i),'card',k,16+i*252,16,240,132,Values=[k])
bi.visual('bars','clusteredBarChart','13-week inactivity   |   Sep – Dec 2011   ·   20 products',16,160,735,634,Category=['RiskBand'],Y=['Predicted','Observed'])
bi.visual('calibration','tableEx','Calibration by model score',763,160,501,634,Values=['RiskBand','Buyers','Inactive','Predicted','Observed'])
cases=[]
for i,row in enumerate(rows):
    cases.append([row[0][:2]+'% or higher',sum(x[1] for x in rows[i:]),sum(x[2] for x in rows[i:])])
build('detail','Retention targeting',['Cutoff','Flagged','Hits'],cases,{
    'Audience':('SELECTEDVALUE(Period[Flagged])',count),
    'True positives':('SELECTEDVALUE(Period[Hits])',count),
    'False positives':('[Audience]-[True positives]',count),
    'Precision':('DIVIDE([True positives],[Audience])',rate),
    'Recall':('DIVIDE([True positives],'+str(data['inactive'])+')',rate)})
bi.visual('thresholds','clusteredBarChart','Compare audience rules   |   Each threshold includes all higher scores',16,16,1248,455,Category=['Cutoff'],Y=['Precision','Recall'])
bi.visual('targets','tableEx','Test a reminder with a randomised control group   ·   Scores predict inactivity, not campaign response',16,483,1248,311,Values=['Cutoff','Audience','True positives','False positives','Precision','Recall'])
path=bi.folder+'visuals/targets/visual.json'
obj=json.loads(files[path])
obj['visual']['objects']['total']=[{'properties':{'totals':bi.literal('false')}}]
bi.write(path,obj)
model=bi.model+'model.bim'
meta=json.loads(files[model])
meta['model']['tables']=tables
bi.write(model,meta)
archive=bi.root/'AnalystAI-Churn.zip'
if '--check' in sys.argv:
    assert bi.base+'pages/pages.json' in files
    with zipfile.ZipFile(bi.root/'AnalystAI-Churn.pbix') as pbix:
        assert pbix.testzip() is None and pbix.getinfo('DataModel').file_size>0
        assert {n.removeprefix('Report/') for n in pbix.namelist() if n.endswith('/visual.json')}=={n.removeprefix(bi.report) for n in files if n.endswith('/visual.json')}
    with zipfile.ZipFile(archive) as z:
        assert set(z.namelist())==set(files)
        for path,data in files.items():assert z.read(path)==data,path
else:
    with zipfile.ZipFile(archive,'w') as z:
        for path,data in files.items():
            z.writestr(zipfile.ZipInfo(path),data,compress_type=zipfile.ZIP_DEFLATED)
            dest=bi.root/'churn-release'/path
            dest.parent.mkdir(parents=True,exist_ok=True)
            dest.write_bytes(data)
print('Verified churn report')
