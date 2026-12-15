const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {execFileSync}=require('node:child_process');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'analystai-'));
const exe=process.env.CHROME_BIN || (process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':'google-chrome');
try{
  const file=path.join(dir,'app.html');
  fs.copyFileSync('dist/index.html',file);
  for(const width of [390,1280]){
    const html=execFileSync(exe,['--headless','--disable-gpu','--no-first-run','--user-data-dir='+dir,'--window-size='+width+',950','--dump-dom',pathToFileURL(file).href],{encoding:'utf8',timeout:30000,stdio:['ignore','pipe','pipe']});
    for(const text of ['46,426 units','Popcorn Holder','+7,296','aria-pressed="true"','<td>5,979</td>'])
      if(!html.includes(text)) throw Error('Missing rendered result '+text);
    console.log('Chrome rendered the offline report at width',width);
  }
  // Add checks to a temporary copy only. Recompute its inline script digest.
  const fixture=require('./fixture.cjs');
  const page=fs.readFileSync(file,'utf8');
  const original=page.split('<script>')[1].split('</script>')[0];
  const js=original+`
  (async()=>{
    const check=(ok,msg)=>{if(!ok)throw Error(msg+' '+el('issue').textContent)};
    const pickFile=async f=>{
      const transfer=new DataTransfer();
      transfer.items.add(f);
      el('file').files=transfer.files;
      await el('file').onchange();
    };
    el('period').value='26';
    await pickFile(new File([sampleRows.join('\\n')],'template.csv'));
    check(el('total').textContent==='100 units' && el('period').value==='4','CSV total');
    check(el('period').options[1].disabled && el('bars').children.length===8,'time scope');
    const book=s=>new File([Uint8Array.from(atob(s),c=>c.charCodeAt(0))],'sales.xlsx');
    await pickFile(book('${fixture().toString('base64')}'));
    check(el('total').textContent==='26 units' && el('headline').textContent==='Blue & Green','XLSX total');
    check(el('dates').textContent.includes('2025') && el('evidence').textContent.includes('Blue & Green'),'dates');
    for(const b of el('chips').children){b.click();check(!el('answer').hidden,'question')}
    await pickFile(book('${fixture(true).toString('base64')}'));
    check(el('issue').textContent.includes('formulas') && el('total').textContent==='26 units','formula');
    el('reset').click();
    check(el('total').textContent==='46,426 units' && el('reset').hidden,'demo');
    document.body.textContent='IMPORT_PASS';
  })().catch(e=>document.body.textContent='IMPORT_FAIL '+e.message);
  `;
  const digest=require('node:crypto').createHash('sha256').update(js).digest('base64');
  fs.writeFileSync(file,page.replace(original,()=>js).replace(/sha256-[^']+/,()=> 'sha256-'+digest));
  const result=execFileSync(exe,['--headless','--disable-gpu','--no-first-run','--user-data-dir='+dir,'--virtual-time-budget=8000','--dump-dom',pathToFileURL(file).href],{encoding:'utf8',timeout:30000,stdio:['ignore','pipe','pipe']});
  if(!result.includes('<body>IMPORT_PASS</body>'))throw Error(result.match(/<body>IMPORT_FAIL[^<]*/)?.[0]||'Import did not finish');
  console.log('CSV, XLSX, formula rejection and reset passed');
}finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:4})}
