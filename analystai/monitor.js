'use strict';
function monitorSales(items,n){
  const end=items[0].units.length, first=end-n;
  const total=xs=>xs.reduce((s,x)=>s+x,0);
  const priced=items.every(x=>Array.isArray(x.pence)&&x.pence.length===end);
  const median=xs=>{
    const v=xs.slice().sort((a,b)=>a-b);
    return (v[3]+v[4])/2;
  };
  const alerts=[];
  const products=items.map(({sku,name,units,pence})=>{
    for(let i=Math.max(first,8);i<end;i++){
      const history=units.slice(i-8,i),base=median(history);
      const mad=median(history.map(v=>Math.abs(v-base)));
      const diff=units[i]-base;
      if(Math.abs(diff)>Math.max(5,base*.25,3.5*1.4826*mad))
        alerts.push({sku,name,i,base,diff,units:units[i],sales:priced?pence[i]:null});
    }
    if(!priced)return null;
    const now=total(pence.slice(first)),prior=total(pence.slice(first-n,first));
    return {sku,name,now,prior,delta:now-prior};
  });
  alerts.sort((a,b)=>Math.abs(b.diff)-Math.abs(a.diff)||b.i-a.i);
  const eligible=Math.min(n,Math.max(0,end-8))*items.length;
  if(!priced)return {alerts,eligible,priced};
  products.sort((a,b)=>b.now-a.now);
  const now=total(products.map(p=>p.now)),prior=total(products.map(p=>p.prior));
  const count=total(items.map(p=>total(p.units.slice(first))));
  return {alerts,eligible,priced,products,now,prior,avg:count?now/count:null,
          growth:prior?(now-prior)/prior:null};
}
if(typeof module!=='undefined')module.exports={monitorSales};

function drawMonitor(parent,n){
  const m=monitorSales(active,n), money=v=>v===null?'N/A':(v/100).toLocaleString('en-GB',{style:'currency',currency:'GBP'});
  const area=add(parent,'section','','performance');
  add(area,'h2','Business performance');
  const stats=add(area,'div','','kpis');
  function metric(label,value,note){
    const tile=add(stats,'article');
    add(tile,'div',label,'tag');add(tile,'div',value,'big');add(tile,'small',note);
  }
  if(m.priced){
    metric('Gross sales',money(m.now),money(m.prior)+' previously');
    metric('Sales growth',percent(m.growth),money(m.now-m.prior)+' change');
    metric('Sales per unit',money(m.avg),'Weighted by units sold');
  }else{
    const empty=add(stats,'article','','noSales');
    add(empty,'h2','Sales value unavailable');
    add(empty,'small','Add a RevenueGBP column with total gross sales per product and week. Unit monitoring still works.');
  }
  metric('Unit alerts',m.eligible?fmt(m.alerts.length):'N/A',m.eligible?'Across '+fmt(m.eligible)+' product weeks':'Needs 9 weeks of history');
  const grid=add(area,'div','',m.priced?'grid':'');
  function reportTable(card,head,rows){
    const table=add(add(card,'div','','scroll'),'table'),tr=add(add(table,'thead'),'tr');
    head.forEach(x=>add(tr,'th',x));
    const body=add(table,'tbody');
    for(const row of rows){
      const line=add(body,'tr');
      row.forEach(x=>add(line,'td',x));
    }
  }
  if(m.priced){
    const card=add(grid,'article');
    add(card,'h2','Top products by gross sales');
    reportTable(card,['Product','Sales','Change'],m.products.slice(0,5).map(p=>[p.name,money(p.now),money(p.delta)]));
    add(card,'small',active===snapshot?'Positive merchandise lines only. Returns and cancellations are excluded.':'Gross weekly sales as supplied in the file.');
  }
  const card=add(grid,'article');
  add(card,'h2','Unusual weekly demand');
  if(m.alerts.length){
    reportTable(card,['Product','Week','Units','Usual'],m.alerts.slice(0,5).map(r=>[r.name,day(r.i).slice(0,-5),fmt(r.units),fmt(r.base)]));
    add(card,'small','Showing '+Math.min(m.alerts.length,5)+' of '+m.alerts.length+' alerts by absolute change from the prior eight-week median.');
    if(m.alerts.length>5){
      const more=add(card,'details');
      add(more,'summary','View all alerts');
      reportTable(more,['SKU','Week','Units','Usual'],m.alerts.map(r=>[r.sku,day(r.i),fmt(r.units),fmt(r.base)]));
    }
  }else add(card,'p',m.eligible?'No unusual demand detected in eligible weeks.':'Each check needs eight earlier weeks for that product.');
  add(area,'p','Alerts flag changes exceeding all three thresholds of 5 units, 25% of the median and 3.5 scaled median absolute deviations. Check stock levels and promotions before drawing conclusions.','muted');
}
