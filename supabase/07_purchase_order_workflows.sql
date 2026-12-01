-- ================================================================
-- PAULO MANALANG / ELECTRONICS — PURCHASE ORDER & RECEIVING WORKFLOW
-- Run after 06_admin_workflows.sql.
-- Adds a receiving warehouse to each PO and secure atomic RPCs.
-- ================================================================

begin;

alter table public.purchase_orders
  add column if not exists warehouse_id uuid references public.warehouses(id) on delete restrict;

create or replace function public.create_electronics_purchase_order(
  p_supplier_id uuid,
  p_product_id uuid,
  p_warehouse_id uuid,
  p_qty_ordered integer,
  p_unit_cost numeric,
  p_expected_date date default null,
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
  v_po_id uuid;
  v_po_number text;
  v_total numeric(14,2);
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to create a purchase order.' using errcode = '42501';
  end if;
  v_org_id := public.current_user_organization_id();
  if v_org_id is null or v_org_id <> '11111111-1111-4111-8111-111111111111'::uuid then
    raise exception 'This account is not assigned to Electronics.' using errcode = '42501';
  end if;
  select ua.staff_id into v_staff_id
  from public.user_accounts ua
  where ua.auth_user_id = auth.uid() and ua.organization_id = v_org_id and ua.account_status = 'active'
  limit 1;
  if p_qty_ordered is null or p_qty_ordered <= 0 then
    raise exception 'Order quantity must be a positive whole number.' using errcode = '22023';
  end if;
  if p_unit_cost is null or p_unit_cost < 0 then
    raise exception 'Unit cost cannot be negative.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.suppliers s where s.id = p_supplier_id and s.organization_id = v_org_id and s.status = 'active') then
    raise exception 'Select an active Electronics supplier.' using errcode = '23503';
  end if;
  if not exists (select 1 from public.products p where p.id = p_product_id and p.organization_id = v_org_id and p.status = 'active') then
    raise exception 'Select an active Electronics product.' using errcode = '23503';
  end if;
  if not exists (select 1 from public.warehouses w where w.id = p_warehouse_id and w.organization_id = v_org_id and w.status = 'active') then
    raise exception 'Select an active Electronics receiving warehouse.' using errcode = '23503';
  end if;

  v_total := p_qty_ordered * p_unit_cost;
  v_po_number := 'PO-' || to_char(now() at time zone 'Asia/Manila', 'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  insert into public.purchase_orders (
    organization_id, supplier_id, staff_id, warehouse_id, po_number, po_date,
    expected_date, status, total_amount, notes, is_demo
  ) values (
    v_org_id, p_supplier_id, v_staff_id, p_warehouse_id, v_po_number, current_date,
    p_expected_date, 'ordered', v_total, nullif(btrim(coalesce(p_notes, '')), ''), false
  ) returning id into v_po_id;

  insert into public.purchase_order_items (purchase_order_id, product_id, qty_ordered, qty_received, unit_cost, line_total)
  values (v_po_id, p_product_id, p_qty_ordered, 0, p_unit_cost, v_total);

  insert into public.audit_logs (organization_id, staff_id, action, entity_table, entity_id, details, is_demo)
  values (v_org_id, v_staff_id, 'purchase_order_created', 'purchase_orders', v_po_id,
    jsonb_build_object('po_number', v_po_number, 'supplier_id', p_supplier_id, 'product_id', p_product_id, 'quantity', p_qty_ordered, 'total_amount', v_total), false);

  return jsonb_build_object('id', v_po_id, 'po_number', v_po_number, 'total_amount', v_total, 'status', 'ordered');
end;
$$;

revoke all on function public.create_electronics_purchase_order(uuid,uuid,uuid,integer,numeric,date,text) from public, anon;
grant execute on function public.create_electronics_purchase_order(uuid,uuid,uuid,integer,numeric,date,text) to authenticated;

create or replace function public.receive_electronics_purchase_order(p_purchase_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
  v_staff_id uuid;
  v_po record;
  v_line record;
  v_inventory_id uuid;
  v_before integer;
  v_after integer;
  v_received integer := 0;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to receive a purchase order.' using errcode = '42501';
  end if;
  v_org_id := public.current_user_organization_id();
  if v_org_id is null or v_org_id <> '11111111-1111-4111-8111-111111111111'::uuid then
    raise exception 'This account is not assigned to Electronics.' using errcode = '42501';
  end if;
  select ua.staff_id into v_staff_id
  from public.user_accounts ua
  where ua.auth_user_id = auth.uid() and ua.organization_id = v_org_id and ua.account_status = 'active'
  limit 1;

  select po.id, po.po_number, po.status, po.warehouse_id, po.supplier_id
  into v_po
  from public.purchase_orders po
  where po.id = p_purchase_order_id and po.organization_id = v_org_id
  for update;
  if not found then
    raise exception 'Purchase order not found in Electronics.' using errcode = 'P0002';
  end if;
  if v_po.status not in ('ordered','partially_received') then
    raise exception 'Only ordered or partially received purchase orders can be received.' using errcode = '22023';
  end if;
  if v_po.warehouse_id is null then
    raise exception 'This purchase order has no receiving warehouse. Create a new order with a warehouse selected.' using errcode = '22023';
  end if;

  for v_line in
    select poi.id, poi.product_id, poi.qty_ordered, poi.qty_received, poi.unit_cost
    from public.purchase_order_items poi
    where poi.purchase_order_id = p_purchase_order_id
    order by poi.id
  loop
    if v_line.qty_ordered > v_line.qty_received then
      select i.id, i.current_stock into v_inventory_id, v_before
      from public.inventory i
      where i.organization_id = v_org_id and i.product_id = v_line.product_id and i.warehouse_id = v_po.warehouse_id
      for update;
      if not found then
        v_before := 0;
        insert into public.inventory (organization_id, product_id, warehouse_id, current_stock, threshold)
        select v_org_id, p.id, v_po.warehouse_id, 0, p.reorder_level
        from public.products p where p.id = v_line.product_id and p.organization_id = v_org_id
        returning id into v_inventory_id;
      end if;
      v_after := v_before + (v_line.qty_ordered - v_line.qty_received);
      update public.inventory set current_stock = v_after, last_updated_at = now(), updated_at = now() where id = v_inventory_id;
      insert into public.inventory_adjustments (
        organization_id, inventory_id, staff_id, adjustment_type, quantity_before, quantity_delta,
        quantity_after, reason, reference_type, reference_id, is_demo
      ) values (
        v_org_id, v_inventory_id, v_staff_id, 'stock_in', v_before,
        v_line.qty_ordered - v_line.qty_received, v_after,
        'Received against purchase order ' || v_po.po_number,
        'purchase_order', p_purchase_order_id, false
      );
      v_received := v_received + (v_line.qty_ordered - v_line.qty_received);
      update public.purchase_order_items set qty_received = qty_ordered where id = v_line.id;
    end if;
  end loop;

  update public.purchase_orders set status = 'received', received_date = current_date, updated_at = now()
  where id = p_purchase_order_id;
  insert into public.audit_logs (organization_id, staff_id, action, entity_table, entity_id, details, is_demo)
  values (v_org_id, v_staff_id, 'purchase_order_received', 'purchase_orders', p_purchase_order_id,
    jsonb_build_object('po_number', v_po.po_number, 'units_received', v_received), false);

  perform public.refresh_warehouse(current_date);
  return jsonb_build_object('id', p_purchase_order_id, 'po_number', v_po.po_number, 'units_received', v_received, 'status', 'received');
end;
$$;

revoke all on function public.receive_electronics_purchase_order(uuid) from public, anon;
grant execute on function public.receive_electronics_purchase_order(uuid) to authenticated;

commit;
