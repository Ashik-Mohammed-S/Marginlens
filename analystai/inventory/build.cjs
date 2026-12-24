const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const sample=require('./sample.cjs'),{plan}=require('./engine.cjs');
const read=n=>fs.readFileSync(path.join(__dirname,n),'utf8').replaceAll('\r\n','\n');
if(!sample.every(x=>/^[0-9A-Z]+$/.test(x.sku)))throw Error('Unsafe SKU');
const js=read('engine.cjs')+'\nconst sample='+JSON.stringify(sample).replaceAll('<','\\u003c')+';\n'+read('client.js');
if(/<\/script/i.test(js))throw Error('Invalid script boundary');
const hash=crypto.createHash('sha256').update(js).digest('base64');
const out=path.join(__dirname,'../pages');
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'inventory.html'),read('page.html').replace('HASH',hash).replace('CODE',()=>js));
if(process.argv.includes('--scenarios')){
  const rows=[];
  for(const scale of [80,100,120])for(const budget of [1500,3000,6000]){
    const {rows:products}=plan(sample,budget*100,scale);
    for(const r of products)rows.push(['£'+budget+' / '+scale+'%',r.sku,r.name,r.stock,r.demand,r.buy,r.spend,r.gain,r.downside,r.tied,r.unfilled]);
  }
  process.stdout.write(JSON.stringify(rows));
}
