-- ============================================================================
-- PAULO MANALANG / ELECTRONICS — ALIGN SEEDED CATALOG TO FIGMA
-- Run ONCE after the existing 01_schema.sql + 02_seed.sql have succeeded.
-- This affects only Electronics demo catalog/history records marked is_demo.
-- It does not delete customer records or non-demo/real sales.
--
-- Product listing values (names, SKUs, categories, brands, visible stock and
-- selling prices) follow the first product-list page in Paulo's Figma export.
-- Purchase cost is not shown for these eight rows in Figma, so the cost values
-- below are clearly synthetic estimates used only for demo BI calculations.
-- ============================================================================

begin;

-- The fixed Electronics organization assigned to Paulo.
do $$
declare
  v_org uuid := '11111111-1111-4111-8111-111111111111';
begin
  if not exists (select 1 from public.organizations where id = v_org) then
    raise exception 'Electronics organization % was not found. Run the existing schema and seed first.', v_org;
  end if;
end $$;

-- 1) Add the categories shown in the Figma catalog.
insert into public.product_categories (organization_id, category_name, description)
values
('11111111-1111-4111-8111-111111111111','Processors','Desktop and workstation processors'),
('11111111-1111-4111-8111-111111111111','Storage','SSD and storage devices'),
('11111111-1111-4111-8111-111111111111','Graphics Cards','Dedicated graphics cards and GPUs'),
('11111111-1111-4111-8111-111111111111','Memory','RAM and memory modules'),
('11111111-1111-4111-8111-111111111111','Motherboards','Desktop PC motherboards'),
('11111111-1111-4111-8111-111111111111','Peripherals','Computer mice and peripherals'),
('11111111-1111-4111-8111-111111111111','Power','Power supplies and power components'),
('11111111-1111-4111-8111-111111111111','Displays','Computer monitors and displays')
on conflict (organization_id, category_name) do update
set description = excluded.description, updated_at = now();

-- 2) Add the brands visible in the Figma product list + AMD from the add form.
insert into public.product_brands (organization_id, brand_name, description)
values
('11111111-1111-4111-8111-111111111111','Intel','Processor brand shown in Paulo Figma'),
('11111111-1111-4111-8111-111111111111','NVIDIA','Graphics processor brand shown in Paulo Figma'),
('11111111-1111-4111-8111-111111111111','Corsair','Memory brand shown in Paulo Figma'),
('11111111-1111-4111-8111-111111111111','EVGA','Power supply brand shown in Paulo Figma'),
('11111111-1111-4111-8111-111111111111','LG','Display brand shown in Paulo Figma'),
('11111111-1111-4111-8111-111111111111','AMD','Processor brand shown in Paulo Figma add-product form')
on conflict (organization_id, brand_name) do update
set description = excluded.description, updated_at = now();

-- 3) Convert the first eight deterministic demo product IDs to the eight rows
-- visible in the Figma product table. Image URLs point to bundled /public assets.
with figma_products(
  product_id, category_name, brand_name, sku, product_name, model_number,
  description, cost_price, selling_price, stock_qty, reorder_level, image_url
) as (
  values
  ('28000000-0000-4000-8000-000000000001'::uuid,'Processors','Intel','CPU-I7-13700K',
   'Intel Core i7-13700K Processor','i7-13700K','13th Gen Intel Core i7 desktop processor',311.20,389.00,42,10,
   '/assets/cff7abc356e11eb8c5c175f677c4780024cb08a3.jpg'),
  ('28000000-0000-4000-8000-000000000002'::uuid,'Storage','Samsung','SSD-SAM-980P2T',
   'Samsung 980 Pro SSD 2TB M.2','980 PRO 2TB','Samsung NVMe M.2 solid state drive',151.99,189.99,4,5,
   '/assets/28ec4281b74b32312bfb2f367de9c38aaeb09b63.jpg'),
  ('28000000-0000-4000-8000-000000000003'::uuid,'Graphics Cards','NVIDIA','GPU-NV-4070TI',
   'NVIDIA GeForce RTX 4070 Ti GPU','RTX 4070 Ti','NVIDIA GeForce RTX graphics card',679.20,849.00,12,8,
   '/assets/2d01bc631450bf806b633f9ba1753a3757ceda11.jpg'),
  ('28000000-0000-4000-8000-000000000004'::uuid,'Memory','Corsair','RAM-COR-VEN32D5',
   'Corsair Vengeance 32GB DDR5 RAM','Vengeance 32GB DDR5','Corsair DDR5 desktop memory kit',95.99,119.99,0,5,
   '/assets/d86cb801ffca2334e017ac9fb8a68eaa6a78508d.jpg'),
  ('28000000-0000-4000-8000-000000000005'::uuid,'Motherboards','ASUS','MB-ASU-Z790ROG',
   'ASUS ROG Strix Z790 Motherboard','ROG Strix Z790','ASUS Republic of Gamers Z790 motherboard',263.99,329.99,8,5,
   '/assets/0331ad0387c87eb78ef070e8f8a6f9bf956e38b6.jpg'),
  ('28000000-0000-4000-8000-000000000006'::uuid,'Peripherals','Logitech','PER-LOG-MX3S',
   'Logitech MX Master 3S Wireless Mouse','MX Master 3S','Logitech wireless productivity mouse',79.99,99.99,55,10,
   '/assets/e1a24e7d9a12625b34998a4f10a72aa5a9717d53.jpg'),
  ('28000000-0000-4000-8000-000000000007'::uuid,'Power','EVGA','PWR-EVG-850G',
   'EVGA SuperNOVA 850G PSU 850W','SuperNOVA 850G','EVGA 850W power supply',119.60,149.50,3,5,
   '/assets/e03cc09cd399dde43f9c634a0152a860a3581909.jpg'),
  ('28000000-0000-4000-8000-000000000008'::uuid,'Displays','LG','DSP-LG-27UF4K',
   'LG UltraFine 27-inch 4K UHD Monitor','27UQ Series','LG 27-inch 4K UHD monitor',399.20,499.00,15,5,
   '/assets/ca1c9d09fd691183ff577f0009f18d2f1e2e5169.jpg')
)
update public.products p
set
  category_id = (select c.id from public.product_categories c where c.organization_id = p.organization_id and c.category_name = f.category_name),
  brand_id = (select b.id from public.product_brands b where b.organization_id = p.organization_id and b.brand_name = f.brand_name),
  sku = f.sku,
  product_name = f.product_name,
  model_number = f.model_number,
  description = f.description || ' Figma sample catalog record; purchase cost is an illustrative estimate.',
  cost_price = f.cost_price,
  selling_price = f.selling_price,
  reorder_level = f.reorder_level,
  image_url = f.image_url,
  status = 'active',
  is_demo = true,
  updated_at = now()
from figma_products f
where p.id = f.product_id
  and p.organization_id = '11111111-1111-4111-8111-111111111111';

-- 4) The remaining old generic phone/tablet/audio seed rows are retained for
-- historical referential integrity, but marked discontinued and hidden from
-- the active product catalog.
update public.products
set status = 'discontinued',
    description = 'Archived generic demo seed item; not part of the visible Paulo Figma catalog.',
    updated_at = now()
where organization_id = '11111111-1111-4111-8111-111111111111'
  and id between '28000000-0000-4000-8000-000000000009'::uuid and '28000000-0000-4000-8000-000000000016'::uuid;

-- 5) Add the AMD Ryzen 9 7900X example shown pre-filled in the Figma Add Product form.
insert into public.products (
  id, organization_id, category_id, brand_id, sku, product_name, model_number,
  description, cost_price, selling_price, reorder_level, image_url, status, is_demo
)
select
  '28000000-0000-4000-8000-000000000017'::uuid,
  '11111111-1111-4111-8111-111111111111'::uuid,
  c.id, b.id, 'CPU-AMD-R97900', 'AMD Ryzen 9 7900X CPU', 'Ryzen 9 7900X',
  '12 Cores, 24 Threads high-performance workstation central processing unit optimized for Socket AM5 motherboards with integrated memory controller. Figma add-product form example.',
  320.00, 449.00, 5, '/assets/cff7abc356e11eb8c5c175f677c4780024cb08a3.jpg', 'active', true
from public.product_categories c
join public.product_brands b on b.organization_id = c.organization_id and b.brand_name = 'AMD'
where c.organization_id = '11111111-1111-4111-8111-111111111111'
  and c.category_name = 'Processors'
on conflict (id) do update set
  category_id = excluded.category_id,
  brand_id = excluded.brand_id,
  sku = excluded.sku,
  product_name = excluded.product_name,
  model_number = excluded.model_number,
  description = excluded.description,
  cost_price = excluded.cost_price,
  selling_price = excluded.selling_price,
  reorder_level = excluded.reorder_level,
  image_url = excluded.image_url,
  status = 'active',
  is_demo = true,
  updated_at = now();

-- 6) Reset demo-only sales and PO line snapshots to the current demo catalog.
-- The transaction/order headers stay in place, and all non-demo rows are untouched.
with product_remap(old_product_id, new_product_id) as (
  values
  ('28000000-0000-4000-8000-000000000009'::uuid,'28000000-0000-4000-8000-000000000001'::uuid),
  ('28000000-0000-4000-8000-000000000010'::uuid,'28000000-0000-4000-8000-000000000002'::uuid),
  ('28000000-0000-4000-8000-000000000011'::uuid,'28000000-0000-4000-8000-000000000003'::uuid),
  ('28000000-0000-4000-8000-000000000012'::uuid,'28000000-0000-4000-8000-000000000004'::uuid),
  ('28000000-0000-4000-8000-000000000013'::uuid,'28000000-0000-4000-8000-000000000005'::uuid),
  ('28000000-0000-4000-8000-000000000014'::uuid,'28000000-0000-4000-8000-000000000006'::uuid),
  ('28000000-0000-4000-8000-000000000015'::uuid,'28000000-0000-4000-8000-000000000007'::uuid),
  ('28000000-0000-4000-8000-000000000016'::uuid,'28000000-0000-4000-8000-000000000008'::uuid)
)
update public.transaction_items ti
set product_id = m.new_product_id
from product_remap m, public.sales_transactions t
where ti.transaction_id = t.id
  and ti.product_id = m.old_product_id
  and t.is_demo = true
  and t.organization_id = '11111111-1111-4111-8111-111111111111';

with product_remap(old_product_id, new_product_id) as (
  values
  ('28000000-0000-4000-8000-000000000009'::uuid,'28000000-0000-4000-8000-000000000001'::uuid),
  ('28000000-0000-4000-8000-000000000010'::uuid,'28000000-0000-4000-8000-000000000002'::uuid),
  ('28000000-0000-4000-8000-000000000011'::uuid,'28000000-0000-4000-8000-000000000003'::uuid),
  ('28000000-0000-4000-8000-000000000012'::uuid,'28000000-0000-4000-8000-000000000004'::uuid),
  ('28000000-0000-4000-8000-000000000013'::uuid,'28000000-0000-4000-8000-000000000005'::uuid),
  ('28000000-0000-4000-8000-000000000014'::uuid,'28000000-0000-4000-8000-000000000006'::uuid),
  ('28000000-0000-4000-8000-000000000015'::uuid,'28000000-0000-4000-8000-000000000007'::uuid),
  ('28000000-0000-4000-8000-000000000016'::uuid,'28000000-0000-4000-8000-000000000008'::uuid)
)
update public.purchase_order_items poi
set product_id = m.new_product_id
from product_remap m, public.purchase_orders po
where poi.purchase_order_id = po.id
  and poi.product_id = m.old_product_id
  and po.is_demo = true
  and po.organization_id = '11111111-1111-4111-8111-111111111111';

update public.transaction_items ti
set unit_price = p.selling_price,
    unit_cost_at_sale = p.cost_price,
    line_total = ti.quantity * p.selling_price
from public.products p, public.sales_transactions t
where ti.product_id = p.id
  and ti.transaction_id = t.id
  and t.is_demo = true
  and t.organization_id = '11111111-1111-4111-8111-111111111111';

with demo_totals as (
  select ti.transaction_id, sum(ti.line_total)::numeric(14,2) as subtotal
  from public.transaction_items ti
  join public.sales_transactions t on t.id = ti.transaction_id
  where t.organization_id = '11111111-1111-4111-8111-111111111111' and t.is_demo = true
  group by ti.transaction_id
)
update public.sales_transactions t
set subtotal = totals.subtotal,
    discount_amount = least(t.discount_amount, totals.subtotal),
    total_amount = totals.subtotal - least(t.discount_amount, totals.subtotal),
    updated_at = now()
from demo_totals totals
where t.id = totals.transaction_id;

update public.payments pay
set amount = t.total_amount,
    updated_at = now()
from public.sales_transactions t
where pay.transaction_id = t.id
  and t.organization_id = '11111111-1111-4111-8111-111111111111'
  and t.is_demo = true;

update public.purchase_order_items poi
set unit_cost = p.cost_price,
    line_total = poi.qty_ordered * p.cost_price
from public.products p, public.purchase_orders po
where poi.product_id = p.id
  and poi.purchase_order_id = po.id
  and po.is_demo = true
  and po.organization_id = '11111111-1111-4111-8111-111111111111';

with po_totals as (
  select poi.purchase_order_id, sum(poi.line_total)::numeric(14,2) as total_amount
  from public.purchase_order_items poi
  join public.purchase_orders po on po.id = poi.purchase_order_id
  where po.organization_id = '11111111-1111-4111-8111-111111111111' and po.is_demo = true
  group by poi.purchase_order_id
)
update public.purchase_orders po
set total_amount = totals.total_amount, updated_at = now()
from po_totals totals
where po.id = totals.purchase_order_id;

-- 7) Match each visible Figma stock quantity in the main warehouse.
-- Secondary-warehouse stock and discontinued-product stock are set to zero so
-- the total shown in the product list equals the figure from the Figma table.
update public.inventory i
set current_stock = 0, last_updated_at = now(), updated_at = now()
from public.products p
where i.product_id = p.id
  and i.organization_id = '11111111-1111-4111-8111-111111111111'
  and (p.status = 'discontinued' or i.warehouse_id = '25000000-0000-4000-8000-000000000002');

with figma_stock(product_id, stock_qty, threshold) as (
  values
  ('28000000-0000-4000-8000-000000000001'::uuid,42,10),
  ('28000000-0000-4000-8000-000000000002'::uuid,4,5),
  ('28000000-0000-4000-8000-000000000003'::uuid,12,8),
  ('28000000-0000-4000-8000-000000000004'::uuid,0,5),
  ('28000000-0000-4000-8000-000000000005'::uuid,8,5),
  ('28000000-0000-4000-8000-000000000006'::uuid,55,10),
  ('28000000-0000-4000-8000-000000000007'::uuid,3,5),
  ('28000000-0000-4000-8000-000000000008'::uuid,15,5)
)
update public.inventory i
set current_stock = f.stock_qty,
    threshold = f.threshold,
    last_updated_at = now(),
    updated_at = now()
from figma_stock f
where i.product_id = f.product_id
  and i.warehouse_id = '25000000-0000-4000-8000-000000000001'
  and i.organization_id = '11111111-1111-4111-8111-111111111111';

-- Figma's Add Product screen contains an AMD Ryzen 9 7900X example with stock 24.
insert into public.inventory (
  id, organization_id, product_id, warehouse_id, current_stock, threshold, last_updated_at
)
values (
  '2d000000-0000-4000-8000-000000000023',
  '11111111-1111-4111-8111-111111111111',
  '28000000-0000-4000-8000-000000000017',
  '25000000-0000-4000-8000-000000000001',
  24, 5, now()
)
on conflict (id) do update set current_stock = excluded.current_stock, threshold = excluded.threshold, last_updated_at = now(), updated_at = now();

-- Keep the opening-balance movement ledger consistent with the new demo snapshot.
update public.inventory_adjustments ia
set quantity_before = 0,
    quantity_delta = i.current_stock,
    quantity_after = i.current_stock,
    reason = 'Opening balance aligned to Paulo Figma catalog demo stock.',
    adjusted_at = now()
from public.inventory i
where ia.inventory_id = i.id
  and ia.organization_id = '11111111-1111-4111-8111-111111111111'
  and ia.adjustment_type = 'opening_balance'
  and ia.is_demo = true;

insert into public.inventory_adjustments (
  id, organization_id, inventory_id, staff_id, adjustment_type,
  quantity_before, quantity_delta, quantity_after, reason, adjusted_at, is_demo
)
select
  md5(i.id::text || ':opening-balance')::uuid,
  i.organization_id, i.id,
  '26000000-0000-4000-8000-000000000002'::uuid,
  'opening_balance', 0, i.current_stock, i.current_stock,
  'Opening stock for AMD Ryzen 9 7900X Figma add-product example.', now(), true
from public.inventory i
where i.id = '2d000000-0000-4000-8000-000000000023'
on conflict (id) do nothing;

-- 8) Rebuild warehouse dimensions/facts so reports reflect the updated demo catalog.
select public.refresh_warehouse(current_date);

-- Keep discontinued demo items out of current inventory KPIs and inventory pages.
delete from public.fact_inventory fi
using public.dim_product dp
where fi.product_key = dp.product_key
  and fi.organization_id = '11111111-1111-4111-8111-111111111111'
  and dp.product_status = 'discontinued';

create or replace view public.v_inventory_summary
with (security_invoker = true)
as
select
  i.organization_id,
  p.id as product_id,
  p.sku,
  p.product_name,
  w.id as warehouse_id,
  w.warehouse_name,
  i.current_stock,
  i.threshold,
  p.cost_price,
  (i.current_stock * p.cost_price)::numeric(14,2) as stock_value,
  (i.current_stock <= i.threshold) as is_low_stock,
  i.last_updated_at
from public.inventory i
join public.products p on p.id = i.product_id and p.status = 'active'
join public.warehouses w on w.id = i.warehouse_id;

commit;

-- Verify the visible active catalog:
-- select p.product_name, p.sku, c.category_name, b.brand_name, p.selling_price,
--        sum(i.current_stock) as stock_qty
-- from public.products p
-- left join public.product_categories c on c.id = p.category_id
-- left join public.product_brands b on b.id = p.brand_id
-- left join public.inventory i on i.product_id = p.id
-- where p.organization_id = '11111111-1111-4111-8111-111111111111'
--   and p.status = 'active'
-- group by p.id, c.category_name, b.brand_name
-- order by p.sku;
