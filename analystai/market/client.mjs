import {refresh,month} from './series.mjs';
import {analyse,exportText} from './model.mjs';
const node=id=>document.getElementById(id);
const set=(id,text)=>node(id).textContent=text;
const label=d=>new Date(d+'-01T00:00:00Z').toLocaleDateString('en-GB',{month:'short',year:'numeric',timeZone:'UTC'});
const f=n=>n.toFixed(2);
let active=SNAPSHOT,download;
function render(rows,status){
  const m=analyse(rows);
  const old=month(rows.length+2)<new Date().toISOString().slice(0,7);
  set('status',status+' · '+rows.length+' months through '+label(m.last)+(old?' · Publication lag exceeds three months. Check the source.':''));
  set('latest',label(m.last));set('value',m.value.toFixed(1));
  set('growth',(m.growth>=0?'+':'')+f(m.growth)+'% year over year');
  set('next',label(m.next)+' estimate');set('forecast',f(m.forecast));
  set('model',m.k===1?'Last observed value':m.k+'-month moving average');
  set('mae',f(m.mae));set('base','Last-value baseline '+f(m.baseline));
  const diff=m.baseline-m.mae;
  set('flag',m.alert?'Review forecast accuracy':'Within monitoring limits');
  node('flag').style.color=m.alert?'#934414':'#08654d';
  set('detail','Mean absolute error was '+f(m.mae)+' index points, compared with '+f(m.previous)+' over the preceding 12 months. '+(Math.abs(diff)<0.005?'The forecast matched the baseline to two decimals.':'The forecast averaged '+f(Math.abs(diff))+' points '+(diff>0?'less':'more')+' error than the baseline.'));
  const body=node('results');body.replaceChildren();
  for(const r of [...m.recent].reverse()){
    const tr=document.createElement('tr');body.append(tr);
    for(const value of [label(r.date),f(r.actual),f(r.forecast),f(r.abs),r.k+' mo']){
      const td=document.createElement('td');td.textContent=value;tr.append(td);
    }
  }
  const svg=node('chart'),ns='http://www.w3.org/2000/svg';
  svg.replaceChildren();
  const draw=(tag,props,t='')=>{
    const n=document.createElementNS(ns,tag);
    for(const [k,v] of Object.entries(props))n.setAttribute(k,v);
    n.textContent=t;svg.append(n);return n;
  };
  const series=m.recent.flatMap(r=>[r.actual,r.forecast]);
  const lo=Math.floor(Math.min(...series)*2-0.2)/2,hi=Math.ceil(Math.max(...series)*2+0.2)/2;
  const x=i=>58+49*i,y=v=>192-172*(v-lo)/(hi-lo);
  for(let i=0;i<=4;i++){
    const v=lo+i*(hi-lo)/4;
    draw('line',{x1:56,x2:597,y1:y(v),y2:y(v),stroke:'#dbe6e2'});
    draw('text',{x:49,y:y(v)+5,'text-anchor':'end'},f(v));
  }
  for(const i of [0,3,6,9,11])draw('text',{x:x(i),y:218,'text-anchor':'middle'},label(m.recent[i].date).replace(' 20',' ’'));
  for(const [key,color] of [['forecast','#af591a'],['actual','#00745e']]){
    draw('polyline',{points:m.recent.map((r,i)=>x(i)+','+y(r[key])).join(' '),fill:'none',stroke:color,'stroke-width':3,'stroke-dasharray':key==='forecast'?'7 5':'none'});
    m.recent.forEach((r,i)=>draw('circle',{cx:x(i),cy:y(r[key]),r:4,fill:color}));
  }
  if(download)URL.revokeObjectURL(download);
  download=URL.createObjectURL(new Blob([exportText(m)],{type:'text/csv;charset=utf-8'}));
  node('csv').href=download;node('csv').download='EU-retail-'+m.last+'.csv';
}
async function update(){
  node('check').disabled=true;
  try{
    const rows=await refresh();
    if(rows.length<active.length)throw Error('Source moved backwards');
    active=rows;render(rows,'Checked with Eurostat');
  }catch{
    render(active,'Refresh unavailable · showing last verified data');
  }finally{node('check').disabled=false}
}
render(active,'Checking Eurostat · saved data');
node('check').onclick=update;
update();
