'use strict';
const fs=require('node:fs'),path=require('node:path');
const items=require('../data.json'),money=require('../pence.json');
const {monitorSales}=require('../monitor.js');
const {validate}=require('../engine.js');
validate(items);
const rows=items.flatMap(item=>{
  item.pence=money[item.sku];
  return item.units.map((units,i)=>[item.sku,i+1,units,item.pence[i]]);
});
if(rows.length!==1040||rows.some(([sku,w,u,p])=>!Number.isSafeInteger(p)||p<0||(!u&&p)))
  throw Error('Unreconciled weekly data');
const out=(name,s)=>fs.writeFileSync(path.join(__dirname,name),s);
fs.mkdirSync(path.join(__dirname,'seeds'),{recursive:true});
out('seeds/weekly_input.csv','sku,week_no,units,pence\n'+rows.map(r=>r.join(',')).join('\n')+'\n');
const windows=[4,8,13,26].map(n=>{
  const m=monitorSales(items,n);
  return [n,m.now,m.prior,m.alerts.length,items.reduce((s,p)=>s+p.units.slice(-n).reduce((a,b)=>a+b),0)];
});
out('expected.json',JSON.stringify(windows));
out('facts.json',JSON.stringify(rows));
