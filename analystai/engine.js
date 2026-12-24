'use strict';
const examples = {
  volume: ['how many units sold','total sales volume','compare unit sales','how did sales change','units sold','sales trend'],
  leaders: ['top products by units','best selling items','which products sold most','highest unit sales','rank products by volume','top sellers'],
  gains: ['which items gained most','biggest growth in units','what drove growth','largest increases','growth drivers','which products grew most','biggest gainers'],
  losses: ['which products declined','largest drops','biggest decrease in units','what fell most','which items fell most','declining products','biggest losers','largest declines'],
  peak: ['which week peaked','best week','when did sales peak','highest week','strongest week','peak weekly sales']
};
const words = s => [...new Set(s.toLowerCase().match(/[a-z]+/g) || [])];
const docs = Object.entries(examples).flatMap(([key, phrases]) =>
  phrases.map(phrase => ({key, tokens: words(phrase)})));
const vocab = new Set(docs.flatMap(d => d.tokens));
const weight = new Map([...vocab].map(w => [w,
  1 + Math.log((docs.length+1)/(1+docs.filter(d=>d.tokens.includes(w)).length))]));
const stop = new Set(words('show me please the for this these last in of by a an period window over are was were and to our us during current selected did is have has we from all'));
function intent(question) {
  if (typeof question !== 'string' || question.length > 180 || /[^a-z ?.,!'-]/i.test(question)) return null;
  const tokens = words(question.toLowerCase().replace(/\bsell\b/g,'sold'));
  if (tokens.includes('and')) return null;
  if (tokens.some(w => !vocab.has(w) && !stop.has(w))) return null;
  const q = tokens.filter(w=>vocab.has(w));
  if (!q.some(w=>/^(units?|sales|volume|sold|products|items|sellers|week|weekly|growth|declines|drops|decrease|increases|gainers|losers|gained|fell|declined|peak)$/.test(w))) return null;
  const norm = terms => Math.sqrt(terms.reduce((s,w)=>s+weight.get(w)**2,0));
  const scores = new Map();
  for (const {key,tokens:t} of docs) {
    const dot = q.filter(w=>t.includes(w)).reduce((s,w)=>s+weight.get(w)**2,0);
    scores.set(key, Math.max(scores.get(key)||0, dot/(norm(q)*norm(t))));
  }
  const [[best,score],[,runner]] = [...scores].sort((a,b)=>b[1]-a[1]);
  if (score < .5 || score-runner < .065) return null;
  if (q.includes('week') && best!=='peak') return null;
  return best;
}
function validate(data) {
  if (!Array.isArray(data) || !data.length || data.length>100 || new Set(data.map(x=>x.sku)).size!==data.length ||
    !data.every(x=>typeof x.sku==='string' && /^[a-zA-Z0-9_.-]{1,40}$/.test(x.sku) &&
      typeof x.name==='string' && x.name.trim() && Array.isArray(x.units) &&
      x.units.length===data[0].units.length && x.units.length>=8 && x.units.length<=52 && x.units.every(u=>Number.isSafeInteger(u)&&u>=0&&u<=1e8)))
    throw Error('Invalid retail snapshot');
}
const sum = xs=>xs.reduce((a,b)=>a+b,0);
function analyse(data,n,key) {
  validate(data);
  const count=data[0].units.length;
  if (2*n>count || ![4,8,13,26].includes(n) || !Object.hasOwn(examples,key)) throw Error('Invalid scope');
  const rows = data.map(({sku,name,units})=>{
    const now=sum(units.slice(-n)), prior=sum(units.slice(-2*n,-n));
    return {sku,name,now,prior,delta:now-prior};
  });
  const weeks=Array.from({length:2*n},(_,i)=>sum(data.map(d=>d.units[count-2*n+i])));
  const now=sum(weeks.slice(n)), prior=sum(weeks.slice(0,n));
  const highest=Math.max(...weeks.slice(n));
  const peaks=weeks.flatMap((v,i)=>i>=n && v===highest?[count-2*n+i]:[]);
  const ordered=rows.slice().sort((a,b)=>a.sku<b.sku?-1:a.sku>b.sku?1:0);
  let ranked=ordered;
  if(key==='gains') ranked=ordered.filter(r=>r.delta>0).sort((a,b)=>b.delta-a.delta);
  else if(key==='losses') ranked=ordered.filter(r=>r.delta<0).sort((a,b)=>a.delta-b.delta);
  else ranked.sort((a,b)=>b.now-a.now);
  return {now,prior,delta:now-prior,pct:prior?100*(now-prior)/prior:null,weeks,peaks,highest,ranked,rows};
}
if(typeof module!=='undefined') module.exports={intent,analyse,validate,examples};
