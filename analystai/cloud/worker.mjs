// The deploy build embeds only the public aggregated weekly sample.
const facts = /*FACTS*/[];
const page = /*HTML*/'';
const totals = /*TOTALS*/[];
const query = `WITH periods(n) AS (VALUES (4),(8),(13),(26))
  SELECT n AS weeks, count(*) AS observations,
    sum(CASE WHEN week_no>52-n THEN pence ELSE 0 END) AS current_pence,
    sum(CASE WHEN week_no<=52-n THEN pence ELSE 0 END) AS prior_pence,
    sum(CASE WHEN week_no>52-n THEN units ELSE 0 END) AS units
  FROM periods JOIN weekly_sales ON week_no>52-2*n GROUP BY n ORDER BY n`;

export async function summary(db, sample=facts, controls=totals){
  let result=await db.prepare(query).all();
  if(!result.results.length){
    // A single atomic, idempotent insert handles concurrent cold starts.
    const insert=`INSERT OR IGNORE INTO weekly_sales(sku,week_no,units,pence)
      SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]'),
      json_extract(value,'$[2]'),json_extract(value,'$[3]') FROM json_each(?)`;
    await db.prepare(insert).bind(JSON.stringify(sample)).run();
    result=await db.prepare(query).all();
  }
  const rows=result.results;
  if(rows.length!==4||controls.some(([n,now,prior,,units],i)=>{
    const r=rows[i];
    return r.weeks!==n||r.observations!==40*n||r.current_pence!==now||r.prior_pence!==prior||r.units!==units;
  }))throw Error('Weekly sales totals failed reconciliation');
  return {through:'2011-12-04',currency:'GBP',products:20,periods:rows};
}
export default {
  async fetch(request,env){
    const path=new URL(request.url).pathname;
    if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
    if(!['/','/index.html','/api/performance'].includes(path))return new Response('Not found',{status:404});
    const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
    let report=null;
    try{report=await summary(env.DB)}catch{console.error('Public sample database unavailable or out of sync')}
    if(path==='/api/performance')return Response.json(report||{error:'Data check unavailable'},{status:report?200:503,headers});
    const label=report?'Cloud totals verified':'Cloud check unavailable · using embedded sample';
    const html=page.replace('<!--CLOUD_CHECK-->', '<a href="/api/performance" target="_blank" rel="noopener">'+label+'</a>');
    return new Response(request.method==='HEAD'?null:html,{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
  }
};
