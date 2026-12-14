import { useCallback, useEffect, useState } from "react";
import { supabase } from "./lib/supabase";

// OLAP cube over the sales data warehouse (fact_sales and its dimensions).
// Row Level Security limits every query to the signed-in admin's organization.

type Dim =
  | "year"
  | "quarter"
  | "month"
  | "category"
  | "brand"
  | "product"
  | "region"
  | "city"
  | "customerType"
  | "employee"
  | "payment";

type Measure = "revenue" | "units" | "profit" | "cost" | "orders" | "margin";

const DIMS: Record<Dim, string> = {
  year: "Year",
  quarter: "Quarter",
  month: "Month",
  category: "Category",
  brand: "Brand",
  product: "Product",
  region: "Region",
  city: "City",
  customerType: "Customer type",
  employee: "Employee",
  payment: "Payment method",
};
const DIM_KEYS = Object.keys(DIMS) as Dim[];
const TIME_DIMS: Dim[] = ["year", "quarter", "month"];
// Drill-down order. Roll-up goes the other way.
const HIERARCHIES: Dim[][] = [
  ["year", "quarter", "month"],
  ["category", "brand", "product"],
  ["region", "city"],
];
const MEASURES: Record<Measure, string> = {
  revenue: "Revenue",
  units: "Units sold",
  profit: "Gross profit",
  cost: "Cost",
  orders: "Orders",
  margin: "Profit margin",
};
const ALL_COLUMNS: Measure[] = [
  "revenue",
  "units",
  "profit",
  "orders",
  "margin",
];
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

type Fact = {
  transactionId: string;
  units: number;
  revenue: number;
  cost: number;
  profit: number;
  members: Record<Dim, string>;
};

type Total = {
  units: number;
  revenue: number;
  cost: number;
  profit: number;
  orders: Set<string>;
};

const newTotal = (): Total => ({
  units: 0,
  revenue: 0,
  cost: 0,
  profit: 0,
  orders: new Set(),
});

function add(total: Total, fact: Fact) {
  total.units += fact.units;
  total.revenue += fact.revenue;
  total.cost += fact.cost;
  total.profit += fact.profit;
  total.orders.add(fact.transactionId);
}

function measureValue(total: Total, measure: Measure) {
  if (measure === "orders") return total.orders.size;
  if (measure === "margin")
    return total.revenue ? (total.profit / total.revenue) * 100 : 0;
  return total[measure];
}

function format(value: number, measure: Measure) {
  if (measure === "margin") return `${value.toFixed(1)}%`;
  if (measure === "units" || measure === "orders")
    return new Intl.NumberFormat("en-PH").format(value);
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  }).format(value);
}

// Time members are stored as sortable keys: 2025, 2025-Q1, 2025-03.
function memberLabel(dim: Dim, member: string) {
  if (dim === "quarter") return `${member.slice(5)} ${member.slice(0, 4)}`;
  if (dim === "month")
    return `${MONTHS[Number(member.slice(5)) - 1]} ${member.slice(0, 4)}`;
  return member;
}

async function fetchAll(table: string, columns: string, orderBy: string) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const rows: Record<string, any>[] = [];
  const size = 1000;
  for (let from = 0; ; from += size) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .order(orderBy)
      .range(from, from + size - 1);
    if (error) throw new Error(`Load ${table}: ${error.message}`);
    const page = (data ?? []) as unknown as Record<string, any>[];
    rows.push(...page);
    if (page.length < size) return rows;
  }
}

async function loadCube(): Promise<Fact[]> {
  const [facts, products, customers, employees, payments] = await Promise.all([
    fetchAll(
      "fact_sales",
      "transaction_id,date_key,customer_key,product_key,employee_key,payment_method_key,quantity,sales_amount,cost_amount,profit",
      "fact_sales_id",
    ),
    fetchAll(
      "dim_product",
      "product_key,product_name,category_name,brand_name",
      "product_key",
    ),
    fetchAll(
      "dim_customer",
      "customer_key,city,region,customer_type",
      "customer_key",
    ),
    fetchAll("dim_employee", "employee_key,full_name", "employee_key"),
    fetchAll(
      "dim_payment_method",
      "payment_method_key,payment_method",
      "payment_method_key",
    ),
  ]);
  const byKey = (rows: Record<string, any>[], key: string) =>
    new Map(rows.map((row) => [row[key], row]));
  const productMap = byKey(products, "product_key");
  const customerMap = byKey(customers, "customer_key");
  const employeeMap = byKey(employees, "employee_key");
  const paymentMap = byKey(payments, "payment_method_key");

  return facts.map((fact) => {
    const date = String(fact.date_key); // YYYYMMDD
    const year = date.slice(0, 4);
    const month = date.slice(4, 6);
    const product = productMap.get(fact.product_key);
    const customer = customerMap.get(fact.customer_key);
    return {
      transactionId: fact.transaction_id,
      units: Number(fact.quantity),
      revenue: Number(fact.sales_amount),
      cost: Number(fact.cost_amount),
      profit: Number(fact.profit),
      members: {
        year,
        quarter: `${year}-Q${Math.ceil(Number(month) / 3)}`,
        month: `${year}-${month}`,
        category: product?.category_name || "Uncategorized",
        brand: product?.brand_name || "No brand",
        product: product?.product_name || "Unknown product",
        region: customer?.region || "Not recorded",
        city: customer?.city || "Not recorded",
        customerType: customer?.customer_type || "Walk-in",
        employee:
          employeeMap.get(fact.employee_key)?.full_name || "No employee",
        payment: paymentMap.get(fact.payment_method_key)?.payment_method || "—",
      },
    };
  });
}

type Filters = Partial<Record<Dim, string>>;

export default function OlapCube() {
  const [facts, setFacts] = useState<Fact[] | null>(null);
  const [error, setError] = useState("");
  const [rowDim, setRowDim] = useState<Dim>("year");
  const [colDim, setColDim] = useState<Dim | "">("");
  const [measure, setMeasure] = useState<Measure>("revenue");
  const [filters, setFilters] = useState<Filters>({});

  const load = useCallback(() => {
    setError("");
    setFacts(null);
    loadCube().then(setFacts, (cause: unknown) =>
      setError(cause instanceof Error ? cause.message : "Unable to load."),
    );
  }, []);
  useEffect(load, [load]);

  if (error)
    return (
      <section className="card">
        <p className="customer-form-error" role="alert">
          {error}
        </p>
        <button type="button" className="button button-primary" onClick={load}>
          Try again
        </button>
      </section>
    );
  if (!facts)
    return (
      <section className="card" role="status">
        Loading the sales cube…
      </section>
    );

  const matches = (fact: Fact, skip?: Dim) =>
    DIM_KEYS.every(
      (dim) =>
        dim === skip || !filters[dim] || fact.members[dim] === filters[dim],
    );
  const selected = facts.filter((fact) => matches(fact));

  // Aggregate into rows, columns and cells. Orders are counted once per total.
  const grand = newTotal();
  const rows = new Map<string, Total>();
  const cols = new Map<string, Total>();
  const cells = new Map<string, Total>();
  const bucket = (map: Map<string, Total>, key: string) => {
    let total = map.get(key);
    if (!total) map.set(key, (total = newTotal()));
    return total;
  };
  for (const fact of selected) {
    const row = fact.members[rowDim];
    add(grand, fact);
    add(bucket(rows, row), fact);
    if (colDim) {
      const col = fact.members[colDim];
      add(bucket(cols, col), fact);
      add(bucket(cells, JSON.stringify([row, col])), fact);
    }
  }
  const rowKeys = [...rows.keys()].sort((a, b) =>
    TIME_DIMS.includes(rowDim)
      ? a.localeCompare(b)
      : measureValue(rows.get(b)!, measure) -
        measureValue(rows.get(a)!, measure),
  );
  const colKeys = [...cols.keys()].sort((a, b) => a.localeCompare(b));

  const headers = colDim
    ? [...colKeys.map((key) => memberLabel(colDim, key)), "Total"]
    : ALL_COLUMNS.map((key) => MEASURES[key]);
  const valuesFor = (total: Total, row: string | null) =>
    colDim
      ? [
          ...colKeys.map((col) => {
            const cell =
              row === null
                ? cols.get(col)
                : cells.get(JSON.stringify([row, col]));
            return cell ? measureValue(cell, measure) : null;
          }),
          measureValue(total, measure),
        ]
      : ALL_COLUMNS.map((key) => measureValue(total, key));
  const columnMeasure = (index: number) =>
    colDim ? measure : ALL_COLUMNS[index];

  const hierarchy = HIERARCHIES.find((levels) => levels.includes(rowDim));
  const level = hierarchy ? hierarchy.indexOf(rowDim) : -1;
  const childDim = hierarchy?.[level + 1];
  const parentDim = level > 0 ? hierarchy![level - 1] : undefined;

  const setFilter = (dim: Dim, value: string) =>
    setFilters((current) => {
      const next = { ...current };
      if (value) next[dim] = value;
      else delete next[dim];
      return next;
    });
  const changeRows = (next: Dim) => {
    setRowDim(next);
    if (next === colDim) setColDim("");
  };
  const drillDown = (member: string) => {
    if (!childDim) return;
    setFilter(rowDim, member);
    changeRows(childDim);
  };
  const rollUp = () => {
    if (!parentDim) return;
    setFilters((current) => {
      const next = { ...current };
      delete next[parentDim];
      delete next[rowDim];
      return next;
    });
    changeRows(parentDim);
  };
  const pivot = () => {
    if (!colDim) return;
    setRowDim(colDim);
    setColDim(rowDim);
  };
  const reset = () => {
    setRowDim("year");
    setColDim("");
    setMeasure("revenue");
    setFilters({});
  };

  const exportCsv = () => {
    const line = (values: string[]) =>
      values.map((value) => `"${value.replace(/"/g, '""')}"`).join(",");
    const lines = [
      ...Object.entries(filters).map(([dim, value]) =>
        line([
          `Filter: ${DIMS[dim as Dim]}`,
          memberLabel(dim as Dim, value as string),
        ]),
      ),
      line([
        colDim ? `${DIMS[rowDim]} / ${MEASURES[measure]}` : DIMS[rowDim],
        ...headers,
      ]),
      ...rowKeys.map((key) =>
        line([
          memberLabel(rowDim, key),
          ...valuesFor(rows.get(key)!, key).map((value) =>
            value === null ? "" : String(Math.round(value * 100) / 100),
          ),
        ]),
      ),
      line([
        "Total",
        ...valuesFor(grand, null).map((value) =>
          value === null ? "" : String(Math.round(value * 100) / 100),
        ),
      ]),
    ];
    const url = URL.createObjectURL(
      new Blob(["﻿" + lines.join("\n")], {
        type: "text/csv;charset=utf-8",
      }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `olap-cube-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="olap">
      <div className="toolbar olap-toolbar">
        <label className="select-filter">
          <b>Rows:</b>
          <select
            value={rowDim}
            onChange={(event) => changeRows(event.target.value as Dim)}
          >
            {DIM_KEYS.map((dim) => (
              <option key={dim} value={dim}>
                {DIMS[dim]}
              </option>
            ))}
          </select>
        </label>
        <label className="select-filter">
          <b>Columns:</b>
          <select
            value={colDim}
            onChange={(event) => setColDim(event.target.value as Dim | "")}
          >
            <option value="">All measures</option>
            {DIM_KEYS.filter((dim) => dim !== rowDim).map((dim) => (
              <option key={dim} value={dim}>
                {DIMS[dim]}
              </option>
            ))}
          </select>
        </label>
        <label className="select-filter">
          <b>{colDim ? "Measure:" : "Sort by:"}</b>
          <select
            value={measure}
            onChange={(event) => setMeasure(event.target.value as Measure)}
          >
            {(Object.keys(MEASURES) as Measure[]).map((key) => (
              <option key={key} value={key}>
                {MEASURES[key]}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="button button-secondary"
          onClick={rollUp}
          disabled={!parentDim}
        >
          Roll up
        </button>
        <button
          type="button"
          className="button button-secondary"
          onClick={pivot}
          disabled={!colDim}
        >
          Pivot
        </button>
        <button
          type="button"
          className="button button-secondary"
          onClick={reset}
        >
          Reset
        </button>
        <button
          type="button"
          className="button button-primary"
          onClick={exportCsv}
          disabled={!rowKeys.length}
        >
          Export CSV
        </button>
      </div>

      <div className="toolbar olap-toolbar" aria-label="Slice and dice filters">
        {DIM_KEYS.map((dim) => {
          // Offer only members that exist together with the other filters.
          const members = [
            ...new Set(
              facts
                .filter((fact) => matches(fact, dim))
                .map((fact) => fact.members[dim]),
            ),
          ].sort((a, b) => a.localeCompare(b));
          const value = filters[dim] ?? "";
          if (value && !members.includes(value)) members.unshift(value);
          return (
            <label className="select-filter" key={dim}>
              <b>{DIMS[dim]}:</b>
              <select
                value={value}
                onChange={(event) => setFilter(dim, event.target.value)}
              >
                <option value="">All</option>
                {members.map((member) => (
                  <option key={member} value={member}>
                    {memberLabel(dim, member)}
                  </option>
                ))}
              </select>
            </label>
          );
        })}
      </div>

      <section className="card">
        <h2>
          {colDim ? MEASURES[measure] : "Sales"} by {DIMS[rowDim].toLowerCase()}
          {colDim && ` and ${DIMS[colDim].toLowerCase()}`}
        </h2>
        <p>
          {childDim
            ? `Click a ${DIMS[rowDim].toLowerCase()} to drill down to ${DIMS[childDim].toLowerCase()}. `
            : ""}
          Completed and paid sales only.
        </p>
        <div className="table-wrap olap-table">
          <table>
            <thead>
              <tr>
                <th>{DIMS[rowDim]}</th>
                {headers.map((header) => (
                  <th key={header}>{header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rowKeys.map((key) => (
                <tr key={key}>
                  <td>
                    {childDim ? (
                      <button
                        type="button"
                        className="text-action"
                        onClick={() => drillDown(key)}
                      >
                        {memberLabel(rowDim, key)}
                      </button>
                    ) : (
                      <strong>{memberLabel(rowDim, key)}</strong>
                    )}
                  </td>
                  {valuesFor(rows.get(key)!, key).map((value, index) => (
                    <td key={headers[index]}>
                      {value === null
                        ? "—"
                        : format(value, columnMeasure(index))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            {rowKeys.length > 0 && (
              <tfoot>
                <tr>
                  <td>
                    <strong>Total</strong>
                  </td>
                  {valuesFor(grand, null).map((value, index) => (
                    <td key={headers[index]}>
                      <strong>
                        {value === null
                          ? "—"
                          : format(value, columnMeasure(index))}
                      </strong>
                    </td>
                  ))}
                </tr>
              </tfoot>
            )}
          </table>
          {!rowKeys.length && (
            <p className="olap-empty">No sales match these filters.</p>
          )}
        </div>
      </section>
    </div>
  );
}
