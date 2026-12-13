"""Run the generated file in an isolated Chrome job, checking actual user controls."""
import subprocess
import tempfile
from pathlib import Path

page = Path('retailiq/dist/index.html').read_text(encoding='utf8')
checks = """
<script>
function check(ok){if(!ok)throw Error('Dashboard check failed')}
check(el('chart').children.length===8);
check(el('sku').options.length===20);
check(el('wape').textContent==='43.08');
for(let i=0;i<20;i++){
 el('sku').selectedIndex=i;el('sku').dispatchEvent(new Event('change'));
 check(el('pairs').children.length===3);
 el('chart').firstChild.click();check(el('week').textContent.includes('10 Oct'));
 el('stock').value='999999';el('stock').dispatchEvent(new Event('input'));
 check(el('order').textContent==='0 units');
 el('short').value='0';el('short').dispatchEvent(new Event('input'));
 check(el('order').textContent==='Check inputs');
 el('short').value='4';el('stock').value='250';
}
check(document.documentElement.scrollWidth<=innerWidth+1);
document.title='PULSE_OK';
</script>
"""
with tempfile.TemporaryDirectory() as folder:
    trial = Path(folder)/'trial.html'
    trial.write_text(page.replace('</html>', checks+'</html>'), encoding='utf8')
    for width in [390, 1440]:
        args = ['google-chrome','--headless','--disable-gpu','--disable-background-networking',
                '--user-data-dir='+folder+'/profile',f'--window-size={width},1200']
        dom = subprocess.check_output(args+['--dump-dom',trial.as_uri()], timeout=40)
        if b'<title>PULSE_OK</title>' not in dom:
            raise ValueError('Browser interaction or layout check failed')
        subprocess.run(args+['--screenshot='+str(Path('retailiq/dist').resolve()/f'preview-{width}.png'),
                             Path('retailiq/dist/index.html').resolve().as_uri()], timeout=40, check=True)
        print('Chrome passed', width)
