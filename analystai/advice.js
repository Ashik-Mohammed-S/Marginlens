'use strict';
function priorities(items,fit){
  if(!fit)return [];
  return items.map(({name,sku,units},i)=>{
    const base=units.slice(-4).reduce((s,v)=>s+v,0)/4;
    const predicted=fit.next[i].values[4];
    const gap=predicted-base;
    const actual=fit.history.reduce((s,w)=>s+w[i].actual,0);
    const error=actual?fit.history.reduce((s,w)=>s+Math.abs(w[i].actual-w[i].values[4]),0)/actual:null;
    const action=error===null||error>.30?'Check missing sales, promotions and unusual orders before changing stock.':
      gap>0?'Compare stock on hand and incoming deliveries with expected demand.':
      'Check for stockouts and expiring promotions before reducing replenishment.';
    return {name,sku,predicted,base,error,gap,action};
  }).filter(r=>Math.round(r.predicted)!==Math.round(r.base))
    .sort((a,b)=>Math.abs(b.gap)-Math.abs(a.gap)).slice(0,3);
}
function drawPriorities(box,items,fit){
  const rows=priorities(items,fit);
  if(!rows.length)return;
  const card=add(box,'article','','notes');
  add(card,'h2','Next week · Stock review');
  add(card,'small','Largest gaps between the ridge model and the four-week average. This exploratory model may differ from the headline forecast. Check the data first when weighted error exceeds 30% or is unavailable.');
  for(const r of rows){
    const line=add(card,'p','','priority');
    add(line,'strong',r.name+' · '+r.sku);
    add(line,'span',' — '+quantity(r.predicted)+' units predicted vs '+quantity(r.base)+' recent average. '+r.action);
    add(line,'br');
    add(line,'small',fit.span+'-week weighted absolute error · '+(r.error===null?'Unavailable':percent(r.error)));
  }
}
if(typeof module!=='undefined')module.exports={priorities};
