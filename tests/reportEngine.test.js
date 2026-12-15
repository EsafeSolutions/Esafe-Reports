import test from "node:test";
import assert from "node:assert/strict";
import {
  buildReport,
  monthsBetween,
  toCSV,
  csvCell,
} from "../src/reportEngine.js";
import { initialConfig } from "../src/data.js";
import { sanitizeConfig } from "../src/storage.js";
const ledger = [
  {
    id: "INV-1",
    date: "2026-10-01",
    receiptDate: "2026-10-10",
    customer: "Acme",
    salesperson: "Sam",
    territory: "West",
    product: "Helmet",
    supplier: "Safe Co",
    qty: 2,
    amount: 10001,
    paid: 5000,
    cost: 6000,
    purchasePaid: 3000,
  },
  {
    id: "INV-2",
    date: "2026-10-31",
    receiptDate: "2026-11-08",
    customer: "Acme",
    salesperson: "Sam",
    territory: "West",
    product: "Gloves",
    supplier: "Safe Co",
    qty: 3,
    amount: 20000,
    paid: 16000,
    cost: 12000,
    purchasePaid: 9000,
  },
  {
    id: "INV-3",
    date: "2026-11-01",
    receiptDate: "2026-11-10",
    customer: "Beta",
    salesperson: "Alex",
    territory: "East",
    product: "Helmet",
    supplier: "Other Co",
    qty: 1,
    amount: 5000,
    paid: 5000,
    cost: 3000,
    purchasePaid: 1000,
  },
];
const october = { ...initialConfig, from: "2026-10-01", to: "2026-10-31" };
test("inclusive invoice dates and end-date receipts reconcile in integer minor units", () => {
  const r = buildReport(october, ledger);
  assert.equal(r.rows.length, 1);
  assert.equal(r.totals.sales, 30001);
  assert.equal(r.totals.received, 5000);
  assert.equal(r.totals.outstanding, 25001);
  assert.equal(r.totals.sales, r.totals.received + r.totals.outstanding);
  assert.equal(r.totals["month-2026-10"], 30001);
});
test("collections use receipt date, including invoices from previous periods", () => {
  const r = buildReport(
    {
      ...initialConfig,
      report: "collections",
      from: "2026-11-01",
      to: "2026-11-30",
    },
    ledger,
  );
  assert.equal(r.totals.received, 21000);
  assert.equal(r.totals["month-2026-11"], 21000);
  assert.equal(r.filtered.length, 2);
});
test("supplier amounts use purchases and supplier payments", () => {
  const r = buildReport({ ...october, report: "supplier" }, ledger);
  assert.equal(r.rows[0].name, "Safe Co");
  assert.equal(r.totals.sales, 18000);
  assert.equal(r.totals.received, 12000);
  assert.equal(r.totals.outstanding, 6000);
});
test("commission has distinct sales and receipts bases, rounded per invoice", () => {
  const sales = buildReport(
    {
      ...october,
      report: "commission",
      commissionRate: 3,
      commissionBasis: "sales",
    },
    ledger,
  );
  const received = buildReport(
    {
      ...october,
      report: "commission",
      commissionRate: 3,
      commissionBasis: "received",
    },
    ledger,
  );
  assert.equal(sales.totals.commission, 900);
  assert.equal(received.totals.commission, 150);
});
test("search, relationship filters and minimum totals affect exported aggregates", () => {
  const r = buildReport(
    {
      ...initialConfig,
      salesperson: "Sam",
      territory: "West",
      search: "INV-2",
      min: 250,
    },
    ledger,
  );
  assert.equal(r.rows.length, 1);
  assert.equal(r.totals.sales, 30001);
  assert.equal(
    buildReport({ ...initialConfig, min: 301 }, ledger).rows.length,
    0,
  );
  assert.equal(
    buildReport({ ...initialConfig, territory: "North" }, ledger).rows.length,
    0,
  );
});
test("pins move rows ahead of sort without duplicating them and columns have precedence", () => {
  const r = buildReport(
    {
      ...initialConfig,
      pinnedRows: ["customer:Beta"],
      pinnedColumns: ["sales"],
      sort: { key: "name", direction: 1 },
    },
    ledger,
  );
  assert.equal(r.rows[0].name, "Beta");
  assert.equal(r.rows.length, 2);
  assert.equal(r.columns[0].key, "sales");
  assert.equal(r.totals.sales, 35001);
});
test("custom monthly selection remains dynamic as dates change", () => {
  const r = buildReport(
    {
      ...initialConfig,
      from: "2026-11-01",
      to: "2026-11-30",
      custom: {
        name: "Products",
        dimension: "product",
        columns: ["name", "months", "qty"],
      },
    },
    ledger,
  );
  assert.deepEqual(
    r.columns.map((c) => c.key),
    ["name", "month-2026-11", "qty"],
  );
  assert.equal(r.rows[0].name, "Helmet");
});
test("empty periods and invalid ranges never reuse totals", () => {
  const r = buildReport(
    { ...initialConfig, from: "2027-01-01", to: "2027-01-31" },
    ledger,
  );
  assert.equal(r.rows.length, 0);
  assert.equal(r.totals.sales, 0);
  assert.deepEqual(monthsBetween("2026-11-01", "2026-10-01"), []);
});
test("CSV includes every filtered row and totals, quotes commas and protects formula text", () => {
  assert.equal(csvCell("=1+1"), '"\'=1+1"');
  assert.equal(csvCell('A,"B"'), '"A,""B"""');
  const r = buildReport(initialConfig, ledger);
  const csv = toCSV(r.columns, r.rows, r.totals);
  assert.equal(csv.split("\r\n").length, 4);
  assert.ok(csv.includes('"350.01"'));
  assert.ok(csv.startsWith("\uFEFF"));
});
test("old or corrupted browser config has safe defaults", () => {
  const config = sanitizeConfig({
    report: "unknown",
    view: "broken",
    search: null,
    pinnedRows: "bad",
    commissionRate: 1000,
    custom: { dimension: "sql" },
  });
  assert.equal(config.report, "customer");
  assert.equal(config.search, "");
  assert.equal(config.custom, null);
  assert.deepEqual(config.pinnedRows, []);
  assert.equal(config.commissionRate, 100);
});
