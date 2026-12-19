select 1 as invalid
where (select count(*) from {{ ref('dim_product') }}) <> 20
   or (select count(*) from {{ ref('fct_sales') }}) <> 1040
   or (select count(*) from {{ ref('product_performance') }}) <> 80
   or (select count(*) from {{ ref('executive_summary') }}) <> 4
