const items=require('../data.json'),prices=require('../pence.json');
const fit=require('../predict.js').demand(items);
const sum=a=>a.slice(-13).reduce((s,x)=>s+x,0);
if(fit.best!==3)throw Error('Review model selection before refreshing scenario');
module.exports=items.map(({sku,name,units},i)=>{
  const forecast=fit.next[i].values[fit.best],price=Math.round(sum(prices[sku])/sum(units));
  return {sku,name,forecast,price,stock:Math.round(forecast/2),inbound:0,cost:Math.round(price*0.65)};
});
