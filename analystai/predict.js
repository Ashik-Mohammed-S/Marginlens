'use strict';
// One pooled ridge fit per forecast origin. Each row is a product-week.
function demand(items) {
  const n=items[0].units.length;
  if(n<28)return null;
  const avg=(v,t,w)=>v.slice(t-w,t).reduce((a,b)=>a+b,0)/w;
  const labels=['Last week','4-week mean','8-week mean','13-week mean','Log ridge regression'];
  const size=6;
  const gram=Array.from({length:size},(_,i)=>Array.from({length:size+1},(_,j)=>i===j&&i>0?10:0));
  function solve(){
    const a=gram.map(row=>row.slice());
    for(let i=0;i<size;i++){
      const d=a[i][i];
      for(let j=i;j<=size;j++)a[i][j]/=d;
      for(let k=0;k<size;k++)if(k!==i){
        const f=a[k][i];
        for(let j=i;j<=size;j++)a[k][j]-=f*a[i][j];
      }
    }
    return a.map(row=>row[size]);
  }
  const span=Math.min(8,Math.floor((n-20)/2));
  const rows=[];
  for(let t=13;t<=n;t++){
    const beta=t>=n-2*span?solve():null;
    const week=[];
    for(const {units:v} of items){
      const means=[1,4,8,13].map(w=>avg(v,t,w));
      const scale=Math.max(1,means[3]);
      const x=[1,...[...means.slice(0,3),v[t-2],v[t-3]].map(a=>Math.log1p(a/scale))];
      if(beta){
        const fit=beta.reduce((s,b,i)=>s+b*x[i],0);
        week.push({values:[...means,Math.min(1e8,Math.max(0,Math.expm1(fit)*scale))],actual:v[t]});
      }
      if(t<n)for(let i=0;i<size;i++){
        for(let j=0;j<size;j++)gram[i][j]+=x[i]*x[j];
        gram[i][size]+=x[i]*Math.log1p(v[t]/scale);
      }
    }
    if(beta)rows.push(week);
  }
  const errors=weeks=>labels.map((_,m)=>weeks.reduce((s,w)=>s+w.reduce((a,r)=>a+Math.abs(r.actual-r.values[m]),0),0));
  const validation=errors(rows.slice(0,span));
  const best=validation.indexOf(Math.min(...validation));
  const history=rows.slice(span,-1);
  const actual=history.flat().reduce((s,r)=>s+r.actual,0);
  return {labels,span,best,history,next:rows.at(-1),validation,
    wape:errors(history).map(x=>actual?x/actual:null)};
}
if(typeof module!=='undefined')module.exports={demand};
