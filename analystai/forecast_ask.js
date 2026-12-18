'use strict';
function forecastQuestion(text,items,index,model,best){
  if(typeof text!=='string'||text.length>180)return null;
  let q=text.trim().replace(/[?!.]+$/,'').trim();
  const scope=q.match(/(?:^|\s+)(?:(?:for|what about|how about|only|show)\s+)?(?:sku\s+([\w.-]{1,40})|(all products))$/i);
  if(scope){
    index=scope[2]?-1:items.findIndex(item=>item.sku===scope[1]);
    if(scope[1]&&index<0)return null;
    q=q.slice(0,scope.index).trim();
  }
  const method=q.match(/(?:^|\s+)(?:(?:using|use|with|try|switch to|what about|how about)\s+)?(?:the )?(ridge(?: regression)?|log ridge(?: regression)?|(?:4|8|13)[ -]week (?:mean|average)|last week|default(?: model)?|validation winner)$/i);
  if(method){
    const name=method[1].toLowerCase();
    model=name.includes('ridge')?4:name==='last week'?0:parseInt(name)?[0,4,8,13].indexOf(parseInt(name)):best;
    q=q.slice(0,method.index).trim();
  }
  if(!q&&!scope&&!method)return null;
  if(q&&!/^(?:(?:please |can you )?(?:(?:show |give me )?(?:the )?(?:forecast|predict|estimate)(?: (?:unit sales|units|sales|demand))?(?: (?:for )?next week)?|next week(?:'s)?(?: forecast| sales| demand)?|how many units (?:will we sell|do you expect) next week|what(?:'s| is) (?:the )?forecast(?: for next week)?|how accurate(?: is (?:it|the forecast))?|(?:show )?(?:forecast )?error))$/i.test(q))return null;
  return {index,model};
}
if(typeof module!=='undefined')module.exports={forecastQuestion};
