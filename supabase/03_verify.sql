-- Run these queries after setup_and_seed.sql to verify the demo dataset.

select * from public.v_dashboard_summary;

select * from public.v_sales_trend
order by sale_date;

select * from public.v_sales_monthly
order by year_number, month_key;

select * from public.v_sales_quarterly
order by year_number, quarter_number;

select * from public.v_profit_by_category_brand
order by gross_profit desc;

select * from public.v_sales_by_region
order by revenue desc;

select * from public.v_sales_by_employee
order by revenue desc;

select * from public.v_sales_by_payment_method
order by revenue desc;

select * from public.v_top_products
order by revenue desc
limit 10;

select * from public.v_inventory_summary
order by product_name, warehouse_name;

select * from public.v_low_stock_products
order by product_name;

select * from public.v_purchase_summary
order by purchase_amount desc;

-- Expected initial counts for the seeded demo dataset:
select 'organizations' as table_name, count(*) as row_count from public.organizations
union all select 'products', count(*) from public.products
union all select 'customers', count(*) from public.customers
union all select 'staff', count(*) from public.staff
union all select 'suppliers', count(*) from public.suppliers
union all select 'warehouses', count(*) from public.warehouses
union all select 'purchase_orders', count(*) from public.purchase_orders
union all select 'sales_transactions', count(*) from public.sales_transactions
union all select 'transaction_items', count(*) from public.transaction_items
union all select 'payments', count(*) from public.payments
union all select 'inventory', count(*) from public.inventory
union all select 'fact_sales', count(*) from public.fact_sales
union all select 'fact_purchases', count(*) from public.fact_purchases
order by table_name;
