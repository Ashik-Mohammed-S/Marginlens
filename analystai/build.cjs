const fs=require('node:fs'), crypto=require('node:crypto');
const read=file=>fs.readFileSync(file,'utf8').replaceAll('\r\n','\n');
const data=JSON.parse(read('data.json'));
require('./engine.js').validate(data);
if(data.length!==20 || data[0].units.length!==52)throw Error('Incomplete demo snapshot');
const money=JSON.parse(read('pence.json'));
for(const product of data){
  const p=money[product.sku];
  if(!Array.isArray(p)||p.length!==52||p.some((v,i)=>!Number.isSafeInteger(v)||v<0||(!product.units[i]&&v)))
    throw Error('Invalid sales value for '+product.sku);
  product.pence=p;
}
const pairs=JSON.parse(read('basket.json'));
if(pairs.length!==data.length||pairs.some((p,i)=>p.sku!==data[i].sku))throw Error('Basket SKU mismatch');
const js=read('engine.js')+'\nconst snapshot='+JSON.stringify(data).replaceAll('<','\\u003c')+';\n'+read('import.js')+'\n'+read('questions.js')+'\n'+read('brief.js')+'\n'+read('predict.js')+'\nconst baskets='+JSON.stringify(pairs).replaceAll('<','\\u003c')+';\n'+read('app.js')+'\n'+read('planning.js')+'\n'+read('forecast_ask.js')+'\n'+read('monitor.js')+'\n'+read('advice.js')+'\n'+read('overview.js');
if(/<\/script/i.test(js))throw Error('Unexpected script boundary');
const hash=crypto.createHash('sha256').update(js).digest('base64');
fs.mkdirSync('dist',{recursive:true});
fs.writeFileSync('dist/index.html',read('template.html').replace('HASH',hash).replace('CODE',()=>js));
