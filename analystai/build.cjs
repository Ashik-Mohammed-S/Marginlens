const fs=require('node:fs'), crypto=require('node:crypto');
const read=file=>fs.readFileSync(file,'utf8').replaceAll('\r\n','\n');
const data=JSON.parse(read('data.json'));
require('./engine.js').validate(data);
const js=read('engine.js')+'\nconst snapshot='+JSON.stringify(data).replaceAll('<','\\u003c')+';\n'+read('app.js');
if(/<\/script/i.test(js))throw Error('Unexpected script boundary');
const hash=crypto.createHash('sha256').update(js).digest('base64');
fs.mkdirSync('dist',{recursive:true});
fs.writeFileSync('dist/index.html',read('template.html').replace('HASH',hash).replace('CODE',()=>js));
