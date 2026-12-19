'use strict';
const WEEK=604800000;
function ensure(ok,message='Invalid workbook. Save a single sheet of values as XLSX or CSV.') {
  if(!ok) throw new Error(message);
}
function parseCSV(text){
  const rows=[];
  let field='',row=[],quoted=false,closed=false;
  for(let i=0;i<=text.length;i++){
    const c=i===text.length?'\n':text[i];
    if(quoted){
      if(c!=='"') field+=c;
      else if(text[i+1]==='"'){field+='"';i++}
      else {quoted=false;closed=true}
    }else if(c===','||c==='\r'||c==='\n'){
      row.push(field);field='';closed=false;
      ensure(row.length<=5,'Use at most five columns.');
      if(c!==','){
        if(row.length>1||row[0].trim()) rows.push(row);
        row=[];
        if(c==='\r'&&text[i+1]==='\n')i++;
      }
    }else{
      ensure(!closed,'Unexpected text after a quoted field.');
      if(c==='"'){ensure(!field,'Invalid CSV quote.');quoted=true}
      else field+=c;
    }
    ensure(field.length<=256 && rows.length<=5201,'File exceeds the template limits.');
  }
  ensure(!quoted,'Unclosed CSV quote.');
  return rows;
}
function weeklyData(rows,excel=false){
  const head=(rows[0]||[]).map(x=>x.trim().toLowerCase());
  const keys=['week','sku','product','units'];
  const priced=head.includes('revenuegbp');
  if(priced)keys.push('revenuegbp');
  ensure(head.length===keys.length && keys.every(k=>head.includes(k)),'Use Week, SKU, Product, Units and optionally RevenueGBP.');
  const records=new Map(), dates=new Set();
  for(let i=1;i<rows.length;i++){
    const msg='Data row '+(i+1)+' — ';
    ensure(rows[i].length===keys.length,msg+'column count differs from the header.');
    let [week,sku,name,qty,sales]=keys.map(k=>rows[i][head.indexOf(k)].trim());
    if(excel && /^\d{1,5}$/.test(week))
      week=new Date(Date.UTC(1899,11,30)+Number(week)*86400000).toISOString().slice(0,10);
    const d=new Date(week+'T00:00:00Z');
    ensure(/^(19[1-9]\d|20\d\d)-\d\d-\d\d$/.test(week) && Number.isFinite(+d)
      && d.toISOString().slice(0,10)===week && d.getUTCDay()===1,msg+'use a Monday such as 2025-01-06.');
    ensure(/^[a-zA-Z0-9_.-]{1,40}$/.test(sku),msg+'invalid SKU.');
    ensure(name && name.length<=100 && !/[\x00-\x1f]/.test(name),msg+'check the product name.');
    ensure(/^\d+$/.test(qty)&&Number(qty)<=1e8,msg+'units must be a non-negative integer up to 100 million.');
    if(!records.has(sku)) records.set(sku,{sku,name,byWeek:new Map()});
    const item=records.get(sku);
    ensure(item.name===name,msg+'product name changed for the same SKU.');
    ensure(!item.byWeek.has(+d),msg+'duplicate SKU and week.');
    let pence=null;
    if(priced){
      ensure(/^\d{1,10}(?:\.\d{1,2})?$/.test(sales),msg+'enter nonnegative GBP with up to two decimal places.');
      const [whole,part='']=sales.split('.');
      pence=Number(whole)*100+Number(part.padEnd(2,'0'));
      ensure(Number(qty)>0||pence===0,msg+'sales require units.');
    }
    item.byWeek.set(+d,{units:Number(qty),pence});dates.add(+d);
    ensure(records.size<=100 && dates.size<=52,'Use up to 100 SKUs and 52 weeks.');
  }
  const weeks=[...dates].sort((a,b)=>a-b);
  ensure(weeks.length>=8 && weeks.every((t,i)=>t===weeks[0]+i*WEEK),'Include 8–52 consecutive Mondays.');
  const items=Array.from(records.values(),({sku,name,byWeek})=>{
    ensure(byWeek.size===weeks.length,'Every SKU needs every week. Enter 0 for confirmed zero sales.');
    return {sku,name,units:weeks.map(t=>byWeek.get(t).units),...(priced?{pence:weeks.map(t=>byWeek.get(t).pence)}:{})};
  });
  return {items,start:weeks[0]};
}
const decode=bytes=>new TextDecoder('utf-8',{fatal:true}).decode(bytes);
async function readSales(file){
  ensure(file.size>0 && file.size<=2097152,'Choose a nonempty file up to 2 MiB.');
  const excel=/\.xlsx$/i.test(file.name);
  ensure(excel||/\.csv$/i.test(file.name),'Choose an .xlsx or .csv file.');
  const bytes=new Uint8Array(await file.arrayBuffer());
  return weeklyData(excel?await sheetRows(bytes):parseCSV(decode(bytes)),excel);
}
if(typeof module!=='undefined')module.exports={parseCSV,weeklyData,readSales,zipReader};

// Read only the named workbook parts in memory, never extract paths to disk.
function zipReader(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true);
  const end=bytes.length-22, entries=new Map();
  ensure(end>=0 && u32(end)===0x06054b50 && !u16(end+20) && !u32(end+4));
  const count=u16(end+10);
  let p=u32(end+16), total=0;
  ensure(count<=128 && p+u32(end+12)===end);
  for(let i=0;i<count;i++){
    ensure(p+46<=end && u32(p)===0x02014b50 && !(u16(p+8)&1));
    const length=u16(p+28),name=decode(bytes.subarray(p+46,p+46+length));
    const size=u32(p+24),packed=u32(p+20),at=u32(p+42),method=u16(p+10);
    total+=size;
    ensure(size<=4000000 && total<=12000000,'Workbook expands beyond the size limit.');
    ensure(!entries.has(name) && !/vbaproject|externallinks/i.test(name));
    entries.set(name,{at,size,packed,method,crc:u32(p+16)});
    p+=46+length+u16(p+30)+u16(p+32);
  }
  ensure(p===end);
  return async name=>{
    if(!entries.has(name))return null;
    const {at,size,packed,method,crc}=entries.get(name);
    ensure(at+30<=bytes.length && u32(at)===0x04034b50 && [0,8].includes(method) && method===u16(at+8));
    const start=at+30+u16(at+26)+u16(at+28);
    ensure(start+packed<=u32(end+16) && decode(bytes.subarray(at+30,at+30+u16(at+26)))===name);
    const raw=bytes.subarray(start,start+packed);
    let out=raw;
    if(method===8){
      out=new Uint8Array(size);
      const stream=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      const reader=stream.getReader();
      let offset=0;
      for(;;){
        const {done,value}=await reader.read();
        if(done)break;
        if(offset+value.length>size){await reader.cancel();ensure(false)}
        out.set(value,offset);offset+=value.length;
      }
      ensure(offset===size);
    }
    ensure(out.length===size);
    let checksum=-1;
    for(const byte of out){
      checksum^=byte;
      for(let bit=0;bit<8;bit++)checksum=(checksum>>>1)^((checksum&1)?0xedb88320:0);
    }
    ensure((~checksum>>>0)===crc,'Workbook integrity check failed.');
    return decode(out);
  };
}
async function sheetRows(bytes){
  const read=zipReader(bytes);
  function xml(s){
    ensure(s && !/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(s));
    const doc=new DOMParser().parseFromString(s,'application/xml');
    ensure(!doc.querySelector('parsererror'));
    return doc;
  }
  const tags=(node,tag)=>Array.from(node.getElementsByTagNameNS('*',tag));
  const book=xml(await read('xl/workbook.xml')), sheets=tags(book,'sheet');
  ensure(sheets.length===1,'Import one worksheet at a time.');
  ensure(!/^(1|true)$/i.test(tags(book,'workbookPr')[0]?.getAttribute('date1904')),'Use the Excel 1900 date system.');
  const id=Array.from(sheets[0].attributes).find(a=>a.localName==='id')?.value;
  const rels=xml(await read('xl/_rels/workbook.xml.rels'));
  const target=tags(rels,'Relationship').find(r=>r.getAttribute('Id')===id)?.getAttribute('Target');
  ensure(id && /^(\/xl\/)?worksheets\/sheet\d+\.xml$/.test(target));
  const sheet=xml(await read(target.startsWith('/')?target.slice(1):'xl/'+target));
  ensure(!tags(sheet,'f').length,'Replace formulas with values before importing.');
  const strings=await read('xl/sharedStrings.xml');
  const rich=x=>tags(x,'t').map(t=>t.textContent).join('');
  const shared=strings?tags(xml(strings),'si').map(rich):[];
  const rows=[];
  for(const r of tags(sheet,'row')){
    const row=Array(rows[0]?.length||4).fill(''),seen=new Set();
    for(const c of tags(r,'c')){
      const type=c.getAttribute('t')||'n';
      let v=type==='inlineStr'?rich(c):tags(c,'v')[0]?.textContent;
      if(v===undefined)continue;
      const ref=c.getAttribute('r');
      ensure(/^[A-E]\d+$/.test(ref) && !seen.has(ref[0]),'Use only columns A through E.');
      seen.add(ref[0]);
      if(type==='s'){
        ensure(/^\d+$/.test(v)&&Number(v)<shared.length);
        v=shared[Number(v)];
      }else if(type==='d')v=v.replace(/T00:00:00(?:\.0+)?Z?$/,'');
      else ensure(['n','inlineStr','str'].includes(type));
      if(ref[0]==='E' && row.length<5 && rows.length)throw Error('Missing fifth header.');
      row[ref.charCodeAt(0)-65]=v;
    }
    if(row.some(Boolean))rows.push(row);
    ensure(rows.length<=5201);
  }
  return rows;
}
