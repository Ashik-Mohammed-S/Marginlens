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
let lastPlan=null, briefURL, pendingSuggestion;
function render(){
  pendingSuggestion?.abort();pendingSuggestion=null;
  if(briefURL)URL.revokeObjectURL(briefURL);
  el('aiResult').textContent='';
  el('suggest').disabled=false;
  const plan=resolveAsk(el('q').value,lastPlan,active,Number(el('period').value));
  const key=plan?.key;
  for(const b of el('chips').children) b.setAttribute('aria-pressed',String(b.dataset.key===key));
  el('answer').hidden=!key;
  el('error').textContent=key?'':'I can compare units, rank products or find a peak week. Check the SKU and available weeks, or try a suggestion above.';
  if(!key)return;
  lastPlan=plan;
  const n=plan.period;
  el('period').value=String(n);
  const selected=plan.sku===null?active:active.filter(x=>x.sku===plan.sku);
  const count=selected[0].units.length, a=analyse(selected,n,key);
  const query=sqlFor(plan,origin,count);
  el('statement').textContent=query.sql;
  el('bindings').textContent=Object.entries(query.params).map(([k,v])=>k+' = '+v).join('   ·   ');
  el('context').textContent=(plan.sku===null?'All products':selected[0].name+' · SKU '+plan.sku)+' · '+n+' weeks';
  el('next').replaceChildren();
  const follow=(label,question)=>{
    const b=add(el('next'),'button',label);
    b.onclick=()=>{el('q').value=question;render()};
  };
  if(plan.sku!==null)follow('All products','For all products');
  else if(a.ranked.length && key!=='peak')follow('Explore SKU '+a.ranked[0].sku,'For SKU '+a.ranked[0].sku);
  const other=[8,13,26,4].find(x=>x!==n&&2*x<=count);
  if(other)follow('Compare '+other+' weeks','What about '+other+' weeks?');
  if(key!=='peak')follow('Find peak week','Best week?');
  const t=(id,value)=>{el(id).textContent=value};
  t('dates',range(count-n,n));
  t('total',fmt(a.now)+' units');
  t('comparison',signed(a.delta)+' units '+(a.pct===null?'':'('+signed(Number(a.pct.toFixed(1)))+'%)')+' vs '+fmt(a.prior)+' previously');
  t('before',range(count-2*n,n));t('after',range(count-n,n));
  const brief=retailBrief(a,key,n,day);
  t('lead',brief.lead);t('focus',brief.focus);
  const summary=['AnalystAI retail sales',el('source').textContent,el('context').textContent,
    prompts[key],range(count-n,n)+' compared with '+range(count-2*n,n),'',brief.lead,brief.focus].join('\n');
  briefURL=URL.createObjectURL(new Blob([summary],{type:'text/plain;charset=utf-8'}));
  el('exportBrief').href=briefURL;
  el('suggest').onclick=async()=>{
    const controller=new AbortController();
    pendingSuggestion=controller;
    el('suggest').disabled=true;
    t('aiResult','Checking the on-device model…');
    const timeout=setTimeout(()=>controller.abort(),15000);
    const unavailable='On-device AI is unavailable. Try comparing a different period or checking the peak week.';
    try{
      const q=await suggestReview(globalThis.LanguageModel,brief.move,key,controller.signal);
      if(!controller.signal.aborted)t('aiResult',q?'AI suggestion — '+q:unavailable);
    }catch{
      if(!controller.signal.aborted)t('aiResult',unavailable);
    }finally{
      clearTimeout(timeout);
      if(pendingSuggestion===controller){
        el('suggest').disabled=false;
        if(controller.signal.aborted)t('aiResult','Suggestion cancelled. Try again.');
      }
    }
  };
  const paired=el('view').value==='auto'?brief.paired:el('view').value==='paired';
  t('why',el('view').value==='auto'?brief.reason:paired?'Each pair shows the prior week first, then its current counterpart.':'Prior weeks appear first, followed by current weeks.');
  el('bars').classList.toggle('paired',paired);
  el('bars').replaceChildren();
  const max=Math.max(1,...a.weeks);
  const weekly=a.weeks.map((v,i)=>{
    const label=day(count-2*n+i);

    return [label,v];
  });
  const order=Array.from({length:2*n},(_,i)=>paired?Math.floor(i/2)+(i%2)*n:i);
  for(const i of order){
    const [label,v]=weekly[i];
    const bar=add(el('bars'),'i','',i<n?'':'new');
    bar.style.height=(100*v/max)+'%';bar.title=label+' · '+fmt(v)+' units';
  }
  const change=key==='gains'||key==='losses';
  const peak=key==='peak';
  const rows=peak?weekly.slice(n).sort((x,y)=>y[1]-x[1]):a.ranked.map(r=>[r.name,change?r.delta:r.now]);
  t('intent',({peak:'Weekly peak',volume:'Unit sales',leaders:'Top sellers',gains:'Largest unit gains',losses:'Largest unit declines'})[key]);
  const first=rows[0];
  t('headline',peak?'Peak of '+fmt(a.highest)+' units':key==='volume'?'Sales '+(a.delta>0?'rose':a.delta<0?'fell':'held steady'):first?first[0]:'No matching products');
  t('detail',peak?'Week starting '+a.peaks.map(i=>day(i)).join(', ')+'. Ranked by weekly units.':change?
    rows.length+' of '+selected.length+(selected.length===1?' product ':' products ')+(key==='gains'?'gained':'lost')+' units versus the previous '+n+' weeks. Ranked by absolute change.':
    'Top '+Math.min(rows.length,5)+' by volume sold '+fmt(sum(rows.slice(0,5).map(x=>x[1])))+' units in the selected period.');
  el('list').replaceChildren();
  for(const [label,value] of rows.slice(0,5)){
    const item=add(el('list'),'div','','item'),line=add(item,'div','','line');
    add(line,'span',label);add(line,'b',change?signed(value):fmt(value));
    add(add(item,'div','','track'),'div','',value<0?'down':'').style.width=(100*Math.abs(value)/Math.max(1,Math.abs(first[1])))+'%';
  }
  t('method',(plan.sku!==null?'Filtered to SKU '+plan.sku+'. ':active===snapshot?'Selected by basket frequency in the first 36 weeks. ':'All SKUs from your file. ')+'Change = current units minus previous units. Percentage change uses previous units as the denominator. The chart shows weekly totals for the selected data.');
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
el('ask').onsubmit=e=>{e.preventDefault();if(!routeForecast(el('q').value))render()};
el('view').onchange=()=>{if(lastPlan){el('q').value=prompts[lastPlan.key];render()}};
el('period').onchange=()=>{if(tab===3)drawOverview();el('q').value=prompts[lastPlan?.key||'gains'];render()};
render();

const demoLabel=el('source').textContent;
function activate(items,start,label){
  validate(items);
  active=items;origin=start;lastPlan=null;fit=null;
  el('source').textContent=label;
  el('reset').hidden=items===snapshot;
  const count=items[0].units.length;
  for(const option of el('period').options)option.disabled=Number(option.value)*2>count;
  if(Number(el('period').value)*2>count)el('period').value='4';
  el('issue').textContent='';
  el('q').value=prompts.gains;
  render();openPanel(tab);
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
