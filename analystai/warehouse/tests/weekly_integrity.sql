select sku from {{ ref('fct_sales') }}
group by sku
having count(*) <> 52 or count(distinct week_no) <> 52
   or min(week_no) <> 1 or max(week_no) <> 52
   or min(units) < 0 or min(pence) < 0
   or count(*) filter (where units=0 and pence<>0) > 0
