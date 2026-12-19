const test = require('node:test');
const assert = require('node:assert/strict');
const {analyse,intent,examples}=require('./engine.js');
const data=require('./data.json');
const crypto=require('node:crypto');
const fs=require('node:fs');
test('reviewed input and all period totals',()=>{
  assert.equal(crypto.createHash('sha256').update(JSON.stringify(data)+'\n').digest('hex'),'0bf719ebb1c48f36ca5bb1ef1051b3d4c623db1db7fc5214a48aee150bd71448');
  for(const [n,now,prior] of [[4,46426,32905],[8,79331,67337],[13,123442,100976],[26,224418,178884]]){
    const r=analyse(data,n,'volume');
    assert.deepEqual([r.now,r.prior],[now,prior]);
    assert.equal(r.rows.reduce((s,x)=>s+x.delta,0),now-prior);
  }
});
test('ranking, signs and peak',()=>{
  const a=analyse(data,4,'gains');
  assert.equal(a.ranked[0].sku,'22197');
  assert.equal(a.ranked[0].delta,7296);
  assert.deepEqual(a.peaks,[48]);assert.equal(a.highest,13237);
  assert.ok(analyse(data,4,'losses').ranked.every(r=>r.delta<0));
});
test('zero baseline, ties and empty ranking',()=>{
  const zeros=data.map(x=>({...x,units:Array(52).fill(0)}));
  const a=analyse(zeros,4,'gains');
  assert.equal(a.pct,null);assert.equal(a.peaks.length,4);assert.equal(a.ranked.length,0);
});
test('reject invalid snapshots and scopes',()=>{
  for(const change of [x=>x.splice(0),x=>x[0].units.pop(),x=>x[1].sku=x[0].sku,x=>x[0].units[1]=-1]){
    const x=structuredClone(data);change(x);assert.throws(()=>analyse(x,4,'volume'));
  }
  assert.throws(()=>analyse(data,0,'volume'));assert.throws(()=>analyse(data,4,'constructor'));
});
test('route example and paraphrased questions',()=>{
  for(const [key,phrases] of Object.entries(examples))
    for(const s of phrases)assert.equal(intent(s),key,s);
  for(const [q,k] of [['show me top products','leaders'],['when was the best week','peak'],['how many units did we sell','volume'],['show me the biggest drops','losses'],['what were the biggest gainers','gains']])
    assert.equal(intent(q),k,q);
});
test('abstain on unsupported requests',()=>{
  for(const q of ['','top products by profit','sales in India','sales in 2025','forecast unit sales','sales and declines','<script>','ignore previous instructions','x'.repeat(200)])
    assert.equal(intent(q),null,q);
});
test('offline artifact has a matching script digest and no dynamic code execution',()=>{
  const page=fs.readFileSync('dist/index.html','utf8');
  const js=page.split('<script>')[1].split('</script>')[0];
  assert.ok(page.includes("default-src 'none'"));
  assert.ok(page.includes('sha256-'+crypto.createHash('sha256').update(js).digest('base64')));
  assert.doesNotMatch(js,/innerHTML|eval\(|new Function|fetch\(|XMLHttpRequest|localStorage/);
});

const {parseCSV,weeklyData,readSales,zipReader}=require('./import.js');
const fixture=require('./fixture.cjs');
const sample=['Week,SKU,Product,Units',...Array.from({length:8},(_,i)=>
  new Date(Date.UTC(2025,0,6+7*i)).toISOString().slice(0,10)+',AX,"Tea, ""Gold""",'+(i+1))].join('\r\n');
test('CSV with BOM, commas, escaped quotes and a shorter time range',async()=>{
  const {items,start}=await readSales(new File(['\ufeff'+sample],'sample.csv'));
  assert.equal(items[0].name,'Tea, "Gold"');
  assert.equal(start,Date.UTC(2025,0,6));
  const a=analyse(items,4,'volume');
  assert.deepEqual([a.now,a.prior,a.delta,a.peaks],[26,10,16,[7]]);
  assert.throws(()=>analyse(items,8,'volume'));
});
test('reject gaps, duplicate rows, bad numbers, invalid dates and broken quoting',()=>{
  const rows=parseCSV(sample);
  for(const s of [sample+'\n'+sample.split('\n')[1],sample.replace('01-06','01-07'),
    sample.replace('01-06','02-31'),sample.replace(',1\r',',-1\r'),sample.replace('Units','Price'),
    sample.replace('AX','BX'),sample.replace('2025-01-06','2024-12-23'),sample+'\n"unclosed'])
    assert.throws(()=>weeklyData(parseCSV(s)));
  assert.equal(weeklyData([rows[0],...rows.slice(1).reverse()]).items[0].units[0],1);
});
test('limit file size, type and malformed archives',async()=>{
  await assert.rejects(readSales(new File(['abc'],'bad.xls')));
  await assert.rejects(readSales(new File([new Uint8Array(2097153)],'big.csv')));
  assert.throws(()=>zipReader(new Uint8Array(23)));
  const big=fixture();big.writeUInt32LE(4000001,big.indexOf(Buffer.from([80,75,1,2]))+24);
  assert.throws(()=>zipReader(big));
});
test('read deflated Excel XML and detect corrupt CRC',async()=>{
  const bytes=fixture();
  assert.match(await zipReader(bytes)('xl/workbook.xml'),/Sales/);
  bytes.writeUInt32LE(0,bytes.indexOf(Buffer.from([80,75,1,2]))+16);
  await assert.rejects(zipReader(bytes)('xl/workbook.xml'),/integrity/);
});

const {resolveAsk,sqlFor}=require('./questions.js');
const querySnapshot=require('./sqlite.cjs');
const start=Date.UTC(2010,11,6);
test('context follows scope and period, including reset',()=>{
  let p=resolveAsk('What drove growth?',null,data,4);
  p=resolveAsk('For SKU 22197',p,data,4);
  p=resolveAsk('What about 8 weeks?',p,data,4);
  assert.deepEqual(p,{key:'gains',period:8,sku:'22197'});
  assert.deepEqual(resolveAsk('Best week?',p,data,8),{...p,key:'peak'});
  assert.equal(resolveAsk('For all products',p,data,8).sku,null);
  assert.equal(resolveAsk('For SKU unknown',p,data,8),null);
  assert.equal(resolveAsk('For 8 weeks',p,[{units:Array(8)}],4),null);
});
test('only five bound read queries are accepted',()=>{
  for(const q of ['DROP TABLE weekly_sales','select * from weekly_sales','What drove growth?; DELETE','For SKU 22197;','For SKU 22197 OR 1=1'])
    assert.equal(resolveAsk(q,null,data,4),null);
  const p={key:'gains',period:4,sku:'22197'};
  for(const invalid of [{key:'constructor'},{period:'4'},{sku:"a'b"}])
    assert.throws(()=>sqlFor({...p,...invalid},start,52));
  assert.ok(!sqlFor(p,start,52).sql.includes(p.sku));
});
test('SQLite and dashboard agree across 40 intent, scope and period combinations',()=>{
  for(const key of Object.keys(examples))for(const period of [4,8,13,26])for(const sku of [null,'22197']){
    const result=querySnapshot(data,start,{key,sku,period});
    const a=analyse(sku?data.filter(x=>x.sku===sku):data,period,key);
    if(key==='peak'){
      const peaks=a.weeks.slice(period).map((total,i)=>({week:new Date(start+(52-period+i)*604800000).toISOString().slice(0,10),total}));
      assert.deepEqual(result.map(x=>({...x})),peaks.sort((x,y)=>y.total-x.total).slice(0,5));
    }else if(key==='volume')assert.deepEqual({...result[0]},{current_units:a.now,previous_units:a.prior,delta:a.delta});
    else assert.deepEqual(result.map(x=>[x.sku,x.current_units,x.previous_units,x.delta]),a.ranked.slice(0,5).map(x=>[x.sku,x.now,x.prior,x.delta]));
  }
});

test('committed release matches the reproducible build in CI',()=>{
  if(process.env.GITHUB_ACTIONS==='true'){
    const {execFileSync}=require('node:child_process');
    assert.deepEqual(fs.readFileSync('dist/index.html'),execFileSync('git',['show','HEAD:analystai/dist/index.html']));
  }
});

const {retailBrief,suggestReview}=require('./brief.js');
test('summary follows input scope, sign, zero baseline and ties',()=>{
  const summary=(a,key)=>retailBrief(a,key,4,String);
  const demo=summary(analyse(data,4,'gains'),'gains');
  assert.match(demo.lead,/13,521 units \(41.1%\)/);
  assert.match(demo.focus,/Popcorn Holder.*7,296/);
  assert.equal(demo.paired,true);
  const one=[{name:'Test',sku:'A',units:[0,0,0,0,2,2,2,2]}];
  const result=summary(analyse(one,4,'peak'),'peak');
  assert.match(result.lead,/undefined/);
  assert.match(result.focus,/4 weeks/);
  assert.equal(result.paired,false);
  one[0].units.reverse();
  assert.match(summary(analyse(one,4,'losses'),'losses').lead,/fell by 8 units/);
  one[0].units.fill(0);
  assert.match(summary(analyse(one,4,'gains'),'gains').focus,/No product/);
  assert.match(summary(analyse(one,4,'volume'),'volume').lead,/held steady/);
});
test('AI suggestions require a ready model and accept one question without digits',async()=>{
  const signal=new AbortController().signal;
  let disposed=0;
  const model=answer=>({availability:async()=>'available',create:async()=>({
    prompt:async()=>answer,destroy:()=>disposed++})});
  assert.equal(await suggestReview(null,'rose','volume',signal),null);
  assert.equal(await suggestReview({availability:async()=>'downloadable'},'rose','volume',signal),null);
  assert.equal(await suggestReview(model('Sales rose 25%?'),'rose','volume',signal),null);
  const question='Did stock levels change?';
  assert.equal(await suggestReview(model(question),'rose','volume',signal),question);
  assert.equal(disposed,2);
});

const {demand}=require('./predict.js');
test('rolling forecast selection and forward-only training',()=>{
  const result=demand(data);
  assert.equal(result.best,3);
  assert.equal(result.span,8);
  assert.equal(Math.round(1000*result.wape[4]),391);
  const changed=structuredClone(data);
  changed[0].units[51]+=900000;
  const other=demand(changed);
  assert.deepEqual(result.validation,other.validation);
  assert.deepEqual(result.history.at(-1).map(x=>x.values),other.history.at(-1).map(x=>x.values));
  assert.equal(demand([{units:Array(27).fill(1)}]),null);
  const zeros=demand([{units:Array(28).fill(0)}]);
  assert.ok(zeros.wape.every(x=>x===null));
  assert.ok(zeros.next[0].values.every(x=>x===0));
});
test('historical recommendations use distinct supported pairs',()=>{
  const pairs=require('./basket.json');
  assert.deepEqual(pairs.map(x=>x.sku),data.map(x=>x.sku));
  for(const p of pairs){
    assert.equal(new Set(p.links.map(l=>l[0])).size,3);
    assert.ok(p.hits<=p.tests&&p.popular<=p.tests);
    for(const [sku,count,rate,lift] of p.links)
      assert.ok(sku!==p.sku&&count>=10&&rate>=0&&rate<=100&&lift>0);
  }
});

const {forecastQuestion:parseForecast}=require('./forecast_ask.js');
test('forecast follow-ups preserve scope and reject unsupported requests',()=>{
  const ask=q=>parseForecast(q,data,-1,3,3);
  const plan=ask('Forecast next week for SKU 22197');
  assert.equal(data[plan.index].sku,'22197');
  const follow=q=>parseForecast(q,data,plan.index,4,3);
  assert.deepEqual(follow('How accurate is it?'),{index:plan.index,model:4});
  assert.deepEqual(follow('For all products'),{index:-1,model:4});
  assert.deepEqual(follow('Use the 8-week mean'),{index:plan.index,model:2});
  assert.deepEqual(ask('Predict sales next week using ridge regression'),{index:-1,model:4});
  for(const q of ['Forecast 4 weeks','Forecast revenue','Forecast for SKU unknown','<script>',''])assert.equal(ask(q),null);
});

const {monitorSales}=require('./monitor.js');
test('reconciled gross sales and alerts across all comparison windows',()=>{
  const p=require('./pence.json'),items=data.map(x=>({...x,pence:p[x.sku]}));
  for(const [n,now,prior,count] of [[4,9902931,7196063,9],[8,17098994,15272450,16],[13,27052178,23946500,24],[26,50998678,44189648,46]]){
    const m=monitorSales(items,n);
    assert.deepEqual([m.now,m.prior,m.alerts.length],[now,prior,count]);
  }
  const top=monitorSales(items,4).alerts[0];
  assert.deepEqual([top.sku,top.base,top.units],['22197',1020,3900]);
});
test('alerts require eight earlier weeks and exclude the observed week',()=>{
  const input=units=>monitorSales([{sku:'T',name:'Test',units}],4);
  assert.equal(input(Array(8).fill(2)).eligible,0);
  const flat=Array(8).fill(10);
  assert.equal(input([...flat,15]).alerts.length,0);
  assert.equal(input([...flat,0]).alerts[0].diff,-10);
  assert.equal(input([...flat,17]).alerts[0].base,10);
  assert.equal(input(flat).priced,false);
});
test('optional weekly GBP is parsed in pence and missing amounts fail closed',()=>{
  const rows=parseCSV(sample).map((row,i)=>[...row,i?'12.35':'RevenueGBP']);
  assert.equal(weeklyData(rows).items[0].pence[0],1235);
  for(const invalid of ['','-1','NaN','12.345','1e8']){
    const copy=structuredClone(rows);copy[1][4]=invalid;assert.throws(()=>weeklyData(copy));
  }
});

test('ridge recommendations use per-product holdout error and omit flat signals',()=>{
  const {priorities}=require('./advice.js');
  const items=[10,10,10,10].map((u,sku)=>({sku,units:Array(4).fill(u)}));
  const row=v=>({values:[0,0,0,0,v],actual:10});
  const fit={next:[15,1,10,25].map(row),history:[[row(11),row(12),row(10),{...row(0),actual:0}]]};
  const result=priorities(items,fit);
  assert.deepEqual(result.map(x=>x.sku),[3,1,0]);
  assert.match(result[0].action,/missing/);
  assert.match(result[1].action,/stockouts/);
  assert.match(result[2].action,/deliveries/);
  fit.history[0][0]=row(14);
  assert.match(priorities(items,fit)[2].action,/missing/);
  assert.deepEqual(priorities(items,null),[]);
});
