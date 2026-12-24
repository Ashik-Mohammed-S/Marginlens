// Execute only a compiled plan against an isolated, in-memory SQLite snapshot.
const {DatabaseSync}=require('node:sqlite');
const {resolveAsk,sqlFor}=require('./questions.js');
const {validate}=require('./engine.js');
function querySnapshot(items,start,plan){
  validate(items);
  const {sql,params}=sqlFor(plan,start,items[0].units.length);
  const db=new DatabaseSync(':memory:',{allowExtension:false});
  try{
    db.exec('CREATE TABLE weekly_sales(week TEXT, sku TEXT, product TEXT, units INTEGER, PRIMARY KEY(week,sku)) STRICT');
    const insert=db.prepare('INSERT INTO weekly_sales VALUES(?,?,?,?)');
    for(const item of items)item.units.forEach((value,i)=>
      insert.run(new Date(start+i*604800000).toISOString().slice(0,10),item.sku,item.name,value));
    db.exec('PRAGMA query_only = ON');
    return db.prepare(sql).all(params);
  }finally{db.close()}
}
module.exports=querySnapshot;
if(require.main===module){
  const items=require('./data.json'),start=Date.UTC(2010,11,6);
  const plan=resolveAsk(process.argv.slice(2).join(' ')||'What drove growth?',null,items,4);
  if(!plan)throw Error('Unsupported question. Try "Best week for the last 8 weeks"');
  console.table(querySnapshot(items,start,plan));
}
