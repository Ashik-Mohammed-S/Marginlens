const el=id=>document.getElementById(id);
const money=p=>(p/100).toLocaleString('en-GB',{style:'currency',currency:'GBP'});
const fmt=v=>v.toLocaleString('en-GB');
const set=(id,value)=>el(id).textContent=value;
const keys=['stock','inbound','cost'];
let url;
function invalidate(message){
  if(url)URL.revokeObjectURL(url);
  url=null;el('csv').removeAttribute('href');
  el('summary').hidden=true;
  for(const cell of document.querySelectorAll('.result'))cell.textContent='—';
  set('issue',message);
}
function calculate(){
  const bad=document.querySelector('input:invalid');
  if(bad){invalidate('Check the highlighted value. Budget £0–£10,000, demand 50–150%, whole units and positive costs.');bad.reportValidity();return}
  const budget=Math.round(el('budget').valueAsNumber*100);
  const scale=el('scale').valueAsNumber;
  const products=sample.map((r,i)=>({...r,...Object.fromEntries(keys.map(k=>[k,el(k+i).valueAsNumber]))}));
  const {rows,totals:t}=plan(products,budget,scale);
  const pct=v=>(100*v/t.demand).toFixed(1)+'%';
  const covered=t.demand-t.gap;
  for(const k of ['spend','sales','gain'])set(k,money(t[k]));
  set('buy',fmt(t.buy));set('left',money(budget-t.spend)+' unspent');
  set('count',rows.filter(r=>r.buy).length+' products to replenish');
  set('change',pct(covered)+' → '+pct(covered+t.buy));
  el('base').style.width=pct(covered);el('added').style.width=pct(t.buy);
  set('covered',fmt(covered)+' units already covered');set('ordered','+'+fmt(t.buy)+' from purchases');set('gap',fmt(t.unfilled)+' units unmet');
  set('risk','If demand falls 20% after ordering, added gross profit would be '+money(t.downside)+' and '+money(t.tied)+' of the purchase cost remains in unsold stock.');
  const csv=['SKU,BudgetGBP,DemandPct,ForecastUnits,PriceGBP,OnHand,Incoming,CostGBP,OrderUnits,SpendGBP,AddedSalesGBP,AddedGrossProfitGBP,UnmetUnits,DownsideProfitGBP,UnsoldCostGBP,Decision'];
  const gbp=x=>(x/100).toFixed(2);
  rows.forEach((r,i)=>{
    for(const [k,v] of Object.entries({demand:fmt(r.demand),buy:fmt(r.buy),spend:money(r.spend),gain:money(r.gain),note:r.note}))set(k+i,v);
    csv.push([r.sku,gbp(budget),scale,r.demand,gbp(r.price),r.stock,r.inbound,gbp(r.cost),r.buy,gbp(r.spend),gbp(r.sales),gbp(r.gain),r.unfilled,gbp(r.downside),gbp(r.tied),r.note].join(','));
  });
  if(url)URL.revokeObjectURL(url);
  url=URL.createObjectURL(new Blob([csv.join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'}));
  el('csv').href=url;el('summary').hidden=false;set('issue','');
}
function reset(){
  el('budget').value=3000;el('scale').value=100;el('products').replaceChildren();
  sample.forEach((r,i)=>{
    const tr=el('products').insertRow(),name=tr.insertCell();
    const title=document.createElement('b');title.textContent=r.name;name.append(title,r.sku);
    function result(k){const cell=tr.insertCell();cell.id=k+i;cell.className='result'}
    result('demand');tr.insertCell().textContent=money(r.price);
    for(const k of keys){
      const input=document.createElement('input');input.type='number';input.id=k+i;
      input.setAttribute('aria-label',r.name+' '+k);input.required=true;
      input.min=k==='cost'?1:0;input.max=99999;input.step=1;input.value=r[k];tr.insertCell().append(input);
    }
    for(const k of ['buy','spend','gain','note'])result(k);
  });
  calculate();
}
document.addEventListener('input',()=>invalidate('Inputs changed. Recalculate to update the plan.'));
el('run').onclick=calculate;el('reset').onclick=reset;
reset();
