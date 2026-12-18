import { transactions } from "./data.js";

export function outstandingDefaults(today) {
  return {
    asOf: today,
    from: "",
    to: "",
    salesperson: "",
    customer: "",
    territory: "",
  };
}

export function validateOutstanding(filters) {
  const valid = (v) =>
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    !Number.isNaN(Date.parse(v + "T00:00:00Z")) &&
    new Date(v + "T00:00:00Z").toISOString().slice(0, 10) === v;
  if (!valid(filters.asOf)) return "Choose a valid As-of date.";
  if (
    (filters.from && !valid(filters.from)) ||
    (filters.to && !valid(filters.to))
  )
    return "Choose valid document dates.";
  if (filters.from && filters.to && filters.from > filters.to)
    return "From date must be on or before To date.";
  if (
    (filters.from && filters.from > filters.asOf) ||
    (filters.to && filters.to > filters.asOf)
  )
    return "Document dates must be on or before the As-of date.";
  return "";
}

export function filterOutstanding(rows, filters, allTime = false) {
  return rows
    .filter(
      (row) =>
        row.date <= filters.asOf &&
        row.balance !== 0 &&
        (!filters.salesperson || row.salesperson === filters.salesperson) &&
        (!filters.customer || row.customerId === filters.customer) &&
        (!filters.territory || row.territory === filters.territory) &&
        (allTime ||
          ((!filters.from || row.date >= filters.from) &&
            (!filters.to || row.date <= filters.to))),
    )
    .sort(
      (a, b) =>
        a.territory.localeCompare(b.territory) ||
        a.customer.localeCompare(b.customer) ||
        a.date.localeCompare(b.date) ||
        a.number.localeCompare(b.number),
    );
}

export function outstandingGroups(rows) {
  const territories = new Map();
  for (const row of rows) {
    if (!territories.has(row.territory))
      territories.set(row.territory, {
        name: row.territory,
        customers: new Map(),
        balance: 0,
      });
    const territory = territories.get(row.territory);
    if (!territory.customers.has(row.customerId))
      territory.customers.set(row.customerId, {
        name: row.customer,
        rows: [],
        amount: 0,
        balance: 0,
      });
    const customer = territory.customers.get(row.customerId);
    const existing = customer.rows.find((r) => r.number === row.number);
    if (existing) {
      existing.amount += row.amount;
      existing.balance += row.balance;
    } else customer.rows.push({ ...row });
    customer.amount += row.amount;
    customer.balance += row.balance;
    territory.balance += row.balance;
  }
  return [...territories.values()].map((t) => ({
    ...t,
    customers: [...t.customers.values()],
  }));
}

export const outstandingTotal = (rows) =>
  rows.reduce((sum, row) => sum + row.balance, 0);

export function demoOutstanding(asOf) {
  const rows = transactions
    .filter((t) => t.date <= asOf)
    .map((t) => {
      const balance = t.amount - (t.receiptDate <= asOf ? t.paid : 0);
      return {
        id: t.id,
        number: t.id,
        type: "SLS",
        date: t.date,
        memo: "",
        aging: Math.round((Date.parse(asOf) - Date.parse(t.date)) / 86400000),
        amount: t.amount,
        balance,
        customerId: t.customer,
        customer: t.customer,
        salesperson: t.salesperson,
        territory: t.territory,
      };
    });
  const extras = [
    {
      number: "DEMO-CRM-001",
      type: "CRM",
      date: "2026-08-17",
      memo: "Unallocated credit note",
      amount: -4306500,
      balance: -4306500,
      salesperson: "Nuwan Perera",
    },
    {
      number: "DEMO-JE-001",
      type: "GJE",
      date: "2026-09-29",
      memo: "Cheque return journal",
      amount: 10859500,
      balance: 3359500,
      salesperson: "Unassigned",
    },
  ];
  extras
    .filter((r) => r.date <= asOf)
    .forEach((r) =>
      rows.push({
        ...r,
        id: r.number,
        customerId: "Abans PLC",
        customer: "Abans PLC",
        territory: "Western",
        aging: Math.round((Date.parse(asOf) - Date.parse(r.date)) / 86400000),
      }),
    );
  return rows.filter((r) => r.balance !== 0);
}
