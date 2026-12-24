import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validate,month,parse} from './series.mjs';
import {analyse,exportText} from './model.mjs';
import {readFileSync} from 'node:fs';
const sample=JSON.parse(readFileSync(new URL('snapshot.json',import.meta.url)));
test('snapshot, continuity and unit validation',()=>{
  assert.equal(validate(sample).at(-1)[0],month(sample.length-1));
  for(const bad of [null,0,-1,Infinity,'101'])assert.throws(()=>validate([...sample.slice(0,-1),[month(sample.length-1),bad]]));
  assert.throws(()=>validate(sample.slice(1)));
  assert.throws(()=>parse({id:['time']}));
});
test('past predictions do not change with future observations',()=>{
  const m=analyse(sample),cut=sample.length-6;
  const altered=analyse(sample.map(([d,y],i)=>[d,i>=cut?y+10:y]));
  assert.equal(m.history[cut].forecast,altered.history[cut].forecast);
  assert.equal(m.history[cut].forecast,analyse(sample.slice(0,cut)).forecast);
  assert.equal(m.recent.length,12);
  assert.equal(exportText(m).trim().split('\n').length,sample.length+2);
});
test('constant sales and a sudden shock',()=>{
  const rows=sample.map(([d])=>[d,100]);
  const flat=analyse(rows);
  assert.equal(flat.mae,0);
  assert.equal(flat.alert,false);
  rows.at(-1)[1]=112;
  const shock=analyse(rows);
  assert.equal(shock.mae,1);
  assert.equal(shock.alert,true);
  assert.equal(shock.recent.at(-1).forecast,100);
});
