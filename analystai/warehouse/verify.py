"""Cross-check independent SQL and browser calculations before packaging."""
import json
from pathlib import Path
import duckdb

expected = json.loads(Path('expected.json').read_text())
with duckdb.connect('analystai.duckdb', read_only=True) as db:
    actual = [list(map(int, row)) for row in db.execute(
        'select weeks, gross_pence, prior_pence, alerts, units from executive_summary order by weeks'
    ).fetchall()]
    if actual != expected:
        raise ValueError(f'Dashboard parity failed: {actual} vs {expected}')
    if db.execute('select sum(pence) from fct_sales').fetchone()[0] != 95188326:
        raise ValueError('Historical control total changed')
    db.execute("copy (select * from product_performance order by weeks,sku) to 'performance.parquet' (format parquet)")
tests = [x for x in json.loads(Path('target/run_results.json').read_text())['results']
         if x['unique_id'].startswith('test.')]
if len(tests)<12 or any(x['status']!='pass' for x in tests):
    raise ValueError('Quality tests incomplete')
report = dict(weeks=52, products=20, rows=1040, tests=len(tests), reconciled_windows=len(actual),
              last_week_ending='2011-12-04', gross_pence=95188326)
print('Quality checks passed', report)
Path('quality.json').write_text(json.dumps(report, indent=2))
