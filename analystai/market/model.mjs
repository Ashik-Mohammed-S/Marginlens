import {month,validate} from './series.mjs';

const windows=[1,3,6,12];
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const estimate=(y,t,k)=>mean(y.slice(t-k,t));
const error=(y,t,k)=>Math.abs(y[t]-estimate(y,t,k));
function choose(y,t){
  // At origin t, all validation targets are strictly earlier than t.
  const scores=windows.map(k=>({k,mae:mean(Array.from({length:12},(_,i)=>error(y,t-12+i,k)))}));
  return scores.sort((a,b)=>a.mae-b.mae||a.k-b.k)[0].k;
}
export function analyse(rows){
  validate(rows);
  const y=rows.map(r=>r[1]),n=y.length;
  const history=rows.map(([date,actual],i)=>{
    if(i<24)return {date,actual};
    const k=choose(y,i),forecast=estimate(y,i,k);
    return {date,actual,k,forecast,abs:Math.abs(actual-forecast),baseline:error(y,i,1)};
  });
  const recent=history.slice(-12),mae=mean(recent.map(x=>x.abs));
  const baseline=mean(recent.map(x=>x.baseline)),k=choose(y,n);
  const previous=mean(history.slice(-24,-12).map(x=>x.abs));
  const alert=mae>baseline+1e-9||mae>previous*1.25+1e-9;
  return {history,recent,mae,baseline,previous,alert,k,next:month(n),forecast:estimate(y,n,k),
    growth:100*(y.at(-1)/y.at(-13)-1),last:month(n-1),value:y.at(-1)};
}
export function exportText(m){
  const f=x=>x===undefined?'':x.toFixed(4);
  return ['Month,ActualIndex,WindowMonths,ForecastIndex,AbsoluteError,LastValueError',
    ...m.history.map(r=>[r.date+'-01',r.actual,r.k,f(r.forecast),f(r.abs),f(r.baseline)].join(',')),
    [m.next+'-01','',m.k,f(m.forecast),'',''].join(',')].join('\r\n')+'\r\n';
}
