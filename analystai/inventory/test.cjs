const test=require('node:test'),assert=require('node:assert/strict');
const {allocate,plan}=require('./engine.cjs'),data=require('./sample.cjs');
test('exact optimum agrees with exhaustive search on small cases',()=>{
  for(let seed=1;seed<=40;seed++){
    const a=[1,2,3,4].map(i=>({profit:1+seed*i%11,cost:1+(seed+i*3)%8,limit:(seed+i)%5}));
    const solve=(i,b)=>{
      if(i===a.length)return 0;
      const {cost,profit,limit}=a[i];
      return Math.max(...Array.from({length:1+Math.min(limit,Math.floor(b/cost))},(_,n)=>n*profit+solve(i+1,b-n*cost)));
    };
    for(let b=0;b<33;b++){
      const n=allocate(a,b);
      assert(n.every((v,i)=>v>=0&&v<=a[i].limit));
      assert(n.reduce((s,v,i)=>s+v*a[i].cost,0)<=b);
      assert.equal(n.reduce((s,v,i)=>s+v*a[i].profit,0),solve(0,b));
    }
  }
});
test('scenario reconciles and does not reorder for downside',()=>{
  const p={...data[0],stock:4,inbound:1,cost:50,price:100,forecast:10};
  const {totals:t}=plan([p],200,100);
  assert.deepEqual(t,{demand:10,gap:5,buy:4,spend:200,sales:400,gain:200,unfilled:1,downside:150,tied:50});
  assert.equal(plan([{...p,cost:110}],1000,100).totals.buy,0);
  assert.equal(plan([{...p,inbound:9}],1000,100).totals.buy,0);
  for(const cost of [0,NaN,1.2,-1])assert.throws(()=>plan([{...p,cost}],1000,100));
  assert.throws(()=>plan(data,1000001,100));
});
test('historical scenarios respect demand and budget',()=>{
  for(const scale of [80,100,120]){
    let prior=0;
    for(const budget of [0,150000,300000,600000,1000000]){
      const {totals:t,rows}=plan(data,budget,scale);
      assert(t.spend<=budget&&t.gain>=prior&&t.downside<=t.gain);
      assert.equal(t.gain,t.sales-t.spend);
      assert.equal(t.buy+t.unfilled,t.gap);
      assert(rows.every(r=>r.buy<=r.gap));
      prior=t.gain;
    }
  }
});
