select p.sku, p.product, periods.weeks,
  sum(s.units) filter (where week_no>52-weeks) as units,
  sum(s.pence) filter (where week_no>52-weeks) as gross_pence,
  sum(s.pence) filter (where week_no<=52-weeks) as prior_pence,
  sum(s.demand_alert) filter (where week_no>52-weeks) as alerts
from {{ ref('fct_sales') }} s
join {{ ref('dim_product') }} p using (sku)
cross join (values (4),(8),(13),(26)) periods(weeks)
where week_no>52-2*weeks
group by p.sku,p.product,periods.weeks
