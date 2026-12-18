import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {Workbook,SpreadsheetFile,FileBlob}=require('@oai/artifact-tool');
const data=require('./data.json');
const {analyse}=require('./engine.js');
const out=process.argv[2]||'outputs/analystai';
await fs.mkdir(out,{recursive:true});
const file=out+'/AnalystAI.xlsx';
const wb=Workbook.create();
const [d,p,s]=['Dashboard','Products','Sales'].map(x=>wb.worksheets.add(x));
const R=(sh,a)=>sh.getRange(a),V=(sh,a,v)=>R(sh,a).values=[[v]],F=(sh,a,v)=>R(sh,a).formulas=[['='+v]];
const navy='#103C35',teal='#147961',pale='#DFF0E9',font='Helvetica Neue',num='#,##0;[Red](#,##0);0',pct='0.0%;[Red](0.0%);0.0%',date='dd mmm yyyy';
function init(sh,end,h,title,widths){
 sh.showGridLines=false;
 const r=R(sh,'A2:'+end+h);
 r.format.font={name:font,size:10,color:'#153B35'};
 r.format.verticalAlignment='center';r.format.rowHeight=14;
 widths.forEach((w,i)=>sh.getCell(1,i).format.columnWidth=w);
 V(sh,'B2',title);V(sh,'B3',sh.name);
 R(sh,'B2:'+end+'2').format.borders={bottom:{style:'thin',color:'#7FB6A5'}};
 R(sh,'B2').format.font={name:font,size:14,bold:true,color:navy};
 R(sh,'B2').format.rowHeight=24;R(sh,'B3').format.font.color=teal;
}
function head(sh,addr,vals){
 const a=R(sh,addr);a.values=[vals];a.format.fill='#F2F2F2';a.format.font.bold=true;a.format.horizontalAlignment='center';
}
function band(sh,row,end,label){
 const r=R(sh,'B'+row+':'+end+row);r.format.fill=navy;r.format.font.color='#FFFFFF';r.format.font.bold=true;
 V(sh,'B'+row,label);V(sh,'A'+row,'x');R(sh,'A'+row).format.font.color='#CAD9D6';R(sh,'B'+(row+1)).format.rowHeight=6;
}
function fmt(sh,addr,code){const r=R(sh,addr);r.setNumberFormat(code);r.format.horizontalAlignment='right'}
const widths=[2.83203125,16,42,16,16,16,15,15];
init(d,'H',37,'AnalystAI retail sales',widths);
init(p,'I',30,'Product performance',[...widths,16]);
init(s,'X',59,'Weekly units sold',[2.83203125,19,16,...data.map(()=>13)]);
d.tabColor=navy;p.tabColor=teal;
V(s,'B5','D. Chen, UCI Online Retail (CC BY 4.0). AnalystAI uses 20 products across 52 complete weeks. Cancellations are excluded.');
V(s,'B6','Edit unit counts in D8:W59. Each row starts on Monday. Use zero only for confirmed zero sales.');
head(s,'B7:W7',['Week starting','Total units',...data.map(x=>x.sku)]);
R(s,'D8:W59').values=Array.from({length:52},(_,i)=>data.map(x=>x.units[i]));
R(s,'B8:B59').values=Array.from({length:52},(_,i)=>[Date.UTC(2010,11,6+7*i)/86400000+25569]);
R(s,'C8:C59').formulas=data[0].units.map((_,i)=>['=SUM(D'+(8+i)+':W'+(8+i)+')']);
fmt(s,'B8:B59',date);fmt(s,'C8:W59',num);R(s,'D8:W59').format.font.color='#184599';R(s,'C8:C59').format.fill=pale;
s.dataValidations.add({range:'D8:W59',rule:{type:'whole',operator:'between',formula1:0,formula2:100000000}});
s.freezePanes.freezeRows(7);s.freezePanes.freezeColumns(3);
V(d,'B5','Weeks');V(d,'C5',4);R(d,'C5').dataValidation={rule:{type:'list',values:['4','8','13','26']}};
R(d,'C5').format.fill='#FFE8A9';R(d,'C5').format.font.color='#1343AE';R(d,'C5').format.horizontalAlignment='center';
V(d,'D5','Choose 4, 8, 13 or 26 weeks to compare equal periods.');
V(p,'B5','Weeks');F(p,'C5','Dashboard!C5');V(p,'D5','Prior start');F(p,'E5','Sales!B59+7-14*C5');V(p,'F5','Current start');F(p,'G5','Sales!B59+7-7*C5');V(p,'H5','Through');F(p,'I5','Sales!B59+6');
for(const x of ['E5','G5','I5'])fmt(p,x,date);
head(p,'B7:I7',['SKU','Product','Prior units','Current units','Unit change','Growth','Unit rank','Change rank']);
const dates='Sales!$B$8:$B$59';
for(let i=0;i<20;i++){
 const c=String.fromCharCode(68+i),n=i+8,x='Sales!'+c+'8:'+c+'59';
 F(p,'B'+n,'Sales!'+c+'7');V(p,'C'+n,data[i].name);
 F(p,'D'+n,'SUMIFS('+x+','+dates+',">="&$E$5,'+dates+',"<"&$G$5)');
 F(p,'E'+n,'SUMIFS('+x+','+dates+',">="&$G$5)');
 F(p,'F'+n,'E'+n+'-D'+n);F(p,'G'+n,'IFERROR(F'+n+'/D'+n+',"n.a.")');
 for(const [dst,src] of [['H','E'],['I','F']])F(p,dst+n,'COUNTIF('+src+'$8:'+src+'$27,">"&'+src+n+')+COUNTIF('+src+'$8:'+src+n+','+src+n+')');
}
V(p,'B28','Total');for(const c of 'DEF')F(p,c+'28','SUM('+c+'8:'+c+'27)');
F(p,'G28','IFERROR(F28/D28,"n.a.")');fmt(p,'D8:F28',num);fmt(p,'G8:G28',pct);
R(p,'B28:I28').format.fill=pale;R(p,'B28:I28').format.font.bold=true;
p.freezePanes.freezeRows(7);V(p,'B30','Change rank orders products by unit change. Ties follow the order in the source data.');
head(d,'B7:H7',['Start','Through','Prior units','Current units','Unit change','Growth','Prior start']);
R(d,'B8:H8').formulas=[['=Products!G5','=Products!I5','=Products!D28','=Products!E28','=Products!F28','=Products!G28','=Products!E5']];
fmt(d,'B8:C8',date);fmt(d,'H8',date);fmt(d,'D8:F8',num);fmt(d,'G8',pct);
R(d,'B8:H8').format.fill=pale;R(d,'B8:H8').format.font.bold=true;
band(d,24,'H','Largest changes in units sold');
head(d,'B26:H26',['SKU','Product','Prior units','Current units','Unit change','Growth','Unit rank']);
for(let i=0;i<6;i++){
 const row=27+i;
 for(const c of 'BCDEFGH')F(d,c+row,'INDEX(Products!'+c+'$8:'+c+'$27,MATCH('+(i<3?i+1:15+i)+',Products!$I$8:$I$27,0))');
}
fmt(d,'D27:F32',num);fmt(d,'G27:G32',pct);
V(d,'B34','The table shows the three highest and three lowest unit changes. See Products for all 20 SKUs.');
V(d,'B35','The trend shows the final 13 weeks. The comparison chart follows the selected window.');
F(d,'B36','IF(COUNT(Sales!D8:W59)<>1040,"Check Sales for missing unit counts.",IF(OR(C5=4,C5=8,C5=13,C5=26),"","Choose a valid window."))');
R(d,'B36').format.font.color='#B13D26';
for(const [sh,a] of [[d,'F27:F32'],[p,'F8:F27']])sh.getRange(a).conditionalFormats.add('cellIs',{operator:'lessThan',formula:0,format:{fill:'#FCEBE7',font:{color:'#A33B22'}}});
wb.recalculate();
function chart(type,start,end,title,cat,series){
 const ch=d.charts.add(type);ch.setPosition(start,end);ch.title=title;ch.titleTextStyle.typeface=font;ch.titleTextStyle.fontSize=12;ch.hasLegend=series.length>1;
 if(ch.hasLegend)ch.legend={position:'top',textStyle:{typeface:font,fontSize:10}};
 for(const [label,ref,color] of series){
 const t=ch.series.add(label);t.categoryFormula=cat;t.formula=ref;t.fill=color;if(type==='line')t.line={fill:color,width:2,style:'solid'}
 }
 ch.xAxis={axisType:'textAxis',textStyle:{typeface:font,fontSize:10}};
 ch.yAxis={numberFormatCode:'#,##0',numberFormatSourceLinked:false,textStyle:{typeface:font,fontSize:10}};
}
head(s,'X7',['Chart label']);R(s,'X7').format.columnWidth=16;
for(let n=47;n<=59;n++)F(s,'X'+n,'TEXT(B'+n+',"d mmm")');
chart('line','B10','D22','Weekly units sold in the final 13 weeks','Sales!$X$47:$X$59',[['Units','Sales!$C$47:$C$59',teal]]);
chart('bar','E10','H22','Units by SKU for the six products below','Dashboard!$B$27:$B$32',[['Prior','Dashboard!$D$27:$D$32','#91B9B3'],['Current','Dashboard!$E$27:$E$32',navy]]);
wb.recalculate();
console.log((await wb.inspect({kind:'table',range:'Dashboard!B8:H8',include:'values,formulas',tableMaxRows:1,tableMaxCols:7})).ndjson);
console.log((await wb.inspect({kind:'match',searchTerm:'#REF!|#DIV/0!|#VALUE!|#NAME|#N/A|#NUM!|#NULL!',options:{useRegex:true,maxResults:3}})).ndjson);
await (await SpreadsheetFile.exportXlsx(wb)).save(file);
for(const [sheetName,range] of [['Dashboard','A1:H36'],['Products','A1:I12'],['Sales','A1:J12']]){
 const png=await wb.render({sheetName,range,scale:1,format:'png'});await fs.writeFile(out+'/'+sheetName+'.png',new Uint8Array(await png.arrayBuffer()));
}
const copy=await SpreadsheetFile.importXlsx(await FileBlob.load(file));
const dash=copy.worksheets.getItem('Dashboard');
for(const n of [4,8,13,26]){
 V(dash,'C5',n);copy.recalculate();const a=analyse(data,n,'gains');
 const row=R(dash,'D8:F8').values[0];console.log(n,row,R(dash,'B27:C27').values);
 assert.deepEqual(row,[a.prior,a.now,a.delta]);assert.deepEqual(R(dash,'F27:F32').values.flat(),[...a.rows.map(r=>r.delta).sort((x,y)=>y-x).slice(0,3),...a.rows.map(r=>r.delta).sort((x,y)=>y-x).slice(-3)]);
 assert.equal(R(dash,'B27').values[0][0],a.ranked[0].sku);
}
const sales=copy.worksheets.getItem('Sales');
V(dash,'C5',4);V(sales,'D59',0);copy.recalculate();
assert.equal(R(dash,'E8').values[0][0],46426-data[0].units[51]);
V(sales,'D59',null);copy.recalculate();assert.match(R(dash,'B36').values[0][0],/missing/);
V(sales,'D59',data[0].units[51]);copy.recalculate();
assert.equal(R(dash,'E8').values[0][0],46426);
console.log('Verified input changes');
