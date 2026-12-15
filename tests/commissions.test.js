import test from "node:test";
import assert from "node:assert/strict";
import {
  targetBonus,
  normalizeCommissionSettings,
  allocateMinor,
} from "../src/commissions.js";
import { buildReport } from "../src/reportEngine.js";
import { toCSV, csvCell } from "../src/reportEngine.js";
import { initialConfig } from "../src/data.js";
import { validDate, quickRanges } from "../src/dates.js";

test("all-sales, excess-only and fixed bonus methods and exact threshold", () => {
  const rule = {
    target: 1000,
    bonusRate: 2,
    fixedBonus: 150,
    targetMode: "all",
  };
  assert.equal(targetBonus(99999, rule), 0);
  assert.equal(targetBonus(100000, rule), 2000);
  assert.equal(targetBonus(120000, rule), 2400);
  assert.equal(targetBonus(120000, { ...rule, targetMode: "excess" }), 400);
  assert.equal(targetBonus(120000, { ...rule, targetMode: "fixed" }), 15000);
  assert.equal(targetBonus(120000, { ...rule, target: 0 }), 0);
});
test("allocation preserves cents with negative totals and signed weights", () => {
  assert.equal(
    allocateMinor(101, [1, 1, 1]).reduce((a, b) => a + b),
    101,
  );
  assert.equal(
    allocateMinor(-101, [1, 1, 1]).reduce((a, b) => a + b),
    -101,
  );
  assert.deepEqual(allocateMinor(100, [120, -20]), [120, -20]);
});
test("separate salesperson rates and targets calculate without an assumed combined payout", () => {
  const rows = [
    {
      id: "one",
      date: "2026-10-01",
      receiptDate: "2026-10-10",
      customer: "Acme",
      salesperson: "Sam",
      territory: "West",
      product: "Helmet",
      supplier: "—",
      qty: 2,
      amount: 120000,
      paid: 60000,
    },
    {
      id: "two",
      date: "2026-10-02",
      receiptDate: "2026-10-11",
      customer: "Beta",
      salesperson: "Alex",
      territory: "East",
      product: "Helmet",
      supplier: "—",
      qty: 1,
      amount: 80000,
      paid: 40000,
    },
  ];
  const settings = {
    invoiceRate: 3,
    collectionRate: 2,
    target: 1000,
    bonusRate: 1,
    targetMode: "excess",
    perPerson: {
      Sam: { invoiceRate: 5, collectionRate: 4, target: 1000, bonusRate: 2 },
      Alex: { target: 500 },
    },
  };
  const result = buildReport(
    { ...initialConfig, report: "commission", commissionSettings: settings },
    rows,
  );
  assert.equal(result.totals.invoiceCommission, 8400);
  assert.equal(result.totals.collectionCommission, 3200);
  assert.equal(result.totals.targetBonus, 700);
  assert.equal(result.rows.find((r) => r.name === "Sam").targetProgress, 120);
});
test("live allocated receipt events use actual dates and tax ratio", () => {
  const row = {
    id: "a",
    invoiceId: "INV-1",
    kind: "sales",
    date: "2026-09-10",
    customer: "Acme",
    salesperson: "Sam",
    territory: "West",
    product: "Helmet",
    qty: 1,
    amount: 10000,
    paid: 12000,
    outstanding: 0,
    netRatio: 100 / 120,
    receipts: [
      { date: "2026-10-01", amount: 6000 },
      { date: "2026-11-01", amount: 6000 },
    ],
  };
  const result = buildReport(
    {
      ...initialConfig,
      report: "collections",
      from: "2026-10-01",
      to: "2026-10-31",
      commissionSettings: { collectionRate: 10 },
    },
    [row],
  );
  assert.equal(result.totals.received, 6000);
  assert.equal(result.totals["month-2026-10"], 6000);
  assert.equal(result.totals.collectionCommission, 500);
  assert.equal(result.totals.outstanding, 0);
});
test("credit-only customers remain visible by default and invoice counts do not duplicate allocations", () => {
  const row = {
    id: "one",
    invoiceId: "INV-1",
    date: "2026-10-01",
    customer: "Refund",
    salesperson: "Sam",
    territory: "West",
    product: "Helmet",
    qty: -1,
    amount: -10000,
    paid: 0,
    receipts: [],
  };
  const report = buildReport(initialConfig, [
    row,
    { ...row, id: "two", product: "Gloves" },
  ]);
  assert.equal(report.rows.length, 1);
  assert.equal(report.totals.count, 1);
  assert.equal(report.totals.sales, -20000);
});
test("invalid plans and dates cannot create NaN calculations", () => {
  const settings = normalizeCommissionSettings({
    invoiceRate: "bad",
    target: -10,
    perPerson: { Sam: { invoiceRate: 500 } },
  });
  assert.equal(settings.invoiceRate, 0);
  assert.equal(settings.target, 0);
  assert.equal(settings.perPerson.Sam.invoiceRate, 100);
  assert.equal(validDate("2026-02-31"), false);
  assert.equal(validDate("2024-02-29"), true);
  assert.equal(quickRanges("2026-01-15")[1][1], "2025-12-01");
});
test("CSV preserves numeric credits while neutralizing formula-like labels", () => {
  const csv = toCSV(
    [
      { key: "name", label: "Name", type: "text" },
      { key: "sales", label: "Sales", type: "money" },
    ],
    [{ name: ' =HYPERLINK("bad")', sales: -10000 }],
    { sales: -10000 },
  );
  assert.ok(csv.includes('"-100.00"'));
  assert.ok(!csv.includes("'-100.00"));
  assert.equal(csvCell(" =1+1"), '"\' =1+1"');
});
test("commission periods include older invoices paid now without treating them as current sales", () => {
  const records = [
    {
      id: "old",
      date: "2026-09-10",
      receiptDate: "2026-10-10",
      customer: "Acme",
      salesperson: "Sam",
      territory: "West",
      product: "Helmet",
      qty: 1,
      amount: 10000,
      paid: 8000,
      receipts: [{ date: "2026-10-10", amount: 8000 }],
    },
    {
      id: "new",
      date: "2026-10-05",
      receiptDate: "2026-11-10",
      customer: "Beta",
      salesperson: "Sam",
      territory: "West",
      product: "Gloves",
      qty: 1,
      amount: 20000,
      paid: 10000,
      receipts: [{ date: "2026-11-10", amount: 10000 }],
    },
  ];
  const result = buildReport(
    {
      ...initialConfig,
      from: "2026-10-01",
      to: "2026-10-31",
      report: "commission",
      commissionSettings: {
        invoiceRate: 5,
        collectionRate: 10,
        target: 200,
        bonusRate: 1,
        targetMode: "all",
      },
    },
    records,
  );
  assert.equal(result.totals.sales, 20000);
  assert.equal(result.totals.received, 8000);
  assert.equal(result.totals.invoiceCommission, 1000);
  assert.equal(result.totals.collectionCommission, 800);
  assert.equal(result.totals.targetBonus, 200);
});
