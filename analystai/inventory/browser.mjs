import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const dir=mkdtempSync(join(tmpdir(),'stock-'));
for(const width of [390,1280]){
  const html=execFileSync('google-chrome',['--headless','--disable-gpu','--no-first-run','--user-data-dir='+dir,'--window-size='+width+',900','--dump-dom',new URL('../pages/inventory.html',import.meta.url).href],{encoding:'utf8',timeout:25000});
  assert.equal(html.match(/<tbody id="products">([\s\S]*?)<\/tbody>/)?.[1].match(/<tr>/g)?.length,20);
  assert(html.includes('£1,624.25')&&html.includes('£1,086.00')&&html.includes('£993.17'));
  assert(html.includes('href="blob:'));
  console.log('Inventory planner rendered at width',width);
}
