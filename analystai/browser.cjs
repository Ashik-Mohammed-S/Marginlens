const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {execFileSync}=require('node:child_process');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'analystai-'));
const exe=process.env.CHROME_BIN || (process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':'google-chrome');
async function verify(){
try{
  const file=path.join(dir,'app.html');
  fs.copyFileSync(process.argv[2]==='pages'?'pages/index.html':'dist/index.html',file);
  for(const width of [390,1280]){
    const html=execFileSync(exe,['--headless','--disable-gpu','--no-first-run','--user-data-dir='+dir,'--window-size='+width+',950','--dump-dom',pathToFileURL(file).href],{encoding:'utf8',timeout:30000,stdio:['ignore','pipe','pipe']});
    for(const text of ['Executive overview','46,426 units','Popcorn Holder','+7,296','aria-pressed="true"','<td>5,979</td>'])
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
    const ask=q=>{el('q').value=q;el('ask').requestSubmit()};
    const overview=el('overview');
    check(!overview.hidden&&overview.textContent.includes('46,426')&&overview.querySelectorAll('polyline').length===2,'overview');
    const briefDoc=()=>new DOMParser().parseFromString(executiveBrief(overview,'current','prior'),'text/html');
    const doc=briefDoc();
    check(doc.querySelectorAll('.priority').length===3,'stock review in export');
    check(doc.querySelectorAll('polyline').length===2&&doc.body.textContent.includes('46,426')&&doc.body.textContent.includes('Review before ordering')&&!doc.querySelector('script,form,a,iframe'),'offline brief');
    check(doc.body.textContent.includes('99,029.31')&&doc.body.textContent.includes('9 alerts'),'gross sales and unit alerts');
    const saved=el('saveReport').href;
    el('period').value='8';el('period').onchange();
    check(saved!==el('saveReport').href&&overview.textContent.includes('79,331'),'brief refresh');
    el('period').value='4';el('period').onchange();
    el('explore').click();
    ask('Forecast next week for SKU 22197');
    check(el('reply').textContent.includes('Popcorn Holder'),'route forecast');
    el('forecastText').value='Use ridge';el('plannerAsk').requestSubmit();
    check(el('reply').textContent.includes('22197')&&el('reply').textContent.includes('Log ridge'),'follow-up');
    panels[0].click();
    check(el('lead').textContent.includes('13,521') && el('focus').textContent.includes('7,296'),'brief');
    check(el('bars').children.length===8 && el('bars').children[1].className==='new','auto pairing');
    panels[1].click();
    check(insights.textContent.includes('9,496 units')&&insights.querySelectorAll('tbody tr').length===8,'forecast');
    insights.querySelectorAll('button')[4].click();
    check(insights.textContent.includes('39.1% weighted'),'ridge');
    choice.value='0';choice.onchange();
    check(!insights.textContent.includes('9,496 units'),'product forecast');
    panels[2].click();
    check(insights.textContent.includes('337 shared baskets')&&insights.querySelectorAll('article').length===3,'pairs');
    panels[0].click();
    const initial=el('exportBrief').href;
    el('view').value='timeline';el('view').onchange();
    check(el('bars').children[1].className==='' && el('exportBrief').href!==initial,'chart switch');
    el('view').value='auto';
    ask('What about 8 weeks?');
    check(el('total').textContent==='79,331 units' && el('period').value==='8','compare');
    ask('For SKU 22197');
    check(el('bindings').textContent.includes('22197') && el('statement').textContent.includes(':sku'),'SKU scope');
    ask('Best week?');
    check(el('statement').textContent.includes('GROUP BY week') && el('context').textContent.includes('22197'),'carry scope');
    check(!el('bars').classList.contains('paired') && el('focus').textContent.includes('weekly'),'timeline');
    ask('DELETE FROM weekly_sales');
    check(el('answer').hidden,'unsafe prompt');
    ask('For all products');
    check(!el('answer').hidden && !el('statement').textContent.includes(':sku'),'reset scope');
    el('period').value='26';
    await pickFile(new File([sampleRows.join('\\n')],'template.csv'));
    panels[2].click();
    check(choice.hidden&&!insights.textContent.includes('337 shared baskets'),'no demo pairs on imports');
    panels[1].click();
    check(insights.textContent.includes('28 complete weeks'),'short history');
    panels[0].click();
    panels[3].click();
    check(!briefDoc().body.textContent.includes('Popcorn')&&briefDoc().body.textContent.includes('Imported weekly sales'),'private brief');
    check(overview.textContent.includes('Needs 28 weeks')&&!overview.textContent.includes('Popcorn Holder'),'imported overview');
    panels[0].click();
    check(el('total').textContent==='100 units' && el('period').value==='4','CSV total');
    check(el('period').options[1].disabled && el('bars').children.length===8,'time scope');
    panels[3].click();
    check(overview.textContent.includes('Sales value unavailable')&&!overview.textContent.includes('99,029.31'),'no price fallback');
    const valued=sampleRows.map((row,i)=>row+(i?',10.25':',RevenueGBP')).join('\\n');
    await pickFile(new File([valued],'gross.csv'));
    check(overview.textContent.includes('£82.00')&&overview.textContent.includes('Needs 9 weeks'),'priced upload');
    panels[0].click();
    const book=s=>new File([Uint8Array.from(atob(s),c=>c.charCodeAt(0))],'sales.xlsx');
    await pickFile(book('${fixture().toString('base64')}'));
    check(el('total').textContent==='26 units' && el('headline').textContent==='Blue & Green','XLSX total');
    check(el('focus').textContent.includes('Blue & Green') && !el('focus').textContent.includes('Popcorn'),'import summary');
    check(el('dates').textContent.includes('2025') && el('evidence').textContent.includes('Blue & Green'),'dates');
    for(const b of el('chips').children){b.click();check(!el('answer').hidden,'question')}
    await pickFile(book('${fixture(true).toString('base64')}'));
    check(el('issue').textContent.includes('formulas') && el('total').textContent==='26 units','formula');
    el('reset').click();
    check(el('total').textContent==='46,426 units' && el('reset').hidden,'demo');
    return 'IMPORT_PASS';
  })().catch(e=>'IMPORT_FAIL '+e.message).then(message=>fetch('/result',{method:'POST',body:message}));
  `;
  const digest=require('node:crypto').createHash('sha256').update(js).digest('base64');
  // Only the temporary instrumented page may report to this loopback test server.
  const instrumented=page.replace(original,()=>js).replace(/sha256-[^']+/,()=> 'sha256-'+digest)
    .replace("default-src 'none';","default-src 'none'; connect-src 'self';");
  await new Promise((resolve,reject)=>{
    let chrome,finished=false;
    const server=require('node:http').createServer((req,res)=>{
      if(req.url==='/'&&req.method==='GET'){
        res.setHeader('Content-Type','text/html; charset=utf-8');
        return res.end(instrumented);
      }
      if(req.url==='/result'&&req.method==='POST'){
        let result='';
        req.on('data',b=>{if(result.length<1000)result+=b});
        req.on('end',()=>{
          res.end('ok');
          finish(result==='IMPORT_PASS'?null:Error(result));
        });
        return;
      }
      res.writeHead(404).end();
    });
    const timeout=setTimeout(()=>finish(Error('No completion signal from Chrome')),30000);
    function finish(error){
      if(finished)return;
      finished=true;clearTimeout(timeout);server.close();server.closeAllConnections();
      const done=()=>error?reject(error):resolve();
      if(chrome?.pid && chrome.exitCode===null && !chrome.signalCode){
        chrome.once('exit',done);chrome.kill();
      }else done();
    }
    server.on('error',finish);
    server.listen(0,'127.0.0.1',()=>{
      chrome=require('node:child_process').spawn(exe,['--headless','--disable-gpu','--no-first-run',
        '--user-data-dir='+path.join(dir,'integration'),'http://127.0.0.1:'+server.address().port+'/'],{stdio:'ignore'});
      chrome.on('error',finish);
      chrome.once('exit',()=>finish(Error('Chrome exited before reporting results')));
    });
  });
  console.log('CSV, XLSX, formula rejection and reset passed');
}finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:4})}
}
verify().catch(error=>{console.error(error);process.exitCode=1});
