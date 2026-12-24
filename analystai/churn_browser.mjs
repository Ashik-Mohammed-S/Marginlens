import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
for(const width of [390,1280]){
 const dir=mkdtempSync(join(tmpdir(),'churn-'));
 const html=execFileSync('google-chrome',['--headless','--disable-gpu','--no-first-run','--user-data-dir='+dir,'--window-size='+width+',900','--dump-dom',new URL('./pages/churn.html',import.meta.url).href],{encoding:'utf8',timeout:25000});
 assert.equal(html.match(/<option /g)?.length,5);
 assert(html.includes('557 flagged buyers')&&html.includes('313 bought again')&&html.includes('0.706 ROC-AUC'));
 console.log('Churn dashboard rendered at width',width);
}
