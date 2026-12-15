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
}finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:4})}
