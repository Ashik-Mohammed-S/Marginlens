const assert = require('node:assert/strict');
const html = require('node:fs').readFileSync(__dirname+'/dist/index.html','utf8');
const script = html.split('<script>')[1].split('</script>')[0];
class Element {
  constructor(){this.value='';this.children=[];this.style={}}
  append(...args){this.children.push(...args)}
  add(x){this.append(x)}
  replaceChildren(){this.children=[]}
}
const elements = Object.fromEntries([...html.matchAll(/id="(\w+)"/g)].map(m=>[m[1],new Element()]));
elements.period.value='12';
const form=new Element();
const document={getElementById:id=>elements[id],createElement:()=>new Element(),querySelector:()=>form};
require('node:vm').runInNewContext(script,{document,Option:Element},{timeout:3000});
const value=i=>elements.cards.children[i].children[1].textContent;
assert.equal(value(1),'343,030,772');
assert.equal(value(2),'$136.64');
assert.equal(elements.bars.children.length,10);
elements.bars.children[0].onclick();
assert.equal(elements.state.value,'CA');
elements.state.value='NE';elements.mode.value='FFSU';form.onchange();
assert.equal(value(0),'Unavailable');
elements.state.value='';elements.mode.value='';elements.period.value='2';form.onchange();
assert.equal(value(1),'161,658,664');
console.log('Dashboard checks passed');
