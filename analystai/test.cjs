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
  for(const change of [x=>x.pop(),x=>x[0].units.pop(),x=>x[1].sku=x[0].sku,x=>x[0].units[1]=-1]){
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
