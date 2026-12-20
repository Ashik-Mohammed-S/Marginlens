import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
for(const width of [390,1280]){
 const dir=mkdtempSync(join(tmpdir(),'buyers-'));
 const html=execFileSync('google-chrome',['--headless','--disable-gpu','--no-first-run','--user-data-dir='+dir,'--window-size='+width+',900','--dump-dom',new URL('./pages/customers.html',import.meta.url).href],{encoding:'utf8',timeout:25000});
 assert.equal(html.match(/<option /g)?.length,20);
 assert.equal(html.match(/<button data-key=/g)?.length,5);
 assert(html.includes('£186,975.14')&&html.includes('47.4%')&&html.includes('167 of 671'));
 console.log('Customer dashboard rendered at width',width);
}
