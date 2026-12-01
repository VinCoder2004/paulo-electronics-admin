-- Fix for the supplier status seed mismatch in the original demo SQL.
-- Safe to run after 01_schema.sql. Re-running is safe because supplier IDs are fixed.
begin;

insert into public.suppliers
  (id, organization_id, supplier_code, supplier_name, contact_person, email, phone, address, status, notes, is_demo)
values
  ('24000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','SUP-001','TechSource Distribution','Alex Rivera','sales@techsource.test','+63 900 000 0101','Philippines','active','Primary device distributor',true),
  ('24000000-0000-4000-8000-000000000002','11111111-1111-4111-8111-111111111111','SUP-002','Metro Digital Wholesale','Jamie Cruz','orders@metrodigital.test','+63 900 000 0102','Philippines','active','Computers and mobile devices',true),
  ('24000000-0000-4000-8000-000000000003','11111111-1111-4111-8111-111111111111','SUP-003','SoundPeak Trading','Taylor Santos','hello@soundpeak.test','+63 900 000 0103','Philippines','active','Audio products',true),
  ('24000000-0000-4000-8000-000000000004','11111111-1111-4111-8111-111111111111','SUP-004','ConnectPro Technologies','Morgan Reyes','sales@connectpro.test','+63 900 000 0104','Philippines','active','Accessories and networking',true),
  ('24000000-0000-4000-8000-000000000005','11111111-1111-4111-8111-111111111111','SUP-005','MobileHub Supplies','Casey Lim','orders@mobilehub.test','+63 900 000 0105','Philippines','active','Phones and wearables',true)
on conflict (id) do update set
  address = excluded.address,
  status = excluded.status,
  notes = excluded.notes,
  is_demo = excluded.is_demo,
  updated_at = now();

commit;
