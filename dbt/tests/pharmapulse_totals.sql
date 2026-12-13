select 1 as invalid
from {{ ref('pharmapulse_quarters') }}
having count(*) <> 184
    or count(distinct (year,quarter,state,utilization_type)) <> 184
    or sum(source_rows) <> 2393136
    or sum(prescriptions) <> 343030772
    or sum(total_reimbursed) <> 46872952759.31
    or count(*) filter (where suppression_rate = 1 and
        (total_reimbursed is not null or paid_per_rx is not null or prescriptions is not null)) > 0
