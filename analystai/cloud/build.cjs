const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const text=p=>fs.readFileSync(path.join(root,p),'utf8');
const worker=text('cloud/worker.mjs')
  .replace('/*FACTS*/[]',()=>text('warehouse/facts.json'))
  .replace('/*TOTALS*/[]',()=>text('warehouse/expected.json'))
  .replace("/*HTML*/''",()=>JSON.stringify(text('dist/index.html')));
const out=path.resolve(process.argv[2]||path.join(__dirname,'generated'));
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'index.js'),worker);
