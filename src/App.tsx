import {
  ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import OlapCube from "./OlapCube";
import type { FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  ConnectionState,
  supabase,
  supabaseConfig,
  testSupabaseConnection,
} from "./lib/supabase";

type View =
  | "dashboard"
  | "product-form"
  | "organizations"
  | "products"
  | "customers"
  | "transactions"
  | "inventory"
  | "suppliers"
  | "reports"
  | "users"
  | "settings";

type IconName =
  | "dashboard"
  | "building"
  | "chip"
  | "users"
  | "sales"
  | "inventory"
  | "reports"
  | "shield"
  | "settings"
  | "logout"
  | "search"
  | "bell"
  | "plus"
  | "edit"
  | "empty"
  | "database"
  | "check"
  | "warning"
  | "refresh"
  | "lock"
  | "truck";

const ELECTRONICS_ORGANIZATION_ID = "11111111-1111-4111-8111-111111111111";

/** Return a non-null Supabase client for operations that require a connection.
 *  Keeping this check in one function gives TypeScript a stable non-null type,
 *  including inside async callbacks and Promise callbacks.
 */
function getSupabaseClient() {
  if (!supabase) {
    throw new Error(
      "Supabase is not configured. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.",
    );
  }
  return supabase;
}

const iconPaths: Record<IconName, ReactNode> = {
  dashboard: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </>
  ),
  building: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="1" />
      <path d="M9 7h2m2 0h2M9 11h2m2 0h2M9 15h2m2 0h2M10 21v-3h4v3" />
    </>
  ),
  chip: (
    <>
      <rect x="6" y="6" width="12" height="12" rx="2" />
      <rect x="9" y="9" width="6" height="6" />
      <path d="M9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20v-2a5 5 0 0 1 10 0v2M16 4a4 4 0 0 1 0 8m1 3a5 5 0 0 1 4 5" />
    </>
  ),
  sales: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="1" />
      <path d="M8 8h8m-4-3v14m3-8c0-1-1-2-3-2s-3 1-3 2 1 3 3 3 3 1 3 2-1 2-3 2-3-1-3-2" />
    </>
  ),
  inventory: (
    <>
      <path d="M3 6h18l-2 4H5L3 6Z" />
      <path d="M5 10v10h14V10M9 14h6" />
    </>
  ),
  reports: <path d="M5 20V10m7 10V4m7 16v-7" />,
  shield: (
    <>
      <path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6l-7-3Z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19 14.5l2 1-2 3.5-2-1a8 8 0 0 1-3 1.7V22h-4v-2.3A8 8 0 0 1 7 18l-2 1-2-3.5 2-1a8 8 0 0 1 0-3l-2-1L5 7l2 1a8 8 0 0 1 3-1.7V4h4v2.3A8 8 0 0 1 17 8l2-1 2 3.5-2 1a8 8 0 0 1 0 3Z" />
    </>
  ),
  logout: (
    <>
      <path d="M10 5H5v14h5M14 8l4 4-4 4m4-4H9" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </>
  ),
  bell: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  edit: (
    <>
      <path d="m14 5 5 5L9 20H4v-5L14 5Z" />
      <path d="m12 7 5 5" />
    </>
  ),
  empty: (
    <>
      <path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5v-9Z" />
      <path d="m4.5 7.8 7.5 4.3 7.5-4.3M12 12v9" />
    </>
  ),
  database: (
    <>
      <ellipse cx="12" cy="5" rx="8" ry="3" />
      <path d="M4 5v7c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12v7c0 1.7 3.6 3 8 3s8-1.3 8-3v-7" />
    </>
  ),
  check: <path d="m5 12 4 4L19 6" />,
  warning: (
    <>
      <path d="m12 3 10 18H2L12 3Z" />
      <path d="M12 9v5m0 3h.01" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 7v5h-5M4 17v-5h5" />
      <path d="M5.5 9a7 7 0 0 1 12-2L20 12M4 12l2.5 5a7 7 0 0 0 12-2" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10" width="14" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2" />
    </>
  ),
  truck: (
    <>
      <path d="M2 6h11v10H2zM13 10h4l3 3v3h-7z" />
      <circle cx="7" cy="18" r="2" />
      <circle cx="17" cy="18" r="2" />
    </>
  ),
};

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {iconPaths[name]}
    </svg>
  );
}

const navItems: { id: View; label: string; icon: IconName }[] = [
  { id: "dashboard", label: "Dashboard", icon: "dashboard" },
  { id: "organizations", label: "Organization", icon: "building" },
  { id: "products", label: "Products", icon: "chip" },
  { id: "customers", label: "Customers", icon: "users" },
  { id: "transactions", label: "Transactions", icon: "sales" },
  { id: "inventory", label: "Inventory", icon: "inventory" },
  { id: "suppliers", label: "Suppliers", icon: "truck" },
  { id: "reports", label: "Reports", icon: "reports" },
  { id: "users", label: "Users", icon: "shield" },
  { id: "settings", label: "Settings", icon: "settings" },
];

const titles: Record<View, string> = {
  dashboard: "Admin Dashboard Overview",
  "product-form": "Add New Product",
  organizations: "Organization Information",
  products: "Product Management",
  customers: "Customer Management",
  transactions: "Sales & Transactions",
  inventory: "Inventory Management",
  suppliers: "Supplier Management",
  reports: "Reports & Analytics",
  users: "User Management",
  settings: "System Settings",
};

type Organization = {
  id: string;
  org_code: string;
  org_name: string;
  manager_name: string | null;
  currency_code: string;
  timezone: string;
  status: string;
};
type DashboardSummary = {
  total_revenue: number | string;
  completed_orders: number | string;
  units_sold: number | string;
  gross_profit: number | string;
  gross_margin_percent: number | string;
  average_order_value: number | string;
  product_count: number | string;
  customer_count: number | string;
  inventory_units: number | string;
  inventory_value: number | string;
  low_stock_count: number | string;
  purchase_spend: number | string;
};
type Product = {
  id: string;
  sku: string;
  product_name: string;
  model_number: string | null;
  category_id: string | null;
  brand_id: string | null;
  selling_price: number | string;
  cost_price: number | string;
  reorder_level: number;
  status: string;
  image_url: string | null;
  description?: string | null;
};
type Category = { id: string; category_name: string };
type Brand = { id: string; brand_name: string };
type Warehouse = {
  id: string;
  warehouse_code: string;
  warehouse_name: string;
  location: string | null;
  status: string;
};
type Customer = {
  id: string;
  customer_code: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  region: string | null;
  customer_type: string;
  status: string;
  created_at: string;
};
type Transaction = {
  id: string;
  transaction_no: string;
  transaction_date: string;
  customer_id: string | null;
  staff_id: string | null;
  subtotal: number | string;
  discount_amount: number | string;
  total_amount: number | string;
  status: string;
  notes: string | null;
  fulfillment_status: string;
  fulfillment_method: "delivery" | "pickup" | null;
  contact_phone: string | null;
  delivery_address: string | null;
  status_reason: string | null;
};
type TransactionItem = {
  transaction_id: string;
  product_id: string;
  quantity: number;
  unit_price: number | string;
  line_total: number | string;
};
type Payment = {
  transaction_id: string;
  payment_method: string;
  payment_status: string;
  payment_reference: string | null;
};
type InventoryRow = {
  inventory_id: string;
  product_id: string;
  sku: string;
  product_name: string;
  warehouse_id: string;
  warehouse_name: string;
  current_stock: number;
  threshold: number;
  cost_price: number | string;
  stock_value: number | string;
  is_low_stock: boolean;
  last_updated_at: string;
};
type MonthlyTrend = {
  year_number: number;
  month_key: number;
  month_name: string;
  revenue: number | string;
  units_sold: number | string;
  order_count: number | string;
  gross_profit: number | string;
};
type TopProduct = {
  product_id: string;
  sku: string;
  product_name: string;
  category_name: string | null;
  brand_name: string | null;
  units_sold: number | string;
  revenue: number | string;
  gross_profit: number | string;
};
type CategoryBrandProfit = {
  category_name: string | null;
  brand_name: string | null;
  revenue: number | string;
  cost_amount: number | string;
  gross_profit: number | string;
  units_sold: number | string;
};
type Staff = {
  id: string;
  employee_code: string;
  full_name: string;
  email: string | null;
  phone?: string | null;
  role: string;
  status: string;
  last_login_at?: string | null;
  account_status?: string | null;
  auth_user_id?: string | null;
};
type UserAccountRow = {
  staff_id: string;
  auth_user_id: string | null;
  last_login_at: string | null;
  account_status: string;
};
type PurchaseSummary = {
  supplier_id: string;
  supplier_name: string;
  units_ordered: number | string;
  units_received: number | string;
  purchase_amount: number | string;
  purchase_order_count: number | string;
};
type Supplier = {
  id: string;
  supplier_code: string;
  supplier_name: string;
  contact_person: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
  status: string;
};
type PurchaseOrder = {
  id: string;
  po_number: string;
  supplier_id: string;
  warehouse_id: string | null;
  po_date: string;
  expected_date: string | null;
  received_date: string | null;
  status: string;
  total_amount: number | string;
  notes: string | null;
};
type LiveData = {
  organization: Organization;
  dashboard: DashboardSummary;
  products: Product[];
  categories: Category[];
  brands: Brand[];
  customers: Customer[];
  transactions: Transaction[];
  transactionItems: TransactionItem[];
  payments: Payment[];
  inventory: InventoryRow[];
  warehouses: Warehouse[];
  monthlyTrend: MonthlyTrend[];
  topProducts: TopProduct[];
  categoryProfit: CategoryBrandProfit[];
  staff: Staff[];
  purchases: PurchaseSummary[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  currentStaffId: string | null;
};

function Button({
  children,
  kind = "primary",
  onClick,
  disabled = false,
  type = "button",
  title,
}: {
  children: ReactNode;
  kind?: "primary" | "secondary" | "danger";
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit";
  title?: string;
}) {
  return (
    <button
      type={type}
      className={`button button-${kind}`}
      onClick={onClick}
      disabled={disabled}
      title={title}
    >
      {children}
    </button>
  );
}

function Badge({
  children,
  tone = "blue",
}: {
  children: ReactNode;
  tone?: "blue" | "green" | "amber" | "red" | "gray";
}) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

function Card({
  children,
  className = "",
  id,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={`card ${className}`}>
      {children}
    </section>
  );
}

function EmptyState({
  title,
  detail,
  icon = "empty",
  action,
}: {
  title: string;
  detail: string;
  icon?: IconName;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon name={icon} size={27} />
      </span>
      <h3>{title}</h3>
      <p>{detail}</p>
      {action && <div className="empty-action">{action}</div>}
    </div>
  );
}

function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}

function DataTable({
  headers,
  rows,
  emptyTitle,
  emptyDetail,
  icon = "empty",
  pageSize = 20,
  resetKey = "",
}: {
  headers: string[];
  rows: ReactNode[][];
  emptyTitle: string;
  emptyDetail: string;
  icon?: IconName;
  pageSize?: number;
  /** Go back to page 1 whenever this changes (search text, filters). */
  resetKey?: string;
}) {
  const [position, setPosition] = useState({ key: resetKey, page: 1 });
  const [jump, setJump] = useState("");
  const [printing, setPrinting] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  if (position.key !== resetKey) setPosition({ key: resetKey, page: 1 });
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const page =
    position.key === resetKey ? Math.min(position.page, pageCount) : 1;
  const first = (page - 1) * pageSize;
  // Printing includes every row, not only the page on screen.
  const visibleRows = printing ? rows : rows.slice(first, first + pageSize);

  useEffect(() => {
    const before = () => flushSync(() => setPrinting(true));
    const after = () => setPrinting(false);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);

  const goTo = (next: number) => {
    setPosition({
      key: resetKey,
      page: Math.min(pageCount, Math.max(1, next)),
    });
    if (wrapRef.current) wrapRef.current.scrollTop = 0;
  };
  const submitJump = () => {
    const target = Math.floor(Number(jump));
    if (jump && Number.isFinite(target)) goTo(target);
    setJump("");
  };

  return (
    <>
      <div className="table-wrap" ref={wrapRef}>
        <table>
          <thead>
            <tr>
              {headers.map((header) => (
                <th key={header}>{header}</th>
              ))}
            </tr>
          </thead>
          {rows.length > 0 ? (
            <tbody>
              {visibleRows.map((row, index) => (
                <tr key={first + index}>
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          ) : null}
        </table>
        {rows.length === 0 && (
          <EmptyState title={emptyTitle} detail={emptyDetail} icon={icon} />
        )}
      </div>
      {rows.length > pageSize && (
        <div className="pagination">
          <span>
            Showing {formatNumber(first + 1)}-
            {formatNumber(Math.min(first + pageSize, rows.length))} of{" "}
            {formatNumber(rows.length)}
          </span>
          <div>
            <Button
              kind="secondary"
              disabled={page <= 1}
              onClick={() => goTo(1)}
            >
              First
            </Button>
            <Button
              kind="secondary"
              disabled={page <= 1}
              onClick={() => goTo(page - 1)}
            >
              Previous
            </Button>
            <label className="page-jump">
              Page
              <input
                type="number"
                min="1"
                max={pageCount}
                aria-label="Go to page"
                value={jump}
                placeholder={String(page)}
                onChange={(event) => setJump(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    submitJump();
                  }
                }}
                onBlur={submitJump}
              />
              of {formatNumber(pageCount)}
            </label>
            <Button
              kind="secondary"
              disabled={page >= pageCount}
              onClick={() => goTo(page + 1)}
            >
              Next
            </Button>
            <Button
              kind="secondary"
              disabled={page >= pageCount}
              onClick={() => goTo(pageCount)}
            >
              Last
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

function formatPHP(value: number | string | null | undefined) {
  const amount = Number(value ?? 0);
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}
function formatNumber(value: number | string | null | undefined) {
  const amount = Number(value ?? 0);
  return new Intl.NumberFormat("en-PH", { maximumFractionDigits: 0 }).format(
    Number.isFinite(amount) ? amount : 0,
  );
}
function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? "—"
    : new Intl.DateTimeFormat("en-PH", {
        dateStyle: "medium",
        timeZone: "Asia/Manila",
      }).format(parsed);
}
function statusTone(status: string): "green" | "amber" | "red" | "gray" {
  const normalized = status.toLowerCase();
  if (["active", "completed", "paid", "received"].includes(normalized))
    return "green";
  if (
    ["pending", "ordered", "partially_received", "on_leave"].includes(
      normalized,
    )
  )
    return "amber";
  if (
    ["cancelled", "refunded", "failed", "inactive", "disabled"].includes(
      normalized,
    )
  )
    return "red";
  return "gray";
}

const ORDER_STAGE_LABELS: Record<string, string> = {
  pending: "Awaiting confirmation",
  confirmed: "Confirmed",
  out_for_delivery: "Out for delivery",
  ready_for_pickup: "Ready for pickup",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded",
};
const OPEN_ORDER_STAGES = [
  "pending",
  "confirmed",
  "out_for_delivery",
  "ready_for_pickup",
];
function orderStageLabel(stage: string) {
  return ORDER_STAGE_LABELS[stage] ?? stage;
}
function orderStageTone(
  stage: string,
): "blue" | "green" | "amber" | "red" | "gray" {
  if (stage === "pending") return "amber";
  if (OPEN_ORDER_STAGES.includes(stage)) return "blue";
  if (stage === "delivered") return "green";
  if (stage === "cancelled" || stage === "refunded") return "red";
  return "gray";
}
const isWebOrder = (transaction: Transaction) =>
  Boolean(transaction.fulfillment_method);
const isOpenOrder = (transaction: Transaction) =>
  isWebOrder(transaction) &&
  OPEN_ORDER_STAGES.includes(transaction.fulfillment_status);

async function fetchRequired<T>(
  request: PromiseLike<{ data: T | null; error: { message: string } | null }>,
  label: string,
): Promise<T> {
  const { data, error } = await request;
  if (error) throw new Error(`${label}: ${error.message}`);
  if (data === null)
    throw new Error(`${label}: No response returned by Supabase.`);
  return data;
}

// Supabase/PostgREST commonly limits one response to 1,000 rows. Use stable
// range pagination for operational tables so demo bulk data is not silently cut off.
async function fetchAllRequired<T>(
  buildRequest: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  label: string,
): Promise<T[]> {
  const pageSize = 1000;
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await buildRequest(from, from + pageSize - 1);
    if (error) throw new Error(`${label}: ${error.message}`);
    const page = data ?? [];
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

async function fetchLiveData(authUserId?: string): Promise<LiveData> {
  if (!supabase)
    throw new Error(
      "Supabase is not configured. Add the project URL and public anon/publishable key to .env.local, then restart Vite.",
    );

  const organizations = await fetchRequired<Organization[]>(
    getSupabaseClient()
      .from("organizations")
      .select("id,org_code,org_name,manager_name,currency_code,timezone,status")
      .limit(2),
    "Load Electronics organization",
  );
  const organization = organizations.find(
    (row) => row.id === ELECTRONICS_ORGANIZATION_ID,
  );
  if (!organization) {
    throw new Error(
      "You signed in, but Supabase did not return an assigned organization. Create Paulo's Auth user, then link its Auth UUID to public.user_accounts (username = 'paulo.manalang') and set account_status = 'active'. The database RLS policy requires this link before Electronics data can be read.",
    );
  }

  const orgId = organization.id;
  const [
    dashboardRows,
    products,
    categories,
    brands,
    warehouses,
    customers,
    transactions,
    inventory,
    monthlyTrend,
    topProducts,
    categoryProfit,
    staff,
    purchases,
    suppliers,
    purchaseOrders,
  ] = await Promise.all([
    fetchRequired<DashboardSummary[]>(
      getSupabaseClient()
        .from("v_dashboard_summary")
        .select("*")
        .eq("organization_id", orgId)
        .limit(1),
      "Load dashboard summary",
    ),
    fetchRequired<Product[]>(
      getSupabaseClient()
        .from("products")
        .select(
          "id,sku,product_name,model_number,category_id,brand_id,selling_price,cost_price,reorder_level,status,image_url,description",
        )
        .eq("organization_id", orgId)
        .eq("status", "active")
        .order("product_name"),
      "Load products",
    ),
    fetchRequired<Category[]>(
      getSupabaseClient()
        .from("product_categories")
        .select("id,category_name")
        .eq("organization_id", orgId)
        .order("category_name"),
      "Load categories",
    ),
    fetchRequired<Brand[]>(
      getSupabaseClient()
        .from("product_brands")
        .select("id,brand_name")
        .eq("organization_id", orgId)
        .order("brand_name"),
      "Load brands",
    ),
    fetchRequired<Warehouse[]>(
      getSupabaseClient()
        .from("warehouses")
        .select("id,warehouse_code,warehouse_name,location,status")
        .eq("organization_id", orgId)
        .eq("status", "active")
        .order("warehouse_name"),
      "Load warehouses",
    ),
    fetchAllRequired<Customer>(
      (from, to) =>
        getSupabaseClient()
          .from("customers")
          .select(
            "id,customer_code,first_name,last_name,email,phone,address,city,region,customer_type,status,created_at",
          )
          .eq("organization_id", orgId)
          .order("last_name")
          .order("id")
          .range(from, to),
      "Load customers",
    ),
    fetchAllRequired<Transaction>(
      (from, to) =>
        getSupabaseClient()
          .from("sales_transactions")
          .select(
            "id,transaction_no,transaction_date,customer_id,staff_id,subtotal,discount_amount,total_amount,status,notes,fulfillment_status,fulfillment_method,contact_phone,delivery_address,status_reason",
          )
          .eq("organization_id", orgId)
          .order("transaction_date", { ascending: false })
          .order("id")
          .range(from, to),
      "Load transactions",
    ),
    fetchRequired<InventoryRow[]>(
      getSupabaseClient()
        .from("v_inventory_summary")
        .select(
          "inventory_id,product_id,sku,product_name,warehouse_id,warehouse_name,current_stock,threshold,cost_price,stock_value,is_low_stock,last_updated_at",
        )
        .eq("organization_id", orgId)
        .order("product_name"),
      "Load inventory",
    ),
    fetchRequired<MonthlyTrend[]>(
      getSupabaseClient()
        .from("v_sales_monthly")
        .select(
          "year_number,month_key,month_name,revenue,units_sold,order_count,gross_profit",
        )
        .eq("organization_id", orgId)
        .order("year_number", { ascending: true })
        .order("month_key", { ascending: true }),
      "Load monthly sales trend",
    ),
    fetchRequired<TopProduct[]>(
      getSupabaseClient()
        .from("v_top_products")
        .select(
          "product_id,sku,product_name,category_name,brand_name,units_sold,revenue,gross_profit",
        )
        .eq("organization_id", orgId)
        .order("revenue", { ascending: false })
        .limit(10),
      "Load top products",
    ),
    fetchRequired<CategoryBrandProfit[]>(
      getSupabaseClient()
        .from("v_profit_by_category_brand")
        .select(
          "category_name,brand_name,revenue,cost_amount,gross_profit,units_sold",
        )
        .eq("organization_id", orgId)
        .order("revenue", { ascending: false }),
      "Load category and brand profitability",
    ),
    fetchRequired<Staff[]>(
      getSupabaseClient()
        .from("staff")
        .select("id,employee_code,full_name,email,phone,role,status")
        .eq("organization_id", orgId)
        .order("full_name"),
      "Load staff",
    ),
    fetchRequired<PurchaseSummary[]>(
      getSupabaseClient()
        .from("v_purchase_summary")
        .select(
          "supplier_id,supplier_name,units_ordered,units_received,purchase_amount,purchase_order_count",
        )
        .eq("organization_id", orgId)
        .order("purchase_amount", { ascending: false }),
      "Load purchase summaries",
    ),
    fetchRequired<Supplier[]>(
      getSupabaseClient()
        .from("suppliers")
        .select(
          "id,supplier_code,supplier_name,contact_person,email,phone,address,notes,status",
        )
        .eq("organization_id", orgId)
        .order("supplier_name"),
      "Load suppliers",
    ),
    fetchRequired<PurchaseOrder[]>(
      getSupabaseClient()
        .from("purchase_orders")
        .select(
          "id,po_number,supplier_id,warehouse_id,po_date,expected_date,received_date,status,total_amount,notes",
        )
        .eq("organization_id", orgId)
        .order("po_date", { ascending: false }),
      "Load purchase orders",
    ),
  ]);

  const userAccounts = await fetchRequired<UserAccountRow[]>(
    getSupabaseClient()
      .from("user_accounts")
      .select("staff_id,auth_user_id,last_login_at,account_status")
      .eq("organization_id", orgId),
    "Load staff account links",
  );
  const accountByStaff = new Map(
    userAccounts.map((account) => [account.staff_id, account]),
  );
  const staffWithAccounts = staff.map((person) => {
    const account = accountByStaff.get(person.id);
    return {
      ...person,
      auth_user_id: account?.auth_user_id ?? null,
      last_login_at: account?.last_login_at ?? null,
      account_status: account?.account_status ?? null,
    };
  });
  const currentStaffId =
    userAccounts.find((account) => account.auth_user_id === authUserId)
      ?.staff_id ?? null;

  const transactionIds = transactions.map((transaction) => transaction.id);
  let transactionItems: TransactionItem[] = [];
  let payments: Payment[] = [];
  // Keep IN filters compact and page their results so large transaction histories
  // remain complete when the synthetic dataset grows beyond the API row limit.
  for (let index = 0; index < transactionIds.length; index += 200) {
    const transactionBatch = transactionIds.slice(index, index + 200);
    const [itemBatch, paymentBatch] = await Promise.all([
      fetchAllRequired<TransactionItem>(
        (from, to) =>
          getSupabaseClient()
            .from("transaction_items")
            .select("transaction_id,product_id,quantity,unit_price,line_total")
            .in("transaction_id", transactionBatch)
            .order("transaction_id")
            .range(from, to),
        "Load transaction items",
      ),
      fetchAllRequired<Payment>(
        (from, to) =>
          getSupabaseClient()
            .from("payments")
            .select(
              "transaction_id,payment_method,payment_status,payment_reference",
            )
            .in("transaction_id", transactionBatch)
            .order("transaction_id")
            .range(from, to),
        "Load payments",
      ),
    ]);
    transactionItems.push(...itemBatch);
    payments.push(...paymentBatch);
  }

  if (!dashboardRows[0])
    throw new Error(
      "The Electronics organization was found, but v_dashboard_summary returned no row. Confirm 01_schema.sql and 02_seed.sql completed successfully.",
    );
  return {
    organization,
    dashboard: dashboardRows[0],
    products,
    categories,
    brands,
    customers,
    transactions,
    transactionItems,
    payments,
    inventory,
    warehouses,
    monthlyTrend,
    topProducts,
    categoryProfit,
    staff: staffWithAccounts,
    purchases,
    suppliers,
    purchaseOrders,
    currentStaffId,
  };
}

function Login({
  onLogin,
  loading,
  error,
}: {
  onLogin: (email: string, password: string) => void;
  loading: boolean;
  error: string;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  return (
    <main className="login-page">
      <form
        className="login-card"
        onSubmit={(event) => {
          event.preventDefault();
          onLogin(email.trim(), password);
        }}
      >
        <div className="login-logo">P</div>
        <h1>P Retail</h1>
        <p className="login-subtitle">Electronics Organization Management</p>
        <div className="preview-label">
          <span className="preview-dot" /> Secure Supabase Sign In
        </div>
        <label>
          Email Address
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Paulo's Supabase Auth email"
            autoComplete="username"
            required
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter your password"
            autoComplete="current-password"
            required
          />
        </label>
        {error && (
          <p className="form-feedback" role="alert">
            {error}
          </p>
        )}
        <Button
          type="submit"
          disabled={loading || !supabaseConfig.isConfigured}
        >
          {loading ? "Signing in..." : "Sign In"}
        </Button>
        {!supabaseConfig.isConfigured && (
          <p className="demo-hint">
            Supabase credentials are missing. Add VITE_SUPABASE_URL and
            VITE_SUPABASE_ANON_KEY to .env.local.
          </p>
        )}
        <p className="demo-hint">
          Use a Supabase Auth account linked to Paulo's Electronics staff
          record. There is no default password in the seed data.
        </p>
      </form>
    </main>
  );
}

function Sidebar({
  view,
  setView,
  onLogout,
  mobileOpen,
  onClose,
  managerName,
}: {
  view: View;
  setView: (view: View) => void;
  onLogout: () => void;
  mobileOpen: boolean;
  onClose: () => void;
  managerName: string;
}) {
  return (
    <>
      <div
        className={`mobile-scrim ${mobileOpen ? "visible" : ""}`}
        onClick={onClose}
      />
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <button className="brand" onClick={() => setView("dashboard")}>
          <span>P</span>
          <div>
            <strong>P Retail</strong>
            <small>RETAIL MANAGEMENT</small>
          </div>
        </button>
        <div
          className="scope-card"
          aria-label="Assigned organization: Electronics. Fixed for this admin workspace."
        >
          <span className="scope-icon">
            <Icon name="building" size={15} />
          </span>
          <div>
            <small>Assigned Organization</small>
            <strong>Electronics</strong>
          </div>
          <span className="scope-fixed" title="Fixed organization assignment">
            <Icon name="lock" size={12} /> Fixed
          </span>
        </div>
        <nav aria-label="Main navigation">
          {navItems.map((item) => (
            <button
              className={view === item.id ? "active" : ""}
              key={item.id}
              onClick={() => setView(item.id)}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-user">
            <span className="avatar-initial">PM</span>
            <div>
              <strong>{managerName || "Paulo Manalang"}</strong>
              <small>Electronics Admin</small>
            </div>
          </div>
          <button className="logout-link" onClick={onLogout}>
            <Icon name="logout" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}

function Topbar({
  view,
  onMenu,
  onSettings,
  email,
  titleOverride,
}: {
  view: View;
  onMenu: () => void;
  onSettings: () => void;
  email: string;
  titleOverride?: string;
}) {
  return (
    <header className="topbar">
      <button
        className="mobile-menu"
        aria-label="Open navigation"
        onClick={onMenu}
      >
        ☰
      </button>
      <div className="topbar-heading">
        <h1>{titleOverride ?? titles[view]}</h1>
        <span className="breadcrumb">
          P Retail Co. <span>/</span> Electronics
        </span>
      </div>
      <div className="top-actions">
        <label className="global-search">
          <Icon name="search" size={17} />
          <input
            aria-label="Search"
            placeholder="Search products, customers..."
          />
        </label>
        <span className="preview-chip">LIVE DATA</span>
        <button className="user-summary" onClick={onSettings}>
          <span className="avatar-initial">PM</span>
          <div>
            <strong>Paulo Manalang</strong>
            <small>{email || "ELECTRONICS ADMIN"}</small>
          </div>
        </button>
      </div>
    </header>
  );
}

function MetricCard({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <Card className="kpi">
      <div className="kpi-head">
        <span>{label}</span>
        <Badge tone="green">Live</Badge>
      </div>
      <strong className="kpi-value">{value}</strong>
      <small>{note}</small>
    </Card>
  );
}

function SalesTrendChart({ rows }: { rows: MonthlyTrend[] }) {
  const chartRows = rows;
  // With many months, label only 8 of them, evenly spaced from first to last.
  const labelCount = Math.min(8, chartRows.length);
  const labelRows = Array.from(
    { length: labelCount },
    (_, index) =>
      chartRows[
        Math.round(
          (index * (chartRows.length - 1)) / Math.max(1, labelCount - 1),
        )
      ],
  );
  if (chartRows.length === 0)
    return (
      <Card className="chart-card">
        <div className="section-heading">
          <div>
            <h2>Sales Performance</h2>
            <p>Monthly revenue from completed and paid transactions.</p>
          </div>
          <Badge tone="gray">No sales yet</Badge>
        </div>
        <EmptyState
          title="No sales trend available"
          detail="A trend will appear after the warehouse contains completed, paid sales."
          icon="reports"
        />
      </Card>
    );
  const values = chartRows.map((row) => Number(row.revenue));
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const points = values.map((value, index) => {
    const x =
      chartRows.length === 1
        ? 360
        : 18 + (index / (chartRows.length - 1)) * 684;
    const y = 196 - ((value - min) / Math.max(max - min, 1)) * 170;
    return { x, y };
  });
  const polyline = points.map((point) => `${point.x},${point.y}`).join(" ");
  return (
    <Card className="chart-card">
      <div className="section-heading">
        <div>
          <h2>Sales Performance</h2>
          <p>Monthly revenue from completed and paid transactions.</p>
        </div>
        <Badge tone="green">Live warehouse</Badge>
      </div>
      <div className="chart">
        <svg
          viewBox="0 0 720 220"
          role="img"
          aria-label="Monthly revenue trend"
        >
          <line className="gridline" x1="0" y1="26" x2="720" y2="26" />
          <line className="gridline" x1="0" y1="82" x2="720" y2="82" />
          <line className="gridline" x1="0" y1="138" x2="720" y2="138" />
          <line className="gridline" x1="0" y1="196" x2="720" y2="196" />
          <polyline points={polyline} />
          {chartRows.length <= 18 &&
            points.map((point, index) => (
              <circle
                key={`${point.x}-${index}`}
                cx={point.x}
                cy={point.y}
                r="5"
              />
            ))}
        </svg>
        <div className="chart-labels">
          {labelRows.map((row, index) => (
            <span key={`${row.year_number}-${row.month_key}-${index}`}>
              {String(row.month_name).slice(0, 3)} '
              {String(row.year_number).slice(-2)}
            </span>
          ))}
        </div>
      </div>
    </Card>
  );
}

function Dashboard({ data }: { data: LiveData }) {
  const recent = data.transactions.slice(0, 6);
  const customerById = new Map(
    data.customers.map((customer) => [
      customer.id,
      `${customer.first_name} ${customer.last_name}`,
    ]),
  );
  const itemsByTransaction = data.transactionItems.reduce<
    Record<string, number>
  >((map, item) => {
    map[item.transaction_id] =
      (map[item.transaction_id] ?? 0) + Number(item.quantity);
    return map;
  }, {});
  const topMaximum = Math.max(
    ...data.topProducts.map((product) => Number(product.revenue)),
    1,
  );
  const lowStock = data.inventory
    .filter((row) => row.current_stock <= row.threshold)
    .slice(0, 5);
  return (
    <div className="dashboard-grid">
      <section className="welcome-banner">
        <div>
          <Badge tone="green">ELECTRONICS ORGANIZATION</Badge>
          <h2>Welcome, Paulo</h2>
          <p>
            Your Electronics workspace is connected to live Supabase records.
            Metrics below reflect the current database and warehouse.
          </p>
        </div>
        <div className="welcome-mark">
          <Icon name="chip" size={46} />
        </div>
      </section>
      <div className="kpi-grid">
        <MetricCard
          label="TOTAL SALES"
          value={formatPHP(data.dashboard.total_revenue)}
          note={`${formatNumber(data.dashboard.completed_orders)} completed orders`}
        />
        <MetricCard
          label="TOTAL PRODUCTS"
          value={formatNumber(data.dashboard.product_count)}
          note="Active Electronics catalog"
        />
        <MetricCard
          label="TOTAL CUSTOMERS"
          value={formatNumber(data.dashboard.customer_count)}
          note="Active registered customers"
        />
        <MetricCard
          label="LOW STOCK ALERTS"
          value={formatNumber(data.dashboard.low_stock_count)}
          note="At or below reorder threshold"
        />
      </div>
      <SalesTrendChart rows={data.monthlyTrend.slice(-8)} />
      <Card className="top-products">
        <div className="section-heading">
          <div>
            <h2>Top Selling Products</h2>
            <p>Ranked by actual units sold.</p>
          </div>
          <Badge tone="green">Live</Badge>
        </div>
        {data.topProducts.length ? (
          data.topProducts.slice(0, 5).map((product) => (
            <div className="ranking" key={product.product_id}>
              <div>
                <strong>{product.product_name}</strong>
                <span>{formatPHP(product.revenue)}</span>
              </div>
              <i>
                <b
                  style={{
                    width: `${Math.max(4, (Number(product.revenue) / topMaximum) * 100)}%`,
                  }}
                />
              </i>
              <small>
                {formatNumber(product.units_sold)} units sold · {product.sku}
              </small>
            </div>
          ))
        ) : (
          <EmptyState
            title="No product rankings yet"
            detail="Rankings appear when completed paid sales are recorded."
            icon="chip"
          />
        )}
      </Card>
      <Card className="recent-sales">
        <div className="section-heading">
          <div>
            <h2>Recent Sales Transactions</h2>
            <p>Latest Electronics sales activity.</p>
          </div>
          <Badge tone="green">{data.transactions.length} records</Badge>
        </div>
        <DataTable
          headers={[
            "TRANSACTION ID",
            "CUSTOMER",
            "ITEMS",
            "AMOUNT",
            "STATUS",
            "DATE",
          ]}
          rows={recent.map((transaction) => [
            transaction.transaction_no,
            transaction.customer_id
              ? (customerById.get(transaction.customer_id) ??
                "Walk-in customer")
              : "Walk-in customer",
            formatNumber(itemsByTransaction[transaction.id] ?? 0),
            formatPHP(transaction.total_amount),
            <Badge tone={statusTone(transaction.status)}>
              {transaction.status}
            </Badge>,
            formatDate(transaction.transaction_date),
          ])}
          emptyTitle="No transactions yet"
          emptyDetail="Sales transactions will appear here when recorded."
          icon="sales"
        />
      </Card>
      <Card className="notifications">
        <div className="section-heading">
          <div>
            <h2>Alerts & Notifications</h2>
            <p>Inventory at or below threshold.</p>
          </div>
          <Badge tone={lowStock.length ? "amber" : "green"}>
            {lowStock.length} alerts
          </Badge>
        </div>
        {lowStock.length ? (
          lowStock.map((item) => (
            <div
              className="alert alert-amber"
              key={`${item.product_id}-${item.warehouse_id}`}
            >
              <strong>{item.product_name}</strong>
              <span>
                {item.current_stock} remaining · threshold {item.threshold}
              </span>
              <small>{item.warehouse_name}</small>
            </div>
          ))
        ) : (
          <EmptyState
            title="You're all caught up"
            detail="No products are currently at or below their stock threshold."
            icon="bell"
          />
        )}
      </Card>
    </div>
  );
}

function Organizations({ organization }: { organization: Organization }) {
  return (
    <div>
      <PageHeader
        title="Organization Information"
        description="Organization details for Paulo Manalang's assigned business unit."
      />
      <div className="org-detail-grid">
        <Card className="org-detail-card">
          <div className="org-emblem">
            <Icon name="chip" size={30} />
          </div>
          <div>
            <Badge tone="blue">ORGANIZATION</Badge>
            <h2>Electronics</h2>
            <p>{organization.org_name}</p>
          </div>
          <div className="org-detail-status">
            <span>Admin access scope</span>
            <Badge tone="blue">Fixed to Electronics</Badge>
          </div>
        </Card>
        <Card>
          <h2>Organization Details</h2>
          <div className="detail-list">
            <div>
              <span>Company / Organization</span>
              <strong>{organization.org_name}</strong>
            </div>
            <div>
              <span>Organization Code</span>
              <strong>{organization.org_code}</strong>
            </div>
            <div>
              <span>Assigned Manager</span>
              <strong>{organization.manager_name ?? "Paulo Manalang"}</strong>
            </div>
            <div>
              <span>Currency</span>
              <strong>{organization.currency_code}</strong>
            </div>
            <div>
              <span>Timezone</span>
              <strong>{organization.timezone}</strong>
            </div>
            <div>
              <span>Status</span>
              <Badge tone={statusTone(organization.status)}>
                {organization.status}
              </Badge>
            </div>
          </div>
        </Card>
      </div>
      <div className="info-note">
        <Icon name="lock" size={18} />
        <span>
          This admin workspace is assigned to Electronics. Paulo cannot switch
          to Furniture or Clothing here. Cross-organization viewing and
          switching belong to the Super Admin portal.
        </span>
      </div>
    </div>
  );
}

type ProductFormState = {
  sku: string;
  product_name: string;
  model_number: string;
  category_id: string;
  brand_id: string;
  description: string;
  cost_price: string;
  selling_price: string;
  reorder_level: string;
  initial_stock: string;
  warehouse_id: string;
  image_url: string;
  image_file: File | null;
};

const PRODUCT_IMAGE_FALLBACKS: Array<[RegExp, string]> = [
  [/ssd|storage/i, "/assets/28ec4281b74b32312bfb2f367de9c38aaeb09b63.jpg"],
  [/graphics|gpu|rtx/i, "/assets/2d01bc631450bf806b633f9ba1753a3757ceda11.jpg"],
  [/ram|memory/i, "/assets/d86cb801ffca2334e017ac9fb8a68eaa6a78508d.jpg"],
  [/motherboard/i, "/assets/0331ad0387c87eb78ef070e8f8a6f9bf956e38b6.jpg"],
  [/mouse|peripheral/i, "/assets/e1a24e7d9a12625b34998a4f10a72aa5a9717d53.jpg"],
  [/power|psu/i, "/assets/e03cc09cd399dde43f9c634a0152a860a3581909.jpg"],
  [/monitor|display/i, "/assets/ca1c9d09fd691183ff577f0009f18d2f1e2e5169.jpg"],
  [
    /processor|cpu|intel|ryzen|amd/i,
    "/assets/cff7abc356e11eb8c5c175f677c4780024cb08a3.jpg",
  ],
];

function productImage(product: Product) {
  if (product.image_url) return product.image_url;
  return (
    PRODUCT_IMAGE_FALLBACKS.find(([pattern]) =>
      pattern.test(`${product.product_name} ${product.sku}`),
    )?.[1] ?? ""
  );
}

function Products({
  data,
  onDataChanged,
  onFormVisibilityChange,
}: {
  data: LiveData;
  onDataChanged: () => void;
  onFormVisibilityChange: (visible: boolean) => void;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [stockStatus, setStockStatus] = useState("all");
  const [form, setForm] = useState<ProductFormState | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");
  const categoryMap = new Map(
    data.categories.map((item) => [item.id, item.category_name]),
  );
  const brandMap = new Map(
    data.brands.map((item) => [item.id, item.brand_name]),
  );
  const activeWarehouses = data.warehouses.filter(
    (item) => item.status === "active",
  );
  const stockMap = data.inventory.reduce<Record<string, number>>(
    (map, item) => {
      map[item.product_id] =
        (map[item.product_id] ?? 0) + Number(item.current_stock);
      return map;
    },
    {},
  );
  const filtered = data.products.filter((product) => {
    const matchesSearch =
      `${product.product_name} ${product.sku} ${product.model_number ?? ""}`
        .toLowerCase()
        .includes(search.toLowerCase());
    const matchesCategory =
      category === "all" || product.category_id === category;
    const stock = stockMap[product.id] ?? 0;
    const matchesStock =
      stockStatus === "all" ||
      (stockStatus === "low" && stock > 0 && stock <= product.reorder_level) ||
      (stockStatus === "out" && stock === 0) ||
      (stockStatus === "in" && stock > product.reorder_level);
    return matchesSearch && matchesCategory && matchesStock;
  });

  const closeForm = () => {
    setForm(null);
    setEditingProduct(null);
    setFormError("");
    onFormVisibilityChange(false);
  };

  const openAdd = () => {
    setEditingProduct(null);
    setFormError("");
    setForm({
      sku: "",
      product_name: "",
      model_number: "",
      category_id: data.categories[0]?.id ?? "",
      brand_id: data.brands[0]?.id ?? "",
      description: "",
      cost_price: "0",
      selling_price: "0",
      reorder_level: "5",
      initial_stock: "0",
      warehouse_id: activeWarehouses[0]?.id ?? "",
      image_url: "",
      image_file: null,
    });
    onFormVisibilityChange(true);
  };

  const openEdit = (product: Product) => {
    setEditingProduct(product);
    setFormError("");
    const stockRecords = data.inventory.filter(
      (item) => item.product_id === product.id,
    );
    setForm({
      sku: product.sku,
      product_name: product.product_name,
      model_number: product.model_number ?? "",
      category_id: product.category_id ?? "",
      brand_id: product.brand_id ?? "",
      description: product.description ?? "",
      cost_price: String(product.cost_price),
      selling_price: String(product.selling_price),
      reorder_level: String(product.reorder_level),
      initial_stock: String(
        stockRecords.reduce((sum, row) => sum + row.current_stock, 0),
      ),
      warehouse_id:
        stockRecords[0]?.warehouse_id ?? activeWarehouses[0]?.id ?? "",
      image_url: product.image_url ?? "",
      image_file: null,
    });
    onFormVisibilityChange(true);
  };

  const saveProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || !form) {
      setFormError(
        "Supabase is not configured. Check your project environment variables.",
      );
      return;
    }
    if (!form.category_id || !form.brand_id) {
      setFormError("Select a category and brand before saving.");
      return;
    }
    if (!editingProduct && !form.warehouse_id) {
      setFormError(
        "No active warehouse is available. Add an active Electronics warehouse first.",
      );
      return;
    }

    const costPrice = Number(form.cost_price);
    const sellingPrice = Number(form.selling_price);
    const reorderLevel = Number(form.reorder_level);
    const initialStock = Number(form.initial_stock);
    if (
      ![costPrice, sellingPrice, reorderLevel, initialStock].every(
        Number.isFinite,
      )
    ) {
      setFormError("Enter valid prices and whole-number stock quantities.");
      return;
    }
    if (
      costPrice < 0 ||
      sellingPrice < 0 ||
      reorderLevel < 0 ||
      initialStock < 0 ||
      !Number.isInteger(reorderLevel) ||
      !Number.isInteger(initialStock)
    ) {
      setFormError(
        "Prices and stock values cannot be negative. Stock and safety levels must be whole numbers.",
      );
      return;
    }
    if (!form.product_name.trim() || !form.sku.trim()) {
      setFormError("Product name and SKU are required.");
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      let imageUrl = form.image_url.trim() || null;
      if (form.image_file) {
        if (form.image_file.size > 2 * 1024 * 1024)
          throw new Error("Product thumbnail must be 2 MB or smaller.");
        if (!/^image\/(png|jpeg|webp|gif)$/.test(form.image_file.type))
          throw new Error("Upload a PNG, JPG, WEBP or GIF image.");
        const extension =
          form.image_file.name.split(".").pop()?.toLowerCase() || "jpg";
        const path = `${ELECTRONICS_ORGANIZATION_ID}/${crypto.randomUUID()}.${extension}`;
        const upload = await getSupabaseClient()
          .storage.from("product-images")
          .upload(path, form.image_file, {
            upsert: true,
            contentType: form.image_file.type,
          });
        if (upload.error)
          throw new Error(
            `Image upload failed: ${upload.error.message}. Run supabase/06_admin_workflows.sql first.`,
          );
        imageUrl = getSupabaseClient()
          .storage.from("product-images")
          .getPublicUrl(upload.data.path).data.publicUrl;
      }

      if (editingProduct) {
        const update = await getSupabaseClient()
          .from("products")
          .update({
            sku: form.sku.trim().toUpperCase(),
            product_name: form.product_name.trim(),
            model_number: form.model_number.trim() || null,
            category_id: form.category_id,
            brand_id: form.brand_id,
            description: form.description.trim() || null,
            cost_price: costPrice,
            selling_price: sellingPrice,
            reorder_level: reorderLevel,
            image_url: imageUrl,
            updated_at: new Date().toISOString(),
          })
          .eq("id", editingProduct.id)
          .eq("organization_id", ELECTRONICS_ORGANIZATION_ID);
        if (update.error) throw new Error(update.error.message);
        const stockUpdate = await getSupabaseClient()
          .from("inventory")
          .update({
            threshold: reorderLevel,
            updated_at: new Date().toISOString(),
          })
          .eq("product_id", editingProduct.id)
          .eq("organization_id", ELECTRONICS_ORGANIZATION_ID);
        if (stockUpdate.error)
          throw new Error(
            `Product saved, but safety-stock values could not be updated: ${stockUpdate.error.message}`,
          );
      } else {
        const { error } = await getSupabaseClient().rpc(
          "create_electronics_product",
          {
            p_sku: form.sku.trim(),
            p_product_name: form.product_name.trim(),
            p_model_number: form.model_number.trim() || null,
            p_category_id: form.category_id,
            p_brand_id: form.brand_id,
            p_description: form.description.trim() || null,
            p_cost_price: costPrice,
            p_selling_price: sellingPrice,
            p_reorder_level: reorderLevel,
            p_image_url: imageUrl,
            p_warehouse_id: form.warehouse_id,
            p_initial_stock: initialStock,
          },
        );
        if (error) throw new Error(error.message);
      }

      setFormSuccess(
        editingProduct
          ? "Product updated successfully."
          : "Product created with its opening inventory.",
      );
      closeForm();
      onDataChanged();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to save product.";
      setFormError(
        message.toLowerCase().includes("duplicate key")
          ? "That SKU already exists in the Electronics catalog."
          : message,
      );
    } finally {
      setSaving(false);
    }
  };

  const archiveProduct = async (product: Product) => {
    if (!supabase) return;
    const confirmed = window.confirm(
      `Archive ${product.product_name}? It will be hidden from the active catalog but its sales history will remain.`,
    );
    if (!confirmed) return;
    const { error } = await getSupabaseClient()
      .from("products")
      .update({ status: "inactive", updated_at: new Date().toISOString() })
      .eq("id", product.id)
      .eq("organization_id", ELECTRONICS_ORGANIZATION_ID);
    if (error) window.alert(`Unable to archive product: ${error.message}`);
    else onDataChanged();
  };

  if (form) {
    return (
      <div className="product-form-page">
        <PageHeader
          title={editingProduct ? "Edit Product" : "Add New Product"}
          description="Maintain product information and Electronics inventory policy."
        />
        <Card className="product-form">
          <form onSubmit={saveProduct}>
            <div>
              <h2>General Information</h2>
              <label>
                Product Thumbnail
                <label className="dropzone" htmlFor="product-thumbnail-upload">
                  {form.image_file ? (
                    <>
                      <Icon name="check" size={24} />
                      <strong>{form.image_file.name}</strong>
                    </>
                  ) : form.image_url ? (
                    <>
                      <img
                        className="dropzone-preview"
                        src={form.image_url}
                        alt="Product thumbnail preview"
                      />
                      <strong>Click to replace thumbnail</strong>
                    </>
                  ) : (
                    <>
                      <Icon name="plus" size={25} />
                      <strong>Drag & Drop or Click to Upload</strong>
                    </>
                  )}
                  <small>Supports PNG, JPG, WEBP (Max 2MB)</small>
                </label>
                <input
                  id="product-thumbnail-upload"
                  className="visually-hidden"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(event) =>
                    setForm({
                      ...form,
                      image_file: event.target.files?.[0] ?? null,
                    })
                  }
                />
              </label>
              <label>
                Product Name
                <input
                  value={form.product_name}
                  onChange={(event) =>
                    setForm({ ...form, product_name: event.target.value })
                  }
                  placeholder="e.g. AMD Ryzen 9 7900X CPU"
                  required
                  maxLength={180}
                />
              </label>
              <label>
                Product Code (SKU)
                <input
                  value={form.sku}
                  onChange={(event) =>
                    setForm({ ...form, sku: event.target.value.toUpperCase() })
                  }
                  placeholder="e.g. CPU-AMD-R97900"
                  required
                  maxLength={80}
                />
              </label>
              <label>
                Category
                <select
                  value={form.category_id}
                  onChange={(event) =>
                    setForm({ ...form, category_id: event.target.value })
                  }
                  required
                >
                  <option value="">Select category</option>
                  {data.categories.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.category_name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Brand
                <select
                  value={form.brand_id}
                  onChange={(event) =>
                    setForm({ ...form, brand_id: event.target.value })
                  }
                  required
                >
                  <option value="">Select brand</option>
                  {data.brands.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.brand_name}
                    </option>
                  ))}
                </select>
              </label>
              {editingProduct && (
                <label>
                  Model Number
                  <input
                    value={form.model_number}
                    onChange={(event) =>
                      setForm({ ...form, model_number: event.target.value })
                    }
                    placeholder="Optional model / part number"
                  />
                </label>
              )}
            </div>
            <div>
              <h2>Pricing & Inventory Policy</h2>
              <label>
                Description
                <textarea
                  value={form.description}
                  onChange={(event) =>
                    setForm({ ...form, description: event.target.value })
                  }
                  placeholder="Product specifications and notes"
                />
              </label>
              <div className="form-row">
                <label>
                  Purchase Price (₱)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.cost_price}
                    onChange={(event) =>
                      setForm({ ...form, cost_price: event.target.value })
                    }
                    required
                  />
                </label>
                <label>
                  Selling Price (₱)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.selling_price}
                    onChange={(event) =>
                      setForm({ ...form, selling_price: event.target.value })
                    }
                    required
                  />
                </label>
              </div>
              <div className="form-row">
                <label>
                  {editingProduct
                    ? "Current Stock (read-only)"
                    : "Stock Quantity"}
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.initial_stock}
                    readOnly={Boolean(editingProduct)}
                    onChange={(event) =>
                      setForm({ ...form, initial_stock: event.target.value })
                    }
                    required
                  />
                </label>
                <label>
                  Minimum Safety Stock
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.reorder_level}
                    onChange={(event) =>
                      setForm({ ...form, reorder_level: event.target.value })
                    }
                    required
                  />
                </label>
              </div>
              <label>
                Organization Entity Allocation
                <div className="allocation-fixed">
                  <Icon name="lock" size={15} />
                  <span>
                    <strong>P Retail Company — Electronics</strong>
                    <small>Fixed organization assignment</small>
                  </span>
                  <Badge tone="green">Assigned</Badge>
                </div>
              </label>
              {!editingProduct && (
                <label>
                  Warehouse
                  <select
                    value={form.warehouse_id}
                    onChange={(event) =>
                      setForm({ ...form, warehouse_id: event.target.value })
                    }
                    required
                  >
                    <option value="">Select warehouse</option>
                    {activeWarehouses.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.warehouse_name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {formError && (
                <p className="customer-form-error" role="alert">
                  {formError}
                </p>
              )}
              <div className="form-actions">
                <Button kind="secondary" onClick={closeForm} disabled={saving}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving
                    ? "Saving..."
                    : editingProduct
                      ? "Save Changes"
                      : "Save Product"}
                </Button>
              </div>
            </div>
          </form>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Product Management"
        description="Manage Electronics product details, categories, brands, pricing and product availability."
        action={
          <Button onClick={openAdd}>
            <Icon name="plus" /> Add Product
          </Button>
        }
      />
      <div className="toolbar">
        <label className="filter-search">
          <Icon name="search" size={16} />
          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
            }}
            placeholder="Search products by SKU, name..."
          />
        </label>
        <label className="select-filter">
          <b>Category:</b>
          <select
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
            }}
          >
            <option value="all">All Categories</option>
            {data.categories.map((item) => (
              <option value={item.id} key={item.id}>
                {item.category_name}
              </option>
            ))}
          </select>
        </label>
        <label className="select-filter">
          <b>Stock Status:</b>
          <select
            value={stockStatus}
            onChange={(event) => {
              setStockStatus(event.target.value);
            }}
          >
            <option value="all">All Stock Levels</option>
            <option value="in">In Stock</option>
            <option value="low">Low Stock</option>
            <option value="out">Out of Stock</option>
          </select>
        </label>
      </div>
      <Card className="data-card product-list-card">
        <DataTable
          headers={[
            "IMAGE",
            "PRODUCT NAME",
            "CODE (SKU)",
            "CATEGORY",
            "BRAND",
            "STOCK QTY",
            "PRICE",
            "STATUS",
            "ACTIONS",
          ]}
          resetKey={`${search}|${category}|${stockStatus}`}
          rows={filtered.map((product) => {
            const stock = stockMap[product.id] ?? 0;
            const image = productImage(product);
            return [
              image ? (
                <img
                  className="product-thumb"
                  src={image}
                  alt={product.product_name}
                  loading="lazy"
                />
              ) : (
                <span className="product-thumb product-thumb-empty">
                  <Icon name="chip" size={18} />
                </span>
              ),
              <strong>{product.product_name}</strong>,
              product.sku,
              categoryMap.get(product.category_id ?? "") ?? "Uncategorized",
              brandMap.get(product.brand_id ?? "") ?? "—",
              <strong>{formatNumber(stock)}</strong>,
              <strong>{formatPHP(product.selling_price)}</strong>,
              <Badge
                tone={
                  stock === 0
                    ? "red"
                    : stock <= product.reorder_level
                      ? "amber"
                      : "green"
                }
              >
                {stock === 0
                  ? "Out of Stock"
                  : stock <= product.reorder_level
                    ? "Low Stock"
                    : "In Stock"}
              </Badge>,
              <div className="row-actions">
                <button
                  type="button"
                  aria-label={`Edit ${product.product_name}`}
                  title="Edit product"
                  onClick={() => openEdit(product)}
                >
                  <Icon name="edit" size={17} />
                </button>
                <button
                  type="button"
                  className="danger"
                  aria-label={`Archive ${product.product_name}`}
                  title="Archive product"
                  onClick={() => void archiveProduct(product)}
                >
                  <span aria-hidden="true">⌫</span>
                </button>
              </div>,
            ];
          })}
          emptyTitle="No products found"
          emptyDetail="There are no active products matching this search or filter."
          icon="chip"
        />
      </Card>
      {formSuccess && (
        <div className="customer-toast" role="status">
          {formSuccess}
        </div>
      )}
    </div>
  );
}

type CustomerFormState = {
  customer_code: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  region: string;
  customer_type: "regular" | "vip" | "business";
  status: "active" | "inactive";
};

function nextCustomerCode(customers: Customer[]) {
  const currentMax = customers.reduce((max, customer) => {
    const match = customer.customer_code.match(/(\d+)$/);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return `CUS-${String(currentMax + 1).padStart(3, "0")}`;
}

function Customers({
  data,
  onDataChanged,
}: {
  data: LiveData;
  onDataChanged: () => void;
}) {
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<CustomerFormState | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [profile, setProfile] = useState<Customer | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  const paymentMap = new Map(
    data.payments.map((payment) => [payment.transaction_id, payment]),
  );
  const paidTransactions = data.transactions.filter(
    (transaction) =>
      transaction.status === "completed" &&
      paymentMap.get(transaction.id)?.payment_status === "paid",
  );
  const purchaseCounts = paidTransactions.reduce<Record<string, number>>(
    (map, transaction) => {
      if (transaction.customer_id)
        map[transaction.customer_id] = (map[transaction.customer_id] ?? 0) + 1;
      return map;
    },
    {},
  );
  const spendByCustomer = paidTransactions.reduce<Record<string, number>>(
    (map, transaction) => {
      if (transaction.customer_id)
        map[transaction.customer_id] =
          (map[transaction.customer_id] ?? 0) +
          Number(transaction.total_amount);
      return map;
    },
    {},
  );
  const lastPurchaseByCustomer = paidTransactions.reduce<
    Record<string, string>
  >((map, transaction) => {
    if (
      transaction.customer_id &&
      (!map[transaction.customer_id] ||
        transaction.transaction_date > map[transaction.customer_id])
    )
      map[transaction.customer_id] = transaction.transaction_date;
    return map;
  }, {});
  const filteredCustomers = data.customers.filter((customer) => {
    const searchMatch =
      `${customer.first_name} ${customer.last_name} ${customer.customer_code} ${customer.email ?? ""} ${customer.phone ?? ""} ${customer.city ?? ""}`
        .toLowerCase()
        .includes(search.toLowerCase());
    return searchMatch;
  });

  const openAdd = () => {
    setEditingId(null);
    setFormError("");
    setFormSuccess("");
    setForm({
      customer_code: nextCustomerCode(data.customers),
      first_name: "",
      last_name: "",
      email: "",
      phone: "",
      address: "",
      city: "",
      region: "",
      customer_type: "regular",
      status: "active",
    });
  };
  const openEdit = (customer: Customer) => {
    setEditingId(customer.id);
    setFormError("");
    setFormSuccess("");
    setForm({
      customer_code: customer.customer_code,
      first_name: customer.first_name,
      last_name: customer.last_name,
      email: customer.email ?? "",
      phone: customer.phone ?? "",
      address: customer.address ?? "",
      city: customer.city ?? "",
      region: customer.region ?? "",
      customer_type:
        customer.customer_type as CustomerFormState["customer_type"],
      status: customer.status as CustomerFormState["status"],
    });
  };

  const saveCustomer = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || !form) {
      setFormError(
        "Supabase is not configured. Check the project environment variables.",
      );
      return;
    }
    setSaving(true);
    setFormError("");
    setFormSuccess("");
    const payload = {
      organization_id: ELECTRONICS_ORGANIZATION_ID,
      customer_code: form.customer_code.trim(),
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      address: form.address.trim() || null,
      city: form.city.trim() || null,
      region: form.region.trim() || null,
      customer_type: form.customer_type,
      status: form.status,
      updated_at: new Date().toISOString(),
    };
    try {
      const result = editingId
        ? await getSupabaseClient()
            .from("customers")
            .update(payload)
            .eq("id", editingId)
            .eq("organization_id", ELECTRONICS_ORGANIZATION_ID)
            .select("id")
            .single()
        : await getSupabaseClient()
            .from("customers")
            .insert({ ...payload, is_demo: false })
            .select("id")
            .single();
      if (result.error) throw new Error(result.error.message);
      setForm(null);
      setFormSuccess(
        editingId
          ? "Customer profile updated."
          : "Customer added successfully.",
      );
      onDataChanged();
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Unable to save customer.",
      );
    } finally {
      setSaving(false);
    }
  };

  const customerTransactions = profile
    ? data.transactions
        .filter((transaction) => transaction.customer_id === profile.id)
        .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date))
    : [];
  const profilePaidTotal = profile
    ? customerTransactions
        .filter(
          (transaction) =>
            transaction.status === "completed" &&
            paymentMap.get(transaction.id)?.payment_status === "paid",
        )
        .reduce(
          (total, transaction) => total + Number(transaction.total_amount),
          0,
        )
    : 0;

  return (
    <div>
      <PageHeader
        title="Customer Management"
        description="Register customers, maintain their profiles and review their sales history."
        action={
          <Button onClick={openAdd}>
            <Icon name="plus" /> Add Customer
          </Button>
        }
      />
      <div className="toolbar customer-toolbar">
        <label className="filter-search">
          <Icon name="search" size={16} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search customers by name, phone..."
          />
        </label>
      </div>
      <Card className="data-card customer-data-card">
        <DataTable
          headers={[
            "CUSTOMER NAME",
            "EMAIL ADDRESS",
            "PHONE NUMBER",
            "TOTAL PURCHASES",
            "LAST PURCHASE",
            "STATUS",
            "ACTIONS",
          ]}
          resetKey={search}
          rows={filteredCustomers.map((customer) => [
            <button
              type="button"
              className="customer-text-action"
              onClick={() => setProfile(customer)}
            >
              <strong>
                {customer.first_name} {customer.last_name}
              </strong>
              <small>
                {customer.customer_code} ·{" "}
                {customer.customer_type.toUpperCase()}
              </small>
            </button>,
            customer.email ?? "—",
            customer.phone ?? "—",
            formatNumber(purchaseCounts[customer.id] ?? 0),
            formatDate(lastPurchaseByCustomer[customer.id]),
            <Badge tone={statusTone(customer.status)}>{customer.status}</Badge>,
            <div className="row-actions">
              <button
                type="button"
                className="customer-text-action"
                onClick={() => setProfile(customer)}
              >
                View
              </button>
              <button
                type="button"
                title={`Edit ${customer.first_name} ${customer.last_name}`}
                aria-label={`Edit ${customer.first_name} ${customer.last_name}`}
                onClick={() => openEdit(customer)}
              >
                <Icon name="edit" size={16} />
              </button>
            </div>,
          ])}
          emptyTitle="No customers found"
          emptyDetail="Try a different search or add the first customer to the Electronics organization."
          icon="users"
        />
      </Card>
      <p className="settings-help">
        Showing {filteredCustomers.length} of {data.customers.length} customer
        records. Purchase totals include completed transactions with paid
        payment records only.
      </p>

      {form && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) setForm(null);
          }}
        >
          <section
            className="modal customer-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="customer-form-title"
          >
            <form onSubmit={saveCustomer}>
              <div className="customer-modal-head">
                <div>
                  <h2 id="customer-form-title">
                    {editingId ? "Edit Customer" : "Add New Customer"}
                  </h2>
                  <p>
                    Customer records are stored under the Electronics
                    organization.
                  </p>
                </div>
                <button
                  type="button"
                  className="customer-close"
                  onClick={() => setForm(null)}
                  aria-label="Close dialog"
                >
                  ×
                </button>
              </div>
              <div className="customer-form-grid">
                <label>
                  Customer Code
                  <input
                    value={form.customer_code}
                    onChange={(event) =>
                      setForm({ ...form, customer_code: event.target.value })
                    }
                    required
                  />
                </label>
                <label>
                  Customer Type
                  <select
                    value={form.customer_type}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        customer_type: event.target
                          .value as CustomerFormState["customer_type"],
                      })
                    }
                  >
                    <option value="regular">Regular</option>
                    <option value="vip">VIP</option>
                    <option value="business">Business</option>
                  </select>
                </label>
                <label>
                  First Name
                  <input
                    value={form.first_name}
                    onChange={(event) =>
                      setForm({ ...form, first_name: event.target.value })
                    }
                    required
                    maxLength={100}
                  />
                </label>
                <label>
                  Last Name
                  <input
                    value={form.last_name}
                    onChange={(event) =>
                      setForm({ ...form, last_name: event.target.value })
                    }
                    required
                    maxLength={100}
                  />
                </label>
                <label>
                  Email Address
                  <input
                    type="email"
                    value={form.email}
                    onChange={(event) =>
                      setForm({ ...form, email: event.target.value })
                    }
                  />
                </label>
                <label>
                  Phone Number
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(event) =>
                      setForm({ ...form, phone: event.target.value })
                    }
                  />
                </label>
                <label className="customer-field-wide">
                  Address
                  <input
                    value={form.address}
                    onChange={(event) =>
                      setForm({ ...form, address: event.target.value })
                    }
                  />
                </label>
                <label>
                  City
                  <input
                    value={form.city}
                    onChange={(event) =>
                      setForm({ ...form, city: event.target.value })
                    }
                  />
                </label>
                <label>
                  Region
                  <input
                    value={form.region}
                    onChange={(event) =>
                      setForm({ ...form, region: event.target.value })
                    }
                  />
                </label>
                <label>
                  Status
                  <select
                    value={form.status}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        status: event.target
                          .value as CustomerFormState["status"],
                      })
                    }
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </label>
              </div>
              {formError && (
                <p className="customer-form-error" role="alert">
                  {formError}
                </p>
              )}
              <div className="customer-modal-actions">
                <span>
                  {editingId
                    ? "Changes save to Supabase immediately."
                    : "A unique customer code is assigned automatically."}
                </span>
                <Button
                  kind="secondary"
                  onClick={() => setForm(null)}
                  disabled={saving}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Save Changes"
                      : "Add Customer"}
                </Button>
              </div>
            </form>
          </section>
        </div>
      )}

      {profile && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setProfile(null);
          }}
        >
          <section
            className="modal customer-dialog customer-profile-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="customer-profile-title"
          >
            <div className="customer-modal-head">
              <div>
                <span className="customer-profile-label">CUSTOMER PROFILE</span>
                <h2 id="customer-profile-title">
                  {profile.first_name} {profile.last_name}
                </h2>
                <p>
                  {profile.customer_code} ·{" "}
                  {profile.customer_type.toUpperCase()} CUSTOMER
                </p>
              </div>
              <button
                type="button"
                className="customer-close"
                onClick={() => setProfile(null)}
                aria-label="Close dialog"
              >
                ×
              </button>
            </div>
            <div className="customer-profile-grid">
              <div>
                <small>Email</small>
                <strong>{profile.email ?? "Not provided"}</strong>
              </div>
              <div>
                <small>Phone</small>
                <strong>{profile.phone ?? "Not provided"}</strong>
              </div>
              <div>
                <small>Address</small>
                <strong>{profile.address ?? "Not provided"}</strong>
              </div>
              <div>
                <small>City / Region</small>
                <strong>
                  {[profile.city, profile.region].filter(Boolean).join(", ") ||
                    "Not provided"}
                </strong>
              </div>
              <div>
                <small>Member since</small>
                <strong>{formatDate(profile.created_at)}</strong>
              </div>
              <div>
                <small>Account status</small>
                <strong>
                  <Badge tone={statusTone(profile.status)}>
                    {profile.status}
                  </Badge>
                </strong>
              </div>
            </div>
            <div className="customer-profile-stats">
              <div>
                <small>Completed purchases</small>
                <strong>
                  {formatNumber(
                    customerTransactions.filter(
                      (transaction) =>
                        transaction.status === "completed" &&
                        paymentMap.get(transaction.id)?.payment_status ===
                          "paid",
                    ).length,
                  )}
                </strong>
              </div>
              <div>
                <small>Total spent</small>
                <strong>{formatPHP(profilePaidTotal)}</strong>
              </div>
              <div>
                <small>All transactions</small>
                <strong>{formatNumber(customerTransactions.length)}</strong>
              </div>
            </div>
            <div className="customer-history-heading">
              <h3>Purchase & Transaction History</h3>
              <span>{customerTransactions.length} records</span>
            </div>
            <div className="customer-history-wrap">
              <table>
                <thead>
                  <tr>
                    <th>TRANSACTION</th>
                    <th>DATE</th>
                    <th>AMOUNT</th>
                    <th>PAYMENT</th>
                    <th>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {customerTransactions.map((transaction) => {
                    const payment = paymentMap.get(transaction.id);
                    return (
                      <tr key={transaction.id}>
                        <td>{transaction.transaction_no}</td>
                        <td>{formatDate(transaction.transaction_date)}</td>
                        <td>{formatPHP(transaction.total_amount)}</td>
                        <td>{payment?.payment_method ?? "—"}</td>
                        <td>
                          <Badge tone={statusTone(transaction.status)}>
                            {transaction.status}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {customerTransactions.length === 0 && (
                <EmptyState
                  title="No purchase history yet"
                  detail="This customer's transactions will appear here after sales are recorded."
                  icon="sales"
                />
              )}
            </div>
            <div className="customer-modal-actions">
              <span>Customer details are scoped to Electronics.</span>
              <Button kind="secondary" onClick={() => setProfile(null)}>
                Close
              </Button>
              <Button
                onClick={() => {
                  const selected = profile;
                  setProfile(null);
                  openEdit(selected);
                }}
              >
                Edit Customer
              </Button>
            </div>
          </section>
        </div>
      )}
      {formSuccess && (
        <div className="customer-toast" role="status">
          {formSuccess}
        </div>
      )}
    </div>
  );
}

type SupplierFormState = {
  supplier_code: string;
  supplier_name: string;
  contact_person: string;
  email: string;
  phone: string;
  address: string;
  notes: string;
  status: "active" | "inactive";
};

const OPEN_PO_STATUSES = ["draft", "ordered", "partially_received"];

function nextSupplierCode(suppliers: Supplier[]) {
  const currentMax = suppliers.reduce((max, supplier) => {
    const match = supplier.supplier_code.match(/(\d+)$/);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return `SUP-${String(currentMax + 1).padStart(3, "0")}`;
}

function Suppliers({
  data,
  onDataChanged,
}: {
  data: LiveData;
  onDataChanged: () => void;
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [form, setForm] = useState<SupplierFormState | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [profile, setProfile] = useState<Supplier | null>(null);
  const [statusTarget, setStatusTarget] = useState<Supplier | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [statusError, setStatusError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  const warehouseMap = new Map(
    data.warehouses.map((item) => [item.id, item.warehouse_name]),
  );
  // Purchase spend follows the documented KPI rule: every non-cancelled order.
  const statsBySupplier = data.purchaseOrders.reduce<
    Record<string, { orders: number; open: number; spend: number }>
  >((map, order) => {
    const current = map[order.supplier_id] ?? { orders: 0, open: 0, spend: 0 };
    current.orders += 1;
    if (OPEN_PO_STATUSES.includes(order.status)) current.open += 1;
    if (order.status !== "cancelled")
      current.spend += Number(order.total_amount);
    map[order.supplier_id] = current;
    return map;
  }, {});
  const statsFor = (supplierId: string) =>
    statsBySupplier[supplierId] ?? { orders: 0, open: 0, spend: 0 };

  const filteredSuppliers = data.suppliers.filter((supplier) => {
    const searchMatch =
      `${supplier.supplier_name} ${supplier.supplier_code} ${supplier.contact_person ?? ""} ${supplier.email ?? ""} ${supplier.phone ?? ""}`
        .toLowerCase()
        .includes(search.toLowerCase());
    const statusMatch =
      statusFilter === "all" || supplier.status === statusFilter;
    return searchMatch && statusMatch;
  });
  const activeCount = data.suppliers.filter(
    (supplier) => supplier.status === "active",
  ).length;

  const openAdd = () => {
    setEditingId(null);
    setFormError("");
    setFormSuccess("");
    setForm({
      supplier_code: nextSupplierCode(data.suppliers),
      supplier_name: "",
      contact_person: "",
      email: "",
      phone: "",
      address: "",
      notes: "",
      status: "active",
    });
  };
  const openEdit = (supplier: Supplier) => {
    setEditingId(supplier.id);
    setFormError("");
    setFormSuccess("");
    setForm({
      supplier_code: supplier.supplier_code,
      supplier_name: supplier.supplier_name,
      contact_person: supplier.contact_person ?? "",
      email: supplier.email ?? "",
      phone: supplier.phone ?? "",
      address: supplier.address ?? "",
      notes: supplier.notes ?? "",
      status: supplier.status as SupplierFormState["status"],
    });
  };

  const saveSupplier = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || !form) {
      setFormError(
        "Supabase is not configured. Check the project environment variables.",
      );
      return;
    }
    const editing = editingId
      ? data.suppliers.find((item) => item.id === editingId)
      : null;
    if (
      editing &&
      form.status === "inactive" &&
      editing.status === "active" &&
      statsFor(editing.id).open > 0
    ) {
      setFormError(
        `This supplier has ${statsFor(editing.id).open} open purchase order(s). Receive or close them before deactivating the supplier.`,
      );
      return;
    }
    setSaving(true);
    setFormError("");
    setFormSuccess("");
    const payload = {
      organization_id: ELECTRONICS_ORGANIZATION_ID,
      supplier_code: form.supplier_code.trim().toUpperCase(),
      supplier_name: form.supplier_name.trim(),
      contact_person: form.contact_person.trim() || null,
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      address: form.address.trim() || null,
      notes: form.notes.trim() || null,
      status: form.status,
      updated_at: new Date().toISOString(),
    };
    try {
      const result = editingId
        ? await getSupabaseClient()
            .from("suppliers")
            .update(payload)
            .eq("id", editingId)
            .eq("organization_id", ELECTRONICS_ORGANIZATION_ID)
            .select("id")
            .single()
        : await getSupabaseClient()
            .from("suppliers")
            .insert({ ...payload, is_demo: false })
            .select("id")
            .single();
      if (result.error) throw new Error(result.error.message);
      setForm(null);
      setFormSuccess(
        editingId
          ? "Supplier details updated."
          : "Supplier added successfully.",
      );
      onDataChanged();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to save supplier.";
      setFormError(
        message.toLowerCase().includes("duplicate key")
          ? "That supplier code already exists in Electronics. Use a different code."
          : message,
      );
    } finally {
      setSaving(false);
    }
  };

  const changeSupplierStatus = async () => {
    if (!supabase || !statusTarget) return;
    const nextStatus = statusTarget.status === "active" ? "inactive" : "active";
    if (nextStatus === "inactive" && statsFor(statusTarget.id).open > 0) {
      setStatusError(
        `${statusTarget.supplier_name} has ${statsFor(statusTarget.id).open} open purchase order(s). Receive or close them before deactivating.`,
      );
      return;
    }
    setSaving(true);
    setStatusError("");
    const { error } = await getSupabaseClient()
      .from("suppliers")
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq("id", statusTarget.id)
      .eq("organization_id", ELECTRONICS_ORGANIZATION_ID);
    setSaving(false);
    if (error) {
      setStatusError(error.message);
      return;
    }
    setFormSuccess(
      nextStatus === "inactive"
        ? `${statusTarget.supplier_name} deactivated.`
        : `${statusTarget.supplier_name} reactivated.`,
    );
    setStatusTarget(null);
    setProfile(null);
    onDataChanged();
  };

  const profileOrders = profile
    ? data.purchaseOrders
        .filter((order) => order.supplier_id === profile.id)
        .sort((a, b) => b.po_date.localeCompare(a.po_date))
    : [];
  const profileStats = profile
    ? statsFor(profile.id)
    : { orders: 0, open: 0, spend: 0 };

  return (
    <div>
      <PageHeader
        title="Supplier Management"
        description="Maintain supplier records and review the purchase orders placed with each supplier."
        action={
          <Button onClick={openAdd}>
            <Icon name="plus" /> Add Supplier
          </Button>
        }
      />
      <div className="toolbar customer-toolbar">
        <label className="filter-search">
          <Icon name="search" size={16} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search suppliers by name, code, contact..."
          />
        </label>
        <label className="select-filter">
          <b>Status:</b>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
      </div>
      <Card className="data-card customer-data-card">
        <DataTable
          headers={[
            "SUPPLIER",
            "CONTACT PERSON",
            "EMAIL ADDRESS",
            "PHONE NUMBER",
            "PURCHASE ORDERS",
            "PURCHASE SPEND",
            "STATUS",
            "ACTIONS",
          ]}
          resetKey={`${search}|${statusFilter}`}
          rows={filteredSuppliers.map((supplier) => {
            const stats = statsFor(supplier.id);
            return [
              <button
                type="button"
                className="customer-text-action"
                onClick={() => setProfile(supplier)}
              >
                <strong>{supplier.supplier_name}</strong>
                <small>{supplier.supplier_code}</small>
              </button>,
              supplier.contact_person ?? "—",
              supplier.email ?? "—",
              supplier.phone ?? "—",
              <span>
                {formatNumber(stats.orders)}
                {stats.open > 0 ? ` (${formatNumber(stats.open)} open)` : ""}
              </span>,
              formatPHP(stats.spend),
              <Badge tone={statusTone(supplier.status)}>
                {supplier.status}
              </Badge>,
              <div className="row-actions">
                <button
                  type="button"
                  className="customer-text-action"
                  onClick={() => setProfile(supplier)}
                >
                  View
                </button>
                <button
                  type="button"
                  title={`Edit ${supplier.supplier_name}`}
                  aria-label={`Edit ${supplier.supplier_name}`}
                  onClick={() => openEdit(supplier)}
                >
                  <Icon name="edit" size={16} />
                </button>
              </div>,
            ];
          })}
          emptyTitle="No suppliers found"
          emptyDetail="Try a different search or filter, or add the first supplier to the Electronics organization."
          icon="inventory"
        />
      </Card>
      <p className="settings-help">
        Showing {filteredSuppliers.length} of {data.suppliers.length} supplier
        records ({activeCount} active). Purchase spend includes every purchase
        order that is not cancelled. Only active suppliers can be chosen on a
        new purchase order.
      </p>

      {form && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) setForm(null);
          }}
        >
          <section
            className="modal customer-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="supplier-form-title"
          >
            <form onSubmit={saveSupplier}>
              <div className="customer-modal-head">
                <div>
                  <h2 id="supplier-form-title">
                    {editingId ? "Edit Supplier" : "Add New Supplier"}
                  </h2>
                  <p>
                    Supplier records are stored under the Electronics
                    organization.
                  </p>
                </div>
                <button
                  type="button"
                  className="customer-close"
                  onClick={() => setForm(null)}
                  aria-label="Close dialog"
                >
                  ×
                </button>
              </div>
              <div className="customer-form-grid">
                <label>
                  Supplier Code
                  <input
                    value={form.supplier_code}
                    onChange={(event) =>
                      setForm({ ...form, supplier_code: event.target.value })
                    }
                    required
                    maxLength={30}
                  />
                </label>
                <label>
                  Status
                  <select
                    value={form.status}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        status: event.target
                          .value as SupplierFormState["status"],
                      })
                    }
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </label>
                <label className="customer-field-wide">
                  Supplier Name
                  <input
                    value={form.supplier_name}
                    onChange={(event) =>
                      setForm({ ...form, supplier_name: event.target.value })
                    }
                    required
                    maxLength={150}
                  />
                </label>
                <label>
                  Contact Person
                  <input
                    value={form.contact_person}
                    onChange={(event) =>
                      setForm({ ...form, contact_person: event.target.value })
                    }
                    maxLength={100}
                  />
                </label>
                <label>
                  Phone Number
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(event) =>
                      setForm({ ...form, phone: event.target.value })
                    }
                  />
                </label>
                <label className="customer-field-wide">
                  Email Address
                  <input
                    type="email"
                    value={form.email}
                    onChange={(event) =>
                      setForm({ ...form, email: event.target.value })
                    }
                  />
                </label>
                <label className="customer-field-wide">
                  Address
                  <input
                    value={form.address}
                    onChange={(event) =>
                      setForm({ ...form, address: event.target.value })
                    }
                  />
                </label>
                <label className="customer-field-wide">
                  Notes
                  <input
                    value={form.notes}
                    onChange={(event) =>
                      setForm({ ...form, notes: event.target.value })
                    }
                    placeholder="Products supplied, payment terms, delivery notes"
                  />
                </label>
              </div>
              {formError && (
                <p className="customer-form-error" role="alert">
                  {formError}
                </p>
              )}
              <div className="customer-modal-actions">
                <span>
                  {editingId
                    ? "Changes save to Supabase immediately."
                    : "A unique supplier code is suggested automatically."}
                </span>
                <Button
                  kind="secondary"
                  onClick={() => setForm(null)}
                  disabled={saving}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Save Changes"
                      : "Add Supplier"}
                </Button>
              </div>
            </form>
          </section>
        </div>
      )}

      {profile && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setProfile(null);
          }}
        >
          <section
            className="modal customer-dialog customer-profile-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="supplier-profile-title"
          >
            <div className="customer-modal-head">
              <div>
                <span className="customer-profile-label">SUPPLIER PROFILE</span>
                <h2 id="supplier-profile-title">{profile.supplier_name}</h2>
                <p>{profile.supplier_code}</p>
              </div>
              <button
                type="button"
                className="customer-close"
                onClick={() => setProfile(null)}
                aria-label="Close dialog"
              >
                ×
              </button>
            </div>
            <div className="customer-profile-grid">
              <div>
                <small>Contact person</small>
                <strong>{profile.contact_person ?? "Not provided"}</strong>
              </div>
              <div>
                <small>Email</small>
                <strong>{profile.email ?? "Not provided"}</strong>
              </div>
              <div>
                <small>Phone</small>
                <strong>{profile.phone ?? "Not provided"}</strong>
              </div>
              <div>
                <small>Address</small>
                <strong>{profile.address ?? "Not provided"}</strong>
              </div>
              <div>
                <small>Notes</small>
                <strong>{profile.notes ?? "None"}</strong>
              </div>
              <div>
                <small>Supplier status</small>
                <strong>
                  <Badge tone={statusTone(profile.status)}>
                    {profile.status}
                  </Badge>
                </strong>
              </div>
            </div>
            <div className="customer-profile-stats">
              <div>
                <small>Purchase orders</small>
                <strong>{formatNumber(profileStats.orders)}</strong>
              </div>
              <div>
                <small>Open orders</small>
                <strong>{formatNumber(profileStats.open)}</strong>
              </div>
              <div>
                <small>Purchase spend</small>
                <strong>{formatPHP(profileStats.spend)}</strong>
              </div>
            </div>
            <div className="customer-history-heading">
              <h3>Purchase Order History</h3>
              <span>{profileOrders.length} records</span>
            </div>
            <div className="customer-history-wrap">
              <table>
                <thead>
                  <tr>
                    <th>PO NUMBER</th>
                    <th>ORDER DATE</th>
                    <th>WAREHOUSE</th>
                    <th>TOTAL</th>
                    <th>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {profileOrders.map((order) => (
                    <tr key={order.id}>
                      <td>{order.po_number}</td>
                      <td>{formatDate(order.po_date)}</td>
                      <td>
                        {warehouseMap.get(order.warehouse_id ?? "") ?? "—"}
                      </td>
                      <td>{formatPHP(order.total_amount)}</td>
                      <td>
                        <Badge tone={statusTone(order.status)}>
                          {order.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {profileOrders.length === 0 && (
                <EmptyState
                  title="No purchase orders yet"
                  detail="Orders placed with this supplier will appear here. Create one from Inventory → New Purchase Order."
                  icon="inventory"
                />
              )}
            </div>
            <div className="customer-modal-actions">
              <span>Supplier details are scoped to Electronics.</span>
              <Button kind="secondary" onClick={() => setProfile(null)}>
                Close
              </Button>
              <Button
                kind="secondary"
                onClick={() => {
                  setStatusError("");
                  setStatusTarget(profile);
                }}
              >
                {profile.status === "active" ? "Deactivate" : "Reactivate"}
              </Button>
              <Button
                onClick={() => {
                  const selected = profile;
                  setProfile(null);
                  openEdit(selected);
                }}
              >
                Edit Supplier
              </Button>
            </div>
          </section>
        </div>
      )}

      {statusTarget && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving)
              setStatusTarget(null);
          }}
        >
          <section
            className="modal customer-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="supplier-status-title"
          >
            <div className="customer-modal-head">
              <div>
                <h2 id="supplier-status-title">
                  {statusTarget.status === "active"
                    ? "Deactivate supplier?"
                    : "Reactivate supplier?"}
                </h2>
                <p>
                  {statusTarget.status === "active"
                    ? `${statusTarget.supplier_name} will no longer be available on new purchase orders. Existing orders and history are kept.`
                    : `${statusTarget.supplier_name} will be available on new purchase orders again.`}
                </p>
              </div>
            </div>
            {statusError && (
              <p className="customer-form-error" role="alert">
                {statusError}
              </p>
            )}
            <div className="customer-modal-actions">
              <span />
              <Button
                kind="secondary"
                onClick={() => setStatusTarget(null)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button
                onClick={() => void changeSupplierStatus()}
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : statusTarget.status === "active"
                    ? "Deactivate"
                    : "Reactivate"}
              </Button>
            </div>
          </section>
        </div>
      )}
      {formSuccess && (
        <div className="customer-toast" role="status">
          {formSuccess}
        </div>
      )}
    </div>
  );
}

function OrderDialog({
  data,
  orderId,
  onClose,
  onChanged,
}: {
  data: LiveData;
  orderId: string;
  onClose: () => void;
  onChanged: () => void;
}) {
  type OrderAction = "delivered" | "cancelled" | "refunded";
  const [action, setAction] = useState<OrderAction | null>(null);
  const [reason, setReason] = useState("");
  const [reference, setReference] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const order = data.transactions.find((item) => item.id === orderId);
  if (!order) return null;
  const customer = data.customers.find((item) => item.id === order.customer_id);
  const payment = data.payments.find(
    (item) => item.transaction_id === order.id,
  );
  const lines = data.transactionItems
    .filter((item) => item.transaction_id === order.id)
    .map((item) => ({
      ...item,
      product: data.products.find((product) => product.id === item.product_id),
    }));
  const stage = order.fulfillment_status;
  const method = order.fulfillment_method;
  const isOpen = OPEN_ORDER_STAGES.includes(stage);
  const paidInCash = payment?.payment_method === "Cash";

  const changeStatus = async (
    next: string,
    extra: { reason?: string; reference?: string } = {},
  ) => {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const { error: rpcError } = await getSupabaseClient().rpc(
        "set_electronics_order_status",
        {
          p_transaction_id: order.id,
          p_new_status: next,
          p_reason: extra.reason ?? null,
          p_payment_reference: extra.reference ?? null,
        },
      );
      if (rpcError) {
        throw new Error(
          rpcError.message.includes("Could not find the function")
            ? "The order status update is not installed yet. Run supabase/10_order_status_management.sql in the Supabase SQL Editor, then try again."
            : rpcError.message,
        );
      }
      setNotice(`Order marked ${orderStageLabel(next).toLowerCase()}.`);
      setAction(null);
      setReason("");
      setReference("");
      onChanged();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to update this order.",
      );
    } finally {
      setSaving(false);
    }
  };

  const submitAction = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!action) return;
    if (action === "delivered") {
      if (!paidInCash && reference.trim().length < 4) {
        setError(
          `Enter the ${payment?.payment_method ?? "payment"} reference number.`,
        );
        return;
      }
      void changeStatus("delivered", { reference: reference.trim() });
      return;
    }
    if (reason.trim().length < 3) {
      setError("Enter a short reason.");
      return;
    }
    void changeStatus(action, { reason: reason.trim() });
  };

  const actionCopy: Record<OrderAction, { title: string; detail: string }> = {
    delivered: {
      title: "Mark as delivered",
      detail: paidInCash
        ? "Records the cash payment as received, takes the items out of stock and counts this order in sales."
        : "Records the payment as received, takes the items out of stock and counts this order in sales.",
    },
    cancelled: {
      title: "Cancel this order",
      detail:
        "Releases the reserved stock. The customer will see the reason you enter.",
    },
    refunded: {
      title: "Refund this order",
      detail:
        "Returns the items to stock, marks the payment refunded and removes the order from sales.",
    },
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section
        className="modal customer-dialog order-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-dialog-title"
      >
        <div className="customer-modal-head">
          <div>
            <h2 id="order-dialog-title">Order {order.transaction_no}</h2>
            <p>Placed {formatDate(order.transaction_date)}</p>
          </div>
          <button
            className="customer-close"
            type="button"
            onClick={onClose}
            aria-label="Close order details"
          >
            ×
          </button>
        </div>
        <div className="order-badges">
          <Badge tone={orderStageTone(stage)}>{orderStageLabel(stage)}</Badge>
          <Badge tone={statusTone(order.status)}>{order.status}</Badge>
        </div>
        <dl className="order-facts">
          <div>
            <dt>Customer</dt>
            <dd>
              {customer
                ? `${customer.first_name} ${customer.last_name}`
                : "Customer"}
            </dd>
          </div>
          <div>
            <dt>Contact number</dt>
            <dd>{order.contact_phone || "—"}</dd>
          </div>
          <div>
            <dt>{method === "pickup" ? "Pickup" : "Delivery address"}</dt>
            <dd>
              {method === "pickup"
                ? "Customer picks up at the store"
                : order.delivery_address || "—"}
            </dd>
          </div>
          <div>
            <dt>Payment</dt>
            <dd>
              {payment
                ? `${payment.payment_method} · ${payment.payment_status}`
                : "—"}
              {payment?.payment_reference
                ? ` · Ref ${payment.payment_reference}`
                : ""}
            </dd>
          </div>
          <div>
            <dt>Order total</dt>
            <dd>{formatPHP(order.total_amount)}</dd>
          </div>
          <div>
            <dt>Customer note</dt>
            <dd>{order.notes || "None"}</dd>
          </div>
        </dl>
        <div className="order-items-wrap">
          <table className="order-items">
            <thead>
              <tr>
                <th>Product</th>
                <th>Qty</th>
                <th>Price</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line, index) => (
                <tr key={`${line.product_id}-${index}`}>
                  <td>
                    <strong>{line.product?.product_name ?? "Product"}</strong>
                    <small>{line.product?.sku}</small>
                  </td>
                  <td>{formatNumber(line.quantity)}</td>
                  <td>{formatPHP(line.unit_price)}</td>
                  <td>{formatPHP(line.line_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {order.status_reason && (
          <p className="order-reason">
            <b>{stage === "refunded" ? "Refund reason" : "Reason"}:</b>{" "}
            {order.status_reason}
          </p>
        )}
        {notice && <p className="order-notice">{notice}</p>}
        {error && <p className="customer-form-error">{error}</p>}
        {!action && (isOpen || stage === "delivered") && (
          <div className="order-actions">
            {stage === "pending" && (
              <Button
                disabled={saving}
                onClick={() => void changeStatus("confirmed")}
              >
                Confirm order
              </Button>
            )}
            {stage === "confirmed" && method === "delivery" && (
              <Button
                disabled={saving}
                onClick={() => void changeStatus("out_for_delivery")}
              >
                Out for delivery
              </Button>
            )}
            {stage === "confirmed" && method === "pickup" && (
              <Button
                disabled={saving}
                onClick={() => void changeStatus("ready_for_pickup")}
              >
                Ready for pickup
              </Button>
            )}
            {isOpen && (
              <Button
                kind={stage === "pending" ? "secondary" : "primary"}
                disabled={saving}
                onClick={() => {
                  setError("");
                  setAction("delivered");
                }}
              >
                Mark delivered
              </Button>
            )}
            {isOpen && (
              <Button
                kind="danger"
                disabled={saving}
                onClick={() => {
                  setError("");
                  setAction("cancelled");
                }}
              >
                Cancel order
              </Button>
            )}
            {stage === "delivered" && (
              <Button
                kind="danger"
                disabled={saving}
                onClick={() => {
                  setError("");
                  setAction("refunded");
                }}
              >
                Refund order
              </Button>
            )}
          </div>
        )}
        {action && (
          <form className="order-panel" onSubmit={submitAction}>
            <strong>{actionCopy[action].title}</strong>
            <p>{actionCopy[action].detail}</p>
            <div className="customer-form-grid">
              {action === "delivered" && !paidInCash && (
                <label className="customer-field-wide">
                  {payment?.payment_method} reference number
                  <input
                    value={reference}
                    onChange={(event) => setReference(event.target.value)}
                    placeholder="Reference from the payment receipt"
                    autoFocus
                  />
                </label>
              )}
              {action !== "delivered" && (
                <label className="customer-field-wide">
                  Reason
                  <textarea
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    rows={3}
                    placeholder={
                      action === "cancelled"
                        ? "For example: item out of stock, outside delivery area"
                        : "For example: defective item returned"
                    }
                    autoFocus
                  />
                </label>
              )}
            </div>
            <div className="customer-modal-actions">
              <Button
                type="button"
                kind="secondary"
                disabled={saving}
                onClick={() => {
                  setAction(null);
                  setError("");
                }}
              >
                Back
              </Button>
              <Button
                type="submit"
                kind={action === "delivered" ? "primary" : "danger"}
                disabled={saving}
              >
                {saving ? "Saving…" : `Confirm: ${actionCopy[action].title}`}
              </Button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}

// Calendar date in the shop's timezone, as YYYY-MM-DD.
const manilaDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Manila",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function dateRange(period: string, from: string, to: string): [string, string] {
  const today = manilaDay.format(new Date());
  if (period === "today") return [today, today];
  if (period === "week") {
    const monday = new Date(`${today}T00:00:00Z`);
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
    return [monday.toISOString().slice(0, 10), today];
  }
  if (period === "month") return [`${today.slice(0, 7)}-01`, today];
  if (period === "custom") return [from, to];
  if (/^\d{4}$/.test(period)) return [`${period}-01-01`, `${period}-12-31`];
  return ["", ""];
}

function Transactions({
  data,
  onDataChanged,
}: {
  data: LiveData;
  onDataChanged: () => void;
}) {
  type CartLine = { productId: string; quantity: number; warehouseId: string };
  const [status, setStatus] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [orderFilter, setOrderFilter] = useState("all");
  const [openOrderId, setOpenOrderId] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [tab, setTab] = useState<"history" | "checkout">("history");
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [discount, setDiscount] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const customerMap = new Map(
    data.customers.map((customer) => [
      customer.id,
      `${customer.first_name} ${customer.last_name}`,
    ]),
  );
  const paymentMap = new Map(
    data.payments.map((item) => [item.transaction_id, item]),
  );
  const itemCountMap = data.transactionItems.reduce<Record<string, number>>(
    (map, item) => {
      map[item.transaction_id] =
        (map[item.transaction_id] ?? 0) + Number(item.quantity);
      return map;
    },
    {},
  );
  const [rangeStart, rangeEnd] = dateRange(period, fromDate, toDate);
  const needle = query.trim().toLowerCase();
  const years = Array.from(
    new Set(
      data.transactions.map((transaction) =>
        manilaDay.format(new Date(transaction.transaction_date)).slice(0, 4),
      ),
    ),
  );
  const rows = data.transactions.filter((transaction) => {
    const paymentRecord = paymentMap.get(transaction.id);
    if (rangeStart || rangeEnd) {
      const day = manilaDay.format(new Date(transaction.transaction_date));
      if (rangeStart && day < rangeStart) return false;
      if (rangeEnd && day > rangeEnd) return false;
    }
    if (needle) {
      const customer = transaction.customer_id
        ? (customerMap.get(transaction.customer_id) ?? "")
        : "Walk-in";
      if (
        !`${transaction.transaction_no} ${customer}`
          .toLowerCase()
          .includes(needle)
      )
        return false;
    }
    return (
      (status === "all" || transaction.status === status) &&
      (paymentFilter === "all" ||
        paymentRecord?.payment_method === paymentFilter) &&
      (orderFilter === "all" ||
        (orderFilter === "open"
          ? isOpenOrder(transaction)
          : isWebOrder(transaction) &&
            transaction.fulfillment_status === orderFilter))
    );
  });
  const openOrders = data.transactions.filter(isOpenOrder);
  const waitingOrders = openOrders.filter(
    (transaction) => transaction.fulfillment_status === "pending",
  ).length;
  const methods = ["Card", "Cash", "GCash", "Maya", "Bank Transfer"];
  const availableProducts = data.products.filter(
    (product) =>
      product.status === "active" &&
      `${product.product_name} ${product.sku}`
        .toLowerCase()
        .includes(productSearch.toLowerCase()),
  );
  const filtersActive =
    Boolean(needle) ||
    period !== "all" ||
    status !== "all" ||
    paymentFilter !== "all" ||
    orderFilter !== "all";
  const clearFilters = () => {
    setQuery("");
    setPeriod("all");
    setFromDate("");
    setToDate("");
    setStatus("all");
    setPaymentFilter("all");
    setOrderFilter("all");
  };
  const stockFor = (productId: string, warehouseId: string) =>
    data.inventory.find(
      (item) =>
        item.product_id === productId && item.warehouse_id === warehouseId,
    )?.current_stock ?? 0;
  const cartDetails = cart
    .map((line) => ({
      ...line,
      product: data.products.find((item) => item.id === line.productId),
    }))
    .filter((line) => line.product);
  const subtotal = cartDetails.reduce(
    (sum, line) => sum + Number(line.product!.selling_price) * line.quantity,
    0,
  );
  const discountValue = Number(discount || 0);
  const total = Math.max(
    0,
    subtotal - (Number.isFinite(discountValue) ? discountValue : 0),
  );
  const addProduct = () => {
    const product = data.products.find((item) => item.id === selectedProductId);
    if (!product) {
      setError("Select a product first.");
      return;
    }
    const inventory = data.inventory.find(
      (item) => item.product_id === product.id && item.current_stock > 0,
    );
    if (!inventory) {
      setError(`${product.product_name} has no available stock.`);
      return;
    }
    setCart((current) => {
      const existing = current.find(
        (line) =>
          line.productId === product.id &&
          line.warehouseId === inventory.warehouse_id,
      );
      if (existing)
        return current.map((line) =>
          line === existing
            ? {
                ...line,
                quantity: Math.min(
                  line.quantity + 1,
                  stockFor(product.id, inventory.warehouse_id),
                ),
              }
            : line,
        );
      return [
        ...current,
        {
          productId: product.id,
          quantity: 1,
          warehouseId: inventory.warehouse_id,
        },
      ];
    });
    setProductSearch("");
    setSelectedProductId("");
    setError("");
  };
  const changeQuantity = (line: CartLine, change: number) =>
    setCart((current) =>
      current.map((item) =>
        item === line
          ? {
              ...item,
              quantity: Math.max(
                1,
                Math.min(
                  stockFor(item.productId, item.warehouseId),
                  item.quantity + change,
                ),
              ),
            }
          : item,
      ),
    );
  const completeSale = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase) {
      setError("Supabase is not configured.");
      return;
    }
    if (!cartDetails.length) {
      setError("Add at least one product to the checkout.");
      return;
    }
    if (
      !Number.isFinite(discountValue) ||
      discountValue < 0 ||
      discountValue > subtotal
    ) {
      setError("Discount must be between zero and the subtotal.");
      return;
    }
    for (const line of cartDetails) {
      if (line.quantity > stockFor(line.productId, line.warehouseId)) {
        setError(`Insufficient stock for ${line.product!.product_name}.`);
        return;
      }
    }
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const { data: result, error: rpcError } = await getSupabaseClient().rpc(
        "create_electronics_sale",
        {
          p_customer_id: customerId || null,
          p_items: cartDetails.map((line) => ({
            product_id: line.productId,
            warehouse_id: line.warehouseId,
            quantity: line.quantity,
          })),
          p_discount_amount: discountValue,
          p_payment_method: paymentMethod,
          p_notes: notes.trim() || null,
        },
      );
      if (rpcError)
        throw new Error(
          rpcError.message.includes("Could not find the function")
            ? "Checkout database function not found. Run supabase/06_admin_workflows.sql in Supabase SQL Editor, then retry."
            : rpcError.message,
        );
      setSuccess(
        `Sale ${result?.transaction_no ?? "completed"} was saved successfully.`,
      );
      setCart([]);
      setDiscount("0");
      setNotes("");
      setCustomerId("");
      onDataChanged();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to complete sale.",
      );
    } finally {
      setSaving(false);
    }
  };
  return (
    <div>
      <PageHeader
        title="Sales & Transactions"
        description="Review transaction history and create Electronics checkout sessions."
        action={
          <Button onClick={() => setTab("checkout")}>
            <Icon name="plus" /> New Transaction
          </Button>
        }
      />
      {openOrders.length > 0 && (
        <div className="order-alert" role="status">
          <div>
            <strong>
              {waitingOrders > 0
                ? `${waitingOrders} web order${waitingOrders === 1 ? "" : "s"} waiting for confirmation`
                : `${openOrders.length} open web order${openOrders.length === 1 ? "" : "s"}`}
            </strong>
            <span>
              {openOrders.length} open in total. Open an order to confirm,
              deliver or cancel it.
            </span>
          </div>
          <Button
            kind="secondary"
            onClick={() => {
              clearFilters();
              setOrderFilter("open");
              setTab("history");
            }}
          >
            Show open orders
          </Button>
        </div>
      )}
      <div className="view-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "history"}
          className={tab === "history" ? "active" : ""}
          onClick={() => setTab("history")}
        >
          Transaction History
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "checkout"}
          className={tab === "checkout" ? "active" : ""}
          onClick={() => setTab("checkout")}
        >
          New Checkout
          {cartDetails.length > 0 && ` (${cartDetails.length})`}
        </button>
      </div>
      {tab === "history" && (
        <div className="toolbar transaction-toolbar">
          <label className="filter-search">
            <Icon name="search" size={16} />
            <input
              aria-label="Search transactions"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Transaction no. or customer..."
            />
          </label>
          <label className="select-filter">
            <b>Date:</b>
            <select
              value={period}
              onChange={(event) => setPeriod(event.target.value)}
            >
              <option value="all">All dates</option>
              <option value="today">Today</option>
              <option value="week">This week</option>
              <option value="month">This month</option>
              {years.map((year) => (
                <option key={year} value={year}>
                  Year {year}
                </option>
              ))}
              <option value="custom">Custom range</option>
            </select>
          </label>
          {period === "custom" && (
            <>
              <label className="select-filter">
                <b>From:</b>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(event) => setFromDate(event.target.value)}
                />
              </label>
              <label className="select-filter">
                <b>To:</b>
                <input
                  type="date"
                  value={toDate}
                  onChange={(event) => setToDate(event.target.value)}
                />
              </label>
            </>
          )}
          <label className="select-filter">
            <b>Order progress:</b>
            <select
              value={orderFilter}
              onChange={(event) => setOrderFilter(event.target.value)}
            >
              <option value="all">All orders</option>
              <option value="open">Open web orders</option>
              {Object.keys(ORDER_STAGE_LABELS).map((value) => (
                <option key={value} value={value}>
                  {orderStageLabel(value)}
                </option>
              ))}
            </select>
          </label>
          <label className="select-filter">
            <b>Status:</b>
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="all">All statuses</option>
              {["completed", "pending", "cancelled", "refunded"].map(
                (value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ),
              )}
            </select>
          </label>
          <label className="select-filter">
            <b>Payment:</b>
            <select
              value={paymentFilter}
              onChange={(event) => setPaymentFilter(event.target.value)}
            >
              <option value="all">All methods</option>
              {Array.from(
                new Set(data.payments.map((item) => item.payment_method)),
              ).map((method) => (
                <option value={method} key={method}>
                  {method}
                </option>
              ))}
            </select>
          </label>
          {filtersActive && (
            <Button kind="secondary" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>
      )}
      <div className="transactions-grid">
        {tab === "history" && (
          <Card className="transaction-history">
            <div className="section-heading">
              <div>
                <h2>Transaction History Logs</h2>
                <p>Recorded sales and payment statuses.</p>
              </div>
              <Badge tone="green">{rows.length} records</Badge>
            </div>
            <DataTable
              resetKey={[
                needle,
                period,
                fromDate,
                toDate,
                status,
                paymentFilter,
                orderFilter,
              ].join("|")}
              headers={[
                "TRANSACTION ID",
                "CUSTOMER",
                "DATE",
                "ITEM QTY",
                "AMOUNT",
                "METHOD",
                "STATUS",
                "ORDER",
                "ACTIONS",
              ]}
              rows={rows.map((transaction) => {
                const paymentRecord = paymentMap.get(transaction.id);
                return [
                  <strong>{transaction.transaction_no}</strong>,
                  transaction.customer_id
                    ? (customerMap.get(transaction.customer_id) ?? "Customer")
                    : "Walk-in",
                  formatDate(transaction.transaction_date),
                  formatNumber(itemCountMap[transaction.id] ?? 0),
                  formatPHP(transaction.total_amount),
                  paymentRecord?.payment_method ?? "—",
                  <Badge tone={statusTone(transaction.status)}>
                    {transaction.status}
                  </Badge>,
                  isWebOrder(transaction) ? (
                    <Badge
                      tone={orderStageTone(transaction.fulfillment_status)}
                    >
                      {orderStageLabel(transaction.fulfillment_status)}
                    </Badge>
                  ) : (
                    "In-store"
                  ),
                  isWebOrder(transaction) ? (
                    <div className="row-actions">
                      <button
                        type="button"
                        onClick={() => setOpenOrderId(transaction.id)}
                      >
                        {isOpenOrder(transaction) ? "Manage" : "View"}
                      </button>
                    </div>
                  ) : (
                    "—"
                  ),
                ];
              })}
              emptyTitle="No transactions found"
              emptyDetail="Completed sales and customer web orders will appear here."
              icon="sales"
            />
          </Card>
        )}
        {tab === "checkout" && (
          <Card className="checkout">
            <div className="checkout-heading">
              <div>
                <span className="eyebrow">POINT OF SALE</span>
                <h2>New Checkout Session</h2>
              </div>
              <Badge tone="blue">Electronics</Badge>
            </div>
            <form onSubmit={completeSale}>
              <label>
                Customer
                <select
                  value={customerId}
                  onChange={(event) => setCustomerId(event.target.value)}
                >
                  <option value="">Walk-in Customer</option>
                  {data.customers
                    .filter((customer) => customer.status === "active")
                    .map((customer) => (
                      <option value={customer.id} key={customer.id}>
                        {customer.first_name} {customer.last_name} ·{" "}
                        {customer.customer_code}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Product Lookup / Scan
                <div className="checkout-product-add">
                  <input
                    value={productSearch}
                    onChange={(event) => {
                      setProductSearch(event.target.value);
                      setSelectedProductId("");
                    }}
                    placeholder="Search product by name or SKU..."
                  />
                  <select
                    aria-label="Select product"
                    value={selectedProductId}
                    onChange={(event) =>
                      setSelectedProductId(event.target.value)
                    }
                  >
                    <option value="">Choose product</option>
                    {availableProducts.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.product_name} · {product.sku}
                      </option>
                    ))}
                  </select>
                  <Button type="button" onClick={addProduct}>
                    Add
                  </Button>
                </div>
              </label>
              <span className="eyebrow">
                ADDED LINE ITEMS ({cartDetails.length})
              </span>
              <div className="checkout-lines">
                {cartDetails.map((line) => (
                  <div
                    className="line-item"
                    key={`${line.productId}-${line.warehouseId}`}
                  >
                    <div>
                      <strong>{line.product!.product_name}</strong>
                      <small>
                        {formatPHP(line.product!.selling_price)} each ·{" "}
                        {line.product!.sku}
                      </small>
                      <small>
                        {data.warehouses.find(
                          (item) => item.id === line.warehouseId,
                        )?.warehouse_name ?? "Warehouse"}{" "}
                        · {stockFor(line.productId, line.warehouseId)} available
                      </small>
                    </div>
                    <div className="quantity-control">
                      <button
                        type="button"
                        onClick={() => changeQuantity(line, -1)}
                        aria-label="Decrease quantity"
                      >
                        −
                      </button>
                      <span>{line.quantity}</span>
                      <button
                        type="button"
                        onClick={() => changeQuantity(line, 1)}
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                    </div>
                    <strong>
                      {formatPHP(
                        Number(line.product!.selling_price) * line.quantity,
                      )}
                    </strong>
                    <button
                      type="button"
                      className="remove-line"
                      onClick={() =>
                        setCart((current) =>
                          current.filter((item) => item !== line),
                        )
                      }
                      aria-label="Remove item"
                    >
                      ×
                    </button>
                  </div>
                ))}
                {!cartDetails.length && (
                  <EmptyState
                    title="No products added"
                    detail="Search for an in-stock product and add it to this checkout."
                    icon="chip"
                  />
                )}
              </div>
              <div className="checkout-totals">
                <p>
                  <span>Subtotal</span>
                  <strong>{formatPHP(subtotal)}</strong>
                </p>
                <label>
                  <span>Discount (₱)</span>
                  <input
                    type="number"
                    min="0"
                    max={subtotal}
                    step="0.01"
                    value={discount}
                    onChange={(event) => setDiscount(event.target.value)}
                  />
                </label>
                <p className="grand-total">
                  <span>Total Bill</span>
                  <strong>{formatPHP(total)}</strong>
                </p>
                <small>
                  Tax is not separately calculated in the current project data
                  model. Total = subtotal − discount.
                </small>
              </div>
              <span className="eyebrow">PAYMENT METHOD</span>
              <div className="payment-methods">
                {methods.map((method) => (
                  <button
                    type="button"
                    className={paymentMethod === method ? "active" : ""}
                    onClick={() => setPaymentMethod(method)}
                    key={method}
                  >
                    {method}
                  </button>
                ))}
              </div>
              <label>
                Notes (optional)
                <input
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Optional transaction note"
                />
              </label>
              {error && (
                <p className="customer-form-error" role="alert">
                  {error}
                </p>
              )}
              {success && (
                <p className="form-success" role="status">
                  {success}
                </p>
              )}
              <Button
                type="submit"
                disabled={saving || cartDetails.length === 0}
              >
                {saving ? "Processing Sale..." : "Complete Sale"}
              </Button>
            </form>
          </Card>
        )}
      </div>
      <div className="info-note">
        <Icon name="shield" size={18} />
        <span>
          Checkout records a completed sale, captures unit cost at sale time,
          records one payment, deducts inventory and refreshes the warehouse in
          a single database transaction. Payment gateway processing is not
          enabled.
        </span>
      </div>
      {openOrderId && (
        <OrderDialog
          data={data}
          orderId={openOrderId}
          onClose={() => setOpenOrderId(null)}
          onChanged={onDataChanged}
        />
      )}
    </div>
  );
}

function Inventory({
  data,
  onDataChanged,
}: {
  data: LiveData;
  onDataChanged: () => void;
}) {
  const [search, setSearch] = useState("");
  const [warehouse, setWarehouse] = useState("all");
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState<InventoryRow | null>(null);
  const [adjustmentType, setAdjustmentType] = useState("stock_in");
  const [quantity, setQuantity] = useState("1");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [poOpen, setPoOpen] = useState(false);
  const [poForm, setPoForm] = useState({
    supplier_id: "",
    product_id: "",
    warehouse_id: data.warehouses[0]?.id ?? "",
    quantity: "1",
    unit_cost: "0",
    expected_date: "",
    notes: "",
  });
  const [poSaving, setPoSaving] = useState(false);
  const [poError, setPoError] = useState("");
  const [receivingId, setReceivingId] = useState<string | null>(null);
  const warehouses = Array.from(
    new Map(
      data.inventory.map((item) => [item.warehouse_id, item.warehouse_name]),
    ).entries(),
  );
  const filtered = data.inventory.filter((item) => {
    const matchesSearch = `${item.product_name} ${item.sku}`
      .toLowerCase()
      .includes(search.toLowerCase());
    const matchesWarehouse =
      warehouse === "all" || item.warehouse_id === warehouse;
    const matchesFilter =
      filter === "all" ||
      (filter === "low" &&
        item.current_stock > 0 &&
        item.current_stock <= item.threshold) ||
      (filter === "out" && item.current_stock === 0) ||
      (filter === "in" && item.current_stock > item.threshold);
    return matchesSearch && matchesWarehouse && matchesFilter;
  });
  const uniqueProducts = new Set(data.inventory.map((item) => item.product_id))
    .size;
  const inStock = data.inventory.filter(
    (item) => item.current_stock > item.threshold,
  ).length;
  const lowStock = data.inventory.filter(
    (item) => item.current_stock > 0 && item.current_stock <= item.threshold,
  ).length;
  const outOfStock = data.inventory.filter(
    (item) => item.current_stock === 0,
  ).length;
  const supplierMap = new Map(
    data.suppliers.map((item) => [item.id, item.supplier_name]),
  );
  const warehouseMap = new Map(
    data.warehouses.map((item) => [item.id, item.warehouse_name]),
  );
  const saveAdjustment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || !selected) return;
    const amount = Number(quantity);
    if (!Number.isInteger(amount) || amount <= 0) {
      setError("Enter a positive whole-number quantity.");
      return;
    }
    if (!reason.trim()) {
      setError("Please enter a reason for this adjustment.");
      return;
    }
    const delta = ["stock_out", "damage"].includes(adjustmentType)
      ? -amount
      : amount;
    setSaving(true);
    setError("");
    try {
      const { error: rpcError } = await getSupabaseClient().rpc(
        "adjust_electronics_inventory",
        {
          p_inventory_id: selected.inventory_id,
          p_adjustment_type: adjustmentType,
          p_quantity_delta: delta,
          p_reason: reason.trim(),
        },
      );
      if (rpcError)
        throw new Error(
          rpcError.message.includes("Could not find the function")
            ? "Inventory adjustment function not found. Run supabase/06_admin_workflows.sql first."
            : rpcError.message,
        );
      setSelected(null);
      setQuantity("1");
      setReason("");
      onDataChanged();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to update stock.",
      );
    } finally {
      setSaving(false);
    }
  };
  const createPurchaseOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase) return;
    const qty = Number(poForm.quantity);
    const cost = Number(poForm.unit_cost);
    if (!poForm.supplier_id || !poForm.product_id || !poForm.warehouse_id) {
      setPoError("Choose a supplier, product and receiving warehouse.");
      return;
    }
    if (
      !Number.isInteger(qty) ||
      qty <= 0 ||
      !Number.isFinite(cost) ||
      cost < 0
    ) {
      setPoError(
        "Enter a positive whole-number quantity and a valid unit cost.",
      );
      return;
    }
    setPoSaving(true);
    setPoError("");
    try {
      const { data: created, error: rpcError } = await getSupabaseClient().rpc(
        "create_electronics_purchase_order",
        {
          p_supplier_id: poForm.supplier_id,
          p_product_id: poForm.product_id,
          p_warehouse_id: poForm.warehouse_id,
          p_qty_ordered: qty,
          p_unit_cost: cost,
          p_expected_date: poForm.expected_date || null,
          p_notes: poForm.notes.trim() || null,
        },
      );
      if (rpcError)
        throw new Error(
          rpcError.message.includes("Could not find the function")
            ? "Purchase order functions are not installed. Run supabase/07_purchase_order_workflows.sql first."
            : rpcError.message,
        );
      setPoOpen(false);
      setPoForm({
        supplier_id: "",
        product_id: "",
        warehouse_id: data.warehouses[0]?.id ?? "",
        quantity: "1",
        unit_cost: "0",
        expected_date: "",
        notes: "",
      });
      window.alert(
        `Purchase order ${created?.po_number ?? "created"} saved. Receive it when the supplier delivery arrives.`,
      );
      onDataChanged();
    } catch (cause) {
      setPoError(
        cause instanceof Error
          ? cause.message
          : "Unable to create purchase order.",
      );
    } finally {
      setPoSaving(false);
    }
  };
  const receivePurchaseOrder = async (order: PurchaseOrder) => {
    if (!supabase) return;
    if (
      !window.confirm(
        `Receive all outstanding items from ${order.po_number} into ${warehouseMap.get(order.warehouse_id ?? "") ?? "the selected warehouse"}? Inventory will increase.`,
      )
    )
      return;
    setReceivingId(order.id);
    try {
      const { error: rpcError } = await getSupabaseClient().rpc(
        "receive_electronics_purchase_order",
        { p_purchase_order_id: order.id },
      );
      if (rpcError)
        throw new Error(
          rpcError.message.includes("Could not find the function")
            ? "Purchase receiving function not found. Run supabase/07_purchase_order_workflows.sql first."
            : rpcError.message,
        );
      onDataChanged();
    } catch (cause) {
      window.alert(
        cause instanceof Error
          ? cause.message
          : "Unable to receive purchase order.",
      );
    } finally {
      setReceivingId(null);
    }
  };
  return (
    <div>
      <PageHeader
        title="Inventory Management"
        description="Monitor stock levels, record stock movements and manage supplier deliveries."
        action={
          <div className="page-actions">
            <Button
              kind="secondary"
              onClick={() => setPoOpen(true)}
              disabled={
                !data.suppliers.some((item) => item.status === "active") ||
                !data.products.length
              }
            >
              <Icon name="plus" /> New Purchase Order
            </Button>
            <Button
              onClick={() => {
                setSelected(filtered[0] ?? data.inventory[0] ?? null);
                setError("");
              }}
              disabled={data.inventory.length === 0}
            >
              <Icon name="plus" /> Stock Adjustment
            </Button>
          </div>
        }
      />
      <div className="kpi-grid inventory-kpis">
        <MetricCard
          label="TOTAL PRODUCTS"
          value={formatNumber(uniqueProducts)}
          note="Distinct products tracked"
        />
        <MetricCard
          label="IN STOCK"
          value={formatNumber(inStock)}
          note="Above minimum safety stock"
        />
        <MetricCard
          label="LOW STOCK ALERTS"
          value={formatNumber(lowStock)}
          note="At or below reorder threshold"
        />
        <MetricCard
          label="OUT OF STOCK"
          value={formatNumber(outOfStock)}
          note="Zero available units"
        />
      </div>
      <div className="toolbar">
        <label className="filter-search">
          <Icon name="search" size={16} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search inventory by SKU, product..."
          />
        </label>
        <label className="select-filter">
          <b>Warehouse:</b>
          <select
            value={warehouse}
            onChange={(event) => setWarehouse(event.target.value)}
          >
            <option value="all">All warehouses</option>
            {warehouses.map(([id, name]) => (
              <option value={id} key={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="select-filter">
          <b>Stock:</b>
          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            <option value="all">All stock levels</option>
            <option value="in">In stock</option>
            <option value="low">Low stock</option>
            <option value="out">Out of stock</option>
          </select>
        </label>
      </div>
      <Card className="data-card">
        <DataTable
          headers={[
            "PRODUCT NAME",
            "SKU",
            "CATEGORY",
            "WAREHOUSE",
            "CURRENT STOCK",
            "MIN STOCK",
            "STATUS",
            "LAST UPDATED",
            "ACTION",
          ]}
          resetKey={`${search}|${warehouse}|${filter}`}
          rows={filtered.map((item) => {
            const product = data.products.find(
              (entry) => entry.id === item.product_id,
            );
            const category =
              data.categories.find((entry) => entry.id === product?.category_id)
                ?.category_name ?? "—";
            return [
              <strong>{item.product_name}</strong>,
              item.sku,
              category,
              item.warehouse_name,
              formatNumber(item.current_stock),
              formatNumber(item.threshold),
              <Badge
                tone={
                  item.current_stock === 0
                    ? "red"
                    : item.is_low_stock
                      ? "amber"
                      : "green"
                }
              >
                {item.current_stock === 0
                  ? "Out of Stock"
                  : item.is_low_stock
                    ? "Low Stock"
                    : "In Stock"}
              </Badge>,
              formatDate(item.last_updated_at),
              <button
                type="button"
                className="text-action"
                onClick={() => {
                  setSelected(item);
                  setError("");
                }}
              >
                Adjust Stock
              </button>,
            ];
          })}
          emptyTitle="No inventory records found"
          emptyDetail="There are no inventory records matching this filter."
          icon="inventory"
        />
      </Card>
      <Card className="data-card purchase-orders-card">
        <div className="section-heading">
          <div>
            <h2>Purchase Orders & Receiving</h2>
            <p>
              Track supplier orders and receive deliveries into an Electronics
              warehouse.
            </p>
          </div>
          <Badge tone="green">{data.purchaseOrders.length} orders</Badge>
        </div>
        <DataTable
          headers={[
            "PO NUMBER",
            "SUPPLIER",
            "WAREHOUSE",
            "ORDER DATE",
            "EXPECTED DATE",
            "TOTAL",
            "STATUS",
            "ACTION",
          ]}
          rows={data.purchaseOrders.map((order) => [
            <strong>{order.po_number}</strong>,
            supplierMap.get(order.supplier_id) ?? "Supplier",
            warehouseMap.get(order.warehouse_id ?? "") ?? "—",
            formatDate(order.po_date),
            formatDate(order.expected_date),
            formatPHP(order.total_amount),
            <Badge tone={statusTone(order.status)}>{order.status}</Badge>,
            order.status === "ordered" ||
            order.status === "partially_received" ? (
              <button
                type="button"
                className="text-action"
                disabled={receivingId === order.id}
                onClick={() => void receivePurchaseOrder(order)}
              >
                {receivingId === order.id ? "Receiving..." : "Receive Order"}
              </button>
            ) : (
              <span>—</span>
            ),
          ])}
          emptyTitle="No purchase orders yet"
          emptyDetail="Create a purchase order when Electronics needs to replenish stock."
          icon="inventory"
        />
      </Card>
      {selected && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving)
              setSelected(null);
          }}
        >
          <section
            className="modal customer-dialog adjustment-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="adjust-stock-title"
          >
            <div className="customer-modal-head">
              <div>
                <h2 id="adjust-stock-title">Stock Adjustment</h2>
                <p>
                  {selected.product_name} · {selected.sku} ·{" "}
                  {selected.warehouse_name}
                </p>
              </div>
              <button
                className="customer-close"
                type="button"
                onClick={() => setSelected(null)}
              >
                ×
              </button>
            </div>
            <div className="adjustment-current">
              <span>Current stock</span>
              <strong>{formatNumber(selected.current_stock)} units</strong>
              <small>Minimum safety stock: {selected.threshold}</small>
            </div>
            <form onSubmit={saveAdjustment}>
              <div className="customer-form-grid">
                <label>
                  Adjustment Type
                  <select
                    value={adjustmentType}
                    onChange={(event) => setAdjustmentType(event.target.value)}
                  >
                    <option value="stock_in">Stock In</option>
                    <option value="stock_out">Stock Out</option>
                    <option value="damage">Damaged Items</option>
                    <option value="return">Customer Return</option>
                    <option value="correction">
                      Correction (increase only)
                    </option>
                  </select>
                </label>
                <label>
                  Quantity
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={quantity}
                    onChange={(event) => setQuantity(event.target.value)}
                    required
                  />
                </label>
                <label className="customer-field-wide">
                  Reason
                  <input
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    placeholder="e.g. Received delivery or discovered damaged items"
                    required
                  />
                </label>
              </div>
              {error && (
                <p className="customer-form-error" role="alert">
                  {error}
                </p>
              )}
              <div className="customer-modal-actions">
                <span>Changes are recorded in inventory history.</span>
                <Button
                  kind="secondary"
                  onClick={() => setSelected(null)}
                  disabled={saving}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save Adjustment"}
                </Button>
              </div>
            </form>
          </section>
        </div>
      )}
      {poOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !poSaving)
              setPoOpen(false);
          }}
        >
          <section
            className="modal customer-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="po-form-title"
          >
            <form onSubmit={createPurchaseOrder}>
              <div className="customer-modal-head">
                <div>
                  <h2 id="po-form-title">Create Purchase Order</h2>
                  <p>Order electronics inventory from an approved supplier.</p>
                </div>
                <button
                  className="customer-close"
                  type="button"
                  onClick={() => setPoOpen(false)}
                >
                  ×
                </button>
              </div>
              <div className="customer-form-grid">
                <label>
                  Supplier
                  <select
                    value={poForm.supplier_id}
                    onChange={(event) =>
                      setPoForm({ ...poForm, supplier_id: event.target.value })
                    }
                    required
                  >
                    <option value="">Select supplier</option>
                    {data.suppliers
                      .filter((item) => item.status === "active")
                      .map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.supplier_name}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Product
                  <select
                    value={poForm.product_id}
                    onChange={(event) =>
                      setPoForm({ ...poForm, product_id: event.target.value })
                    }
                    required
                  >
                    <option value="">Select product</option>
                    {data.products.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.product_name} · {item.sku}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Receiving Warehouse
                  <select
                    value={poForm.warehouse_id}
                    onChange={(event) =>
                      setPoForm({ ...poForm, warehouse_id: event.target.value })
                    }
                    required
                  >
                    <option value="">Select warehouse</option>
                    {data.warehouses.map((item) => (
                      <option value={item.id} key={item.id}>
                        {item.warehouse_name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Quantity
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={poForm.quantity}
                    onChange={(event) =>
                      setPoForm({ ...poForm, quantity: event.target.value })
                    }
                    required
                  />
                </label>
                <label>
                  Unit Cost (₱)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={poForm.unit_cost}
                    onChange={(event) =>
                      setPoForm({ ...poForm, unit_cost: event.target.value })
                    }
                    required
                  />
                </label>
                <label>
                  Expected Delivery Date
                  <input
                    type="date"
                    value={poForm.expected_date}
                    onChange={(event) =>
                      setPoForm({
                        ...poForm,
                        expected_date: event.target.value,
                      })
                    }
                  />
                </label>
                <label className="customer-field-wide">
                  Notes
                  <input
                    value={poForm.notes}
                    onChange={(event) =>
                      setPoForm({ ...poForm, notes: event.target.value })
                    }
                    placeholder="Optional supplier or delivery notes"
                  />
                </label>
              </div>
              {poError && (
                <p className="customer-form-error" role="alert">
                  {poError}
                </p>
              )}
              <div className="customer-modal-actions">
                <span>
                  Order receiving will update inventory automatically.
                </span>
                <Button
                  kind="secondary"
                  onClick={() => setPoOpen(false)}
                  disabled={poSaving}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={poSaving}>
                  {poSaving ? "Creating..." : "Create Purchase Order"}
                </Button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

function Reports({ data }: { data: LiveData }) {
  const [range, setRange] = useState("30");
  const [reportType, setReportType] = useState("sales");
  const [tab, setTab] = useState<"reports" | "olap">("reports");
  const chartRows =
    range === "all"
      ? data.monthlyTrend
      : data.monthlyTrend.slice(
          -Math.max(1, Number(range) === 30 ? 1 : Number(range) === 90 ? 3 : 6),
        );
  const refunded = data.transactions.filter(
    (transaction) => transaction.status === "refunded",
  ).length;
  const returnRate = data.transactions.length
    ? (refunded / data.transactions.length) * 100
    : 0;
  const categoryTotals = data.categoryProfit.reduce<Record<string, number>>(
    (map, row) => {
      const key = row.category_name || "Uncategorized";
      map[key] = (map[key] ?? 0) + Number(row.revenue);
      return map;
    },
    {},
  );
  const categories = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);
  const categoryTotal = categories.reduce((sum, [, amount]) => sum + amount, 0);
  const donutStops = categories.length
    ? categories.reduce<{ css: string; angle: number }>(
        (state, [, amount], index) => {
          const next =
            state.angle + (categoryTotal ? (amount / categoryTotal) * 360 : 0);
          return {
            css: `${state.css}${index ? ", " : ""}var(--report-color-${index % 6}) ${state.angle}deg ${next}deg`,
            angle: next,
          };
        },
        { css: "", angle: 0 },
      ).css
    : "#e9edf5 0deg 360deg";
  const exportCsv = () => {
    const lines = [
      ["Product", "SKU", "Category", "Units Sold", "Revenue", "Gross Profit"],
      ...data.topProducts.map((item) => [
        item.product_name,
        item.sku,
        item.category_name ?? "",
        String(item.units_sold),
        String(item.revenue),
        String(item.gross_profit),
      ]),
    ];
    const csv = lines
      .map((line) =>
        line.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","),
      )
      .join("\n");
    const link = document.createElement("a");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    link.href = url;
    link.download = `electronics-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div>
      <PageHeader
        title="Reports & Analytics"
        description="Business performance reports based on Electronics data warehouse facts."
        action={
          tab === "reports" && (
            <div className="report-actions">
              <Button kind="secondary" onClick={() => window.print()}>
                Print Report
              </Button>
              <Button onClick={exportCsv}>Export CSV</Button>
            </div>
          )
        }
      />
      <div className="view-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "reports"}
          className={tab === "reports" ? "active" : ""}
          onClick={() => setTab("reports")}
        >
          Reports
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "olap"}
          className={tab === "olap" ? "active" : ""}
          onClick={() => setTab("olap")}
        >
          OLAP
        </button>
      </div>
      {tab === "olap" && <OlapCube />}
      {tab === "reports" && (
        <>
          <div className="toolbar report-filters">
            <label className="select-filter">
              <b>Date Range:</b>
              <select
                value={range}
                onChange={(event) => setRange(event.target.value)}
              >
                <option value="30">Last Month</option>
                <option value="90">Last 90 Days</option>
                <option value="180">Last 6 Months</option>
                <option value="all">All Available Months</option>
              </select>
            </label>
            <label className="select-filter">
              <b>Organization:</b>
              <select value="electronics" disabled>
                <option value="electronics">Electronics</option>
              </select>
            </label>
            <label className="select-filter">
              <b>Report Type:</b>
              <select
                value={reportType}
                onChange={(event) => setReportType(event.target.value)}
              >
                <option value="sales">Sales & Revenue Overview</option>
                <option value="inventory">Inventory Overview</option>
                <option value="purchases">Purchasing Overview</option>
              </select>
            </label>
          </div>
          <div className="kpi-grid report-kpis">
            <MetricCard
              label="TOTAL REVENUE"
              value={formatPHP(data.dashboard.total_revenue)}
              note="Completed and paid sales · all available history"
            />
            <MetricCard
              label="AVERAGE ORDER"
              value={formatPHP(data.dashboard.average_order_value)}
              note={`${formatNumber(data.dashboard.completed_orders)} completed orders`}
            />
            <MetricCard
              label="TOTAL ORDERS"
              value={formatNumber(data.dashboard.completed_orders)}
              note={`${formatNumber(data.transactions.length)} transaction records`}
            />
            <MetricCard
              label="RETURN RATE"
              value={`${returnRate.toFixed(1)}%`}
              note={`${refunded} refunded of ${data.transactions.length} transactions`}
            />
          </div>
          {reportType === "sales" && (
            <div className="report-grid report-grid-expanded">
              <SalesTrendChart rows={chartRows} />
              <Card className="top-products">
                <div className="section-heading">
                  <div>
                    <h2>Top Selling Products</h2>
                    <p>Ranked by units sold and revenue.</p>
                  </div>
                  <Badge tone="green">Live</Badge>
                </div>
                {data.topProducts.slice(0, 6).map((product, index) => (
                  <div className="ranking" key={product.product_id}>
                    <div>
                      <strong>
                        {index + 1}. {product.product_name}
                      </strong>
                      <span>{formatPHP(product.revenue)}</span>
                    </div>
                    <i>
                      <b
                        style={{
                          width: `${Math.max(4, (Number(product.units_sold) / Math.max(1, ...data.topProducts.map((item) => Number(item.units_sold)))) * 100)}%`,
                        }}
                      />
                    </i>
                    <small>
                      {formatNumber(product.units_sold)} units sold ·{" "}
                      {product.category_name ?? "Uncategorized"}
                    </small>
                  </div>
                ))}
                {!data.topProducts.length && (
                  <EmptyState
                    title="No products ranked"
                    detail="Complete paid sales to calculate product rankings."
                    icon="reports"
                  />
                )}
              </Card>
              <Card className="category-report">
                <div className="section-heading">
                  <div>
                    <h2>Sales by Category</h2>
                    <p>Revenue mix by product category.</p>
                  </div>
                  <Badge tone="green">Live</Badge>
                </div>
                <div
                  className="donut"
                  style={{ background: `conic-gradient(${donutStops})` }}
                >
                  <strong>
                    {formatPHP(categoryTotal)}
                    <small>Revenue</small>
                  </strong>
                </div>
                {categories.map(([name, amount], index) => (
                  <p className="category-legend" key={name}>
                    <span>
                      <i
                        style={{
                          background: `var(--report-color-${index % 6})`,
                        }}
                      />
                      {name} (
                      {categoryTotal
                        ? ((amount / categoryTotal) * 100).toFixed(1)
                        : "0.0"}
                      %)
                    </span>
                    <strong>{formatPHP(amount)}</strong>
                  </p>
                ))}
                {!categories.length && (
                  <EmptyState
                    title="No category revenue yet"
                    detail="Category shares will appear when product sales are recorded."
                    icon="reports"
                  />
                )}
              </Card>
            </div>
          )}
          {reportType === "inventory" && (
            <Card>
              <div className="section-heading">
                <div>
                  <h2>Inventory Stock Position</h2>
                  <p>Current on-hand stock by product and warehouse.</p>
                </div>
                <Badge tone="green">Live</Badge>
              </div>
              <DataTable
                headers={[
                  "PRODUCT",
                  "SKU",
                  "WAREHOUSE",
                  "CURRENT STOCK",
                  "THRESHOLD",
                  "STOCK VALUE",
                  "STATUS",
                ]}
                rows={data.inventory.map((item) => [
                  item.product_name,
                  item.sku,
                  item.warehouse_name,
                  formatNumber(item.current_stock),
                  formatNumber(item.threshold),
                  formatPHP(item.stock_value),
                  <Badge tone={item.is_low_stock ? "amber" : "green"}>
                    {item.is_low_stock ? "Low Stock" : "In Stock"}
                  </Badge>,
                ])}
                emptyTitle="No inventory snapshots"
                emptyDetail="Inventory records will appear after products have stock."
                icon="inventory"
              />
            </Card>
          )}
          {reportType === "purchases" && (
            <Card>
              <div className="section-heading">
                <div>
                  <h2>Purchase Summary by Supplier</h2>
                  <p>Purchase order quantities and costs.</p>
                </div>
                <Badge tone="green">Live</Badge>
              </div>
              <DataTable
                headers={[
                  "SUPPLIER",
                  "PURCHASE ORDERS",
                  "UNITS ORDERED",
                  "UNITS RECEIVED",
                  "PURCHASE AMOUNT",
                ]}
                rows={data.purchases.map((purchase) => [
                  purchase.supplier_name,
                  formatNumber(purchase.purchase_order_count),
                  formatNumber(purchase.units_ordered),
                  formatNumber(purchase.units_received),
                  formatPHP(purchase.purchase_amount),
                ])}
                emptyTitle="No purchase records yet"
                emptyDetail="Supplier purchase totals appear when purchase orders are recorded."
                icon="reports"
              />
            </Card>
          )}
          <p className="settings-help">
            Revenue and profit are calculated from the Electronics data
            warehouse. Inventory is a point-in-time snapshot and should not be
            summed across dates.
          </p>
        </>
      )}
    </div>
  );
}

type StaffFormState = {
  employee_code: string;
  full_name: string;
  email: string;
  phone: string;
  role: string;
  status: "active" | "inactive" | "on_leave";
};
function Users({
  data,
  onDataChanged,
}: {
  data: LiveData;
  onDataChanged: () => void;
}) {
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("all");
  const [form, setForm] = useState<StaffFormState | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const roles = Array.from(
    new Set(data.staff.map((person) => person.role)),
  ).sort();
  const filtered = data.staff.filter(
    (person) =>
      `${person.full_name} ${person.email ?? ""} ${person.employee_code}`
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (role === "all" || person.role === role),
  );
  const nextCode = `EMP-${String(data.staff.length + 1).padStart(3, "0")}`;
  const openAdd = () => {
    setEditingId(null);
    setError("");
    setForm({
      employee_code: nextCode,
      full_name: "",
      email: "",
      phone: "",
      role: "Staff",
      status: "active",
    });
  };
  const openEdit = (person: Staff) => {
    setEditingId(person.id);
    setError("");
    setForm({
      employee_code: person.employee_code,
      full_name: person.full_name,
      email: person.email ?? "",
      phone: person.phone ?? "",
      role: person.role,
      status: person.status as StaffFormState["status"],
    });
  };
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || !form) return;
    setSaving(true);
    setError("");
    const payload = {
      organization_id: ELECTRONICS_ORGANIZATION_ID,
      employee_code: form.employee_code.trim().toUpperCase(),
      full_name: form.full_name.trim(),
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      role: form.role.trim() || "Staff",
      status: form.status,
      updated_at: new Date().toISOString(),
    };
    try {
      if (editingId) {
        const result = await getSupabaseClient()
          .from("staff")
          .update(payload)
          .eq("id", editingId)
          .eq("organization_id", ELECTRONICS_ORGANIZATION_ID);
        if (result.error) throw new Error(result.error.message);
      } else {
        const { data: created, error: createError } =
          await getSupabaseClient().rpc("create_electronics_staff_profile", {
            p_employee_code: payload.employee_code,
            p_full_name: payload.full_name,
            p_email: payload.email,
            p_phone: payload.phone,
            p_role: payload.role,
            p_status: payload.status,
          });
        if (createError)
          throw new Error(
            createError.message.includes("Could not find the function")
              ? "Staff account setup function not found. Run supabase/06_admin_workflows.sql first."
              : createError.message,
          );
        if (!created?.staff_id)
          throw new Error("The staff profile was not returned by Supabase.");
      }
      setForm(null);
      onDataChanged();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to save staff record.",
      );
    } finally {
      setSaving(false);
    }
  };
  return (
    <div>
      <PageHeader
        title="User Management"
        description="Manage staff profiles and account assignments for the Electronics organization."
        action={
          <Button onClick={openAdd}>
            <Icon name="plus" /> Add User
          </Button>
        }
      />
      <div className="toolbar">
        <label className="filter-search">
          <Icon name="search" size={16} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search users by name, email..."
          />
        </label>
        <label className="select-filter">
          <b>Role:</b>
          <select
            value={role}
            onChange={(event) => setRole(event.target.value)}
          >
            <option value="all">All Roles</option>
            {roles.map((item) => (
              <option value={item} key={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <span className="scope-inline">
          <Icon name="lock" size={14} /> Electronics
        </span>
      </div>
      <Card className="data-card">
        <DataTable
          headers={[
            "FULL NAME",
            "EMAIL ADDRESS",
            "ROLE",
            "ORGANIZATION",
            "LAST LOGIN",
            "STATUS",
            "ACTIONS",
          ]}
          resetKey={`${search}|${role}`}
          rows={filtered.map((person) => [
            <strong>{person.full_name}</strong>,
            person.email ?? "—",
            person.role,
            "Electronics",
            formatDate(person.last_login_at),
            <Badge
              tone={statusTone(
                person.account_status === "active"
                  ? person.status
                  : (person.account_status ?? person.status),
              )}
            >
              {person.account_status === "active"
                ? person.status
                : person.account_status === "pending_setup"
                  ? "Login not linked"
                  : person.account_status === "disabled"
                    ? "Login disabled"
                    : person.status}
            </Badge>,
            <button
              type="button"
              className="text-action"
              onClick={() => openEdit(person)}
            >
              Edit
            </button>,
          ])}
          emptyTitle="No users found"
          emptyDetail="No staff profiles match this search or role filter."
          icon="users"
        />
      </Card>
      <p className="settings-help">
        Add User creates a staff profile and a pending account-link record.
        Create the Auth identity separately in Supabase Dashboard, then link its
        UUID to the username shown by the pending account. Passwords and
        service-role keys are never handled by this browser form.
      </p>
      {form && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) setForm(null);
          }}
        >
          <section
            className="modal customer-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="staff-form-title"
          >
            <form onSubmit={save}>
              <div className="customer-modal-head">
                <div>
                  <h2 id="staff-form-title">
                    {editingId ? "Edit User" : "Add User"}
                  </h2>
                  <p>
                    Create a staff profile and pending login assignment for
                    Electronics. Login credentials are managed separately in
                    Supabase Auth.
                  </p>
                </div>
                <button
                  className="customer-close"
                  type="button"
                  onClick={() => setForm(null)}
                >
                  ×
                </button>
              </div>
              <div className="customer-form-grid">
                <label>
                  Employee Code
                  <input
                    value={form.employee_code}
                    onChange={(event) =>
                      setForm({ ...form, employee_code: event.target.value })
                    }
                    required
                  />
                </label>
                <label>
                  Role
                  <select
                    value={form.role}
                    onChange={(event) =>
                      setForm({ ...form, role: event.target.value })
                    }
                  >
                    <option>Admin</option>
                    <option>Manager</option>
                    <option>Sales Staff</option>
                    <option>Inventory Staff</option>
                    <option>Staff</option>
                    <option>Viewer</option>
                  </select>
                </label>
                <label>
                  Full Name
                  <input
                    value={form.full_name}
                    onChange={(event) =>
                      setForm({ ...form, full_name: event.target.value })
                    }
                    required
                  />
                </label>
                <label>
                  Email Address
                  <input
                    type="email"
                    value={form.email}
                    onChange={(event) =>
                      setForm({ ...form, email: event.target.value })
                    }
                  />
                </label>
                <label>
                  Phone Number
                  <input
                    value={form.phone}
                    onChange={(event) =>
                      setForm({ ...form, phone: event.target.value })
                    }
                  />
                </label>
                <label>
                  Status
                  <select
                    value={form.status}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        status: event.target.value as StaffFormState["status"],
                      })
                    }
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="on_leave">On Leave</option>
                  </select>
                </label>
              </div>
              {error && (
                <p className="customer-form-error" role="alert">
                  {error}
                </p>
              )}
              <div className="customer-modal-actions">
                <span>Organization is fixed to Electronics.</span>
                <Button
                  kind="secondary"
                  onClick={() => setForm(null)}
                  disabled={saving}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Save Changes"
                      : "Add User"}
                </Button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

type UserPreferences = {
  darkMode: boolean;
  language: string;
  timezone: string;
  currency: string;
  dateFormat: string;
  numberFormat: string;
  notifications: boolean[];
};
const defaultPreferences: UserPreferences = {
  darkMode: false,
  language: "English",
  timezone: "Asia/Manila",
  currency: "PHP",
  dateFormat: "DD/MM/YYYY",
  numberFormat: "1,000.00",
  notifications: [true, true, true, true, true],
};
function Settings({
  email,
  data,
  onDataChanged,
  onLogout,
  darkMode,
  onDarkModeChange,
}: {
  email: string;
  data: LiveData;
  onDataChanged: () => void;
  onLogout: () => void;
  darkMode: boolean;
  onDarkModeChange: (enabled: boolean) => void;
}) {
  const currentStaff =
    data.staff.find((person) => person.id === data.currentStaffId) ??
    data.staff.find(
      (person) => person.email?.toLowerCase() === email.toLowerCase(),
    ) ??
    null;
  const preferenceKey = `pretail-electronics-preferences:${email.toLowerCase()}`;
  const [preferences, setPreferences] = useState<UserPreferences>(() => {
    try {
      const saved = localStorage.getItem(preferenceKey);
      return saved
        ? ({ ...defaultPreferences, ...JSON.parse(saved) } as UserPreferences)
        : defaultPreferences;
    } catch {
      return defaultPreferences;
    }
  });
  const [profile, setProfile] = useState({
    full_name: currentStaff?.full_name ?? "Paulo Manalang",
    email: currentStaff?.email ?? email,
    phone: currentStaff?.phone ?? "",
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [passwords, setPasswords] = useState({
    current: "",
    next: "",
    confirm: "",
  });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    setProfile({
      full_name: currentStaff?.full_name ?? "Paulo Manalang",
      email: currentStaff?.email ?? email,
      phone: currentStaff?.phone ?? "",
    });
  }, [
    currentStaff?.id,
    currentStaff?.full_name,
    currentStaff?.email,
    currentStaff?.phone,
    email,
  ]);
  const toggleNotification = (index: number) =>
    setPreferences((current) => ({
      ...current,
      notifications: current.notifications.map((value, i) =>
        i === index ? !value : value,
      ),
    }));
  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || !currentStaff) {
      setError("No linked staff profile was found for this login.");
      return;
    }
    setProfileSaving(true);
    setError("");
    setMessage("");
    const { error: updateError } = await getSupabaseClient()
      .from("staff")
      .update({
        full_name: profile.full_name.trim(),
        email: profile.email.trim() || null,
        phone: profile.phone.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", currentStaff.id)
      .eq("organization_id", ELECTRONICS_ORGANIZATION_ID);
    if (updateError) setError(updateError.message);
    else {
      setMessage(
        "Profile information saved. Supabase Auth login email is managed separately.",
      );
      onDataChanged();
    }
    setProfileSaving(false);
  };
  const updatePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase) return;
    if (
      !passwords.current ||
      passwords.next.length < 8 ||
      passwords.next !== passwords.confirm
    ) {
      setError(
        "Enter your current password, a new password of at least 8 characters, and matching confirmation.",
      );
      return;
    }
    setPasswordSaving(true);
    setError("");
    setMessage("");
    const { error: verifyError } =
      await getSupabaseClient().auth.signInWithPassword({
        email,
        password: passwords.current,
      });
    if (verifyError) {
      setError(`Current password verification failed: ${verifyError.message}`);
      setPasswordSaving(false);
      return;
    }
    const { error: updateError } = await getSupabaseClient().auth.updateUser({
      password: passwords.next,
    });
    if (updateError) setError(updateError.message);
    else {
      setPasswords({ current: "", next: "", confirm: "" });
      setMessage("Password updated successfully.");
    }
    setPasswordSaving(false);
  };
  const savePreferences = () => {
    localStorage.setItem(
      preferenceKey,
      JSON.stringify({ ...preferences, darkMode }),
    );
    setMessage("Appearance and regional preferences saved on this device.");
    setError("");
  };
  const resetPreferences = () => {
    setPreferences(defaultPreferences);
    onDarkModeChange(false);
    localStorage.removeItem(preferenceKey);
    setMessage("Preferences restored to defaults.");
  };
  const toggleDarkMode = () => {
    const next = !darkMode;
    onDarkModeChange(next);
    setPreferences((current) => ({ ...current, darkMode: next }));
    // Persist immediately so navigation and browser refresh keep the selected theme.
    localStorage.setItem(
      preferenceKey,
      JSON.stringify({ ...preferences, darkMode: next }),
    );
  };
  return (
    <div className={`settings-page ${darkMode ? "dark-preview" : ""}`}>
      <PageHeader
        title="Profile & Settings"
        description="Manage your profile, password, appearance, notifications and regional preferences."
      />
      <div className="settings-columns">
        <div>
          <Card>
            <h2>Profile Information</h2>
            <form className="profile-form" onSubmit={saveProfile}>
              <div className="profile-photo">
                <img
                  src="/assets/531035894b0ec6d0c1e76bdc52e89586d9b98656.jpg"
                  alt="Paulo Manalang"
                />
                <div>
                  <strong>{profile.full_name}</strong>
                  <small>Electronics Administrator</small>
                </div>
              </div>
              <label>
                Full Name
                <input
                  value={profile.full_name}
                  onChange={(event) =>
                    setProfile({ ...profile, full_name: event.target.value })
                  }
                  required
                />
              </label>
              <label>
                Email Address
                <input
                  type="email"
                  value={profile.email}
                  onChange={(event) =>
                    setProfile({ ...profile, email: event.target.value })
                  }
                />
              </label>
              <label>
                Phone
                <input
                  value={profile.phone}
                  onChange={(event) =>
                    setProfile({ ...profile, phone: event.target.value })
                  }
                />
              </label>
              <label>
                Role
                <input
                  value={currentStaff?.role ?? "Electronics Admin"}
                  readOnly
                />
              </label>
              <label>
                Organization
                <input value="P Retail Company — Electronics" readOnly />
              </label>
              <Button type="submit" disabled={profileSaving}>
                {profileSaving ? "Saving..." : "Save Profile"}
              </Button>
            </form>
          </Card>
          <Card>
            <h2>Password Settings</h2>
            <form className="profile-form" onSubmit={updatePassword}>
              <label>
                Current Password
                <input
                  type="password"
                  autoComplete="current-password"
                  value={passwords.current}
                  onChange={(event) =>
                    setPasswords({ ...passwords, current: event.target.value })
                  }
                  required
                />
              </label>
              <label>
                New Password
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  value={passwords.next}
                  onChange={(event) =>
                    setPasswords({ ...passwords, next: event.target.value })
                  }
                  required
                />
              </label>
              <label>
                Confirm Password
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  value={passwords.confirm}
                  onChange={(event) =>
                    setPasswords({ ...passwords, confirm: event.target.value })
                  }
                  required
                />
              </label>
              <Button type="submit" disabled={passwordSaving}>
                {passwordSaving ? "Updating..." : "Update Password"}
              </Button>
            </form>
          </Card>
        </div>
        <div>
          <Card>
            <h2>Appearance & Language</h2>
            <div className="setting-row">
              <div>
                <strong>Dark Mode Theme</strong>
                <span>Switch between light and dark appearance.</span>
              </div>
              <button
                type="button"
                className={`switch ${darkMode ? "on" : ""}`}
                aria-pressed={darkMode}
                onClick={toggleDarkMode}
              >
                <i />
              </button>
            </div>
            <div className="form-row">
              <label>
                Language
                <select
                  value={preferences.language}
                  onChange={(event) =>
                    setPreferences({
                      ...preferences,
                      language: event.target.value,
                    })
                  }
                >
                  <option>English</option>
                </select>
              </label>
              <label>
                Timezone
                <select
                  value={preferences.timezone}
                  onChange={(event) =>
                    setPreferences({
                      ...preferences,
                      timezone: event.target.value,
                    })
                  }
                >
                  <option value="Asia/Manila">Asia/Manila (UTC+08:00)</option>
                </select>
              </label>
            </div>
          </Card>
          <Card>
            <h2>Notification Preferences</h2>
            {[
              "Email Notifications",
              "Low Stock Alerts",
              "New Order Alerts",
              "System Updates",
              "Daily Report Summary",
            ].map((name, index) => (
              <div className="setting-row" key={name}>
                <div>
                  <strong>{name}</strong>
                  <span>
                    {index === 1
                      ? "Notify when product stock reaches its safety threshold."
                      : "Receive relevant account and business updates."}
                  </span>
                </div>
                <button
                  type="button"
                  className={`switch ${preferences.notifications[index] ? "on" : ""}`}
                  aria-pressed={preferences.notifications[index]}
                  onClick={() => toggleNotification(index)}
                >
                  <i />
                </button>
              </div>
            ))}
          </Card>
          <Card>
            <h2>Currency & Regional Settings</h2>
            <div className="form-row three">
              <label>
                Currency
                <select
                  value={preferences.currency}
                  onChange={(event) =>
                    setPreferences({
                      ...preferences,
                      currency: event.target.value,
                    })
                  }
                >
                  <option value="PHP">PHP — Philippine Peso (₱)</option>
                </select>
              </label>
              <label>
                Date Format
                <select
                  value={preferences.dateFormat}
                  onChange={(event) =>
                    setPreferences({
                      ...preferences,
                      dateFormat: event.target.value,
                    })
                  }
                >
                  <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                  <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                </select>
              </label>
              <label>
                Number Format
                <select
                  value={preferences.numberFormat}
                  onChange={(event) =>
                    setPreferences({
                      ...preferences,
                      numberFormat: event.target.value,
                    })
                  }
                >
                  <option value="1,000.00">1,000.00</option>
                </select>
              </label>
            </div>
          </Card>
        </div>
      </div>
      {(error || message) && (
        <p
          className={error ? "customer-form-error" : "form-success"}
          role={error ? "alert" : "status"}
        >
          {error || message}
        </p>
      )}
      <div className="save-bar">
        <span>
          {message ||
            "Preferences are stored on this device. Profile and password changes are saved to Supabase."}
        </span>
        <Button kind="secondary" onClick={resetPreferences}>
          Reset to Defaults
        </Button>
        <Button onClick={savePreferences}>Save Changes</Button>
      </div>
      <div className="settings-signout">
        <Button kind="danger" onClick={onLogout}>
          <Icon name="logout" /> Sign Out
        </Button>
      </div>
    </div>
  );
}

function AccessError({
  message,
  onRetry,
  onLogout,
  loading,
}: {
  message: string;
  onRetry: () => void;
  onLogout: () => void;
  loading: boolean;
}) {
  return (
    <main className="login-page">
      <section className="login-card">
        <div className="login-logo">P</div>
        <h1>Electronics Admin</h1>
        <p className="login-subtitle">
          Unable to load the Electronics workspace
        </p>
        <div className="form-feedback" role="alert">
          {message}
        </div>
        <p className="demo-hint">
          The database policies require a signed-in Supabase Auth user linked to
          Paulo's active user_accounts record.
        </p>
        <Button onClick={onRetry} disabled={loading}>
          {loading ? "Retrying..." : "Retry Connection"}
        </Button>
        <Button kind="secondary" onClick={onLogout}>
          Sign Out
        </Button>
      </section>
    </main>
  );
}

function LoadingScreen() {
  return (
    <main className="login-page">
      <section className="login-card">
        <div className="login-logo">P</div>
        <h1>P Retail</h1>
        <p className="login-subtitle">Loading Electronics workspace...</p>
      </section>
    </main>
  );
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [darkMode, setDarkMode] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [liveData, setLiveData] = useState<LiveData | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState("");
  const [refreshToken, setRefreshToken] = useState(0);
  const [connection, setConnection] =
    useState<ConnectionState>("not-configured");
  const [view, setView] = useState<View>("dashboard");
  const [mobileNav, setMobileNav] = useState(false);
  const [productFormActive, setProductFormActive] = useState(false);

  // Theme state belongs to the app shell, not the Settings page, because
  // Settings unmounts whenever the user navigates to another sidebar section.
  useEffect(() => {
    const email = session?.user.email?.toLowerCase();
    if (!email) {
      setDarkMode(false);
      return;
    }
    try {
      const saved = localStorage.getItem(
        `pretail-electronics-preferences:${email}`,
      );
      const preferences = saved
        ? (JSON.parse(saved) as Partial<UserPreferences>)
        : null;
      setDarkMode(Boolean(preferences?.darkMode));
    } catch {
      setDarkMode(false);
    }
  }, [session?.user.email]);

  useEffect(() => {
    document.body.classList.toggle("dark-mode", darkMode);
  }, [darkMode]);

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }
    let active = true;
    getSupabaseClient()
      .auth.getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setLoginError(error.message);
        setSession(data.session);
        setAuthReady(true);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setLoginError(
          error instanceof Error
            ? error.message
            : "Unable to check Supabase session.",
        );
        setAuthReady(true);
      });
    const {
      data: { subscription },
    } = getSupabaseClient().auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (!nextSession) setLiveData(null);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const loadData = useCallback(async () => {
    if (!supabase || !session) return;
    setDataLoading(true);
    setDataError("");
    try {
      const result = await fetchLiveData(session.user.id);
      setLiveData(result);
      setConnection("connected");
    } catch (error) {
      setLiveData(null);
      setConnection("error");
      setDataError(
        error instanceof Error
          ? error.message
          : "Failed to load live Electronics data.",
      );
    } finally {
      setDataLoading(false);
    }
  }, [session]);

  useEffect(() => {
    if (session) void loadData();
    else {
      setLiveData(null);
      setDataError("");
    }
  }, [session, refreshToken, loadData]);

  const handleLogin = async (email: string, password: string) => {
    if (!supabase) {
      setLoginError(
        "Supabase is not configured. Check your .env.local values and restart Vite.",
      );
      return;
    }
    setLoginLoading(true);
    setLoginError("");
    const { error } = await getSupabaseClient().auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      setLoginError(error.message);
    } else {
      const { error: trackingError } = await getSupabaseClient().rpc(
        "record_electronics_login",
      );
      if (trackingError) {
        await getSupabaseClient().auth.signOut();
        setLoginError(
          `Login account setup is incomplete: ${trackingError.message}. Confirm migration 06_admin_workflows.sql has been run and this Auth user is linked to an active Electronics user_accounts row.`,
        );
      }
    }
    setLoginLoading(false);
  };

  const handleLogout = async () => {
    if (supabase) await getSupabaseClient().auth.signOut();
    setSession(null);
    setLiveData(null);
    setDataError("");
    setView("dashboard");
    setProductFormActive(false);
  };

  const refresh = useCallback(() => setRefreshToken((value) => value + 1), []);
  const content = useMemo(() => {
    if (!liveData) return null;
    switch (view) {
      case "dashboard":
        return <Dashboard data={liveData} />;
      case "organizations":
        return <Organizations organization={liveData.organization} />;
      case "products":
        return (
          <Products
            data={liveData}
            onDataChanged={refresh}
            onFormVisibilityChange={setProductFormActive}
          />
        );
      case "customers":
        return <Customers data={liveData} onDataChanged={refresh} />;
      case "transactions":
        return <Transactions data={liveData} onDataChanged={refresh} />;
      case "inventory":
        return <Inventory data={liveData} onDataChanged={refresh} />;
      case "suppliers":
        return <Suppliers data={liveData} onDataChanged={refresh} />;
      case "reports":
        return <Reports data={liveData} />;
      case "users":
        return <Users data={liveData} onDataChanged={refresh} />;
      case "settings":
        return (
          <Settings
            email={session?.user.email ?? ""}
            data={liveData}
            onDataChanged={refresh}
            onLogout={handleLogout}
            darkMode={darkMode}
            onDarkModeChange={setDarkMode}
          />
        );
    }
  }, [view, liveData, session, connection, dataLoading, refresh, darkMode]);

  if (!authReady) return <LoadingScreen />;
  if (!session)
    return (
      <Login onLogin={handleLogin} loading={loginLoading} error={loginError} />
    );
  if (dataLoading && !liveData) return <LoadingScreen />;
  if (dataError)
    return (
      <AccessError
        message={dataError}
        onRetry={refresh}
        onLogout={handleLogout}
        loading={dataLoading}
      />
    );
  if (!liveData) return <LoadingScreen />;

  return (
    <div className={`app-shell ${mobileNav ? "nav-open" : ""}`}>
      <Sidebar
        view={view}
        mobileOpen={mobileNav}
        onClose={() => setMobileNav(false)}
        setView={(next) => {
          setView(next);
          setProductFormActive(false);
          setMobileNav(false);
        }}
        onLogout={handleLogout}
        managerName={liveData.organization.manager_name ?? "Paulo Manalang"}
      />
      <div className="main-shell">
        <Topbar
          view={view}
          titleOverride={productFormActive ? "Add New Product" : undefined}
          onMenu={() => setMobileNav((value) => !value)}
          onSettings={() => {
            setProductFormActive(false);
            setView("settings");
          }}
          email={session.user.email ?? ""}
        />
        <main className="workspace">{content}</main>
      </div>
    </div>
  );
}
