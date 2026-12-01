# P Retail — Paulo Manalang / Electronics Admin

A Vite + React admin application based on Paulo Manalang's exported Electronics Figma prototype and the Electronics scope in the supplied Data Warehousing & Business Intelligence project documents.

## What is included

- Supabase Auth login for Paulo's Electronics workspace.
- Electronics-only organization scope. Cross-organization switching belongs to Fabros's Super Admin portal.
- Dashboard backed by the Electronics reporting views.
- Product list and Figma-style full-page Add/Edit Product form, including product image upload.
- Customer Management with create/edit, profile details, and purchase history.
- Transaction History and two-panel checkout. Checkout calls an atomic database function that creates the transaction/payment and deducts stock.
- Inventory view, stock adjustment, purchase order creation, and receiving.
- Reports for sales, inventory, and purchasing, with print and CSV export.
- Staff profile management. Auth identities and passwords remain managed by Supabase Auth, not by the browser form.
- Profile and settings page. Profile/password updates use Supabase Auth and the staff table; appearance/notification/regional preferences are stored locally in the current browser.
- A read-only Supabase Edge Function source for Super Admin reporting integration.

This is the **admin-side ERP**. The Customers page is staff-facing customer-record management; a separate buyer-facing storefront/customer portal is not part of this delivery.

The design follows Paulo's Figma layouts where they define presentation and flow. The project documentation defines business scope, security, operational data, and BI facts/dimensions. Where the prototype and documents differ, the app follows the documented Electronics-only role model and does not add an organization switcher to Paulo's workspace.

## Run locally

Requirements: Node.js 20.19+ or 22.12+ and npm 10+.

```bash
npm install
cp .env.example .env.local
```

Set the two public Supabase values in `.env.local`:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
```

Then run:

```bash
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). After code changes, Vite hot-reloads the page. Never put a Supabase service-role/secret key in `.env.local` or any `VITE_` variable.

## Supabase migrations

### Existing Paulo project

The existing project has already been seeded and Paulo's Auth UUID linked. **Do not rerun `01_schema.sql`, `02_seed.sql`, `04_align_figma_catalog.sql`, or `05_create_product_rpc.sql`** unless you intentionally rebuild the database from scratch.

For the current admin application, run these two new migrations in Supabase Dashboard → SQL Editor, in this order, if you have not already run them:

1. `supabase/06_admin_workflows.sql`
2. `supabase/07_purchase_order_workflows.sql`

They add the checkout and stock-adjustment RPCs, the inventory view's `inventory_id`, product-image storage policies, and purchase-order receiving support. The app displays a clear error if one of the workflow RPCs is missing.

The existing database should already include:

- `01_schema.sql` — operational schema, RLS, warehouse and BI views.
- `02_seed.sql` — clearly labelled synthetic Electronics demonstration data.
- `04_align_figma_catalog.sql` — align the demo catalog with Paulo's computer-hardware Figma examples.
- `05_create_product_rpc.sql` — atomic product creation and opening inventory.

`03_verify.sql` is for inspecting row counts and reporting views; it is not a migration.

### Fresh Supabase project

For a clean project, execute the numbered files in this order:

1. `01_schema.sql`
2. `02_seed.sql`
3. `04_align_figma_catalog.sql` (recommended to align the sample catalog with the Figma products)
4. `05_create_product_rpc.sql`
5. `06_admin_workflows.sql`
6. `07_purchase_order_workflows.sql`

Then run `03_verify.sql`. Do not run the earlier `setup_and_seed.sql` together with the numbered migrations; it is a legacy combined bootstrap copy and would duplicate setup work.

### Paulo's login

The seed does not create Auth users or passwords. Paulo's Supabase Auth user must exist and be linked to his Electronics `user_accounts` record. The expected account username in the demo seed is `paulo.manalang`. The account must have `account_status = 'active'` and the correct `auth_user_id`. Never share the account password or UUID in source control.

## Business workflows

### Products

New products are created with `create_electronics_product`, which inserts the product, an inventory row in the selected warehouse, and an opening-balance adjustment. Product images are uploaded to the `product-images` Storage bucket under the Electronics organization UUID. Editing and archiving use organization-scoped table updates.

### Sales / checkout

`create_electronics_sale` validates the active customer, product, warehouse and stock rows; inserts the transaction, transaction items and one payment record; deducts inventory; appends stock-adjustment and audit records; and refreshes the warehouse. The documented payment model is one payment record per transaction. Discounts are amounts, not percentages. VAT/payment-gateway integration is outside the documented scope, so checkout does not pretend to process a real external payment.

### Inventory and procurement

`adjust_electronics_inventory` prevents negative stock and writes an immutable movement and audit record. `create_electronics_purchase_order` creates a purchase order and line item; `receive_electronics_purchase_order` receives outstanding units into the order's warehouse and records stock-in movements. The current form creates one product line per PO; the underlying PO item table supports multiple lines and the UI can be extended later.

### Customers and users

Customer records are managed in this admin application. Customer purchase history is derived from completed, paid transactions. User Management creates a staff profile and a pending `user_accounts` link record through a secured SQL function. It does not create Supabase Auth identities or passwords; trusted Auth account creation/linking remains a Supabase Dashboard/admin task. On successful sign-in, another secured function updates `last_login_at` without granting the browser direct update access to `user_accounts`.

## Demo data and reporting

All seeded customers, products, sales, purchase orders, and quantities are synthetic demo records. The original seed includes a small demonstration dataset; large-volume synthetic data generation is a separate optional step and should be done only after the workflows are validated. Do not present synthetic records as real business data.

Warehouse facts follow Paulo's documentation:

- `fact_sales` — one row per sale line.
- `fact_inventory` — one row per product, warehouse, and snapshot day. Stock is semi-additive; never sum snapshots across dates.
- `fact_purchases` — one row per purchase-order line.

The app uses BI/reporting views including `v_dashboard_summary`, `v_sales_monthly`, `v_top_products`, `v_inventory_summary`, and `v_purchase_summary`. Customer and transaction detail queries use range pagination instead of silently stopping at the common 1,000-row REST response limit.

## Super Admin integration

The Edge Function source is at `supabase/functions/electronics-reporting/index.ts`. It is **not deployed automatically** by the frontend or by the SQL migrations. Deployment instructions and endpoint contract are in `INTEGRATION_API_CONTRACT.md`.

The function uses a dedicated `SUPERADMIN_INTEGRATION_KEY` checked server-side and the Supabase service-role key from the Edge Function environment. Fabros's separate project must never receive Paulo's service-role key. The function returns read-only Electronics aggregates only; it does not provide raw customer details or write operations.

## Project structure

```text
src/
  App.tsx
  index.css
  main.tsx
  lib/supabase.ts
supabase/
  01_schema.sql
  02_seed.sql
  03_verify.sql
  04_align_figma_catalog.sql
  05_create_product_rpc.sql
  06_admin_workflows.sql
  07_purchase_order_workflows.sql
  functions/electronics-reporting/index.ts
  config.toml
public/assets/
.figma/                  # Original exported Figma render/source references
INTEGRATION_API_CONTRACT.md
```

## Validation note

The project source was checked with TypeScript/TSX transpilation and configuration checks in the preparation environment. A full `npm run build` could not be completed there because dependency installation from the package registry timed out. Run `npm install` and `npm run build` in the local development environment before deployment.
