-- Paulo Manalang / Electronics: atomic product creation + opening inventory.
-- Run once in Supabase SQL Editor after 01_schema.sql has been applied.
-- The function uses the signed-in user's organization from user_accounts;
-- the browser cannot choose or spoof an organization_id.

create or replace function public.create_electronics_product(
  p_sku text,
  p_product_name text,
  p_model_number text default null,
  p_category_id uuid default null,
  p_brand_id uuid default null,
  p_description text default null,
  p_cost_price numeric default 0,
  p_selling_price numeric default 0,
  p_reorder_level integer default 5,
  p_image_url text default null,
  p_warehouse_id uuid default null,
  p_initial_stock integer default 0
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_org_id uuid;
  v_product_id uuid;
  v_inventory_id uuid;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to create products.' using errcode = '42501';
  end if;

  v_org_id := public.current_user_organization_id();
  if v_org_id is null or v_org_id <> '11111111-1111-4111-8111-111111111111'::uuid then
    raise exception 'This account is not assigned to the Electronics organization.' using errcode = '42501';
  end if;

  if nullif(btrim(p_sku), '') is null then
    raise exception 'SKU is required.' using errcode = '22023';
  end if;
  if nullif(btrim(p_product_name), '') is null then
    raise exception 'Product name is required.' using errcode = '22023';
  end if;
  if p_cost_price is null or p_cost_price < 0 or p_selling_price is null or p_selling_price < 0 then
    raise exception 'Purchase and selling prices must be zero or greater.' using errcode = '22023';
  end if;
  if p_reorder_level is null or p_reorder_level < 0 then
    raise exception 'Reorder level must be a whole number of zero or greater.' using errcode = '22023';
  end if;
  if p_initial_stock is null or p_initial_stock < 0 then
    raise exception 'Initial stock must be a whole number of zero or greater.' using errcode = '22023';
  end if;
  if p_warehouse_id is null then
    raise exception 'Select an active warehouse for this product.' using errcode = '22023';
  end if;

  if p_category_id is not null and not exists (
    select 1 from public.product_categories c
    where c.id = p_category_id and c.organization_id = v_org_id
  ) then
    raise exception 'Selected category does not belong to Electronics.' using errcode = '23503';
  end if;
  if p_brand_id is not null and not exists (
    select 1 from public.product_brands b
    where b.id = p_brand_id and b.organization_id = v_org_id
  ) then
    raise exception 'Selected brand does not belong to Electronics.' using errcode = '23503';
  end if;
  if not exists (
    select 1 from public.warehouses w
    where w.id = p_warehouse_id and w.organization_id = v_org_id and w.status = 'active'
  ) then
    raise exception 'Selected warehouse is not active or does not belong to Electronics.' using errcode = '23503';
  end if;

  insert into public.products (
    organization_id, category_id, brand_id, sku, product_name, model_number,
    description, cost_price, selling_price, reorder_level, image_url, status, is_demo
  ) values (
    v_org_id, p_category_id, p_brand_id, upper(btrim(p_sku)), btrim(p_product_name),
    nullif(btrim(coalesce(p_model_number, '')), ''),
    nullif(btrim(coalesce(p_description, '')), ''),
    p_cost_price, p_selling_price, p_reorder_level,
    nullif(btrim(coalesce(p_image_url, '')), ''), 'active', false
  ) returning id into v_product_id;

  insert into public.inventory (
    organization_id, product_id, warehouse_id, current_stock, threshold
  ) values (
    v_org_id, v_product_id, p_warehouse_id, p_initial_stock, p_reorder_level
  ) returning id into v_inventory_id;

  insert into public.inventory_adjustments (
    organization_id, inventory_id, staff_id, adjustment_type,
    quantity_before, quantity_delta, quantity_after, reason, reference_type,
    reference_id, is_demo
  ) values (
    v_org_id, v_inventory_id, null, 'opening_balance',
    0, p_initial_stock, p_initial_stock, 'Opening stock recorded when product was created.',
    'product_creation', v_product_id, false
  );

  return v_product_id;
end;
$$;

revoke all on function public.create_electronics_product(text,text,text,uuid,uuid,text,numeric,numeric,integer,text,uuid,integer) from public, anon;
grant execute on function public.create_electronics_product(text,text,text,uuid,uuid,text,numeric,numeric,integer,text,uuid,integer) to authenticated;
