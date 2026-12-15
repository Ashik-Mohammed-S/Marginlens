const el=id=>document.getElementById(id);
const fmt=x=>x.toLocaleString('en-US');
const signed=x=>(x>0?'+':'')+fmt(x);
let active=snapshot, origin=Date.UTC(2010,11,6);
const day=(week,offset=0)=>new Date(origin+week*WEEK+offset*86400000).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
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
  const count=active[0].units.length, a=analyse(active,n,key);
  const t=(id,value)=>{el(id).textContent=value};
  t('dates',range(count-n,n));
  t('total',fmt(a.now)+' units');
  t('comparison',signed(a.delta)+' units '+(a.pct===null?'':'('+signed(Number(a.pct.toFixed(1)))+'%)')+' vs '+fmt(a.prior)+' previously');
  t('before',range(count-2*n,n));t('after',range(count-n,n));
  el('bars').replaceChildren();
  const max=Math.max(1,...a.weeks);
  const weekly=a.weeks.map((v,i)=>{
    const label=day(count-2*n+i);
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
    rows.length+' of '+active.length+' products '+(key==='gains'?'gained':'lost')+' units versus the previous '+n+' weeks. Ranked by absolute change.':
    'Top '+Math.min(rows.length,5)+' by volume sold '+fmt(sum(rows.slice(0,5).map(x=>x[1])))+' units in the selected period.');
  el('list').replaceChildren();
  for(const [label,value] of rows.slice(0,5)){
    const item=add(el('list'),'div','','item'),line=add(item,'div','','line');
    add(line,'span',label);add(line,'b',change?signed(value):fmt(value));
    add(add(item,'div','','track'),'div','',value<0?'down':'').style.width=(100*Math.abs(value)/Math.max(1,Math.abs(first[1])))+'%';
  }
  t('method',(active===snapshot?'Selected by basket frequency in the first 36 weeks. ':'All SKUs from your file. ')+'Change = current units minus previous units. Percentage change uses previous units as the denominator. The chart shows weekly totals for the selected data.');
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

const demoLabel=el('source').textContent;
function activate(items,start,label){
  validate(items);
  active=items;origin=start;
  el('source').textContent=label;
  el('reset').hidden=items===snapshot;
  const count=items[0].units.length;
  for(const option of el('period').options)option.disabled=Number(option.value)*2>count;
  if(Number(el('period').value)*2>count)el('period').value='4';
  el('issue').textContent='';
  el('q').value=prompts.gains;
  render();
}
el('pick').onclick=()=>el('file').click();
el('reset').onclick=()=>activate(snapshot,Date.UTC(2010,11,6),demoLabel);
async function importFile(file){
  el('pick').disabled=el('reset').disabled=true;
  el('issue').textContent='Checking file…';
  try{
    const {items,start}=await readSales(file);
    const count=items[0].units.length;
    activate(items,start,file.name+' · '+items.length+' SKUs · '+count+' weeks · '+rangeFrom(start,count));
  }catch(error){
    el('issue').textContent='Import failed. '+error.message+' Previous data retained.';
  }finally{
    el('file').value='';
    el('pick').disabled=el('reset').disabled=false;
  }
}
function rangeFrom(start,count){
  const date=t=>new Date(t).toISOString().slice(0,10);
  return date(start)+' to '+date(start+count*WEEK-86400000);
}
el('file').onchange=()=>{if(el('file').files.length)return importFile(el('file').files[0])};
const sampleRows=['Week,SKU,Product,Units'];
for(let w=0;w<8;w++){
  const date=new Date(Date.UTC(2025,0,6)+w*WEEK).toISOString().slice(0,10);
  sampleRows.push(date+',A1,Notebook,'+(10+w),date+',B2,Pen,'+(15-w));
}
el('sample').href=URL.createObjectURL(new Blob([sampleRows.join('\r\n')],{type:'text/csv'}));
