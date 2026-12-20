import {refresh} from './series.mjs';
import {writeFileSync} from 'node:fs';
const rows=await refresh();
console.log('EU_SERIES='+JSON.stringify(rows));
writeFileSync('market-output.json',JSON.stringify(rows)+'\n');
