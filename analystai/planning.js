const panels=[...el('sections').children].slice(1).concat(el('sections').firstElementChild), choice=el('productChoice'), insights=el('insights');
let tab=0, fit=null, model=0;
const percent=v=>v===null?'N/A':(100*v).toFixed(1)+'%';
const quantity=v=>fmt(Math.round(v));
function openPanel(index){
  tab=index;
  panels.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(index===i)));
  el('sectionTitle').textContent=['Ask about unit sales','Forecast next week','Products bought together','Executive overview'][index];
  el('sales').hidden=index!==0;
  el('period').hidden=index===1||index===2;
  el('overview').hidden=el('saveReport').hidden=el('actions').hidden=index!==3;
  el('plannerTools').hidden=index!==1;
  el('reply').textContent=el('forecastText').value='';
  if(index===3)drawOverview();
  el('forecastText').placeholder='Forecast next week for SKU '+active[0].sku;
  el('planning').hidden=index===0||index===3;
  el('forecastLink').hidden=index!==1||active!==snapshot;
  choice.replaceChildren();insights.replaceChildren();
  const allowed=index===1?active[0].units.length>=28:index===2&&active===snapshot;
  choice.hidden=choice.labels[0].hidden=!allowed;
  if(!index||index===3)return;
  if(!allowed){
    add(insights,'p',index===1?'Forecasting needs at least 28 complete weeks. Import a longer history or restore the demo.':'Weekly sales do not identify shared baskets. Restore the demo to explore historical product pairs.');
    return;
  }
  if(index===1){
    fit??=demand(active);model=fit.best;
    add(choice,'option','All products').value='-1';
  }
  active.forEach((p,i)=>add(choice,'option',p.name+' · '+p.sku).value=String(i));
  drawInsights();
}
function drawInsights(){
  const index=Number(choice.value);
  insights.replaceChildren();
  if(tab===2){
    const item=baskets[index];
    add(insights,'p','Ranked by basket similarity in the first 44 weeks. A higher lift means the pair appeared together more often than expected from their separate frequencies.','muted');
    for(const [sku,count,rate,lift,name] of item.links){
      const card=add(insights,'article');
      add(card,'div','SKU '+sku,'tag');add(card,'h2',name);
      add(card,'p',fmt(count)+' shared baskets · '+rate.toFixed(1)+'% of baskets containing the selected product · '+lift.toFixed(2)+'× lift');
    }
    add(insights,'p',item.tests?'Across '+fmt(item.tests)+' eligible baskets in the last eight weeks, at least one suggestion appeared in '+percent(item.hits/item.tests)+' of baskets. The three most popular alternatives scored '+percent(item.popular/item.tests)+'.':'No eligible test baskets for this product.');
    add(insights,'small','Only baskets with at least one other product count. Co-purchase does not establish incremental sales.');
    return;
  }
  const n=active[0].units.length;
  const scope=week=>index<0?week:[week[index]];
  const total=(week,m)=>scope(week).reduce((sum,r)=>sum+(m===-1?r.actual:r.values[m]),0);
  const actual=fit.history.reduce((s,w)=>s+total(w,-1),0);
  const error=m=>actual?fit.history.reduce((s,w)=>s+scope(w).reduce((a,r)=>a+Math.abs(r.values[m]-r.actual),0),0)/actual:null;
  const grid=add(insights,'div','','grid'),hero=add(grid,'article','','hero');
  add(hero,'div','Week of '+day(n),'tag');
  add(hero,'div',quantity(total(fit.next,model))+' units','big');
  add(hero,'p',fit.labels[model]+(model===fit.best?' · Validation winner across all products':' · Alternative scenario'));
  const rate=error(model);
  add(hero,'small',rate===null?'No sales in the evaluation period. Error percentage is undefined.':percent(rate)+' weighted absolute error'+(rate>.3?' · Review before use':''));
  const card=add(grid,'article');
  add(card,'h2','Compare forecast errors');
  add(card,'small','Last '+fit.span+' weeks · Lower is better');
  fit.labels.forEach((name,i)=>{
    const row=add(card,'div','','score'),v=error(i);
    add(row,'span',name);const track=add(row,'i');
    add(track,'b').style.width=Math.min(100,(v||0)*100)+'%';
    add(row,'span',percent(v));
  });
  const controls=add(insights,'div','','choices');
  fit.labels.forEach((name,i)=>{
    const button=add(controls,'button',name);
    button.setAttribute('aria-pressed',String(i===model));
    button.onclick=()=>{model=i;el('reply').textContent='';drawInsights();insights.querySelector('[aria-pressed=true]').focus()};
  });
  const evidence=add(insights,'article');
  add(evidence,'h2','Forecast vs actual');
  const table=add(add(evidence,'div','','scroll'),'table');
  const head=add(add(table,'thead'),'tr');
  for(const name of ['Week starting','Forecast','Actual','Forecast − actual'])add(head,'th',name);
  const body=add(table,'tbody');
  fit.history.forEach((week,i)=>{
    const tr=add(body,'tr'),p=total(week,model),a=total(week,-1);
    for(const value of [day(n-fit.span+i),quantity(p),fmt(a),signed(Math.round(p)-a)])add(tr,'td',value);
  });
  add(evidence,'small','Each forecast uses only earlier weeks. Model selection uses the preceding '+fit.span+' weeks across all products. Error sums absolute product-level misses and divides by actual units. Values are rounded for display.');
  add(insights,'p','Log ridge regression learns from prior sales across products. These historical comparisons are exploratory. The selected period in Sales analysis does not change this forecast.','muted');
}
panels.forEach((btn,i)=>btn.onclick=()=>openPanel(i));
choice.onchange=()=>{el('reply').textContent='';drawInsights()};
