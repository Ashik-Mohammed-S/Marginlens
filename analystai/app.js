const el=id=>document.getElementById(id);
const fmt=x=>x.toLocaleString('en-US');
const signed=x=>(x>0?'+':'')+fmt(x);
const day=(week,offset=0)=>new Date(Date.UTC(2010,11,6+week*7+offset)).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
const range=(start,n)=>day(start)+' – '+day(start+n-1,6);
const prompts={volume:'How many units sold?',leaders:'Top products by units',gains:'What drove growth?',losses:'Which products declined?',peak:'Best week?'};
function add(parent,tag,text='',cls=''){
  const node=document.createElement(tag);
  node.textContent=text; if(cls) node.className=cls; parent.append(node); return node;
}
for (const [key,question] of Object.entries(prompts)) {
  const btn=add(el('chips'),'button',question);
  btn.dataset.key=key;
  btn.onclick=()=>{el('q').value=question;render()};
}
function render(){
  const key=intent(el('q').value), n=Number(el('period').value);
  for(const b of el('chips').children) b.setAttribute('aria-pressed',String(b.dataset.key===key));
  el('answer').hidden=!key;
  el('error').textContent=key?'':'I can compare units, rank products or find a peak week. Try a suggestion above and choose the time window separately.';
  if(!key)return;
  const a=analyse(snapshot,n,key);
  const t=(id,value)=>{el(id).textContent=value};
  t('dates',range(52-n,n)+' 2011');
  t('total',fmt(a.now)+' units');
  t('comparison',signed(a.delta)+' units '+(a.pct===null?'':'('+signed(Number(a.pct.toFixed(1)))+'%)')+' vs '+fmt(a.prior)+' previously');
  t('before',range(52-2*n,n));t('after',range(52-n,n));
  el('bars').replaceChildren();
  const max=Math.max(1,...a.weeks);
  const weekly=a.weeks.map((v,i)=>{
    const label=day(52-2*n+i);
    const bar=add(el('bars'),'i','',i<n?'':'new');
    bar.style.height=(100*v/max)+'%';bar.title=label+' · '+fmt(v)+' units';
    return [label,v];
  });
  const change=key==='gains'||key==='losses';
  const peak=key==='peak';
  const rows=peak?weekly.slice(n).sort((x,y)=>y[1]-x[1]):a.ranked.map(r=>[r.name,change?r.delta:r.now]);
  t('intent',({peak:'Weekly peak',volume:'Unit sales',leaders:'Top sellers',gains:'Largest unit gains',losses:'Largest unit declines'})[key]);
  const first=rows[0];
  t('headline',peak?'Peak of '+fmt(a.highest)+' units':key==='volume'?'Sales '+(a.delta>0?'rose':a.delta<0?'fell':'held steady'):first?first[0]:'No matching products');
  t('detail',peak?'Week starting '+a.peaks.map(i=>day(i)).join(', ')+'. Ranked by weekly units.':change?
    rows.length+' of 20 products '+(key==='gains'?'gained':'lost')+' units versus the previous '+n+' weeks. Ranked by absolute change.':
    'The five leading products sold '+fmt(sum(rows.slice(0,5).map(x=>x[1])))+' units in the selected period.');
  el('list').replaceChildren();
  for(const [label,value] of rows.slice(0,5)){
    const item=add(el('list'),'div','','item'),line=add(item,'div','','line');
    add(line,'span',label);add(line,'b',change?signed(value):fmt(value));
    add(add(item,'div','','track'),'div','',value<0?'down':'').style.width=(100*Math.abs(value)/Math.max(1,Math.abs(first[1])))+'%';
  }
  t('method','Selected by basket frequency in the first 36 weeks. Change = current units minus previous units. Percentage change uses previous units as the denominator. The chart shows weekly totals for these 20 products only.');
  el('evidence').replaceChildren();
  function table(labels,values){
    const tab=add(el('evidence'),'table'),head=add(tab,'tr');
    labels.forEach(s=>add(head,'th',s));
    for(const row of values){
      const tr=add(tab,'tr');row.forEach(x=>add(tr,'td',typeof x==='number'?fmt(x):x));
    }
  }
  table(['Product / SKU','Previous','Current','Change'],a.rows.map(r=>[r.name+' · '+r.sku,r.prior,r.now,r.delta]));
  table(['Week starting','Units'],weekly);
}
el('ask').onsubmit=e=>{e.preventDefault();render()};
el('period').onchange=render;
render();
