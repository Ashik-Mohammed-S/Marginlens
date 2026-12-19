select weeks, sum(gross_pence) as gross_pence, sum(prior_pence) as prior_pence,
       sum(alerts) as alerts, sum(units) as units,
       sum(gross_pence)/nullif(sum(prior_pence),0)-1 as growth,
       sum(gross_pence)/100.0/nullif(sum(units),0) as gbp_per_unit
from {{ ref('product_performance') }}
group by weeks
