import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-integration-key",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};

const ORGANIZATION_ID = "11111111-1111-4111-8111-111111111111";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "GET") return jsonResponse({ error: "Method not allowed. Use GET." }, 405);

  const expectedKey = Deno.env.get("SUPERADMIN_INTEGRATION_KEY");
  const receivedKey = request.headers.get("x-integration-key");
  if (!expectedKey || !receivedKey || receivedKey !== expectedKey) {
    return jsonResponse({ error: "Unauthorized integration request." }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: "Reporting function is missing its Supabase server configuration." }, 500);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const url = new URL(request.url);
  const pathParts = url.pathname.split("/").filter(Boolean);
  const functionIndex = pathParts.lastIndexOf("electronics-reporting");
  const endpoint = functionIndex >= 0 ? (pathParts[functionIndex + 1] ?? "summary") : "summary";
  const generatedAt = new Date().toISOString();

  try {
    let result: unknown;
    switch (endpoint) {
      case "summary": {
        const { data, error } = await supabase.from("v_dashboard_summary").select("organization_id,organization_code,organization_name,currency_code,total_revenue,completed_orders,units_sold,gross_profit,gross_margin_percent,average_order_value,product_count,customer_count,inventory_units,inventory_value,low_stock_count,purchase_spend,generated_at").eq("organization_id", ORGANIZATION_ID).maybeSingle();
        if (error) throw error;
        result = data;
        break;
      }
      case "organization": {
        const { data, error } = await supabase.from("organizations").select("id,org_code,org_name,manager_name,currency_code,timezone,status").eq("id", ORGANIZATION_ID).maybeSingle();
        if (error) throw error;
        result = data;
        break;
      }
      case "sales-monthly": {
        const { data, error } = await supabase.from("v_sales_monthly").select("year_number,month_key,month_name,revenue,units_sold,order_count,gross_profit").eq("organization_id", ORGANIZATION_ID).order("year_number", { ascending: true }).order("month_key", { ascending: true });
        if (error) throw error;
        result = data;
        break;
      }
      case "top-products": {
        const { data, error } = await supabase.from("v_top_products").select("product_id,sku,product_name,category_name,brand_name,units_sold,revenue,gross_profit").eq("organization_id", ORGANIZATION_ID).order("revenue", { ascending: false }).limit(20);
        if (error) throw error;
        result = data;
        break;
      }
      case "category-brand-profit": {
        const { data, error } = await supabase.from("v_profit_by_category_brand").select("category_name,brand_name,revenue,cost_amount,gross_profit,units_sold").eq("organization_id", ORGANIZATION_ID).order("revenue", { ascending: false });
        if (error) throw error;
        result = data;
        break;
      }
      case "inventory": {
        const { data, error } = await supabase.from("v_inventory_summary").select("product_id,sku,product_name,warehouse_id,warehouse_name,current_stock,threshold,cost_price,stock_value,is_low_stock,last_updated_at").eq("organization_id", ORGANIZATION_ID).order("product_name");
        if (error) throw error;
        result = data;
        break;
      }
      case "purchases": {
        const { data, error } = await supabase.from("v_purchase_summary").select("supplier_id,supplier_name,units_ordered,units_received,purchase_amount,purchase_order_count").eq("organization_id", ORGANIZATION_ID).order("purchase_amount", { ascending: false });
        if (error) throw error;
        result = data;
        break;
      }
      default:
        return jsonResponse({
          error: "Unknown reporting endpoint.",
          available: ["summary", "organization", "sales-monthly", "top-products", "category-brand-profit", "inventory", "purchases"],
        }, 404);
    }

    return jsonResponse({
      organization_code: "ELECTRONICS",
      organization_id: ORGANIZATION_ID,
      endpoint,
      generated_at: generatedAt,
      data: result,
    });
  } catch (error) {
    console.error("Electronics reporting query failed", error);
    return jsonResponse({ error: "Unable to retrieve Electronics reporting data." }, 500);
  }
});
