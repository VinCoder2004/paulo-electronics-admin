-- ================================================================
-- PAULO MANALANG / ELECTRONICS — ONE-PASS SUPABASE SETUP
-- Paste this complete file into Supabase SQL Editor and Run.
-- Contains schema + seed data. See the separate numbered files for maintenance.
-- ================================================================

-- ================================================================
-- P RETAIL CO. — PAULO MANALANG / ELECTRONICS
-- Operational schema + dimensional warehouse + read-only BI views
-- Run this file FIRST in the Supabase SQL Editor.
-- PostgreSQL / Supabase compatible. Safe to re-run on a fresh schema.
-- ================================================================

begin;

-- ----------------------------
-- 1. Operational organization
-- ----------------------------
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  org_code text not null unique,
  org_name text not null,
  manager_name text,
  status text not null default 'active' check (status in ('active','inactive')),
  currency_code char(3) not null default 'PHP',
  timezone text not null default 'Asia/Manila',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_categories (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  category_name text not null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, category_name),
  unique (id, organization_id)
);

create table if not exists public.product_brands (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  brand_name text not null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, brand_name),
  unique (id, organization_id)
);

create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  supplier_code text not null,
  supplier_name text not null,
  contact_person text,
  email text,
  phone text,
  address text,
  status text not null default 'active' check (status in ('active','inactive')),
  notes text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, supplier_code),
  unique (id, organization_id)
);

create table if not exists public.warehouses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  warehouse_code text not null,
  warehouse_name text not null,
  location text,
  status text not null default 'active' check (status in ('active','inactive')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, warehouse_code),
  unique (id, organization_id)
);

create table if not exists public.staff (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  employee_code text not null,
  full_name text not null,
  email text,
  phone text,
  role text not null default 'Staff',
  status text not null default 'active' check (status in ('active','inactive','on_leave')),
  hire_date date,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, employee_code),
  unique (id, organization_id)
);

-- Auth users are created through Supabase Auth, never by storing plaintext passwords here.
-- Link Paulo's Auth UUID to this row after creating his account in Supabase Dashboard.
create table if not exists public.user_accounts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  staff_id uuid not null unique references public.staff(id) on delete cascade,
  auth_user_id uuid unique references auth.users(id) on delete set null,
  username text not null,
  account_status text not null default 'pending_setup'
    check (account_status in ('pending_setup','active','disabled')),
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, username)
);

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  customer_code text not null,
  first_name text not null,
  last_name text not null,
  email text,
  phone text,
  address text,
  city text,
  region text,
  customer_type text not null default 'regular' check (customer_type in ('regular','vip','business')),
  status text not null default 'active' check (status in ('active','inactive')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, customer_code),
  unique (id, organization_id)
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  category_id uuid references public.product_categories(id) on delete set null,
  brand_id uuid references public.product_brands(id) on delete set null,
  preferred_supplier_id uuid references public.suppliers(id) on delete set null,
  sku text not null,
  barcode text,
  product_name text not null,
  model_number text,
  description text,
  cost_price numeric(14,2) not null default 0 check (cost_price >= 0),
  selling_price numeric(14,2) not null default 0 check (selling_price >= 0),
  reorder_level integer not null default 5 check (reorder_level >= 0),
  status text not null default 'active' check (status in ('active','inactive','discontinued')),
  image_url text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, sku),
  unique (id, organization_id)
);

create table if not exists public.inventory (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  warehouse_id uuid not null references public.warehouses(id) on delete restrict,
  current_stock integer not null default 0 check (current_stock >= 0),
  threshold integer not null default 5 check (threshold >= 0),
  last_updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, warehouse_id),
  unique (id, organization_id)
);

-- Quantity is signed: positive = stock in, negative = stock out.
-- The opening_balance entry records the go-live stock baseline.
create table if not exists public.inventory_adjustments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  inventory_id uuid not null references public.inventory(id) on delete restrict,
  staff_id uuid references public.staff(id) on delete set null,
  adjustment_type text not null check (adjustment_type in (
    'opening_balance','stock_in','stock_out','damage','return','transfer_in','transfer_out','correction'
  )),
  quantity_before integer not null,
  quantity_delta integer not null,
  quantity_after integer not null,
  reason text,
  reference_type text,
  reference_id uuid,
  adjusted_at timestamptz not null default now(),
  is_demo boolean not null default false,
  check (quantity_after = quantity_before + quantity_delta),
  check (quantity_before >= 0 and quantity_after >= 0)
);

create table if not exists public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  supplier_id uuid not null references public.suppliers(id) on delete restrict,
  staff_id uuid references public.staff(id) on delete set null,
  po_number text not null,
  po_date date not null default current_date,
  expected_date date,
  received_date date,
  status text not null default 'draft' check (status in ('draft','ordered','partially_received','received','cancelled')),
  total_amount numeric(14,2) not null default 0 check (total_amount >= 0),
  notes text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, po_number),
  unique (id, organization_id)
);

create table if not exists public.purchase_order_items (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references public.purchase_orders(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  qty_ordered integer not null check (qty_ordered > 0),
  qty_received integer not null default 0 check (qty_received >= 0),
  unit_cost numeric(14,2) not null check (unit_cost >= 0),
  line_total numeric(14,2) not null check (line_total >= 0),
  created_at timestamptz not null default now(),
  check (qty_received <= qty_ordered),
  check (line_total = qty_ordered * unit_cost),
  unique (id, purchase_order_id)
);

create table if not exists public.sales_transactions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  staff_id uuid references public.staff(id) on delete set null,
  customer_id uuid references public.customers(id) on delete set null,
  transaction_no text not null,
  transaction_date timestamptz not null default now(),
  subtotal numeric(14,2) not null default 0 check (subtotal >= 0),
  discount_amount numeric(14,2) not null default 0 check (discount_amount >= 0),
  total_amount numeric(14,2) not null default 0 check (total_amount >= 0),
  status text not null default 'pending' check (status in ('pending','completed','cancelled','refunded')),
  notes text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, transaction_no),
  unique (id, organization_id),
  check (discount_amount <= subtotal),
  check (total_amount = subtotal - discount_amount)
);

create table if not exists public.transaction_items (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.sales_transactions(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  unit_price numeric(14,2) not null check (unit_price >= 0),
  unit_cost_at_sale numeric(14,2) not null default 0 check (unit_cost_at_sale >= 0),
  line_total numeric(14,2) not null check (line_total >= 0),
  created_at timestamptz not null default now(),
  check (line_total = quantity * unit_price)
);

-- Paulo's Electronics ERD models one payment per transaction (1:1).
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null unique references public.sales_transactions(id) on delete cascade,
  payment_method text not null check (payment_method in ('Cash','GCash','Maya','Card','Bank Transfer','Multiple')),
  amount numeric(14,2) not null check (amount >= 0),
  payment_reference text,
  payment_status text not null default 'pending' check (payment_status in ('pending','paid','failed','refunded')),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  staff_id uuid references public.staff(id) on delete set null,
  action text not null,
  entity_table text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  is_demo boolean not null default false
);

-- ----------------------------
-- 2. Warehouse dimensions
-- ----------------------------
create table if not exists public.dim_month (
  month_key integer primary key,
  month_number integer not null check (month_number between 1 and 12),
  month_name text not null,
  quarter_number integer not null check (quarter_number between 1 and 4),
  year_number integer not null
);

create table if not exists public.dim_date (
  date_key integer primary key,
  full_date date not null unique,
  day_of_month integer not null,
  day_name text not null,
  month_key integer not null references public.dim_month(month_key),
  month_number integer not null,
  quarter_number integer not null,
  year_number integer not null
);

create table if not exists public.dim_region (
  region_key bigint generated by default as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  region_name text not null,
  unique (organization_id, region_name),
  unique (region_key, organization_id)
);

create table if not exists public.dim_city (
  city_key bigint generated by default as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  city_name text not null,
  region_key bigint references public.dim_region(region_key),
  unique (organization_id, city_name, region_key),
  unique (city_key, organization_id)
);

create table if not exists public.dim_category (
  category_key bigint generated by default as identity primary key,
  category_id uuid not null unique references public.product_categories(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  category_name text not null
);

create table if not exists public.dim_brand (
  brand_key bigint generated by default as identity primary key,
  brand_id uuid not null unique references public.product_brands(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  brand_name text not null
);

create table if not exists public.dim_customer (
  customer_key bigint generated by default as identity primary key,
  customer_id uuid not null unique references public.customers(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  customer_code text not null,
  customer_name text not null,
  city_key bigint references public.dim_city(city_key),
  city text,
  region text,
  customer_type text not null
);

create table if not exists public.dim_product (
  product_key bigint generated by default as identity primary key,
  product_id uuid not null unique references public.products(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  sku text not null,
  product_name text not null,
  category_key bigint references public.dim_category(category_key),
  brand_key bigint references public.dim_brand(brand_key),
  category_name text,
  brand_name text,
  cost_price numeric(14,2) not null,
  selling_price numeric(14,2) not null,
  product_status text not null
);

create table if not exists public.dim_employee (
  employee_key bigint generated by default as identity primary key,
  staff_id uuid not null unique references public.staff(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  employee_code text not null,
  full_name text not null,
  role text not null
);

create table if not exists public.dim_supplier (
  supplier_key bigint generated by default as identity primary key,
  supplier_id uuid not null unique references public.suppliers(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  supplier_name text not null,
  contact_person text,
  email text
);

create table if not exists public.dim_warehouse (
  warehouse_key bigint generated by default as identity primary key,
  warehouse_id uuid not null unique references public.warehouses(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  warehouse_name text not null,
  location text
);

create table if not exists public.dim_payment_method (
  payment_method_key bigint generated by default as identity primary key,
  payment_method text not null unique
);

create table if not exists public.dim_organization (
  organization_key bigint generated by default as identity primary key,
  organization_id uuid not null unique references public.organizations(id) on delete cascade,
  org_name text not null,
  org_code text not null
);

-- ----------------------------
-- 3. Warehouse facts
-- ----------------------------
create table if not exists public.fact_sales (
  fact_sales_id bigint generated by default as identity primary key,
  transaction_item_id uuid not null unique references public.transaction_items(id) on delete cascade,
  transaction_id uuid not null references public.sales_transactions(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  date_key integer not null references public.dim_date(date_key),
  customer_key bigint references public.dim_customer(customer_key),
  product_key bigint not null references public.dim_product(product_key),
  employee_key bigint references public.dim_employee(employee_key),
  payment_method_key bigint not null references public.dim_payment_method(payment_method_key),
  organization_key bigint not null references public.dim_organization(organization_key),
  quantity integer not null,
  unit_price numeric(14,2) not null,
  line_total numeric(14,2) not null,
  allocated_discount numeric(14,2) not null,
  sales_amount numeric(14,2) not null,
  cost_amount numeric(14,2) not null,
  profit numeric(14,2) not null,
  loaded_at timestamptz not null default now()
);

create table if not exists public.fact_inventory (
  fact_inventory_id bigint generated by default as identity primary key,
  inventory_id uuid not null references public.inventory(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  date_key integer not null references public.dim_date(date_key),
  product_key bigint not null references public.dim_product(product_key),
  warehouse_key bigint not null references public.dim_warehouse(warehouse_key),
  organization_key bigint not null references public.dim_organization(organization_key),
  current_stock integer not null,
  threshold integer not null,
  stock_value numeric(14,2) not null,
  loaded_at timestamptz not null default now(),
  unique (inventory_id, date_key)
);

create table if not exists public.fact_purchases (
  fact_purchase_id bigint generated by default as identity primary key,
  po_item_id uuid not null unique references public.purchase_order_items(id) on delete cascade,
  purchase_order_id uuid not null references public.purchase_orders(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  date_key integer not null references public.dim_date(date_key),
  product_key bigint not null references public.dim_product(product_key),
  supplier_key bigint not null references public.dim_supplier(supplier_key),
  employee_key bigint references public.dim_employee(employee_key),
  organization_key bigint not null references public.dim_organization(organization_key),
  qty_ordered integer not null,
  qty_received integer not null,
  unit_cost numeric(14,2) not null,
  line_total numeric(14,2) not null,
  loaded_at timestamptz not null default now()
);

-- ----------------------------
-- 4. Indexes for app and reports
-- ----------------------------
create index if not exists idx_products_org_name on public.products(organization_id, product_name);
create index if not exists idx_products_org_category on public.products(organization_id, category_id);
create index if not exists idx_inventory_org_stock on public.inventory(organization_id, current_stock, threshold);
create index if not exists idx_inventory_product on public.inventory(product_id);
create index if not exists idx_sales_org_date on public.sales_transactions(organization_id, transaction_date desc);
create index if not exists idx_sales_status on public.sales_transactions(status);
create index if not exists idx_transaction_items_transaction on public.transaction_items(transaction_id);
create index if not exists idx_purchase_orders_org_date on public.purchase_orders(organization_id, po_date desc);
create index if not exists idx_adjustments_inventory_date on public.inventory_adjustments(inventory_id, adjusted_at desc);
create index if not exists idx_audit_logs_org_date on public.audit_logs(organization_id, created_at desc);
create index if not exists idx_fact_sales_org_date on public.fact_sales(organization_id, date_key);
create index if not exists idx_fact_inventory_org_date on public.fact_inventory(organization_id, date_key);
create index if not exists idx_fact_purchases_org_date on public.fact_purchases(organization_id, date_key);

-- ----------------------------
-- 5. updated_at trigger
-- ----------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'organizations','product_categories','product_brands','suppliers','warehouses','staff',
    'user_accounts','customers','products','inventory','purchase_orders','sales_transactions','payments'
  ] loop
    execute format('drop trigger if exists %I on public.%I', 'trg_' || t || '_updated_at', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', 'trg_' || t || '_updated_at', t);
  end loop;
end $$;

-- ----------------------------
-- 6. Organization identity from Supabase Auth
-- ----------------------------
create or replace function public.current_user_organization_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select ua.organization_id
  from public.user_accounts ua
  where ua.auth_user_id = auth.uid()
    and ua.account_status = 'active'
  limit 1;
$$;

-- ----------------------------
-- 7. Warehouse refresh (facts + dimensions)
-- ----------------------------
create or replace function public.refresh_warehouse(p_snapshot_date date default current_date)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_min_date date;
  v_max_date date;
  v_org_id uuid;
begin
  -- Refresh dimensions using Type 1 overwrite, as specified in the project document.
  select min(d), max(d) into v_min_date, v_max_date
  from (
    select transaction_date::date as d from public.sales_transactions
    union all
    select po_date as d from public.purchase_orders
    union all
    select p_snapshot_date as d
  ) dates;

  v_min_date := coalesce(v_min_date, p_snapshot_date);
  v_max_date := coalesce(v_max_date, p_snapshot_date);

  insert into public.dim_month(month_key, month_number, month_name, quarter_number, year_number)
  select distinct
    (extract(year from d)::integer * 100 + extract(month from d)::integer),
    extract(month from d)::integer,
    to_char(d, 'FMMonth'),
    extract(quarter from d)::integer,
    extract(year from d)::integer
  from generate_series(date_trunc('month', v_min_date)::date, date_trunc('month', v_max_date)::date, interval '1 month') g(d)
  on conflict (month_key) do update set
    month_number = excluded.month_number,
    month_name = excluded.month_name,
    quarter_number = excluded.quarter_number,
    year_number = excluded.year_number;

  insert into public.dim_date(date_key, full_date, day_of_month, day_name, month_key, month_number, quarter_number, year_number)
  select
    to_char(d::date, 'YYYYMMDD')::integer,
    d::date,
    extract(day from d)::integer,
    to_char(d, 'FMDay'),
    extract(year from d)::integer * 100 + extract(month from d)::integer,
    extract(month from d)::integer,
    extract(quarter from d)::integer,
    extract(year from d)::integer
  from generate_series(v_min_date, v_max_date, interval '1 day') g(d)
  on conflict (date_key) do update set
    full_date = excluded.full_date,
    day_of_month = excluded.day_of_month,
    day_name = excluded.day_name,
    month_key = excluded.month_key,
    month_number = excluded.month_number,
    quarter_number = excluded.quarter_number,
    year_number = excluded.year_number;

  insert into public.dim_region(organization_id, region_name)
  select distinct c.organization_id, coalesce(nullif(trim(c.region), ''), 'Not specified')
  from public.customers c
  on conflict (organization_id, region_name) do nothing;

  insert into public.dim_city(organization_id, city_name, region_key)
  select distinct
    c.organization_id,
    coalesce(nullif(trim(c.city), ''), 'Not specified'),
    r.region_key
  from public.customers c
  join public.dim_region r
    on r.organization_id = c.organization_id
   and r.region_name = coalesce(nullif(trim(c.region), ''), 'Not specified')
  on conflict (organization_id, city_name, region_key) do nothing;

  insert into public.dim_category(category_id, organization_id, category_name)
  select id, organization_id, category_name from public.product_categories
  on conflict (category_id) do update set
    organization_id = excluded.organization_id,
    category_name = excluded.category_name;

  insert into public.dim_brand(brand_id, organization_id, brand_name)
  select id, organization_id, brand_name from public.product_brands
  on conflict (brand_id) do update set
    organization_id = excluded.organization_id,
    brand_name = excluded.brand_name;

  insert into public.dim_customer(customer_id, organization_id, customer_code, customer_name, city_key, city, region, customer_type)
  select
    c.id, c.organization_id, c.customer_code,
    trim(concat(c.first_name, ' ', c.last_name)),
    ci.city_key, c.city, c.region, c.customer_type
  from public.customers c
  left join public.dim_region r
    on r.organization_id = c.organization_id
   and r.region_name = coalesce(nullif(trim(c.region), ''), 'Not specified')
  left join public.dim_city ci
    on ci.organization_id = c.organization_id
   and ci.city_name = coalesce(nullif(trim(c.city), ''), 'Not specified')
   and ci.region_key is not distinct from r.region_key
  on conflict (customer_id) do update set
    organization_id = excluded.organization_id,
    customer_code = excluded.customer_code,
    customer_name = excluded.customer_name,
    city_key = excluded.city_key,
    city = excluded.city,
    region = excluded.region,
    customer_type = excluded.customer_type;

  insert into public.dim_product(product_id, organization_id, sku, product_name, category_key, brand_key, category_name, brand_name, cost_price, selling_price, product_status)
  select
    p.id, p.organization_id, p.sku, p.product_name,
    dc.category_key, db.brand_key, c.category_name, b.brand_name,
    p.cost_price, p.selling_price, p.status
  from public.products p
  left join public.product_categories c on c.id = p.category_id
  left join public.product_brands b on b.id = p.brand_id
  left join public.dim_category dc on dc.category_id = p.category_id
  left join public.dim_brand db on db.brand_id = p.brand_id
  on conflict (product_id) do update set
    organization_id = excluded.organization_id,
    sku = excluded.sku,
    product_name = excluded.product_name,
    category_key = excluded.category_key,
    brand_key = excluded.brand_key,
    category_name = excluded.category_name,
    brand_name = excluded.brand_name,
    cost_price = excluded.cost_price,
    selling_price = excluded.selling_price,
    product_status = excluded.product_status;

  insert into public.dim_employee(staff_id, organization_id, employee_code, full_name, role)
  select id, organization_id, employee_code, full_name, role from public.staff
  on conflict (staff_id) do update set
    organization_id = excluded.organization_id,
    employee_code = excluded.employee_code,
    full_name = excluded.full_name,
    role = excluded.role;

  insert into public.dim_supplier(supplier_id, organization_id, supplier_name, contact_person, email)
  select id, organization_id, supplier_name, contact_person, email from public.suppliers
  on conflict (supplier_id) do update set
    organization_id = excluded.organization_id,
    supplier_name = excluded.supplier_name,
    contact_person = excluded.contact_person,
    email = excluded.email;

  insert into public.dim_warehouse(warehouse_id, organization_id, warehouse_name, location)
  select id, organization_id, warehouse_name, location from public.warehouses
  on conflict (warehouse_id) do update set
    organization_id = excluded.organization_id,
    warehouse_name = excluded.warehouse_name,
    location = excluded.location;

  insert into public.dim_payment_method(payment_method)
  select distinct payment_method from public.payments
  on conflict (payment_method) do nothing;
  insert into public.dim_payment_method(payment_method) values ('Multiple')
  on conflict (payment_method) do nothing;

  insert into public.dim_organization(organization_id, org_name, org_code)
  select id, org_name, org_code from public.organizations
  on conflict (organization_id) do update set
    org_name = excluded.org_name,
    org_code = excluded.org_code;

  -- Sales fact: only completed transactions with a paid payment are recognized as sales.
  delete from public.fact_sales fs
  where fs.organization_id in (select id from public.organizations);

  insert into public.fact_sales(
    transaction_item_id, transaction_id, organization_id, date_key,
    customer_key, product_key, employee_key, payment_method_key, organization_key,
    quantity, unit_price, line_total, allocated_discount, sales_amount, cost_amount, profit
  )
  select
    ti.id,
    t.id,
    t.organization_id,
    to_char(t.transaction_date::date, 'YYYYMMDD')::integer,
    dcu.customer_key,
    dp.product_key,
    de.employee_key,
    dpm.payment_method_key,
    dor.organization_key,
    ti.quantity,
    ti.unit_price,
    ti.line_total,
    case when t.subtotal > 0 then round(t.discount_amount * ti.line_total / t.subtotal, 2) else 0 end,
    ti.line_total - case when t.subtotal > 0 then round(t.discount_amount * ti.line_total / t.subtotal, 2) else 0 end,
    ti.quantity * ti.unit_cost_at_sale,
    (ti.line_total - case when t.subtotal > 0 then round(t.discount_amount * ti.line_total / t.subtotal, 2) else 0 end) - (ti.quantity * ti.unit_cost_at_sale)
  from public.sales_transactions t
  join public.transaction_items ti on ti.transaction_id = t.id
  join public.payments pay on pay.transaction_id = t.id and pay.payment_status = 'paid'
  join public.dim_product dp on dp.product_id = ti.product_id
  left join public.dim_customer dcu on dcu.customer_id = t.customer_id
  left join public.dim_employee de on de.staff_id = t.staff_id
  join public.dim_payment_method dpm on dpm.payment_method = pay.payment_method
  join public.dim_organization dor on dor.organization_id = t.organization_id
  where t.status = 'completed';

  -- Purchase fact: cancelled purchase orders are excluded; ordered and received POs remain visible.
  delete from public.fact_purchases fp
  where fp.organization_id in (select id from public.organizations);

  insert into public.fact_purchases(
    po_item_id, purchase_order_id, organization_id, date_key,
    product_key, supplier_key, employee_key, organization_key,
    qty_ordered, qty_received, unit_cost, line_total
  )
  select
    poi.id, po.id, po.organization_id,
    to_char(po.po_date, 'YYYYMMDD')::integer,
    dp.product_key, ds.supplier_key, de.employee_key, dor.organization_key,
    poi.qty_ordered, poi.qty_received, poi.unit_cost, poi.line_total
  from public.purchase_orders po
  join public.purchase_order_items poi on poi.purchase_order_id = po.id
  join public.dim_product dp on dp.product_id = poi.product_id
  join public.dim_supplier ds on ds.supplier_id = po.supplier_id
  left join public.dim_employee de on de.staff_id = po.staff_id
  join public.dim_organization dor on dor.organization_id = po.organization_id
  where po.status <> 'cancelled';

  -- Inventory fact is a periodic snapshot. Re-running for the same day updates that day's snapshot.
  insert into public.fact_inventory(
    inventory_id, organization_id, date_key, product_key, warehouse_key,
    organization_key, current_stock, threshold, stock_value
  )
  select
    i.id, i.organization_id,
    to_char(p_snapshot_date, 'YYYYMMDD')::integer,
    dp.product_key, dw.warehouse_key, dor.organization_key,
    i.current_stock, i.threshold,
    round(i.current_stock * coalesce(costs.weighted_unit_cost, p.cost_price), 2)
  from public.inventory i
  join public.products p on p.id = i.product_id
  join public.dim_product dp on dp.product_id = p.id
  join public.dim_warehouse dw on dw.warehouse_id = i.warehouse_id
  join public.dim_organization dor on dor.organization_id = i.organization_id
  left join lateral (
    select sum(poi.qty_received * poi.unit_cost) / nullif(sum(poi.qty_received), 0) as weighted_unit_cost
    from public.purchase_order_items poi
    join public.purchase_orders po on po.id = poi.purchase_order_id
    where poi.product_id = p.id
      and poi.qty_received > 0
      and po.status <> 'cancelled'
  ) costs on true
  on conflict (inventory_id, date_key) do update set
    organization_id = excluded.organization_id,
    product_key = excluded.product_key,
    warehouse_key = excluded.warehouse_key,
    organization_key = excluded.organization_key,
    current_stock = excluded.current_stock,
    threshold = excluded.threshold,
    stock_value = excluded.stock_value,
    loaded_at = now();
end;
$$;

-- ----------------------------
-- 8. BI read views (API/reporting layer)
-- ----------------------------
create or replace view public.v_dashboard_summary
with (security_invoker = true)
as
select
  o.id as organization_id,
  o.org_code as organization_code,
  o.org_name as organization_name,
  o.currency_code,
  coalesce(s.total_revenue, 0)::numeric(14,2) as total_revenue,
  coalesce(s.completed_orders, 0)::bigint as completed_orders,
  coalesce(s.units_sold, 0)::bigint as units_sold,
  coalesce(s.gross_profit, 0)::numeric(14,2) as gross_profit,
  case when coalesce(s.total_revenue, 0) > 0
    then round((s.gross_profit / s.total_revenue) * 100, 2) else 0 end as gross_margin_percent,
  case when coalesce(s.completed_orders, 0) > 0
    then round(s.total_revenue / s.completed_orders, 2) else 0 end as average_order_value,
  coalesce(p.product_count, 0)::bigint as product_count,
  coalesce(c.customer_count, 0)::bigint as customer_count,
  coalesce(i.inventory_units, 0)::bigint as inventory_units,
  coalesce(i.inventory_value, 0)::numeric(14,2) as inventory_value,
  coalesce(i.low_stock_count, 0)::bigint as low_stock_count,
  coalesce(po.purchase_spend, 0)::numeric(14,2) as purchase_spend,
  now() as generated_at
from public.organizations o
left join (
  select organization_id, sum(sales_amount) as total_revenue,
         count(distinct transaction_id) as completed_orders,
         sum(quantity) as units_sold, sum(profit) as gross_profit
  from public.fact_sales group by organization_id
) s on s.organization_id = o.id
left join (
  select organization_id, count(*) as product_count
  from public.products where status = 'active' group by organization_id
) p on p.organization_id = o.id
left join (
  select organization_id, count(*) as customer_count
  from public.customers where status = 'active' group by organization_id
) c on c.organization_id = o.id
left join (
  select f.organization_id,
         sum(f.current_stock) as inventory_units,
         sum(f.stock_value) as inventory_value,
         count(*) filter (where f.current_stock <= f.threshold) as low_stock_count
  from public.fact_inventory f
  join (
    select organization_id, max(date_key) as latest_date_key
    from public.fact_inventory
    group by organization_id
  ) latest on latest.organization_id = f.organization_id
          and latest.latest_date_key = f.date_key
  group by f.organization_id
) i on i.organization_id = o.id
left join (
  select organization_id, sum(line_total) as purchase_spend
  from public.fact_purchases group by organization_id
) po on po.organization_id = o.id;

create or replace view public.v_sales_trend
with (security_invoker = true)
as
select
  fs.organization_id,
  dd.full_date as sale_date,
  sum(fs.sales_amount)::numeric(14,2) as revenue,
  sum(fs.quantity)::bigint as units_sold,
  count(distinct fs.transaction_id)::bigint as order_count,
  sum(fs.profit)::numeric(14,2) as gross_profit
from public.fact_sales fs
join public.dim_date dd on dd.date_key = fs.date_key
group by fs.organization_id, dd.full_date;

create or replace view public.v_top_products
with (security_invoker = true)
as
select
  fs.organization_id,
  dp.product_id,
  dp.sku,
  dp.product_name,
  dp.category_name,
  dp.brand_name,
  sum(fs.quantity)::bigint as units_sold,
  sum(fs.sales_amount)::numeric(14,2) as revenue,
  sum(fs.profit)::numeric(14,2) as gross_profit
from public.fact_sales fs
join public.dim_product dp on dp.product_key = fs.product_key
group by fs.organization_id, dp.product_id, dp.sku, dp.product_name, dp.category_name, dp.brand_name;

create or replace view public.v_sales_monthly
with (security_invoker = true)
as
select
  fs.organization_id,
  dd.year_number,
  dd.month_key,
  dm.month_name,
  sum(fs.sales_amount)::numeric(14,2) as revenue,
  sum(fs.quantity)::bigint as units_sold,
  count(distinct fs.transaction_id)::bigint as order_count,
  sum(fs.profit)::numeric(14,2) as gross_profit
from public.fact_sales fs
join public.dim_date dd on dd.date_key = fs.date_key
join public.dim_month dm on dm.month_key = dd.month_key
group by fs.organization_id, dd.year_number, dd.month_key, dm.month_name;

create or replace view public.v_sales_quarterly
with (security_invoker = true)
as
select
  fs.organization_id,
  dd.year_number,
  dd.quarter_number,
  sum(fs.sales_amount)::numeric(14,2) as revenue,
  sum(fs.quantity)::bigint as units_sold,
  count(distinct fs.transaction_id)::bigint as order_count,
  sum(fs.profit)::numeric(14,2) as gross_profit
from public.fact_sales fs
join public.dim_date dd on dd.date_key = fs.date_key
group by fs.organization_id, dd.year_number, dd.quarter_number;

create or replace view public.v_profit_by_category_brand
with (security_invoker = true)
as
select
  fs.organization_id,
  dp.category_name,
  dp.brand_name,
  sum(fs.sales_amount)::numeric(14,2) as revenue,
  sum(fs.cost_amount)::numeric(14,2) as cost_amount,
  sum(fs.profit)::numeric(14,2) as gross_profit,
  sum(fs.quantity)::bigint as units_sold
from public.fact_sales fs
join public.dim_product dp on dp.product_key = fs.product_key
group by fs.organization_id, dp.category_name, dp.brand_name;

create or replace view public.v_sales_by_region
with (security_invoker = true)
as
select
  fs.organization_id,
  coalesce(dr.region_name, 'Not specified') as region,
  coalesce(dc.city_name, 'Not specified') as city,
  sum(fs.sales_amount)::numeric(14,2) as revenue,
  sum(fs.quantity)::bigint as units_sold,
  count(distinct fs.transaction_id)::bigint as order_count
from public.fact_sales fs
left join public.dim_customer dcu on dcu.customer_key = fs.customer_key
left join public.dim_city dc on dc.city_key = dcu.city_key
left join public.dim_region dr on dr.region_key = dc.region_key
group by fs.organization_id, dr.region_name, dc.city_name;

create or replace view public.v_sales_by_employee
with (security_invoker = true)
as
select
  fs.organization_id,
  de.staff_id,
  de.full_name,
  de.role,
  sum(fs.sales_amount)::numeric(14,2) as revenue,
  sum(fs.quantity)::bigint as units_sold,
  count(distinct fs.transaction_id)::bigint as order_count,
  sum(fs.profit)::numeric(14,2) as gross_profit
from public.fact_sales fs
left join public.dim_employee de on de.employee_key = fs.employee_key
group by fs.organization_id, de.staff_id, de.full_name, de.role;

create or replace view public.v_sales_by_payment_method
with (security_invoker = true)
as
select
  fs.organization_id,
  dpm.payment_method,
  sum(fs.sales_amount)::numeric(14,2) as revenue,
  count(distinct fs.transaction_id)::bigint as order_count
from public.fact_sales fs
join public.dim_payment_method dpm on dpm.payment_method_key = fs.payment_method_key
group by fs.organization_id, dpm.payment_method;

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
join public.products p on p.id = i.product_id
join public.warehouses w on w.id = i.warehouse_id;

create or replace view public.v_low_stock_products
with (security_invoker = true)
as
select * from public.v_inventory_summary where is_low_stock;

create or replace view public.v_purchase_summary
with (security_invoker = true)
as
select
  fp.organization_id,
  ds.supplier_id,
  ds.supplier_name,
  sum(fp.qty_ordered)::bigint as units_ordered,
  sum(fp.qty_received)::bigint as units_received,
  sum(fp.line_total)::numeric(14,2) as purchase_amount,
  count(distinct fp.purchase_order_id)::bigint as purchase_order_count
from public.fact_purchases fp
join public.dim_supplier ds on ds.supplier_key = fp.supplier_key
group by fp.organization_id, ds.supplier_id, ds.supplier_name;

-- ----------------------------
-- 9. Row Level Security
-- ----------------------------
-- A user sees only the organization assigned to their Auth-linked user_account.
-- Seeded staff accounts remain pending until linked to a real Supabase Auth user.

do $$
declare t text;
begin
  foreach t in array array[
    'product_categories','product_brands','suppliers','warehouses','staff',
    'customers','products','inventory','purchase_orders','sales_transactions'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists organization_scope_all on public.%I', t);
    execute format(
      'create policy organization_scope_all on public.%I for all to authenticated using (organization_id = public.current_user_organization_id()) with check (organization_id = public.current_user_organization_id())',
      t
    );
  end loop;
end $$;

alter table public.organizations enable row level security;
drop policy if exists organization_scope_select on public.organizations;
create policy organization_scope_select on public.organizations
  for select to authenticated using (id = public.current_user_organization_id());

-- Detail rows inherit authorization through their parent organization record.
alter table public.purchase_order_items enable row level security;
drop policy if exists organization_scope_all on public.purchase_order_items;
create policy organization_scope_all on public.purchase_order_items
  for all to authenticated using (
    exists (select 1 from public.purchase_orders po
            where po.id = purchase_order_id
              and po.organization_id = public.current_user_organization_id())
  ) with check (
    exists (select 1 from public.purchase_orders po
            where po.id = purchase_order_id
              and po.organization_id = public.current_user_organization_id())
  );

alter table public.transaction_items enable row level security;
drop policy if exists organization_scope_all on public.transaction_items;
create policy organization_scope_all on public.transaction_items
  for all to authenticated using (
    exists (select 1 from public.sales_transactions t
            where t.id = transaction_id
              and t.organization_id = public.current_user_organization_id())
  ) with check (
    exists (select 1 from public.sales_transactions t
            where t.id = transaction_id
              and t.organization_id = public.current_user_organization_id())
  );

alter table public.payments enable row level security;
drop policy if exists organization_scope_all on public.payments;
create policy organization_scope_all on public.payments
  for all to authenticated using (
    exists (select 1 from public.sales_transactions t
            where t.id = transaction_id
              and t.organization_id = public.current_user_organization_id())
  ) with check (
    exists (select 1 from public.sales_transactions t
            where t.id = transaction_id
              and t.organization_id = public.current_user_organization_id())
  );

-- User-account assignments are managed by trusted setup/admin tooling, not by browser CRUD.
alter table public.user_accounts enable row level security;
drop policy if exists organization_scope_select on public.user_accounts;
create policy organization_scope_select on public.user_accounts for select to authenticated
  using (organization_id = public.current_user_organization_id());

-- Inventory adjustments are append-only from the browser: staff may read and add, never rewrite history.
alter table public.inventory_adjustments enable row level security;
drop policy if exists inventory_adjustments_select_org on public.inventory_adjustments;
create policy inventory_adjustments_select_org on public.inventory_adjustments for select to authenticated
  using (organization_id = public.current_user_organization_id());
drop policy if exists inventory_adjustments_insert_org on public.inventory_adjustments;
create policy inventory_adjustments_insert_org on public.inventory_adjustments for insert to authenticated
  with check (organization_id = public.current_user_organization_id());

alter table public.dim_month enable row level security;
alter table public.dim_date enable row level security;
alter table public.dim_region enable row level security;
alter table public.dim_city enable row level security;
alter table public.dim_category enable row level security;
alter table public.dim_brand enable row level security;
alter table public.dim_customer enable row level security;
alter table public.dim_product enable row level security;
alter table public.dim_employee enable row level security;
alter table public.dim_supplier enable row level security;
alter table public.dim_warehouse enable row level security;
alter table public.dim_payment_method enable row level security;
alter table public.dim_organization enable row level security;
alter table public.fact_sales enable row level security;
alter table public.fact_inventory enable row level security;
alter table public.fact_purchases enable row level security;

do $$
declare t text;
begin
  foreach t in array array[
    'dim_region','dim_city','dim_category','dim_brand','dim_customer','dim_product',
    'dim_employee','dim_supplier','dim_warehouse','dim_organization',
    'fact_sales','fact_inventory','fact_purchases'
  ] loop
    execute format('drop policy if exists organization_scope_select on public.%I', t);
    execute format('create policy organization_scope_select on public.%I for select to authenticated using (organization_id = public.current_user_organization_id())', t);
  end loop;
end $$;

drop policy if exists authenticated_read on public.dim_month;
create policy authenticated_read on public.dim_month for select to authenticated using (auth.uid() is not null);
drop policy if exists authenticated_read on public.dim_date;
create policy authenticated_read on public.dim_date for select to authenticated using (auth.uid() is not null);
drop policy if exists authenticated_read on public.dim_payment_method;
create policy authenticated_read on public.dim_payment_method for select to authenticated using (auth.uid() is not null);

-- Audit logs are immutable to browser roles.
alter table public.audit_logs enable row level security;
drop policy if exists audit_select_org on public.audit_logs;
create policy audit_select_org on public.audit_logs for select to authenticated
  using (organization_id = public.current_user_organization_id());
drop policy if exists audit_insert_org on public.audit_logs;
create policy audit_insert_org on public.audit_logs for insert to authenticated
  with check (organization_id = public.current_user_organization_id());

-- Browser permissions are constrained by RLS. Warehouse facts/dimensions are read-only.
grant usage on schema public to authenticated, service_role;
grant all privileges on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant select, insert, update, delete on
  public.product_categories, public.product_brands, public.suppliers, public.warehouses,
  public.staff, public.customers, public.products, public.inventory,
  public.purchase_orders, public.sales_transactions, public.purchase_order_items,
  public.transaction_items, public.payments
  to authenticated;
grant select, insert on public.inventory_adjustments to authenticated;
grant select, insert on public.audit_logs to authenticated;
grant select on public.user_accounts to authenticated;
grant select on
  public.organizations,
  public.dim_month, public.dim_date, public.dim_region, public.dim_city, public.dim_category,
  public.dim_brand, public.dim_customer, public.dim_product, public.dim_employee,
  public.dim_supplier, public.dim_warehouse, public.dim_payment_method, public.dim_organization,
  public.fact_sales, public.fact_inventory, public.fact_purchases
  to authenticated;
grant select on
  public.v_dashboard_summary, public.v_sales_trend, public.v_sales_monthly,
  public.v_sales_quarterly, public.v_top_products, public.v_profit_by_category_brand,
  public.v_sales_by_region, public.v_sales_by_employee, public.v_sales_by_payment_method,
  public.v_inventory_summary, public.v_low_stock_products, public.v_purchase_summary
  to authenticated;

-- Only trusted server-side integration code should execute a full warehouse refresh.
revoke all on function public.refresh_warehouse(date) from public, anon, authenticated;
grant execute on function public.refresh_warehouse(date) to service_role;

commit;


-- ================================================================
-- P RETAIL CO. — PAULO MANALANG / ELECTRONICS DEMO SEED DATA
-- Run AFTER 01_schema.sql in Supabase SQL Editor.
-- All rows inserted below are fictitious DEMONSTRATION DATA.
-- This script is repeatable: existing seeded IDs are not overwritten.
-- Do not use this seed dataset as real business/accounting data.
-- ================================================================

begin;

-- One organization only: Paulo's assigned Electronics organization.
insert into public.organizations
  (id, org_code, org_name, manager_name, status, currency_code, timezone)
values
  ('11111111-1111-4111-8111-111111111111', 'ELECTRONICS', 'P Retail Co. - Electronics', 'Paulo Manalang', 'active', 'PHP', 'Asia/Manila')
on conflict (id) do update set
  org_code = excluded.org_code,
  org_name = excluded.org_name,
  manager_name = excluded.manager_name,
  currency_code = excluded.currency_code,
  timezone = excluded.timezone;

-- Categories
insert into public.product_categories (id, organization_id, category_name, description, created_at) values
('22000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','Smartphones','Mobile phones and smartphones',now()),
('22000000-0000-4000-8000-000000000002','11111111-1111-4111-8111-111111111111','Laptops','Laptop and notebook computers',now()),
('22000000-0000-4000-8000-000000000003','11111111-1111-4111-8111-111111111111','Tablets','Tablets and portable computing devices',now()),
('22000000-0000-4000-8000-000000000004','11111111-1111-4111-8111-111111111111','Audio','Headphones, speakers and audio devices',now()),
('22000000-0000-4000-8000-000000000005','11111111-1111-4111-8111-111111111111','Accessories','Chargers, power banks and computer accessories',now()),
('22000000-0000-4000-8000-000000000006','11111111-1111-4111-8111-111111111111','Networking','Routers and network equipment',now()),
('22000000-0000-4000-8000-000000000007','11111111-1111-4111-8111-111111111111','Wearables','Smart watches and wearable devices',now())
on conflict (id) do nothing;

-- Brands
insert into public.product_brands (id, organization_id, brand_name, description) values
('23000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','Samsung','Demo brand record'),
('23000000-0000-4000-8000-000000000002','11111111-1111-4111-8111-111111111111','Apple','Demo brand record'),
('23000000-0000-4000-8000-000000000003','11111111-1111-4111-8111-111111111111','Xiaomi','Demo brand record'),
('23000000-0000-4000-8000-000000000004','11111111-1111-4111-8111-111111111111','ASUS','Demo brand record'),
('23000000-0000-4000-8000-000000000005','11111111-1111-4111-8111-111111111111','Lenovo','Demo brand record'),
('23000000-0000-4000-8000-000000000006','11111111-1111-4111-8111-111111111111','JBL','Demo brand record'),
('23000000-0000-4000-8000-000000000007','11111111-1111-4111-8111-111111111111','Sony','Demo brand record'),
('23000000-0000-4000-8000-000000000008','11111111-1111-4111-8111-111111111111','Anker','Demo brand record'),
('23000000-0000-4000-8000-000000000009','11111111-1111-4111-8111-111111111111','UGREEN','Demo brand record'),
('23000000-0000-4000-8000-000000000010','11111111-1111-4111-8111-111111111111','Logitech','Demo brand record'),
('23000000-0000-4000-8000-000000000011','11111111-1111-4111-8111-111111111111','TP-Link','Demo brand record')
on conflict (id) do nothing;

-- Suppliers (fictional demo contacts; .test addresses are not real mailboxes)
insert into public.suppliers
  (id, organization_id, supplier_code, supplier_name, contact_person, email, phone, address, status, notes, is_demo)
values
('24000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','SUP-001','TechSource Distribution','Alex Rivera','sales@techsource.test','+63 900 000 0101','Philippines','active','Primary device distributor',true),
('24000000-0000-4000-8000-000000000002','11111111-1111-4111-8111-111111111111','SUP-002','Metro Digital Wholesale','Jamie Cruz','orders@metrodigital.test','+63 900 000 0102','Philippines','active','Computers and mobile devices',true),
('24000000-0000-4000-8000-000000000003','11111111-1111-4111-8111-111111111111','SUP-003','SoundPeak Trading','Taylor Santos','hello@soundpeak.test','+63 900 000 0103','Philippines','active','Audio products',true),
('24000000-0000-4000-8000-000000000004','11111111-1111-4111-8111-111111111111','SUP-004','ConnectPro Technologies','Morgan Reyes','sales@connectpro.test','+63 900 000 0104','Philippines','active','Accessories and networking',true),
('24000000-0000-4000-8000-000000000005','11111111-1111-4111-8111-111111111111','SUP-005','MobileHub Supplies','Casey Lim','orders@mobilehub.test','+63 900 000 0105','Philippines','active','Phones and wearables',true)
on conflict (id) do nothing;

-- Warehouses are stock locations WITHIN Electronics, not additional organizations/branches.
insert into public.warehouses
  (id, organization_id, warehouse_code, warehouse_name, location, status, is_demo)
values
('25000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','ELEC-MAIN','Electronics Main Warehouse','Philippines - Demo Location','active',true),
('25000000-0000-4000-8000-000000000002','11111111-1111-4111-8111-111111111111','ELEC-STORAGE','Electronics Secondary Storage','Philippines - Demo Location','active',true)
on conflict (id) do nothing;

-- Staff roster. Paulo's login is intentionally pending until a real Supabase Auth user is created.
insert into public.staff
  (id, organization_id, employee_code, full_name, email, phone, role, status, hire_date, is_demo)
values
('26000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','EMP-001','Paulo Manalang','paulo.manalang@example.test','+63 900 000 0201','Electronics Admin','active','2026-01-05',true),
('26000000-0000-4000-8000-000000000002','11111111-1111-4111-8111-111111111111','EMP-002','Sarah Reyes','sarah.reyes@example.test','+63 900 000 0202','Inventory Staff','active','2026-02-10',true),
('26000000-0000-4000-8000-000000000003','11111111-1111-4111-8111-111111111111','EMP-003','Miguel Santos','miguel.santos@example.test','+63 900 000 0203','Sales Staff','active','2026-02-15',true),
('26000000-0000-4000-8000-000000000004','11111111-1111-4111-8111-111111111111','EMP-004','Andrea Lim','andrea.lim@example.test','+63 900 000 0204','Purchasing Staff','active','2026-03-01',true),
('26000000-0000-4000-8000-000000000005','11111111-1111-4111-8111-111111111111','EMP-005','Daniel Dizon','daniel.dizon@example.test','+63 900 000 0205','Sales Staff','active','2026-04-01',true)
on conflict (id) do nothing;

insert into public.user_accounts
  (id, organization_id, staff_id, auth_user_id, username, account_status)
values
('26100000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','26000000-0000-4000-8000-000000000001',null,'paulo.manalang','pending_setup')
on conflict (id) do nothing;

-- Customers are synthetic demo records.
insert into public.customers
  (id, organization_id, customer_code, first_name, last_name, email, phone, address, city, region, customer_type, status, is_demo)
values
('27000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','CUS-001','Avery','Dela Cruz','avery.delacruz@example.test','+63 900 000 0301','Demo Address 1','Bacolod City','Western Visayas','vip','active',true),
('27000000-0000-4000-8000-000000000002','11111111-1111-4111-8111-111111111111','CUS-002','Jordan','Garcia','jordan.garcia@example.test','+63 900 000 0302','Demo Address 2','Iloilo City','Western Visayas','regular','active',true),
('27000000-0000-4000-8000-000000000003','11111111-1111-4111-8111-111111111111','CUS-003','Riley','Mendoza','riley.mendoza@example.test','+63 900 000 0303','Demo Address 3','Cebu City','Central Visayas','vip','active',true),
('27000000-0000-4000-8000-000000000004','11111111-1111-4111-8111-111111111111','CUS-004','Cameron','Villanueva','cameron.villanueva@example.test','+63 900 000 0304','Demo Address 4','Manila','Metro Manila','regular','active',true),
('27000000-0000-4000-8000-000000000005','11111111-1111-4111-8111-111111111111','CUS-005','Quinn','Ramos','quinn.ramos@example.test','+63 900 000 0305','Demo Address 5','Quezon City','Metro Manila','business','active',true),
('27000000-0000-4000-8000-000000000006','11111111-1111-4111-8111-111111111111','CUS-006','Morgan','Flores','morgan.flores@example.test','+63 900 000 0306','Demo Address 6','Davao City','Davao Region','regular','active',true),
('27000000-0000-4000-8000-000000000007','11111111-1111-4111-8111-111111111111','CUS-007','Taylor','Navarro','taylor.navarro@example.test','+63 900 000 0307','Demo Address 7','Baguio City','Cordillera Administrative Region','regular','active',true),
('27000000-0000-4000-8000-000000000008','11111111-1111-4111-8111-111111111111','CUS-008','Casey','Aquino','casey.aquino@example.test','+63 900 000 0308','Demo Address 8','Bacolod City','Western Visayas','regular','active',true)
on conflict (id) do nothing;

-- Product catalog (prices are illustrative Philippine-peso demo values).
insert into public.products
  (id, organization_id, category_id, brand_id, preferred_supplier_id, sku, barcode, product_name, model_number, description, cost_price, selling_price, reorder_level, status, is_demo)
values
('28000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','22000000-0000-4000-8000-000000000001','23000000-0000-4000-8000-000000000001','24000000-0000-4000-8000-000000000005','MOB-SAM-S25-128','DEMO280001','Samsung Galaxy S25 128GB','SM-S931','Demo smartphone product',38200,45990,4,'active',true),
('28000000-0000-4000-8000-000000000002','11111111-1111-4111-8111-111111111111','22000000-0000-4000-8000-000000000001','23000000-0000-4000-8000-000000000002','24000000-0000-4000-8000-000000000005','MOB-APL-16-128','DEMO280002','Apple iPhone 16 128GB','A3287','Demo smartphone product',42100,49990,3,'active',true),
('28000000-0000-4000-8000-000000000003','11111111-1111-4111-8111-111111111111','22000000-0000-4000-8000-000000000001','23000000-0000-4000-8000-000000000003','24000000-0000-4000-8000-000000000001','MOB-XIA-N14-256','DEMO280003','Xiaomi Redmi Note 14 256GB','RN14-256','Demo smartphone product',8900,10990,5,'active',true),
('28000000-0000-4000-8000-000000000004','11111111-1111-4111-8111-111111111111','22000000-0000-4000-8000-000000000001','23000000-0000-4000-8000-000000000001','24000000-0000-4000-8000-000000000005','MOB-SAM-A56-256','DEMO280004','Samsung Galaxy A56 5G 256GB','SM-A566','Demo smartphone product',18500,22990,4,'active',true),
('28000000-0000-4000-8000-000000000005','11111111-1111-4111-8111-111111111111','22000000-0000-4000-8000-000000000002','23000000-0000-4000-8000-000000000004','24000000-0000-4000-8000-000000000002','LAP-ASU-VIVO-15','DEMO280005','ASUS Vivobook 15','X1504','Demo laptop product',29400,34990,2,'active',true),
('28000000-0000-4000-8000-000000000006','11111111-1111-4111-8111-111111111111','22000000-0000-4000-8000-000000000002','23000000-0000-4000-8000-000000000005','24000000-0000-4000-8000-000000000002','LAP-LEN-IDEA-3','DEMO280006','Lenovo IdeaPad Slim 3','15IRU8','Demo laptop product',23300,27990,3,'active',true),
('28000000-0000-4000-8000-000000000007','11111111-1111-4111-8111-111111111111','22000000-0000-4000-8000-000000000002','23000000-0000-4000-8000-000000000002','24000000-0000-4000-8000-000000000002','LAP-APL-MBA-M3','DEMO280007','Apple MacBook Air M3','MBA-M3','Demo laptop product',60500,69990,2,'active',true),
('28000000-0000-4000-8000-000000000008','11111111-1111-4111-8111-111111111111','22000000-0000-4000-8000-000000000003','23000000-0000-4000-8000-000000000001','24000000-0000-4000-8000-000000000005','TAB-SAM-S10FE','DEMO280008','Samsung Galaxy Tab S10 FE','SM-X520','Demo tablet product',20700,24990,2,'active',true),
('28000000-0000-4000-8000-000000000009','11111111-1111-4111-8111-111111111111','22000000-0000-4000-8000-000000000004','23000000-0000-4000-8000-000000000006','24000000-0000-4000-8000-000000000003','AUD-JBL-FLIP6','DEMO280009','JBL Flip 6 Bluetooth Speaker','FLIP6','Demo portable speaker',4200,5990,4,'active',true),
('28000000-0000-4000-8000-000000000010','11111111-1111-4111-8111-111111111111','22000000-0000-4000-8000-000000000004','23000000-0000-4000-8000-000000000007','24000000-0000-4000-8000-000000000003','AUD-SON-WH720','DEMO280010','Sony WH-CH720N Wireless Headphones','WH-CH720N','Demo wireless headphones',5100,6990,3,'active',true),
('28000000-0000-4000-8000-000000000011','11111111-1111-4111-8111-111111111111','22000000-0000-4000-8000-000000000004','23000000-0000-4000-8000-000000000008','24000000-0000-4000-8000-000000000003','AUD-ANK-R50I','DEMO280011','Anker Soundcore R50i Earbuds','R50I','Demo wireless earbuds',920,1490,10,'active',true),
('28000000-0000-4000-8000-000000000012','11111111-1111-4111-8111-111111111111','22000000-0000-4000-8000-000000000005','23000000-0000-4000-8000-000000000008','24000000-0000-4000-8000-000000000004','ACC-ANK-PB20K','DEMO280012','Anker PowerCore 20000mAh','A1287','Demo power bank',1300,1990,8,'active',true),
('28000000-0000-4000-8000-000000000013','11111111-1111-4111-8111-111111111111','22000000-0000-4000-8000-000000000005','23000000-0000-4000-8000-000000000009','24000000-0000-4000-8000-000000000004','ACC-UGR-GAN65','DEMO280013','UGREEN 65W GaN Charger','CD244','Demo charging accessory',1450,2290,8,'active',true),
('28000000-0000-4000-8000-000000000014','11111111-1111-4111-8111-111111111111','22000000-0000-4000-8000-000000000005','23000000-0000-4000-8000-000000000010','24000000-0000-4000-8000-000000000004','ACC-LOG-M650','DEMO280014','Logitech Signature M650 Mouse','M650','Demo wireless mouse',990,1590,5,'active',true),
('28000000-0000-4000-8000-000000000015','11111111-1111-4111-8111-111111111111','22000000-0000-4000-8000-000000000006','23000000-0000-4000-8000-000000000011','24000000-0000-4000-8000-000000000004','NET-TPL-AX55','DEMO280015','TP-Link Archer AX55 Wi-Fi 6 Router','ARCHER-AX55','Demo networking product',2800,3990,3,'active',true),
('28000000-0000-4000-8000-000000000016','11111111-1111-4111-8111-111111111111','22000000-0000-4000-8000-000000000007','23000000-0000-4000-8000-000000000001','24000000-0000-4000-8000-000000000005','WEA-SAM-W7','DEMO280016','Samsung Galaxy Watch 7','SM-L310','Demo smartwatch',11000,13990,2,'active',true)
on conflict (id) do nothing;

-- Purchase orders. One ordered PO is intentionally unreceived to demonstrate the pending state.
insert into public.purchase_orders
  (id, organization_id, supplier_id, staff_id, po_number, po_date, expected_date, received_date, status, total_amount, notes, is_demo)
values
('2b000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','24000000-0000-4000-8000-000000000005','26000000-0000-4000-8000-000000000004','PO-2026-0805-001','2026-08-05','2026-08-12','2026-08-12','received',940800,'Demo received purchase order',true),
('2b000000-0000-4000-8000-000000000002','11111111-1111-4111-8111-111111111111','24000000-0000-4000-8000-000000000002','26000000-0000-4000-8000-000000000004','PO-2026-0922-002','2026-09-22','2026-09-29','2026-09-29','received',483800,'Demo received purchase order',true),
('2b000000-0000-4000-8000-000000000003','11111111-1111-4111-8111-111111111111','24000000-0000-4000-8000-000000000003','26000000-0000-4000-8000-000000000004','PO-2026-1030-003','2026-10-30','2026-11-05','2026-11-05','received',191200,'Demo received purchase order',true),
('2b000000-0000-4000-8000-000000000004','11111111-1111-4111-8111-111111111111','24000000-0000-4000-8000-000000000001','26000000-0000-4000-8000-000000000004','PO-2026-1128-004','2026-11-28','2026-12-05',null,'ordered',324000,'Demo open purchase order; goods not yet received',true)
on conflict (id) do nothing;

insert into public.purchase_order_items
  (id, purchase_order_id, product_id, qty_ordered, qty_received, unit_cost, line_total)
values
('2c000000-0000-4000-8000-000000000001','2b000000-0000-4000-8000-000000000001','28000000-0000-4000-8000-000000000001',10,10,38200,382000),
('2c000000-0000-4000-8000-000000000002','2b000000-0000-4000-8000-000000000001','28000000-0000-4000-8000-000000000002',8,8,42100,336800),
('2c000000-0000-4000-8000-000000000003','2b000000-0000-4000-8000-000000000001','28000000-0000-4000-8000-000000000004',12,12,18500,222000),
('2c000000-0000-4000-8000-000000000004','2b000000-0000-4000-8000-000000000002','28000000-0000-4000-8000-000000000005',6,6,29400,176400),
('2c000000-0000-4000-8000-000000000005','2b000000-0000-4000-8000-000000000002','28000000-0000-4000-8000-000000000006',8,8,23300,186400),
('2c000000-0000-4000-8000-000000000006','2b000000-0000-4000-8000-000000000002','28000000-0000-4000-8000-000000000007',2,2,60500,121000),
('2c000000-0000-4000-8000-000000000007','2b000000-0000-4000-8000-000000000003','28000000-0000-4000-8000-000000000009',20,20,4200,84000),
('2c000000-0000-4000-8000-000000000008','2b000000-0000-4000-8000-000000000003','28000000-0000-4000-8000-000000000010',12,12,5100,61200),
('2c000000-0000-4000-8000-000000000009','2b000000-0000-4000-8000-000000000003','28000000-0000-4000-8000-000000000011',50,50,920,46000),
('2c000000-0000-4000-8000-000000000010','2b000000-0000-4000-8000-000000000004','28000000-0000-4000-8000-000000000003',30,0,8900,267000),
('2c000000-0000-4000-8000-000000000011','2b000000-0000-4000-8000-000000000004','28000000-0000-4000-8000-000000000015',10,0,2800,28000),
('2c000000-0000-4000-8000-000000000012','2b000000-0000-4000-8000-000000000004','28000000-0000-4000-8000-000000000013',20,0,1450,29000)
on conflict (id) do nothing;

-- Sales history. Completed + paid rows feed FACT_SALES. Pending/cancelled examples do not.
insert into public.sales_transactions
  (id, organization_id, staff_id, customer_id, transaction_no, transaction_date, subtotal, discount_amount, total_amount, status, notes, is_demo)
values
('29000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','26000000-0000-4000-8000-000000000003','27000000-0000-4000-8000-000000000001','TXN-20260904-001','2026-09-04 10:15:00+08',47980,500,47480,'completed','Demo sale record',true),
('29000000-0000-4000-8000-000000000002','11111111-1111-4111-8111-111111111111','26000000-0000-4000-8000-000000000005','27000000-0000-4000-8000-000000000002','TXN-20260915-002','2026-09-15 14:20:00+08',54570,0,54570,'completed','Demo sale record',true),
('29000000-0000-4000-8000-000000000003','11111111-1111-4111-8111-111111111111','26000000-0000-4000-8000-000000000003','27000000-0000-4000-8000-000000000003','TXN-20261006-003','2026-10-06 11:05:00+08',36580,1000,35580,'completed','Demo sale record',true),
('29000000-0000-4000-8000-000000000004','11111111-1111-4111-8111-111111111111','26000000-0000-4000-8000-000000000005','27000000-0000-4000-8000-000000000004','TXN-20261018-004','2026-10-18 16:40:00+08',36980,500,36480,'completed','Demo sale record',true),
('29000000-0000-4000-8000-000000000005','11111111-1111-4111-8111-111111111111','26000000-0000-4000-8000-000000000003','27000000-0000-4000-8000-000000000005','TXN-20261102-005','2026-11-02 12:35:00+08',18970,0,18970,'completed','Demo sale record',true),
('29000000-0000-4000-8000-000000000006','11111111-1111-4111-8111-111111111111','26000000-0000-4000-8000-000000000005','27000000-0000-4000-8000-000000000001','TXN-20261107-006','2026-11-07 09:45:00+08',49990,0,49990,'completed','Demo sale record',true),
('29000000-0000-4000-8000-000000000007','11111111-1111-4111-8111-111111111111','26000000-0000-4000-8000-000000000003','27000000-0000-4000-8000-000000000006','TXN-20261115-007','2026-11-15 15:10:00+08',31980,1000,30980,'completed','Demo sale record',true),
('29000000-0000-4000-8000-000000000008','11111111-1111-4111-8111-111111111111','26000000-0000-4000-8000-000000000005','27000000-0000-4000-8000-000000000007','TXN-20261121-008','2026-11-21 13:25:00+08',27970,500,27470,'completed','Demo sale record',true),
('29000000-0000-4000-8000-000000000009','11111111-1111-4111-8111-111111111111','26000000-0000-4000-8000-000000000003','27000000-0000-4000-8000-000000000002','TXN-20261125-009','2026-11-25 17:05:00+08',45990,0,45990,'completed','Demo sale record',true),
('29000000-0000-4000-8000-000000000010','11111111-1111-4111-8111-111111111111','26000000-0000-4000-8000-000000000005','27000000-0000-4000-8000-000000000003','TXN-20261201-010','2026-12-01 10:20:00+08',71980,2000,69980,'completed','Demo sale record',true),
('29000000-0000-4000-8000-000000000011','11111111-1111-4111-8111-111111111111','26000000-0000-4000-8000-000000000003','27000000-0000-4000-8000-000000000004','TXN-20261201-011','2026-12-01 11:10:00+08',10990,0,10990,'pending','Demo pending sale; excluded from recognized revenue',true),
('29000000-0000-4000-8000-000000000012','11111111-1111-4111-8111-111111111111','26000000-0000-4000-8000-000000000005','27000000-0000-4000-8000-000000000005','TXN-20261128-012','2026-11-28 14:00:00+08',10990,0,10990,'cancelled','Demo cancelled sale; excluded from recognized revenue',true)
on conflict (id) do nothing;

insert into public.transaction_items
  (id, transaction_id, product_id, quantity, unit_price, unit_cost_at_sale, line_total)
values
('2a000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000001','28000000-0000-4000-8000-000000000001',1,45990,38200,45990),
('2a000000-0000-4000-8000-000000000002','29000000-0000-4000-8000-000000000001','28000000-0000-4000-8000-000000000012',1,1990,1300,1990),
('2a000000-0000-4000-8000-000000000003','29000000-0000-4000-8000-000000000002','28000000-0000-4000-8000-000000000002',1,49990,42100,49990),
('2a000000-0000-4000-8000-000000000004','29000000-0000-4000-8000-000000000002','28000000-0000-4000-8000-000000000013',2,2290,1450,4580),
('2a000000-0000-4000-8000-000000000005','29000000-0000-4000-8000-000000000003','28000000-0000-4000-8000-000000000005',1,34990,29400,34990),
('2a000000-0000-4000-8000-000000000006','29000000-0000-4000-8000-000000000003','28000000-0000-4000-8000-000000000014',1,1590,990,1590),
('2a000000-0000-4000-8000-000000000007','29000000-0000-4000-8000-000000000004','28000000-0000-4000-8000-000000000016',1,13990,11000,13990),
('2a000000-0000-4000-8000-000000000008','29000000-0000-4000-8000-000000000004','28000000-0000-4000-8000-000000000004',1,22990,18500,22990),
('2a000000-0000-4000-8000-000000000009','29000000-0000-4000-8000-000000000005','28000000-0000-4000-8000-000000000009',2,5990,4200,11980),
('2a000000-0000-4000-8000-000000000010','29000000-0000-4000-8000-000000000005','28000000-0000-4000-8000-000000000010',1,6990,5100,6990),
('2a000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000006','28000000-0000-4000-8000-000000000002',1,49990,42100,49990),
('2a000000-0000-4000-8000-000000000012','29000000-0000-4000-8000-000000000007','28000000-0000-4000-8000-000000000006',1,27990,23300,27990),
('2a000000-0000-4000-8000-000000000013','29000000-0000-4000-8000-000000000007','28000000-0000-4000-8000-000000000015',1,3990,2800,3990),
('2a000000-0000-4000-8000-000000000014','29000000-0000-4000-8000-000000000008','28000000-0000-4000-8000-000000000008',1,24990,20700,24990),
('2a000000-0000-4000-8000-000000000015','29000000-0000-4000-8000-000000000008','28000000-0000-4000-8000-000000000011',2,1490,920,2980),
('2a000000-0000-4000-8000-000000000016','29000000-0000-4000-8000-000000000009','28000000-0000-4000-8000-000000000001',1,45990,38200,45990),
('2a000000-0000-4000-8000-000000000017','29000000-0000-4000-8000-000000000010','28000000-0000-4000-8000-000000000007',1,69990,60500,69990),
('2a000000-0000-4000-8000-000000000018','29000000-0000-4000-8000-000000000010','28000000-0000-4000-8000-000000000012',1,1990,1300,1990),
('2a000000-0000-4000-8000-000000000019','29000000-0000-4000-8000-000000000011','28000000-0000-4000-8000-000000000003',1,10990,8900,10990),
('2a000000-0000-4000-8000-000000000020','29000000-0000-4000-8000-000000000012','28000000-0000-4000-8000-000000000003',1,10990,8900,10990)
on conflict (id) do nothing;

insert into public.payments
  (id, transaction_id, payment_method, amount, payment_reference, payment_status, paid_at)
values
('2f000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000001','GCash',47480,'DEMO-PAY-001','paid','2026-09-04 10:16:00+08'),
('2f000000-0000-4000-8000-000000000002','29000000-0000-4000-8000-000000000002','Card',54570,'DEMO-PAY-002','paid','2026-09-15 14:21:00+08'),
('2f000000-0000-4000-8000-000000000003','29000000-0000-4000-8000-000000000003','Bank Transfer',35580,'DEMO-PAY-003','paid','2026-10-06 11:06:00+08'),
('2f000000-0000-4000-8000-000000000004','29000000-0000-4000-8000-000000000004','Maya',36480,'DEMO-PAY-004','paid','2026-10-18 16:41:00+08'),
('2f000000-0000-4000-8000-000000000005','29000000-0000-4000-8000-000000000005','Cash',18970,'DEMO-PAY-005','paid','2026-11-02 12:36:00+08'),
('2f000000-0000-4000-8000-000000000006','29000000-0000-4000-8000-000000000006','Card',49990,'DEMO-PAY-006','paid','2026-11-07 09:46:00+08'),
('2f000000-0000-4000-8000-000000000007','29000000-0000-4000-8000-000000000007','GCash',30980,'DEMO-PAY-007','paid','2026-11-15 15:11:00+08'),
('2f000000-0000-4000-8000-000000000008','29000000-0000-4000-8000-000000000008','Maya',27470,'DEMO-PAY-008','paid','2026-11-21 13:26:00+08'),
('2f000000-0000-4000-8000-000000000009','29000000-0000-4000-8000-000000000009','Cash',45990,'DEMO-PAY-009','paid','2026-11-25 17:06:00+08'),
('2f000000-0000-4000-8000-000000000010','29000000-0000-4000-8000-000000000010','Bank Transfer',69980,'DEMO-PAY-010','paid','2026-12-01 10:21:00+08'),
('2f000000-0000-4000-8000-000000000011','29000000-0000-4000-8000-000000000011','GCash',10990,'DEMO-PAY-011','pending',null),
('2f000000-0000-4000-8000-000000000012','29000000-0000-4000-8000-000000000012','Card',10990,'DEMO-PAY-012','failed',null)
on conflict (id) do nothing;

-- Current stock baseline on go-live day. These quantities are a demo snapshot,
-- not a live count. Subsequent app operations should write movements/adjustments.
insert into public.inventory
  (id, organization_id, product_id, warehouse_id, current_stock, threshold, last_updated_at)
values
('2d000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','28000000-0000-4000-8000-000000000001','25000000-0000-4000-8000-000000000001',12,4,'2026-12-01 08:00:00+08'),
('2d000000-0000-4000-8000-000000000002','11111111-1111-4111-8111-111111111111','28000000-0000-4000-8000-000000000002','25000000-0000-4000-8000-000000000001',9,3,'2026-12-01 08:00:00+08'),
('2d000000-0000-4000-8000-000000000003','11111111-1111-4111-8111-111111111111','28000000-0000-4000-8000-000000000003','25000000-0000-4000-8000-000000000001',25,5,'2026-12-01 08:00:00+08'),
('2d000000-0000-4000-8000-000000000004','11111111-1111-4111-8111-111111111111','28000000-0000-4000-8000-000000000004','25000000-0000-4000-8000-000000000001',14,4,'2026-12-01 08:00:00+08'),
('2d000000-0000-4000-8000-000000000005','11111111-1111-4111-8111-111111111111','28000000-0000-4000-8000-000000000005','25000000-0000-4000-8000-000000000001',8,2,'2026-12-01 08:00:00+08'),
('2d000000-0000-4000-8000-000000000006','11111111-1111-4111-8111-111111111111','28000000-0000-4000-8000-000000000006','25000000-0000-4000-8000-000000000001',10,3,'2026-12-01 08:00:00+08'),
('2d000000-0000-4000-8000-000000000007','11111111-1111-4111-8111-111111111111','28000000-0000-4000-8000-000000000007','25000000-0000-4000-8000-000000000001',1,2,'2026-12-01 08:00:00+08'),
('2d000000-0000-4000-8000-000000000008','11111111-1111-4111-8111-111111111111','28000000-0000-4000-8000-000000000008','25000000-0000-4000-8000-000000000001',1,2,'2026-12-01 08:00:00+08'),
('2d000000-0000-4000-8000-000000000009','11111111-1111-4111-8111-111111111111','28000000-0000-4000-8000-000000000009','25000000-0000-4000-8000-000000000001',18,4,'2026-12-01 08:00:00+08'),
('2d000000-0000-4000-8000-000000000010','11111111-1111-4111-8111-111111111111','28000000-0000-4000-8000-000000000010','25000000-0000-4000-8000-000000000001',11,3,'2026-12-01 08:00:00+08'),
('2d000000-0000-4000-8000-000000000011','11111111-1111-4111-8111-111111111111','28000000-0000-4000-8000-000000000011','25000000-0000-4000-8000-000000000001',45,10,'2026-12-01 08:00:00+08'),
('2d000000-0000-4000-8000-000000000012','11111111-1111-4111-8111-111111111111','28000000-0000-4000-8000-000000000012','25000000-0000-4000-8000-000000000001',30,8,'2026-12-01 08:00:00+08'),
('2d000000-0000-4000-8000-000000000013','11111111-1111-4111-8111-111111111111','28000000-0000-4000-8000-000000000013','25000000-0000-4000-8000-000000000001',6,8,'2026-12-01 08:00:00+08'),
('2d000000-0000-4000-8000-000000000014','11111111-1111-4111-8111-111111111111','28000000-0000-4000-8000-000000000014','25000000-0000-4000-8000-000000000001',20,5,'2026-12-01 08:00:00+08'),
('2d000000-0000-4000-8000-000000000015','11111111-1111-4111-8111-111111111111','28000000-0000-4000-8000-000000000015','25000000-0000-4000-8000-000000000001',2,3,'2026-12-01 08:00:00+08'),
('2d000000-0000-4000-8000-000000000016','11111111-1111-4111-8111-111111111111','28000000-0000-4000-8000-000000000016','25000000-0000-4000-8000-000000000001',1,2,'2026-12-01 08:00:00+08'),
('2d000000-0000-4000-8000-000000000017','11111111-1111-4111-8111-111111111111','28000000-0000-4000-8000-000000000001','25000000-0000-4000-8000-000000000002',3,2,'2026-12-01 08:00:00+08'),
('2d000000-0000-4000-8000-000000000018','11111111-1111-4111-8111-111111111111','28000000-0000-4000-8000-000000000002','25000000-0000-4000-8000-000000000002',2,2,'2026-12-01 08:00:00+08'),
('2d000000-0000-4000-8000-000000000019','11111111-1111-4111-8111-111111111111','28000000-0000-4000-8000-000000000009','25000000-0000-4000-8000-000000000002',5,3,'2026-12-01 08:00:00+08'),
('2d000000-0000-4000-8000-000000000020','11111111-1111-4111-8111-111111111111','28000000-0000-4000-8000-000000000011','25000000-0000-4000-8000-000000000002',12,8,'2026-12-01 08:00:00+08'),
('2d000000-0000-4000-8000-000000000021','11111111-1111-4111-8111-111111111111','28000000-0000-4000-8000-000000000012','25000000-0000-4000-8000-000000000002',10,5,'2026-12-01 08:00:00+08'),
('2d000000-0000-4000-8000-000000000022','11111111-1111-4111-8111-111111111111','28000000-0000-4000-8000-000000000013','25000000-0000-4000-8000-000000000002',7,5,'2026-12-01 08:00:00+08')
on conflict (id) do nothing;

-- Stock baseline ledger: a single opening balance per stock record is the starting point for live movement history.
insert into public.inventory_adjustments
  (id, organization_id, inventory_id, staff_id, adjustment_type, quantity_before, quantity_delta, quantity_after, reason, adjusted_at, is_demo)
select
  (md5(i.id::text || ':opening-balance')::uuid),
  i.organization_id,
  i.id,
  '26000000-0000-4000-8000-000000000002'::uuid,
  'opening_balance',
  0,
  i.current_stock,
  i.current_stock,
  'Opening stock baseline for the demo dataset; older seeded transactions are historical reporting records.',
  '2026-12-01 08:00:00+08'::timestamptz,
  true
from public.inventory i
where i.organization_id = '11111111-1111-4111-8111-111111111111'
on conflict (id) do nothing;

-- Example audit history.
insert into public.audit_logs
  (id, organization_id, staff_id, action, entity_table, entity_id, details, created_at, is_demo)
values
('2e000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','26000000-0000-4000-8000-000000000001','SEED_INITIALIZED','organizations','11111111-1111-4111-8111-111111111111','{"source":"demo seed","note":"Initial Electronics demo dataset"}'::jsonb,'2026-12-01 08:00:00+08',true),
('2e000000-0000-4000-8000-000000000002','11111111-1111-4111-8111-111111111111','26000000-0000-4000-8000-000000000002','OPENING_STOCK_LOADED','inventory',null,'{"source":"demo seed","warehouse_count":2}'::jsonb,'2026-12-01 08:05:00+08',true),
('2e000000-0000-4000-8000-000000000003','11111111-1111-4111-8111-111111111111','26000000-0000-4000-8000-000000000001','DEMO_SALES_IMPORTED','sales_transactions',null,'{"source":"demo seed","completed_paid_transactions":10}'::jsonb,'2026-12-01 08:10:00+08',true)
on conflict (id) do nothing;

-- Populate the dimensional warehouse using Paulo's documented transformation rules.
select public.refresh_warehouse(current_date);

commit;

-- Quick verification after the script completes:
-- select * from public.v_dashboard_summary;
-- select * from public.v_sales_trend order by sale_date;
-- select * from public.v_top_products order by revenue desc limit 10;
-- select * from public.v_inventory_summary order by product_name, warehouse_name;
-- select * from public.v_low_stock_products;
-- select * from public.v_purchase_summary order by purchase_amount desc;
