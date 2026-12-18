import test from "node:test";
import assert from "node:assert/strict";
import {
  filterOutstanding,
  outstandingGroups,
  outstandingTotal,
  demoOutstanding,
  validateOutstanding,
  outstandingDefaults,
} from "../src/outstanding.js";
import { createOutstandingPDF } from "../src/outstandingPdf.js";

const base = {
  id: "I:1",
  number: "I",
  type: "SLS",
  date: "2020-01-01",
  memo: "",
  aging: 10,
  amount: 10000,
  balance: 5000,
  customerId: "C",
  customer: "Customer",
  territory: "West",
  salesperson: "A",
};
test("date cohort and all-time summary differ while entity filters apply to both", () => {
  const rows = [
    base,
    { ...base, id: "N", number: "N", date: "2026-12-01", balance: 3000 },
    { ...base, id: "OTHER", customerId: "D", balance: 4000 },
  ];
  const f = {
    ...outstandingDefaults("2026-12-18"),
    from: "2026-12-01",
    customer: "C",
  };
  assert.equal(outstandingTotal(filterOutstanding(rows, f)), 3000);
  assert.equal(outstandingTotal(filterOutstanding(rows, f, true)), 8000);
  assert.equal(filterOutstanding(rows, { ...f, salesperson: "B" }).length, 0);
});
test("allocated rows combine into one document without changing totals or source", () => {
  const rows = [
    base,
    { ...base, id: "I:2", salesperson: "B", amount: 20000, balance: 10000 },
    { ...base, id: "CRM", number: "CRM", amount: -1000, balance: -1000 },
  ];
  const groups = outstandingGroups(rows);
  assert.equal(groups[0].customers[0].rows.length, 2);
  assert.equal(groups[0].customers[0].amount, 29000);
  assert.equal(groups[0].balance, 14000);
  assert.equal(base.amount, 10000);
});
test("invalid date boundaries are rejected, all-time supports older documents", () => {
  const f = outstandingDefaults("2026-12-18");
  assert.equal(validateOutstanding(f), "");
  assert.match(validateOutstanding({ ...f, asOf: "2026-02-30" }), /valid/);
  assert.match(validateOutstanding({ ...f, from: "2026-12-19" }), /As-of/);
  assert.equal(filterOutstanding([base], f).length, 1);
  assert.ok(demoOutstanding(f.asOf).some((r) => r.type === "GJE"));
  assert.ok(demoOutstanding(f.asOf).some((r) => r.balance < 0));
});
test("PDF is downloadable and paginates with repeated headers, totals and salesperson sections", () => {
  const rows = Array.from({ length: 120 }, (_, i) => ({
    ...base,
    id: String(i),
    number: `INVOICE-${i}`,
    memo: "Long memo ".repeat(8),
    salesperson: i < 60 ? "A" : "B",
  }));
  const pdf = createOutstandingPDF(rows, outstandingDefaults("2026-12-18"), {
    company: "Test Company",
    currency: "LKR",
    combined: true,
    allTimeBalance: 600000,
  });
  const output = pdf.output();
  assert.ok(output.startsWith("%PDF-"));
  assert.ok(pdf.getNumberOfPages() > 2);
  assert.equal(
    (output.match(/Page \d+ of/g) || []).length,
    pdf.getNumberOfPages(),
  );
  assert.match(output, /GRAND TOTAL/);
  assert.match(output, /SALESPERSON: A/);
  assert.match(output, /SALESPERSON: B/);
});
