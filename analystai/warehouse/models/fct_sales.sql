with base as (
  select sku, week_no, date '2010-12-06' + ((week_no - 1)*7)::integer as monday,
         units, pence,
         median(units) over prior_eight as baseline,
         mad(units) over prior_eight as dispersion
  from {{ ref('weekly_input') }}
  window prior_eight as (partition by sku order by week_no rows between 8 preceding and 1 preceding)
)
select *, case when week_no > 8 and abs(units-baseline) >
  greatest(5, baseline*0.25, 3.5*1.4826*dispersion) then 1 else 0 end as demand_alert
from base
