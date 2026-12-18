// Minimal OOXML fixture with a deflated shared string table and numeric Excel dates.
const {crc32,deflateRawSync}=require('node:zlib');
function workbook(formula=false){
  const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const files={
    'xl/workbook.xml':'<workbook xmlns="'+ns+'" xmlns:r="urn:rels"><sheets><sheet name="Sales" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels':'<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/sharedStrings.xml':'<sst xmlns="'+ns+'"><si><t>Blue &amp; Green</t></si></sst>',
    'xl/worksheets/sheet1.xml':'<worksheet xmlns="'+ns+'"><sheetData><row r="1">'+
      ['Week','SKU','Product','Units'].map((s,i)=>'<c r="'+'ABCD'[i]+'1" t="inlineStr"><is><t>'+s+'</t></is></c>').join('')+
      '</row>'+Array.from({length:8},(_,i)=>{
        const r=i+2;
        return '<row r="'+r+'"><c r="A'+r+'"><v>'+(45663+i*7)+'</v></c>'+
          '<c r="B'+r+'"><v>12</v></c><c r="C'+r+'" t="s"><v>0</v></c>'+
          '<c r="D'+r+'">'+(formula?'<f>1+1</f>':'')+'<v>'+(i+1)+'</v></c></row>';
      }).join('')+'</sheetData></worksheet>'
  };
  const parts=[],central=[];
  let offset=0;
  for(const [key,value] of Object.entries(files)){
    const name=Buffer.from(key),body=Buffer.from(value),packed=deflateRawSync(body);
    const local=Buffer.alloc(30),index=Buffer.alloc(46);
    local.writeUInt32LE(0x04034b50);local.writeUInt16LE(20,4);local.writeUInt16LE(8,8);
    local.writeUInt32LE(crc32(body),14);local.writeUInt32LE(packed.length,18);
    local.writeUInt32LE(body.length,22);local.writeUInt16LE(name.length,26);
    index.writeUInt32LE(0x02014b50);local.copy(index,6,4);index.writeUInt32LE(offset,42);
    parts.push(local,name,packed);central.push(index,name);
    offset+=local.length+name.length+packed.length;
  }
  const end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(4,8);end.writeUInt16LE(4,10);
  end.writeUInt32LE(Buffer.concat(central).length,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...parts,...central,end]);
}
module.exports=workbook;
