'use strict';
// Exact bounded knapsack. Each residue class keeps a sliding maximum of the
// previous row's value minus the profit on the corresponding number of units.
function allocate(items,cap){
  const need=items.reduce((s,r)=>s+r.limit*r.cost,0);
  if(cap>=need)return items.map(r=>r.limit);
  let prev=new Int32Array(cap+1),next=new Int32Array(cap+1);
  const trace=[],queue=new Int32Array(cap+1);
  for(const {limit,cost,profit} of items){
    if(!limit||cost>cap){trace.push(null);continue}
    const picked=new Uint16Array(cap+1);
    for(let j=0;j<cost;j++){
      let left=0,right=0;
      for(let b=j;b<=cap;b+=cost){
        while(left<right&&queue[left]<b-limit*cost)left++;
        while(left<right){
          const a=queue[right-1];
          if(prev[a]+((b-a)/cost)*profit>prev[b])break;
          right--;
        }
        queue[right++]=b;
        const from=queue[left];
        picked[b]=(b-from)/cost;
        next[b]=prev[from]+picked[b]*profit;
      }
    }
    trace.push(picked);
    [next,prev]=[prev,next];
  }
  const order=items.map(()=>0);
  for(let i=items.length-1;i>=0;i--){
    order[i]=trace[i]?.[cap]||0;
    cap-=order[i]*items[i].cost;
  }
  return order;
}
function plan(products,budget,scale){
  const integer=(v,max,min=0)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
  if(!integer(budget,1000000)||!integer(scale,150,50)||products.length>20)throw Error('Check budget and demand');
  const rows=products.map(p=>{
    if(!integer(p.stock,99999)||!integer(p.inbound,99999)||!integer(p.cost,99999,1)||
       !integer(p.price,2000,1)||!Number.isFinite(p.forecast)||p.forecast<0||p.forecast>10000)
      throw Error('Invalid units or cost for '+p.sku);
    const demand=Math.round(p.forecast*scale/100),available=p.stock+p.inbound;
    const gap=Math.max(0,demand-available),profit=p.price-p.cost;
    return {...p,demand,available,profit,limit:profit>0?gap:0,gap};
  });
  const order=allocate(rows,budget);
  rows.forEach((r,i)=>{
    const buy=order[i],spend=buy*r.cost,sales=buy*r.price;
    const low=Math.round(r.demand*0.8);
    const soldLow=Math.min(buy,Math.max(0,low-r.available));
    Object.assign(r,{buy,spend,sales,gain:sales-spend,unfilled:r.gap-buy,
      downside:soldLow*r.profit,tied:(buy-soldLow)*r.cost,
      note:!r.gap?'Covered':r.profit<=0?'Check cost':buy===r.gap?'Full order':buy?'Partial order':'Budget limit'});
  });
  const totals={};
  for(const key of ['demand','gap','buy','spend','sales','gain','unfilled','downside','tied'])
    totals[key]=rows.reduce((s,r)=>s+r[key],0);
  return {rows,totals};
}
if(typeof module!=='undefined')module.exports={plan,allocate};
