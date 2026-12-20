"""Rebuild the editable Eurostat report with no credentials or local source paths."""
import json, sys, zipfile, pathlib
import powerbi as bi

root = pathlib.Path(__file__).resolve().parent
query = (root/'market'/'retail.pq').read_text(encoding='utf-8')
if '--snapshot' in sys.argv:
    data_path=pathlib.Path(sys.argv[sys.argv.index('--input')+1]) if '--input' in sys.argv else root/'market'/'snapshot.json'
    rows=json.loads(data_path.read_text())
    assert len(rows)>=60 and all(isinstance(r[1],(int,float)) and 0<r[1]<500 and r[0]==f"{2019+i//12}-{i%12+1:02}" for i,r in enumerate(rows))
    names=['freq','indic_bt','nace_r2','unit','s_adj','geo','time']
    codes=['M','VOL_SLS','G47','I21','SCA','EU27_2020']
    dim={k:{'category':{'index':{v:0}}} for k,v in zip(names,codes)}
    dim['time']={'category':{'index':{date:i for i,(date,_) in enumerate(rows)}}}
    payload={'dimension':dim,'value':{str(i):r[1] for i,r in enumerate(rows)}}
    query='let\n    Source = Json.Document('+bi.quoted(json.dumps(payload,separators=(',',':')))+'),\n    Keys = '+query.split('    Keys = ')[1]
cols = [('MonthStart','dateTime'),('Age','int64'),('Observed','double'),('Predicted','double'),
        ('Prior','double'),('Span','int64'),('Deviation','double'),('ReferenceError','double')]
sales = bi.table('Retail',cols,query.splitlines())
sales['columns'][0]['formatString']='MMM yyyy'
bi.measures = {
    'Latest month':'FORMAT(CALCULATE(MAX(Retail[MonthStart]), ALL(Retail), Retail[Age]=0), "MMM yyyy")',
    'Volume index':'CALCULATE(MAX(Retail[Observed]), ALL(Retail), Retail[Age]=0)',
    'Annual change':'DIVIDE([Volume index], CALCULATE(MAX(Retail[Observed]), ALL(Retail), Retail[Age]=12)) - 1',
    'Next month':'CALCULATE(MAX(Retail[Predicted]), ALL(Retail), Retail[Age] = -1)',
    'Window months':'CALCULATE(MAX(Retail[Span]), ALL(Retail), Retail[Age] = -1)',
    'Actual':'IF(MIN(Retail[Age])<12, MAX(Retail[Observed]))',
    'Estimate':'IF(MIN(Retail[Age])<12, MAX(Retail[Predicted]))',
    'Baseline':'IF(MIN(Retail[Age])<12, MAX(Retail[Prior]))',
    'Model error':'IF(MIN(Retail[Age])<12, MAX(Retail[Deviation]))',
    'Baseline error':'IF(MIN(Retail[Age])<12, MAX(Retail[ReferenceError]))',
    '12M MAE':'CALCULATE(AVERAGE(Retail[Deviation]), FILTER(ALL(Retail), Retail[Age]>=0 && Retail[Age]<12))',
    'Prior MAE':'CALCULATE(AVERAGE(Retail[Deviation]), FILTER(ALL(Retail), Retail[Age]>=12))',
    'Baseline MAE':'CALCULATE(AVERAGE(Retail[ReferenceError]), FILTER(ALL(Retail), Retail[Age]>=0 && Retail[Age]<12))',
    'Mean bias':'CALCULATE(AVERAGEX(Retail, Retail[Predicted]-Retail[Observed]), FILTER(ALL(Retail), Retail[Age]>=0 && Retail[Age]<12))',
    'Review status':'IF([12M MAE] > [Baseline MAE]+0.000000001 || [12M MAE] > 1.25*[Prior MAE]+0.000000001, "Review", "Stable")',
    'Planning guidance':'SWITCH(TRUE(), [Review status]="Review", "Review recent misses against the baseline before revising plans.", ABS([Next month]-[Volume index]) <= [12M MAE], "Hold the base plan. The projected shift is within typical error.", [Next month]>[Volume index], "Check capacity against local demand before increasing supply.", "Review slower categories and promotions before cutting supply.")',
    'Data quality':'IF(DATEDIFF(CALCULATE(MAX(Retail[MonthStart]), ALL(Retail), Retail[Age]=0), TODAY(), DAY)>120, "Stale", "Current")'
}
bi.measures['Planning guidance']=bi.measures['Planning guidance'].replace('TRUE(),','TRUE(), [Data quality]="Stale", "Refresh Eurostat and review the release date before planning.",')
for measure in ['Actual','Estimate','Baseline','Model error','Baseline error']:
    bi.measures[measure]='IF(HASONEVALUE(Retail[MonthStart]), '+bi.measures[measure]+')'
for measure in ['Annual change','Review status','Planning guidance','Data quality','Latest month']:
    empty = {'Annual change':'BLANK()', 'Planning guidance':'"Select Refresh to load the Eurostat monthly series."'}.get(measure,'"Refresh"')
    bi.measures[measure]='IF(ISBLANK([Volume index]), '+empty+', '+bi.measures[measure]+')'
sales['measures']=[dict(name=k,expression=v,**({} if k in ['Latest month','Review status','Planning guidance','Data quality'] else
    {'formatString': '0.00%;(0.00%);0.00%' if k=='Annual change' else '0' if k=='Window months' else '0.00;(0.00);0.00'})) for k,v in bi.measures.items()]
files=bi.files
for path in list(files):
    if path.startswith(bi.base+'pages/'): del files[path]
model=bi.model+'model.bim'
meta=json.loads(files[model])
meta['model']['tables']=[sales]
meta['model']['annotations'][0]['value']='["Retail"]'
bi.write(model,meta)
theme=bi.report+'StaticResources/RegisteredResources/Retail.json'
style=json.loads(files[theme])
style['dataColors']=['#057866','#D47933','#527296','#984963']
bi.write(theme,style)
bi.write(bi.base+'pages/pages.json',dict(**bi.schema('pagesMetadata','1.0.0'),pageOrder=['outlook','accuracy'],activePageName='outlook'))
def visual(name,kind,title,*bounds,**roles):
    bi.visual(name,kind,title,*bounds,**roles)
    path=bi.folder+'visuals/'+name+'/visual.json'
    obj=json.loads(files[path].decode().replace('Monday','MonthStart'))
    cfg=obj['visual']
    if kind=='card':
        labels=cfg['objects']['labels'][0]['properties']
        labels['fontSize']=bi.literal('17D' if name=='advice' else '23D')
        if name=='advice':
            cfg['visualContainerObjects']['background']=bi.bg('#D9EFE6')
    if kind=='tableEx':
        cfg['objects']['total']=[{'properties':{'totals':bi.literal('false')}}]
        cfg['query']['sortDefinition']={'sort':[dict(field=bi.projection('MonthStart')['field'],direction='Descending')]}
    bi.write(path,obj)
for page,title,metrics in [
    ('outlook','EU retail outlook',['Latest month','Volume index','Annual change','Next month','Window months']),
    ('accuracy','Forecast accuracy',['12M MAE','Baseline MAE','Prior MAE','Mean bias','Review status'])]:
    bi.folder=bi.base+'pages/'+page+'/'
    bi.write(bi.folder+'page.json',dict(**bi.schema('page','2.0.0'),name=page,displayName=title,displayOption='FitToPage',height=800,width=1280,objects={'background':bi.bg('#EDF4F2')}))
    for i,metric in enumerate(metrics):
        visual('metric'+str(i),'card',metric,20+250*i,18,240,130,Values=[metric])
    if page=='outlook':
        visual('trend','lineChart','EU retail volume   |   Eurostat G47   ·   2021 = 100   ·   adjusted monthly index',20,162,1240,464,Category=['MonthStart'],Y=['Actual','Estimate','Baseline'])
        visual('advice','card','Planning guidance',20,640,988,140,Values=['Planning guidance'])
        visual('freshness','card','Data quality',1020,640,240,140,Values=['Data quality'])
    else:
        visual('errors','lineChart','Monthly absolute error in index points   |   Baseline repeats the previous month',20,162,1240,250,Category=['MonthStart'],Y=['Model error','Baseline error'])
        visual('audit','tableEx','Monthly results   |   Blank actual indicates the next forecast. Bias is forecast minus actual.',20,426,1240,354,Values=['MonthStart','Actual','Estimate','Baseline','Model error','Baseline error'])
archive=root/('AnalystAI-EU-Project.zip' if '--snapshot' in sys.argv else 'AnalystAI-EU-Web.zip')
if '--check' in sys.argv:
    with zipfile.ZipFile(root/'AnalystAI-EU.pbix') as pbix:
        assert pbix.testzip() is None and pbix.getinfo('DataModel').file_size>0
        assert {n.removeprefix('Report/') for n in pbix.namelist() if n.endswith('/visual.json')}=={n.removeprefix(bi.report) for n in files if n.endswith('/visual.json')}
        assert not any(n in pbix.namelist() for n in ['Connections','DataMashup'])
    with zipfile.ZipFile(archive) as z:
        assert set(z.namelist())==set(files)
        for p,b in files.items(): assert z.read(p)==b,p
else:
    with zipfile.ZipFile(archive,'w') as z:
        for p,b in files.items():
            z.writestr(zipfile.ZipInfo(p),b,compress_type=zipfile.ZIP_DEFLATED)
            target=root/('eu-release' if '--snapshot' in sys.argv else 'eu-buffered')/p
            target.parent.mkdir(parents=True,exist_ok=True)
            target.write_bytes(b)
print('Eurostat Power BI project',len(files),'files')
