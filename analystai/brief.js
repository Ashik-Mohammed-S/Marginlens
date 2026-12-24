'use strict';
function retailBrief(a,key,n,weekLabel){
  const count=x=>x.toLocaleString('en-US');
  const move=a.delta>0?'rose':a.delta<0?'fell':'held steady';
  const pct=a.pct===null?'': ' ('+Math.abs(a.pct).toFixed(1)+'%)';
  const diff=a.delta?' by '+count(Math.abs(a.delta))+' units'+pct:'';
  const lead='Sales '+move+diff+' from '+count(a.prior)+' to '+count(a.now)+' units.'+
    (a.prior===0?' The prior period had no sales, so percentage growth is undefined.':'');
  const top=a.ranked[0];
  const peak=a.highest===0?'No units sold during the selected period.':
    'The highest weekly total was '+count(a.highest)+' units '+(a.peaks.length>1?
      'in '+a.peaks.length+' weeks.':'in the week starting '+weekLabel(a.peaks[0])+'.');
  const scope=a.rows.length;
  const improved=a.rows.filter(r=>r.delta>0).length;
  let focus=peak;
  if(key==='gains'||key==='losses'){
    const rising=key==='gains';
    const verb=rising?'gained':'lost';
    focus=top?top.name+' ('+top.sku+') '+verb+' '+count(Math.abs(top.delta))+' units, moving from '+
      count(top.prior)+' to '+count(top.now)+'.':'No product '+verb+' units.';
    if(scope>1 && top)focus+=' '+a.ranked.length+' of '+scope+' products '+verb+' volume.';
  }else if(key==='leaders'&&a.now>0){
    const ties=a.ranked.filter(r=>r.now===top.now).length;
    focus=ties>1?ties+' products tied at '+count(top.now)+' units each.':
      top.name+' ('+top.sku+') accounted for '+(100*top.now/a.now).toFixed(1)+'% of units sold.';
  }else if(key==='volume'&&scope>1){
    focus=improved+' of '+scope+' products increased sales. '+peak;
  }
  const paired=n<=13 && key!=='peak' && key!=='volume';
  return {lead,focus,paired,move,reason:paired?'Paired bars compare the same week of each period.':
    'A timeline shows the sequence of weekly totals across both periods.'};
}

// The model receives only a direction and a known analysis type, never file or prompt text.
async function suggestReview(model,move,key,signal){
  if(!model || await model.availability()!=='available')return null;
  if(signal.aborted)return null;
  const session=await model.create({signal});
  try{
    const prompt='Propose one short question a retail analyst could investigate next. '+
      'Unit sales '+move+'. Analysis type: '+key+'. Ask about a possible explanation without assuming it is true. '+
      'Return one question only, no figures, no names, no markdown.';
    const reply=(await session.prompt(prompt,{signal})).trim();
    return /^[^<>?\d\r\n]{8,200}\?$/.test(reply)?reply:null;
  }finally{session.destroy()}
}
if(typeof module!=='undefined')module.exports={retailBrief,suggestReview};
