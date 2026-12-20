export const endpoint='https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/sts_trtu_m?lang=en&freq=M&indic_bt=VOL_SLS&nace_r2=G47&unit=I21&s_adj=SCA&geo=EU27_2020&sinceTimePeriod=2019-01';
export const month=i=>new Date(Date.UTC(2019,i,1)).toISOString().slice(0,7);
export function validate(rows){
  if(!Array.isArray(rows)||rows.length<60||rows.length>600)throw Error('Invalid retail history length');
  if(rows.some((r,i)=>!Array.isArray(r)||r.length!==2||r[0]!==month(i)||!Number.isFinite(r[1])||r[1]<=0||r[1]>500))throw Error('Missing or invalid monthly index');
  if(rows.at(-1)[0]>=new Date().toISOString().slice(0,7))throw Error('Incomplete month');
  return rows;
}
export function parse(data){
  const dims={freq:'M',indic_bt:'VOL_SLS',nace_r2:'G47',unit:'I21',s_adj:'SCA',geo:'EU27_2020'};
  if(data.id.length!==7||!data.id.includes('time'))throw Error('Unexpected dimensions');
  for(const [k,v] of Object.entries(dims)){
    if(data.size[data.id.indexOf(k)]!==1||data.dimension[k].category.index[v]!==0)throw Error('Unexpected series '+k);
  }
  const times=Object.entries(data.dimension.time.category.index).sort((a,b)=>a[1]-b[1]);
  const rows=times.map(([date,i])=>[date,data.value[i]]);
  while(rows.length&&rows.at(-1)[1]==null)rows.pop();
  return validate(rows);
}
export async function refresh(){
  const r=await fetch(endpoint,{signal:AbortSignal.timeout(15000),credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store'});
  if(!r.ok)throw Error('Eurostat HTTP '+r.status);
  const s=await r.text();
  if(s.length>500000)throw Error('Unexpected response size');
  return parse(JSON.parse(s));
}
