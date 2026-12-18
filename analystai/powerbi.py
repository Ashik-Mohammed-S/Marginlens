"""Generate the portable Power BI project using only the Python standard library."""
import json, datetime, pathlib, zipfile, sys
root=pathlib.Path(__file__).resolve().parent
source=json.loads((root/'data.json').read_text(encoding='utf-8'))
files={}
def write(path,obj):
    files[path]=(json.dumps(obj,ensure_ascii=False,indent=2)+'\n').encode()
report='AnalystAI.Report/'
model='AnalystAI.SemanticModel/'
base=report+'definition/'
def schema(kind,version):
    return {'$schema':f'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/{kind}/{version}/schema.json'}
write('AnalystAI.pbip',dict(version='1.0',artifacts=[{'report':{'path':report[:-1]}}],settings={'enableAutoRecovery':True}))
write(report+'definition.pbir',dict(version='4.0',datasetReference={'byPath':{'path':'../'+model[:-1]}}))
write(model+'definition.pbism',dict(version='4.2',settings={}))
write(base+'version.json',dict(**schema('versionMetadata','1.0.0'),version='2.0.0'))
write(base+'report.json',dict(**schema('report','3.3.0'),settings={'useEnhancedTooltips':False},themeCollection={'customTheme':{'name':'Retail.json','reportVersionAtImport':{'visual':'2.14.0','report':'3.3.0','page':'2.0.0'},'type':'RegisteredResources'}},resourcePackages=[dict(name='RegisteredResources',type='RegisteredResources',items=[dict(name='Retail.json',path='Retail.json',type='CustomTheme')])]))
write(report+'StaticResources/RegisteredResources/Retail.json',dict(name='AnalystAI',dataColors=['#137963','#94B6AD','#17425A','#DE9752'],background='#FFFFFF',foreground='#153B35',tableAccent='#147961'))
def table(name,cols,m):
    return dict(name=name,columns=[dict(name=c,dataType=t,sourceColumn=c,summarizeBy='none',**({'formatString':'dd MMM yyyy'} if t=='dateTime' else {})) for c,t in cols],partitions=[dict(name=name,mode='import',source={'type':'m','expression':m})])
def quoted(text):
    return '"'+text.replace('#(','#(#)(').replace('"','""')+'"'
start=datetime.date(2010,12,6)
rows=[]
for item in source:
    assert len(item['units'])==52
    for week,units in enumerate(item['units'],1):
        dt=start+datetime.timedelta(weeks=week-1)
        assert type(units) is int and units>=0
        rows.append(f'{{{week},#date({dt.year},{dt.month},{dt.day}),{quoted(item["sku"])},{quoted(item["name"])},{units}}}')
assert len(rows)==1040
sales=table('Retail',[('Week','int64'),('Monday','dateTime'),('SKU','string'),('Product','string'),('Units','int64')],['#table(type table [Week=Int64.Type, Monday=date, SKU=text, Product=text, Units=Int64.Type], {']+[row+(',' if i<len(rows)-1 else '') for i,row in enumerate(rows)]+['})'])
period=table('Period',[('Weeks','int64')],['#table(type table [Weeks=Int64.Type], {{4},{8},{13},{26}})'])
measures={
'Window weeks':'SELECTEDVALUE(Period[Weeks], 4)',
'Current units':'VAR N = [Window weeks] RETURN CALCULATE(SUM(Retail[Units]), Retail[Week] > 52 - N)',
'Previous units':'VAR N = [Window weeks] RETURN CALCULATE(SUM(Retail[Units]), Retail[Week] > 52 - 2 * N, Retail[Week] <= 52 - N)',
'Unit change':'[Current units] - [Previous units]',
'Growth':'DIVIDE([Unit change], [Previous units])',
'Weekly units':'VAR N = [Window weeks] RETURN IF(MAX(Retail[Week]) > 52 - 2 * N, SUM(Retail[Units]))',
'Unit share':'DIVIDE([Current units], CALCULATE([Current units], ALLSELECTED(Retail[Product], Retail[SKU])))'}
sales['measures']=[dict(name=k,expression=v,formatString='0.0%;(0.0%);0.0%' if k in ('Growth','Unit share') else '#,0;(#,0);0') for k,v in measures.items()]
write(model+'model.bim',dict(compatibilityLevel=1606,model=dict(culture='en-US',sourceQueryCulture='en-US',defaultPowerBIDataSourceVersion='powerBI_V3',tables=[sales,period],annotations=[dict(name='PBI_QueryOrder',value='["Retail","Period"]'),dict(name='PBI_ProTooling',value='["DevMode"]')])))
write(base+'pages/pages.json',dict(**schema('pagesMetadata','1.0.0'),pageOrder=['overview','detail'],activePageName='overview'))
def literal(v):
    return {'expr':{'Literal':{'Value':v}}}
def bg(color):
    return [{'properties':{'color':{'solid':{'color':literal("'"+color+"'")}},'transparency':literal('0D')}}]
def projection(name):
    entity='Period' if name=='Weeks' else 'Retail'
    kind='Measure' if name in measures else 'Column'
    result=dict(field={kind:{'Expression':{'SourceRef':{'Entity':entity}},'Property':name}},queryRef=entity+'.'+name,nativeQueryRef=name)
    if kind=='Column':result['active']=True
    return result
def visual(name,kind,title,x,y,w,h,**roles):
    props={'title':[{'properties':{'show':literal('true'),'text':literal("'"+title+"'"),'fontSize':literal('13D')}}],'background':bg('#FFFFFF')}
    query={'queryState':{role:{'projections':list(map(projection,fields))} for role,fields in roles.items()}}
    if kind in ('lineChart','clusteredBarChart'):
        field='Monday' if kind=='lineChart' else roles['Y'][0]
        query['sortDefinition']={'sort':[{'field':projection(field)['field'],'direction':'Ascending' if kind=='lineChart' else 'Descending'}]}
    if kind=='tableEx':
        for field in query['queryState']['Values']['projections']:field.pop('active',None)
    props['title'][0]['properties']['fontColor']={'solid':{'color':literal("'#123F38'")}}
    props['background'][0]['properties']['show']=literal('true')
    if kind=='card':props['title'][0]['properties']['show']=literal('false')
    config=dict(visualType=kind,query=query,visualContainerObjects=props,drillFilterOtherVisuals=kind=='slicer')
    if kind=='card' and title!='Growth':
        config['objects']={'labels':[{'properties':{'labelDisplayUnits':literal('1D'),'fontSize':literal('24D')}}]}
    if kind=='tableEx':
        config['objects']={'values':[{'properties':{'fontSize':literal('13D')}}],'columnHeaders':[{'properties':{'fontSize':literal('13D')}}]}
    if name=='weeks':config['objects']={'data':[{'properties':{'mode':literal("'List'")}}],'selection':[{'properties':{'singleSelect':literal('true')}}]}
    position=dict(x=x,y=y,width=w,height=h,z=len(files),tabOrder=len(files))
    write(folder+'visuals/'+name+'/visual.json',dict(**schema('visualContainer','2.14.0'),name=name,position=position,visual=config))
for page,title in [('overview','Sales performance'),('detail','Product comparison')]:
    folder=base+'pages/'+page+'/'
    write(folder+'page.json',dict(**schema('page','2.0.0'),name=page,displayName=title,displayOption='FitToPage',height=800,width=1280,objects={'background':bg('#EAF2EF')}))
    visual('weeks','slicer','Weeks per period',16,16,200,158,Values=['Weeks'])
    visual('products','slicer','Product filter',228,16,380,158,Values=['Product'])
    for i,metric in enumerate(['Current units','Previous units','Unit change','Growth']):
        visual('metric'+str(i),'card',metric,620+162*i,16,155,158,Values=[metric])
    if page=='overview':
        visual('trend','lineChart','Weekly units across both periods ending 4 Dec 2011',16,188,602,594,Category=['Monday'],Y=['Weekly units'])
        visual('mix','clusteredBarChart','Units by product',630,188,634,594,Category=['Product'],Y=['Current units','Previous units'])
    else:
        visual('detailtable','tableEx','Product results for the two periods ending 4 Dec 2011',16,188,1248,594,Values=['SKU','Product','Current units','Previous units','Unit change','Growth','Unit share'])
if __name__ == '__main__':
    zip_path=root/'AnalystAI-PowerBI.zip'
    if '--check' in sys.argv:
        with zipfile.ZipFile(root/'AnalystAI.pbix') as saved:
            assert saved.testzip() is None
            assert saved.getinfo('DataModel').file_size > 0
            expected = {p[len(report):] for p in files if p.endswith('/visual.json')}
            actual = {p[len('Report/'):] for p in saved.namelist() if p.endswith('/visual.json')}
            assert expected == actual
            for path in expected:
                visual_data = json.loads(saved.read('Report/'+path))['visual']
                assert visual_data['visualType'] == json.loads(files[report+path])['visual']['visualType']
                if '/detailtable/' in path:
                    assert len(visual_data['query']['queryState']['Values']['projections']) == 7
        with zipfile.ZipFile(zip_path) as z:
            assert set(z.namelist())==set(files)
            for path,content in files.items():
                assert z.read(path)==content,path
    else:
        with zipfile.ZipFile(zip_path,'w') as z:
            for path,content in files.items():
                target=root/'report'/path
                target.parent.mkdir(parents=True,exist_ok=True)
                target.write_bytes(content)
                z.writestr(zipfile.ZipInfo(path),content,compress_type=zipfile.ZIP_DEFLATED)
    print(len(files),'Power BI project files and',len(rows),'sales records')
