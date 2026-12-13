"""Run the generated file in an isolated Chrome job, checking actual user controls."""
import subprocess
import tempfile
from pathlib import Path

page = Path('delivery/index.html').read_text(encoding='utf8')
checks = """
<script>
function check(ok){if(!ok)throw Error('Dashboard check failed')}
check(el('cards').textContent.includes('160,959,119'));
check(el('drugs').children.length===10);
check(el('trend').children.length===6);
el('trend').children[0].click();
check(el('cards').textContent.includes('183,082,902'));
el('bars').children[0].click();
check(el('state').value.length===2);
el('mode').value='FFSU';el('mode').dispatchEvent(new Event('change'));
check(el('coverage').textContent.length>0);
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
        subprocess.run(args+['--screenshot='+str(Path('delivery').resolve()/f'preview-{width}.png'),
                             Path('delivery/index.html').resolve().as_uri()], timeout=40, check=True)
        print('Chrome passed', width)
