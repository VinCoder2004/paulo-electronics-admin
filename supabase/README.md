# Paulo Manalang — Electronics Supabase files

## Current existing Supabase project

The database has already been initialized and seeded. Do not rerun the schema or seed files on the existing project.

If not applied yet, execute these two workflow migrations in Supabase SQL Editor, in order:

1. `06_admin_workflows.sql`
2. `07_purchase_order_workflows.sql`

These are needed for atomic checkout, inventory adjustment, stock receiving, the `inventory_id` field in `v_inventory_summary`, and product-image Storage policies.

## Clean installation order

For a brand-new Supabase project:

1. `01_schema.sql`
2. `02_seed.sql`
3. `04_align_figma_catalog.sql`
4. `05_create_product_rpc.sql`
5. `06_admin_workflows.sql`
6. `07_purchase_order_workflows.sql`

Run `03_verify.sql` after installation to inspect sample records and BI reporting views. `setup_and_seed.sql` is a legacy combined bootstrap file; do not run it together with the numbered migrations.

## Auth

Create Paulo's Auth identity from Supabase Dashboard → Authentication → Users, then link its UUID to the seeded `paulo.manalang` account and set `account_status = 'active'`. The seed intentionally has no default password.

## Edge Function

The read-only Super Admin reporting function is at `functions/electronics-reporting/index.ts`. Deploy and configure it using the steps in the root `INTEGRATION_API_CONTRACT.md`. Never expose the service-role key to the browser or another project.
