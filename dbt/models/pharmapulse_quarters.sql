-- Use the pinned public snapshot only. Never join this to the synthetic sales.
with source as (
    select * from read_csv('../pharmapulse/2024.csv', header=true,
        columns={'year':'integer','quarter':'integer','state':'varchar',
        'utilization_type':'varchar','source_rows':'bigint','suppressed_rows':'bigint',
        'prescriptions':'bigint','total_reimbursed':'decimal(18,2)',
        'medicaid_reimbursed':'decimal(18,2)','other_reimbursed':'decimal(18,2)'})
)
select year, quarter, state, utilization_type,
       source_rows, suppressed_rows, prescriptions, total_reimbursed,
       suppressed_rows / nullif(source_rows, 0) as suppression_rate,
       total_reimbursed / nullif(prescriptions, 0) as paid_per_rx,
       total_reimbursed - medicaid_reimbursed - other_reimbursed as component_gap,
       total_reimbursed - lag(total_reimbursed) over (
           partition by state, utilization_type order by year, quarter
       ) as quarterly_change
from source
