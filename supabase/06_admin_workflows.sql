-- ================================================================
-- PAULO MANALANG / ELECTRONICS — ADMIN WORKFLOW FUNCTIONS
-- Run after 01_schema.sql and 05_create_product_rpc.sql.
-- Adds atomic checkout and auditable inventory adjustment workflows.
-- ================================================================

begin;

create or replace function public.create_electronics_sale(
  p_customer_id uuid,
  p_items jsonb,
  p_discount_amount numeric default 0,
  p_payment_method text default 'Cash',
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
  v_staff_id uuid;
  v_transaction_id uuid;
  v_transaction_no text;
  v_subtotal numeric(14,2) := 0;
  v_discount numeric(14,2) := coalesce(p_discount_amount, 0);
  v_total numeric(14,2);
  v_item record;
  v_product record;
  v_inventory record;
  v_qty integer;
  v_line_total numeric(14,2);
  v_unit_price numeric(14,2);
  v_unit_cost numeric(14,2);
  v_payment_method text := coalesce(p_payment_method, 'Cash');
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to complete a sale.' using errcode = '42501';
  end if;

  v_org_id := public.current_user_organization_id();
  if v_org_id is null or v_org_id <> '11111111-1111-4111-8111-111111111111'::uuid then
    raise exception 'This account is not assigned to the Electronics organization.' using errcode = '42501';
  end if;

  select ua.staff_id into v_staff_id
  from public.user_accounts ua
  where ua.auth_user_id = auth.uid()
    and ua.organization_id = v_org_id
    and ua.account_status = 'active'
  limit 1;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Add at least one product to the checkout.' using errcode = '22023';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(p_items) as input_items(item)
    where nullif(item->>'product_id', '') is null
       or nullif(item->>'warehouse_id', '') is null
       or coalesce(item->>'quantity', '') !~ '^[0-9]+$'
       or (item->>'quantity')::integer <= 0
  ) then
    raise exception 'Each checkout line needs a product, warehouse and positive whole-number quantity.' using errcode = '22023';
  end if;
  if v_discount < 0 then
    raise exception 'Discount cannot be negative.' using errcode = '22023';
  end if;
  if v_payment_method not in ('Cash','GCash','Maya','Card','Bank Transfer','Multiple') then
    raise exception 'Select a supported payment method.' using errcode = '22023';
  end if;

  if p_customer_id is not null and not exists (
    select 1 from public.customers c
    where c.id = p_customer_id and c.organization_id = v_org_id and c.status = 'active'
  ) then
    raise exception 'The selected customer is not active in Electronics.' using errcode = '23503';
  end if;

  -- Lock each product/warehouse stock row in deterministic order before checking quantities.
  for v_item in
    select
      (item->>'product_id')::uuid as product_id,
      (item->>'warehouse_id')::uuid as warehouse_id,
      sum((item->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) as items(item)
    group by (item->>'product_id')::uuid, (item->>'warehouse_id')::uuid
    order by (item->>'product_id')::uuid, (item->>'warehouse_id')::uuid
  loop
    if v_item.quantity is null or v_item.quantity <= 0 then
      raise exception 'Every item quantity must be a positive whole number.' using errcode = '22023';
    end if;

    select p.selling_price, p.cost_price, p.product_name, p.status,
           i.id as inventory_id, i.current_stock
    into v_product
    from public.products p
    join public.inventory i on i.product_id = p.id
    where p.id = v_item.product_id
      and p.organization_id = v_org_id
      and p.status = 'active'
      and i.organization_id = v_org_id
      and i.warehouse_id = v_item.warehouse_id
    for update of i;

    if not found then
      raise exception 'A selected product or warehouse stock record is unavailable.' using errcode = '23503';
    end if;
    if v_product.current_stock < v_item.quantity then
      raise exception 'Insufficient stock for %. Available: %, requested: %.',
        v_product.product_name, v_product.current_stock, v_item.quantity
        using errcode = '23514';
    end if;
    v_subtotal := v_subtotal + (v_product.selling_price * v_item.quantity);
  end loop;

  if v_discount > v_subtotal then
    raise exception 'Discount cannot exceed the subtotal.' using errcode = '22023';
  end if;
  v_total := v_subtotal - v_discount;
  v_transaction_no := 'TXN-' || to_char(now() at time zone 'Asia/Manila', 'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  insert into public.sales_transactions (
    organization_id, staff_id, customer_id, transaction_no,
    transaction_date, subtotal, discount_amount, total_amount,
    status, notes, is_demo
  ) values (
    v_org_id, v_staff_id, p_customer_id, v_transaction_no,
    now(), v_subtotal, v_discount, v_total,
    'completed', nullif(btrim(coalesce(p_notes, '')), ''), false
  ) returning id into v_transaction_id;

  -- Insert each cart line, deduct stock and append an immutable inventory adjustment.
  for v_item in
    select
      (item->>'product_id')::uuid as product_id,
      (item->>'warehouse_id')::uuid as warehouse_id,
      (item->>'quantity')::integer as quantity
    from jsonb_array_elements(p_items) as items(item)
  loop
    select p.selling_price, p.cost_price, p.product_name,
           i.id as inventory_id, i.current_stock
    into v_product
    from public.products p
    join public.inventory i on i.product_id = p.id
    where p.id = v_item.product_id
      and p.organization_id = v_org_id
      and i.organization_id = v_org_id
      and i.warehouse_id = v_item.warehouse_id
    for update of i;

    v_qty := v_item.quantity;
    v_unit_price := v_product.selling_price;
    v_unit_cost := v_product.cost_price;
    v_line_total := v_qty * v_unit_price;

    insert into public.transaction_items (
      transaction_id, product_id, quantity, unit_price, unit_cost_at_sale, line_total
    ) values (
      v_transaction_id, v_item.product_id, v_qty, v_unit_price, v_unit_cost, v_line_total
    );

    update public.inventory
    set current_stock = current_stock - v_qty,
        last_updated_at = now()
    where id = v_product.inventory_id;

    insert into public.inventory_adjustments (
      organization_id, inventory_id, staff_id, adjustment_type,
      quantity_before, quantity_delta, quantity_after, reason,
      reference_type, reference_id, is_demo
    ) values (
      v_org_id, v_product.inventory_id, v_staff_id, 'stock_out',
      v_product.current_stock, -v_qty, v_product.current_stock - v_qty,
      'Stock deducted for completed sale ' || v_transaction_no,
      'sales_transaction', v_transaction_id, false
    );
  end loop;

  insert into public.payments (
    transaction_id, payment_method, amount, payment_status, paid_at
  ) values (
    v_transaction_id, v_payment_method, v_total, 'paid', now()
  );

  insert into public.audit_logs (
    organization_id, staff_id, action, entity_table, entity_id, details, is_demo
  ) values (
    v_org_id, v_staff_id, 'sale_completed', 'sales_transactions', v_transaction_id,
    jsonb_build_object('transaction_no', v_transaction_no, 'total_amount', v_total, 'items', jsonb_array_length(p_items)), false
  );

  perform public.refresh_warehouse(current_date);

  return jsonb_build_object(
    'id', v_transaction_id,
    'transaction_no', v_transaction_no,
    'subtotal', v_subtotal,
    'discount_amount', v_discount,
    'total_amount', v_total,
    'status', 'completed'
  );
end;
$$;

revoke all on function public.create_electronics_sale(uuid,jsonb,numeric,text,text) from public, anon;
grant execute on function public.create_electronics_sale(uuid,jsonb,numeric,text,text) to authenticated;

create or replace function public.adjust_electronics_inventory(
  p_inventory_id uuid,
  p_adjustment_type text,
  p_quantity_delta integer,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
  v_staff_id uuid;
  v_inventory record;
  v_after integer;
  v_type text := coalesce(p_adjustment_type, 'correction');
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to adjust inventory.' using errcode = '42501';
  end if;
  v_org_id := public.current_user_organization_id();
  if v_org_id is null or v_org_id <> '11111111-1111-4111-8111-111111111111'::uuid then
    raise exception 'This account is not assigned to the Electronics organization.' using errcode = '42501';
  end if;
  select ua.staff_id into v_staff_id
  from public.user_accounts ua
  where ua.auth_user_id = auth.uid() and ua.organization_id = v_org_id and ua.account_status = 'active'
  limit 1;

  if p_quantity_delta is null or p_quantity_delta = 0 then
    raise exception 'Enter a non-zero stock change.' using errcode = '22023';
  end if;
  if v_type not in ('stock_in','stock_out','damage','return','correction') then
    raise exception 'Unsupported stock adjustment type.' using errcode = '22023';
  end if;
  if v_type in ('stock_in','return') and p_quantity_delta < 0 then
    raise exception 'Stock-in and return adjustments must be positive.' using errcode = '22023';
  end if;
  if v_type in ('stock_out','damage') and p_quantity_delta > 0 then
    raise exception 'Stock-out and damage adjustments must be negative.' using errcode = '22023';
  end if;

  select i.id, i.current_stock, i.product_id, i.warehouse_id, i.threshold
  into v_inventory
  from public.inventory i
  where i.id = p_inventory_id and i.organization_id = v_org_id
  for update;
  if not found then
    raise exception 'Inventory record not found in Electronics.' using errcode = 'P0002';
  end if;

  v_after := v_inventory.current_stock + p_quantity_delta;
  if v_after < 0 then
    raise exception 'Stock cannot become negative. Current stock: %, requested change: %.',
      v_inventory.current_stock, p_quantity_delta using errcode = '23514';
  end if;

  update public.inventory
  set current_stock = v_after, last_updated_at = now()
  where id = p_inventory_id;

  insert into public.inventory_adjustments (
    organization_id, inventory_id, staff_id, adjustment_type,
    quantity_before, quantity_delta, quantity_after, reason,
    reference_type, is_demo
  ) values (
    v_org_id, p_inventory_id, v_staff_id, v_type,
    v_inventory.current_stock, p_quantity_delta, v_after,
    nullif(btrim(coalesce(p_reason, '')), ''), 'manual_adjustment', false
  );

  insert into public.audit_logs (
    organization_id, staff_id, action, entity_table, entity_id, details, is_demo
  ) values (
    v_org_id, v_staff_id, 'inventory_adjusted', 'inventory', p_inventory_id,
    jsonb_build_object('adjustment_type', v_type, 'quantity_delta', p_quantity_delta, 'quantity_after', v_after, 'reason', p_reason), false
  );

  perform public.refresh_warehouse(current_date);
  return jsonb_build_object('inventory_id', p_inventory_id, 'quantity_before', v_inventory.current_stock, 'quantity_after', v_after);
end;
$$;

revoke all on function public.adjust_electronics_inventory(uuid,text,integer,text) from public, anon;
grant execute on function public.adjust_electronics_inventory(uuid,text,integer,text) to authenticated;

-- Create a staff profile together with a pending Auth-link record. Passwords and
-- Auth identities are still created separately through Supabase Auth tooling.
create or replace function public.create_electronics_staff_profile(
  p_employee_code text,
  p_full_name text,
  p_email text default null,
  p_phone text default null,
  p_role text default 'Staff',
  p_status text default 'active'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
  v_actor_staff_id uuid;
  v_staff_id uuid;
  v_username text;
  v_base_username text;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to create a staff profile.' using errcode = '42501';
  end if;
  v_org_id := public.current_user_organization_id();
  if v_org_id is null or v_org_id <> '11111111-1111-4111-8111-111111111111'::uuid then
    raise exception 'This account is not assigned to Electronics.' using errcode = '42501';
  end if;
  select s.id into v_actor_staff_id
  from public.user_accounts ua
  join public.staff s on s.id = ua.staff_id
  where ua.auth_user_id = auth.uid()
    and ua.organization_id = v_org_id
    and ua.account_status = 'active'
    and s.status = 'active'
    and lower(s.role) in ('admin','manager','electronics admin')
  limit 1;
  if v_actor_staff_id is null then
    raise exception 'Only an active Electronics administrator or manager can add users.' using errcode = '42501';
  end if;
  if nullif(btrim(coalesce(p_employee_code, '')), '') is null
     or nullif(btrim(coalesce(p_full_name, '')), '') is null then
    raise exception 'Employee code and full name are required.' using errcode = '22023';
  end if;
  if coalesce(p_status, 'active') not in ('active','inactive','on_leave') then
    raise exception 'Unsupported staff status.' using errcode = '22023';
  end if;

  v_base_username := lower(regexp_replace(
    coalesce(nullif(split_part(btrim(coalesce(p_email, '')), '@', 1), ''), btrim(p_employee_code)),
    '[^a-z0-9._-]', '', 'g'
  ));
  if v_base_username = '' then v_base_username := 'electronics-user'; end if;
  v_username := left(v_base_username, 50);
  if exists (select 1 from public.user_accounts ua where ua.organization_id = v_org_id and ua.username = v_username) then
    v_username := left(v_base_username, 40) || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  end if;

  insert into public.staff (
    organization_id, employee_code, full_name, email, phone, role, status, is_demo
  ) values (
    v_org_id, upper(btrim(p_employee_code)), btrim(p_full_name),
    nullif(btrim(coalesce(p_email, '')), ''), nullif(btrim(coalesce(p_phone, '')), ''),
    coalesce(nullif(btrim(p_role), ''), 'Staff'), p_status, false
  ) returning id into v_staff_id;

  insert into public.user_accounts (organization_id, staff_id, username, account_status)
  values (v_org_id, v_staff_id, v_username, 'pending_setup');

  insert into public.audit_logs (organization_id, staff_id, action, entity_table, entity_id, details, is_demo)
  values (v_org_id, v_actor_staff_id, 'staff_profile_created', 'staff', v_staff_id,
    jsonb_build_object('employee_code', upper(btrim(p_employee_code)), 'username', v_username, 'account_status', 'pending_setup'), false);

  return jsonb_build_object('staff_id', v_staff_id, 'username', v_username, 'account_status', 'pending_setup');
end;
$$;

revoke all on function public.create_electronics_staff_profile(text,text,text,text,text,text) from public, anon;
grant execute on function public.create_electronics_staff_profile(text,text,text,text,text,text) to authenticated;

-- Update the signed-in user's last-login timestamp without granting browser
-- clients direct UPDATE access to user_accounts.
create or replace function public.record_electronics_login()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
begin
  if auth.uid() is null then
    raise exception 'A signed-in user is required.' using errcode = '42501';
  end if;
  v_org_id := public.current_user_organization_id();
  if v_org_id is null or v_org_id <> '11111111-1111-4111-8111-111111111111'::uuid then
    raise exception 'This account is not assigned to Electronics.' using errcode = '42501';
  end if;
  update public.user_accounts
  set last_login_at = now(), updated_at = now()
  where auth_user_id = auth.uid()
    and organization_id = v_org_id
    and account_status = 'active';
  if not found then
    raise exception 'No active Electronics user account is linked to this login.' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.record_electronics_login() from public, anon;
grant execute on function public.record_electronics_login() to authenticated;

-- Product image uploads are stored under the Electronics organization UUID.
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do update set public = excluded.public;

drop policy if exists electronics_product_images_insert on storage.objects;
create policy electronics_product_images_insert on storage.objects
for insert to authenticated
with check (
  bucket_id = 'product-images'
  and (storage.foldername(name))[1] = public.current_user_organization_id()::text
);

drop policy if exists electronics_product_images_update on storage.objects;
create policy electronics_product_images_update on storage.objects
for update to authenticated
using (
  bucket_id = 'product-images'
  and (storage.foldername(name))[1] = public.current_user_organization_id()::text
)
with check (
  bucket_id = 'product-images'
  and (storage.foldername(name))[1] = public.current_user_organization_id()::text
);

drop policy if exists electronics_product_images_delete on storage.objects;
create policy electronics_product_images_delete on storage.objects
for delete to authenticated
using (
  bucket_id = 'product-images'
  and (storage.foldername(name))[1] = public.current_user_organization_id()::text
);


-- Expose the underlying inventory primary key so the UI can call the
-- stock-adjustment RPC for the exact product / warehouse record.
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
  i.last_updated_at,
  i.id as inventory_id
from public.inventory i
join public.products p on p.id = i.product_id
join public.warehouses w on w.id = i.warehouse_id;

grant select on public.v_inventory_summary to authenticated;

commit;
