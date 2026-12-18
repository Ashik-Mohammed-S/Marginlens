'use strict';
// Questions can choose a known calculation and scope. No user SQL is accepted.
const classify=typeof module==='undefined'?intent:require('./engine.js').intent;
function resolveAsk(text,last,items,period){
  if(typeof text!=='string'||text.length>180)return null;
  let q=text.trim().replace(/[?!.]+$/,'').trim(), sku=last?.sku??null;
  if(!q)return null;
  const scope=q.match(/^(?:(.*?)\s+)??(?:for|only|what about|how about|show)\s+(?:sku\s+([a-zA-Z0-9_.-]{1,40})|(all products))$/i);
  if(scope){
    sku=scope[2]??null;
    if(sku!==null && !items.some(x=>x.sku===sku))return null;
    q=(scope[1]||'').trim();
  }
  const span=q.match(/^(?:(.*?)\s+)??(?:(?:what about|how about|for|over|in|same for)\s+)?(?:the )?(?:last )?(4|8|13|26) weeks$/i);
  if(span){period=Number(span[2]);q=(span[1]||'').trim()}
  if(![4,8,13,26].includes(period)||period*2>items[0].units.length)return null;
  const key=q?classify(q.replace(/^(?:and |what about |how about )/i,'')):last?.key;
  return key?{key,sku,period}:null;
}
function sqlFor(plan,start,count){
  const {key,period:n,sku}=plan;
  if(!['volume','leaders','gains','losses','peak'].includes(key)||
      ![4,8,13,26].includes(n)||!Number.isInteger(count)||count<2*n||count>52||
      !Number.isSafeInteger(start)||start%86400000!==0||new Date(start).getUTCDay()!==1||
      !(sku===null || (typeof sku==='string' && /^[a-zA-Z0-9_.-]{1,40}$/.test(sku))))
    throw Error('Invalid query plan');
  const iso=i=>new Date(start+i*604800000).toISOString().slice(0,10);
  const first=iso(count-2*n),cut=iso(count-n),end=iso(count);
  const where="WHERE week >= :first AND week < :end"+(sku===null?'':' AND sku = :sku');
  const params={':first':key==='peak'?cut:first,':end':end};
  if(sku!==null)params[':sku']=sku;
  if(key==='peak')return {params,sql:[
    'SELECT week, SUM(units) AS total','FROM weekly_sales',where,
    'GROUP BY week','ORDER BY total DESC, week ASC','LIMIT 5'
  ].join('\n')};
  params[':cut']=cut;
  const grouped=key!=='volume';
  const lines=[
    'WITH totals AS (',
    '  SELECT '+(grouped?'sku, product,':''),
    '    SUM(CASE WHEN week >= :cut THEN units ELSE 0 END) AS current_units,',
    '    SUM(CASE WHEN week < :cut THEN units ELSE 0 END) AS previous_units',
    '  FROM weekly_sales','  '+where
  ];
  if(grouped)lines.push('  GROUP BY sku, product');
  lines.push(')','SELECT *, current_units - previous_units AS delta','FROM totals');
  if(key==='gains')lines.push('WHERE current_units > previous_units');
  if(key==='losses')lines.push('WHERE current_units < previous_units');
  if(grouped)lines.push('ORDER BY '+(key==='leaders'?'current_units DESC':key==='gains'?'delta DESC':'delta ASC')+', sku ASC','LIMIT 5');
  return {sql:lines.join('\n'),params};
}
if(typeof module!=='undefined')module.exports={resolveAsk,sqlFor};
