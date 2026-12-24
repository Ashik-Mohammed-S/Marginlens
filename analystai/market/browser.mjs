import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const dir=mkdtempSync(join(tmpdir(),'retail-'));
for(const width of [390,1280]){
  const html=execFileSync('google-chrome',['--headless','--disable-gpu','--no-first-run','--user-data-dir='+dir,'--window-size='+width+',900','--host-resolver-rules=MAP ec.europa.eu ~NOTFOUND','--no-proxy-server','--dump-dom',new URL('../pages/market.html',import.meta.url).href],{encoding:'utf8',timeout:25000});
  assert.equal(html.match(/<tbody id="results">([\s\S]*?)<\/tbody>/)?.[1].match(/<tr>/g)?.length,12);
  assert.equal(html.match(/<polyline /g)?.length,2);
  assert.match(html,/download="EU-retail-\d{4}-\d{2}.csv"/);
  console.log('Market fallback rendered at width',width);
}
