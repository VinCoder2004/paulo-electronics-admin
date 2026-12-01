# Electronics → Super Admin API contract

**Status:** The Electronics operational database, seed data, warehouse facts/dimensions, reporting views, and Edge Function source are included in this project. The Edge Function must still be deployed to Paulo's Supabase project and configured with a shared integration secret before Fabros can call it.

## Organization identity

- Code: `ELECTRONICS`
- Demo organization UUID: `11111111-1111-4111-8111-111111111111`
- Name: `P Retail Co. - Electronics`
- Currency: `PHP`
- Timezone: `Asia/Manila`

For this demo project, the UUID is created by the seed. In another environment, resolve the UUID by `org_code = 'ELECTRONICS'` rather than assuming this demo UUID is globally reusable.

## Reporting sources

| View | Purpose | Important fields |
|---|---|---|
| `v_dashboard_summary` | KPI summary | `total_revenue`, `completed_orders`, `units_sold`, `gross_profit`, `gross_margin_percent`, `average_order_value`, `product_count`, `customer_count`, `inventory_units`, `inventory_value`, `low_stock_count`, `purchase_spend`, `generated_at` |
| `v_sales_trend` | Daily sales trend | `sale_date`, `revenue`, `units_sold`, `order_count`, `gross_profit` |
| `v_sales_monthly` | Monthly sales trend | `year_number`, `month_key`, `month_name`, `revenue`, `units_sold`, `order_count`, `gross_profit` |
| `v_sales_quarterly` | Quarterly sales trend | `year_number`, `quarter_number`, `revenue`, `units_sold`, `order_count`, `gross_profit` |
| `v_top_products` | Best sellers | `product_id`, `sku`, `product_name`, `category_name`, `brand_name`, `units_sold`, `revenue`, `gross_profit` |
| `v_inventory_summary` | Stock by warehouse | `product_id`, `sku`, `product_name`, `warehouse_id`, `warehouse_name`, `current_stock`, `threshold`, `stock_value`, `is_low_stock`, `last_updated_at` |
| `v_purchase_summary` | Purchases by supplier | `supplier_id`, `supplier_name`, `units_ordered`, `units_received`, `purchase_amount`, `purchase_order_count` |

The underlying facts are `fact_sales` (one row per sale line), `fact_inventory` (one row per product/warehouse/day), and `fact_purchases` (one row per purchase-order line). Shared dimensions include Date, Product, Organization and Employee, plus Customer, Supplier, Warehouse and Payment Method where appropriate.

## Implemented Edge Function

Source file: `supabase/functions/electronics-reporting/index.ts`

Function name: `electronics-reporting`

All routes are read-only `GET` endpoints. The caller must send the integration credential in `x-integration-key`.

| Route suffix | Purpose |
|---|---|
| `/summary` | Electronics KPI summary |
| `/organization` | Electronics organization metadata |
| `/sales-monthly` | Monthly revenue / units / order counts / profit |
| `/top-products` | Top 20 products |
| `/category-brand-profit` | Revenue, cost, profit, and units by category and brand |
| `/inventory` | Current inventory by product and warehouse |
| `/purchases` | Purchase totals by supplier |

Base URL after deployment:

```text
https://YOUR_PROJECT_REF.supabase.co/functions/v1/electronics-reporting
```

Example request:

```bash
curl \
  -H "apikey: YOUR_PAULO_PROJECT_PUBLISHABLE_KEY" \
  -H "x-integration-key: YOUR_SHARED_INTEGRATION_SECRET" \
  "https://YOUR_PROJECT_REF.supabase.co/functions/v1/electronics-reporting/summary"
```

Each response includes `organization_code`, `organization_id`, `endpoint`, `generated_at`, and `data`. The function returns only aggregate/reporting data and does not expose customer PII or write endpoints.

### Deploying the function

Use the Supabase CLI from the project root after linking to Paulo's project:

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase secrets set SUPERADMIN_INTEGRATION_KEY="REPLACE_WITH_A_LONG_RANDOM_SECRET"
supabase functions deploy electronics-reporting
```

The Edge Function reads `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from its server-side Supabase environment. Do not copy the service-role key into Fabros's project or into browser `.env` files. Share only the Edge Function URL and the dedicated integration secret with the Super Admin developer through a private channel. Rotate the shared secret if it is exposed.

`supabase/config.toml` disables built-in JWT verification for this function because it uses the separate `x-integration-key` check. Keep this token check in place; do not make the reporting function public.

## KPI definitions

- **Revenue:** sum of `fact_sales.sales_amount` for completed transactions with a paid payment. Pending, cancelled and unpaid transactions are excluded.
- **Completed orders:** distinct transaction count represented in `fact_sales`.
- **Gross profit:** `sales_amount - cost_amount`; cost uses the unit cost captured on each sale item.
- **Gross margin %:** gross profit divided by revenue, multiplied by 100.
- **Average order value:** revenue divided by completed orders.
- **Inventory units/value:** use the latest daily inventory snapshot only. Do not sum snapshots across dates.
- **Purchase spend:** purchase-order line totals for non-cancelled purchase orders, including ordered but not yet received items, consistent with the transformation notes.

## Security and organization rules

- Paulo's browser uses only the Supabase public anon/publishable key and RLS.
- Paulo's `user_accounts` link maps his Auth user to the Electronics organization. The login RPC updates `last_login_at`; the staff-creation RPC writes a pending account-link record without creating credentials.
- The Edge Function requires the project's public `apikey` header at the gateway plus the separate `x-integration-key` shared secret checked by the function code. The public key alone does not authorize the reporting response; the custom secret is required by the handler.
- The Edge Function pins the organization UUID and uses the service-role key only inside the server-side function.
- The Super Admin receives read-only measures/metadata, not raw customer names, email addresses, or phone numbers.
- Do not provide Fabros with Paulo's service-role key.

## Freshness

Operational changes that affect sales, inventory, or purchase data trigger `refresh_warehouse(current_date)` from the trusted SQL workflow functions. The warehouse also supports scheduled daily refresh. Super Admin responses include `generated_at`; consumers should display the timestamp so users can distinguish recently refreshed metrics from stale data.

## Future integration items

- Confirm the final response field names expected by Fabros's Super Admin implementation.
- Deploy the Edge Function and exchange the endpoint URL/shared secret securely.
- Add additional aggregate routes (for example, sales by region, employee, or payment method) only if the Super Admin dashboard design requires them.
- Agree on refresh cadence and retry/monitoring behavior between the teams.
