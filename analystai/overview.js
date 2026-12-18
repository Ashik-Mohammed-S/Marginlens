'use strict';
let reportUrl;
function comparisonChart(container,weekly,n,start){
  const svgNS='http://www.w3.org/2000/svg';
  const chart=document.createElementNS(svgNS,'svg');
  chart.setAttribute('viewBox','0 0 540 235');
  chart.setAttribute('role','img');
  chart.setAttribute('aria-label','Weekly unit sales. Previous period '+weekly.slice(0,n).join(', ')+'. Current period '+weekly.slice(n).join(', '));
  container.append(chart);
  const shape=(tag,attrs,text='')=>{
    const node=document.createElementNS(svgNS,tag);
    for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
    node.textContent=text;chart.append(node);return node;
  };
  const top=Math.max(4,Math.ceil(Math.max(...weekly)/4)*4);
  const x=i=>70+445*i/(n-1),y=v=>194-172*v/top;
  const style={fill:'#486860','font-size':14,'text-anchor':'middle'};
  for(let j=0;j<=4;j++){
    const v=top*j/4;
    shape('line',{x1:70,x2:515,y1:y(v),y2:y(v),stroke:'#dfe9e5'});
    shape('text',{...style,x:32,y:y(v)+5},v>=1e6?(v/1e6).toFixed(1)+'m':v>=1e3?(v/1e3).toFixed(1)+'k':fmt(v));
  }
  for(let j=0;j<4;j++){
    const i=Math.round((n-1)*j/3);
    shape('text',{...style,x:x(i),y:222},'W'+(i+1));
  }
  for(let k=0;k<2;k++){
    const vs=weekly.slice(n*k,n*(k+1)), color=k?'#08795b':'#91a8a2';
    shape('polyline',{points:vs.map((v,i)=>x(i)+','+y(v)).join(' '),fill:'none',stroke:color,'stroke-width':k?4:3,'stroke-linejoin':'round','stroke-dasharray':k?'none':'7 5'});
    vs.forEach((v,i)=>{
      const dot=shape('circle',{cx:x(i),cy:y(v),r:n>13?3:5,fill:color,stroke:'white'});
      const title=document.createElementNS(svgNS,'title');
      title.textContent=day(start+k*n+i)+' · '+fmt(v)+' units';dot.append(title);
    });
  }
}
function drawOverview(){
  const box=el('overview'),n=Number(el('period').value),end=active[0].units.length;
  const a=analyse(active,n,'gains'),loss=analyse(active,n,'losses');
  const current=range(end-n,n),prior=range(end-2*n,n);
  box.replaceChildren();
  fit??=demand(active);
  const forecast=fit?quantity(sum(fit.next.map(r=>r.values[fit.best]))):'N/A';
  const rate=fit?.wape[fit.best]??null;
  const stats=add(box,'div','','kpis');
  function kpi(label,value,note,cls=''){
    const tile=add(stats,'article');
    add(tile,'div',label,'tag');add(tile,'div',value,'big '+cls);add(tile,'small',note);
  }
  kpi('Units sold',fmt(a.now),fmt(a.prior)+' in prior period');
  kpi('Unit growth',a.pct===null?'N/A':signed(Number(a.pct.toFixed(1)))+'%',signed(a.delta)+' units',a.delta<0?'fall':'rise');
  kpi('Products growing',a.ranked.length+' / '+active.length,loss.ranked.length+' declined');
  kpi('Next week',forecast,fit?'Units · '+fit.labels[fit.best]:'Needs 28 weeks of data');
  const grid=add(box,'div','','grid');
  const chart=add(grid,'article');
  add(chart,'h2','Weekly unit sales');
  add(chart,'small',current);
  comparisonChart(chart,a.weeks,n,end-2*n);
  const legend=add(chart,'div','','legend');
  add(legend,'span','Prior '+n+' weeks');add(legend,'span','Current '+n+' weeks');
  const drivers=add(grid,'article');
  add(drivers,'h2','Largest product shifts');add(drivers,'small','Ranked by absolute change in units');
  const ranked=a.rows.slice().sort((x,y)=>Math.abs(y.delta)-Math.abs(x.delta)).slice(0,5);
  for(const row of ranked){
    const item=add(drivers,'div','','item'),line=add(item,'div','','line');
    add(line,'span',row.name);add(line,'b',signed(row.delta),row.delta<0?'fall':'rise');
    const track=add(item,'div','','track');
    add(track,'div','',row.delta<0?'down':'').style.width=100*Math.abs(row.delta)/(Math.abs(ranked[0].delta)||1)+'%';
  }
  const notes=add(box,'article','','notes');
  add(notes,'h2','What to review');
  const brief=retailBrief(a,'gains',n,day);
  add(notes,'p',brief.lead+' '+brief.focus);
  if(loss.ranked.length){
    const r=loss.ranked[0];
    add(notes,'p','Check availability and promotions for '+r.name+' ('+r.sku+'). It had the largest decline, down '+fmt(-r.delta)+' units. The sales data alone cannot establish why.');
  }
  if(fit)add(notes,'p','Week of '+day(end)+' · '+forecast+' forecast units across all products. '+(rate===null?'Weighted error is undefined because actual sales were zero.':percent(rate)+' weighted absolute error across the last '+fit.span+' weeks.')+(rate===null||rate>.30?' Review before ordering.':''));
  add(notes,'small','Compared with '+prior+'. The forecast uses all available weeks and is independent of the comparison period.');
  if(reportUrl)URL.revokeObjectURL(reportUrl);
  if(reportUrl)URL.revokeObjectURL(reportUrl);
  const markup=executiveBrief(box,current,prior);
  reportUrl=URL.createObjectURL(new Blob([markup],{type:'text/html;charset=utf-8'}));
  el('saveReport').href=reportUrl;
}
function executiveBrief(box,current,prior){
  const doc=document.implementation.createHTMLDocument('AnalystAI retail brief');
  const csp=add(doc.head,'meta');csp.httpEquiv='Content-Security-Policy';csp.content="default-src 'none'; style-src 'unsafe-inline'";
  const viewport=add(doc.head,'meta');viewport.name='viewport';viewport.content='width=device-width,initial-scale=1';
  add(doc.head,'style',document.querySelector('style').textContent);
  const main=add(doc.body,'main');
  add(main,'h1','AnalystAI · Retail brief');add(main,'p',current+' vs '+prior);
  add(main,'p',active===snapshot?'UCI Online Retail · D. Chen · CC BY 4.0 · https://doi.org/10.24432/C5BW33 · Weekly merchandise units':'Imported weekly sales · '+active.length+' products','muted');
  main.append(box.cloneNode(true));
  reportUrl=URL.createObjectURL(new Blob(['<!doctype html>',doc.documentElement.outerHTML],{type:'text/html;charset=utf-8'}));
  el('saveReport').href=reportUrl;
}

function routeForecast(text){
  if(!/\b(?:forecast|predict|next week|estimate demand)\b/i.test(text))return false;
  const scope=lastPlan?.sku;
  openPanel(1);
  if(scope&&fit){choice.value=String(active.findIndex(x=>x.sku===scope));drawInsights()}
  el('forecastText').value=text;
  answerForecast();
  return true;
}
function answerForecast(){
  const reply=el('reply');
  if(!fit){reply.textContent='Import 28 or more weeks to forecast demand.';return}
  const plan=forecastQuestion(el('forecastText').value,active,Number(choice.value),model,fit.best);
  if(!plan){
    reply.textContent='Try “Forecast next week”, “Use ridge” or “For SKU '+active[0].sku+'”. Only one week ahead is supported.';
    return;
  }
  choice.value=String(plan.index);model=plan.model;drawInsights();
  const scope=plan.index<0?'All products':active[plan.index].name+' · '+active[plan.index].sku;
  const select=week=>plan.index<0?week:[week[plan.index]];
  const prediction=sum(select(fit.next).map(r=>r.values[model]));
  const history=fit.history.flatMap(select);
  const actual=sum(history.map(r=>r.actual));
  const error=actual?sum(history.map(r=>Math.abs(r.values[model]-r.actual)))/actual:null;
  reply.textContent=scope+' · '+fit.labels[model]+' estimates '+quantity(prediction)+' units for the week of '+day(active[0].units.length)+'. '+
    (error===null?'Weighted error is undefined because actual sales were zero.':'Weighted absolute error was '+percent(error)+' over the last '+fit.span+' weeks.')+
    (error===null||error>.30?' Review before ordering.':'');
  el('forecastText').value='';
}
el('plannerAsk').onsubmit=e=>{e.preventDefault();answerForecast()};
for(const prompt of ['Forecast next week','Use ridge','How accurate is it?','For all products']){
  add(el('forecastPrompts'),'button',prompt).onclick=()=>{el('forecastText').value=prompt;answerForecast()};
}
el('toggleData').onclick=()=>{
  el('importBox').hidden=!el('importBox').hidden;
  el('toggleData').setAttribute('aria-expanded',String(!el('importBox').hidden));
};
el('explore').onclick=()=>{openPanel(0);el('q').focus()};
el('outlook').onclick=()=>{openPanel(1);el('forecastText').focus()};
openPanel(3);
