// Rebuild the public release from the offline app and public weekly observations.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,writeFileSync,mkdirSync,copyFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {summary} from './cloud/worker.mjs';

const commit=process.env.GITHUB_SHA;
assert.match(commit||'',/^[a-f0-9]{40}$/);
const read=p=>readFileSync(p,'utf8');
const db=new DatabaseSync(':memory:');
db.exec(read('cloud/drizzle/0000_sales.sql'));
const result=await summary({prepare(sql){
  const s=db.prepare(sql);
  return {all:()=>({results:s.all()}),bind:v=>({run:()=>s.run(v)})};
}},JSON.parse(read('warehouse/facts.json')),JSON.parse(read('warehouse/expected.json')));
db.close();

const files=["AnalystAI-Churn.pbix","AnalystAI-Churn.zip","AnalystAI-Customers.pbix","AnalystAI-Customers.zip","AnalystAI-Inventory.pbix","AnalystAI-Inventory.zip","AnalystAI-EU.pbix","AnalystAI-EU-Project.zip","AnalystAI.xlsx","AnalystAI.pbix","AnalystAI-PowerBI.zip","AnalystAI-Monitor.pbix","AnalystAI-Monitor.zip","AnalystAI-Forecast.pbix","AnalystAI-Forecast.zip"];
mkdirSync('pages',{recursive:true});
for(const name of files){
  assert.equal(readFileSync(name).subarray(0,2).toString(),'PK');
  copyFileSync(name,'pages/'+name);
}
const out=(name,data)=>writeFileSync('pages/'+name,data);
out('.nojekyll','');
out('performance.json',JSON.stringify({...result,source_commit:commit},null,2)+'\n');
const html=read('dist/index.html')
  .replace(/href="https:\/\/github.com\/Ashik-Mohammed-S\/Marginlens\/raw\/[^"]+\/analystai\/(AnalystAI[^"]+)"/g,
    (_,file)=>{assert(files.includes(file));return 'download href="'+file+'"'})
  .replace('<!--CLOUD_CHECK-->','<a href="performance.json">Verified sample totals (JSON)</a>')
  .replace('<div id="actions">','<div id="actions"><a href="churn.html">Churn risk →</a><a href="customers.html">Customer retention →</a><a href="inventory.html">Plan inventory →</a><a href="market.html">EU retail forecast →</a>')
  .replace('>Monitor project</a>','>Monitor project</a><a href="reports.html">All downloads →</a>');
assert(!html.includes('chatgpt.site')&&!html.includes('/raw/'));
assert(html.includes('href="reports.html"')&&html.includes('href="performance.json"'));
assert.equal(html.match(/download href="AnalystAI/g)?.length,4);
const script=html.split('<script>')[1].split('</script>')[0];
assert(html.includes("script-src 'sha256-"+createHash('sha256').update(script).digest('base64')+"'"));
out('index.html',html);
const reports=read('reports.html').replaceAll('\r\n','\n');
assert.deepEqual([...reports.matchAll(/download href="([^"]+)"/g)].map(x=>x[1]).sort(),files.slice().sort());
out('reports.html',reports);
await import('./market/build.mjs');
await import('./inventory/build.cjs');
const names=Object.fromEntries(JSON.parse(read('data.json')).map(p=>[p.sku,p.name]));
const data={...JSON.parse(read('customers.json')),names};
const template=read('customers.html').replaceAll('\r\n','\n');
const page=template.replace('=DATA;',()=> '='+JSON.stringify(data).replaceAll('<','\\u003c')+';');
const digest=createHash('sha256').update(page.split('<script>')[1].split('</script>')[0]).digest('base64');
out('customers.html',page.replace('sha256-HASH','sha256-'+digest));
const churn=read('churn.html').replaceAll('\r\n','\n').replace('=DATA;',()=> '='+JSON.stringify(JSON.parse(read('churn.json'))).replaceAll('<','\\u003c')+';');
assert(!churn.includes('=DATA;'));
const signature=createHash('sha256').update(churn.split('<script>')[1].split('</script>')[0]).digest('base64');
out('churn.html',churn.replace('sha256-HASH','sha256-'+signature));
assert.deepEqual(readdirSync('pages').sort(),[...files,'churn.html','customers.html','inventory.html','market.html','index.html','reports.html','.nojekyll','performance.json'].sort());
console.log('Pages release verified',files.length,'downloads and',result.periods.length,'SQL windows');
