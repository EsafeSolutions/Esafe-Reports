import { transactions, reports, dimensions } from "./data.js";
import {
  normalizeCommissionSettings,
  targetBonus,
  allocateMinor,
  isCommissionReport,
} from "./commissions.js";
export const money = (n) =>
  new Intl.NumberFormat("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n / 100);
export const number = (n) =>
  new Intl.NumberFormat("en-LK", { maximumFractionDigits: 3 }).format(n);
export function receiptsFor(record, from = "", to = "9999-12-31") {
  const receipts = record.receipts || [
    {
      date: record.receiptDate,
      amount: record.kind === "purchase" ? record.purchasePaid : record.paid,
    },
  ];
  return receipts.filter((r) => r.date && r.date >= from && r.date <= to);
}
export function receivedFor(record, from = "", to = "9999-12-31") {
  return receiptsFor(record, from, to).reduce(
    (sum, r) => sum + Number(r.amount || 0),
    0,
  );
}
export function monthsBetween(from, to) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(from) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(to) ||
    from > to
  )
    return [];
  const out = [];
  const date = new Date(from.slice(0, 7) + "-01T00:00:00Z");
  const end = new Date(to + "T00:00:00Z");
  while (date <= end && out.length < 120) {
    const key = date.toISOString().slice(0, 7);
    out.push({
      key: "month-" + key,
      label: date.toLocaleDateString("en-GB", {
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }),
      month: key,
      width: 130,
      type: "money",
    });
    date.setUTCMonth(date.getUTCMonth() + 1);
  }
  return out;
}
export function buildReport(config, source = transactions) {
  const plans = normalizeCommissionSettings(config.commissionSettings);
  const ruleCache = new Map();
  const getRule = (name) => {
    if (!ruleCache.has(name))
      ruleCache.set(name, { ...plans, ...plans.perPerson[name] });
    return ruleCache.get(name);
  };
  const base = reports.find((r) => r.id === config.report) || reports[0];
  const custom = config.custom;
  const dimension = custom?.dimension || base.dimension;
  const supplier = dimension === "supplier";
  const receipt = base.id === "collections";
  const commissionPeriod = !supplier && isCommissionReport(config);
  const definition = {
    ...base,
    dimension,
    entity: custom
      ? dimensions[dimension].toLowerCase() + " groups"
      : base.entity,
    name: custom?.name || base.name,
    title: custom?.name || base.title,
  };
  const filtered = source.filter((t) => {
    const matchesDate = commissionPeriod
      ? (t.date >= config.from && t.date <= config.to) ||
        receiptsFor(t, config.from, config.to).length > 0
      : receipt
        ? receiptsFor(t, config.from, config.to).length > 0
        : t.date >= config.from && t.date <= config.to;
    return (
      matchesDate &&
      (!t.kind || t.kind === (supplier ? "purchase" : "sales")) &&
      (!config.salesperson || t.salesperson === config.salesperson) &&
      (!config.territory || t.territory === config.territory)
    );
  });
  const months = monthsBetween(config.from, config.to);
  const performance = new Map();
  filtered.forEach((t, index) => {
    const entry = performance.get(t.salesperson) || {
      sales: 0,
      indexes: [],
      weights: [],
    };
    const periodAmount =
      commissionPeriod && (t.date < config.from || t.date > config.to)
        ? 0
        : t.amount;
    entry.sales += periodAmount;
    entry.indexes.push(index);
    entry.weights.push(periodAmount);
    performance.set(t.salesperson, entry);
  });
  const bonuses = new Map();
  performance.forEach((p, name) => {
    const amounts = allocateMinor(
      targetBonus(p.sales, getRule(name)),
      p.weights,
    );
    p.indexes.forEach((index, i) => bonuses.set(index, amounts[i]));
  });
  const groups = new Map();
  filtered.forEach((t, index) => {
    const name = t[dimension];
    const id = dimension + ":" + name;
    if (!groups.has(id))
      groups.set(id, {
        id,
        name,
        salesperson: new Set(),
        territory: new Set(),
        sales: 0,
        received: 0,
        outstanding: 0,
        qty: 0,
        count: 0,
        commission: 0,
        invoiceCommission: 0,
        collectionCommission: 0,
        targetBonus: 0,
        invoiceIds: new Set(),
        records: [],
        ...Object.fromEntries(months.map((m) => [m.key, 0])),
      });
    const row = groups.get(id);
    const amount =
      commissionPeriod && (t.date < config.from || t.date > config.to)
        ? 0
        : supplier
          ? t.cost
          : t.amount;
    const received = t.receipts
      ? receivedFor(
          t,
          receipt || commissionPeriod ? config.from : "",
          config.to,
        )
      : supplier
        ? t.purchasePaid
        : receivedFor(
            t,
            receipt || commissionPeriod ? config.from : "",
            config.to,
          );
    row.sales += amount;
    row.received += received;
    row.outstanding += Number.isFinite(t.outstanding)
      ? t.outstanding
      : (supplier ? t.cost : t.amount) -
        (t.receipts
          ? receivedFor(t, "", config.to)
          : supplier
            ? t.purchasePaid
            : receivedFor(t, "", config.to));
    row.qty +=
      commissionPeriod && (t.date < config.from || t.date > config.to)
        ? 0
        : t.qty;
    row.invoiceIds.add(t.invoiceId || t.id);
    row.count = row.invoiceIds.size;
    row.records.push(t);
    row.salesperson.add(t.salesperson);
    row.territory.add(t.territory);
    if (receipt) {
      receiptsFor(t, config.from, config.to).forEach((event) => {
        const key = "month-" + event.date.slice(0, 7);
        row[key] = (row[key] || 0) + event.amount;
      });
    } else {
      const month = "month-" + t.date.slice(0, 7);
      row[month] = (row[month] || 0) + amount;
    }
    row.commission += Math.round(
      ((config.commissionBasis === "sales" ? t.amount : received) *
        Number(config.commissionRate)) /
        100,
    );
    const rule = getRule(t.salesperson);
    row.invoiceCommission += Math.round((amount * rule.invoiceRate) / 100);
    row.collectionCommission += Math.round(
      (Math.round(received * (t.netRatio ?? 1)) * rule.collectionRate) / 100,
    );
    row.targetBonus += bonuses.get(index) || 0;
  });
  let rows = [...groups.values()].map((r) => ({
    ...r,
    salesperson: [...r.salesperson].join(", "),
    territory: [...r.territory].join(", "),
    targetProgress:
      dimension === "salesperson" && getRule(r.name).target > 0
        ? (r.sales / (getRule(r.name).target * 100)) * 100
        : 0,
  }));
  const q = config.search.trim().toLowerCase();
  rows = rows.filter(
    (r) =>
      (!q ||
        [
          r.name,
          r.salesperson,
          r.territory,
          ...r.records.map((t) => t.id),
        ].some((v) => v.toLowerCase().includes(q))) &&
      (Number(config.min || 0) <= 0 || r.sales >= Number(config.min) * 100),
  );
  const cols = [
    { key: "name", label: dimensions[dimension], width: 220, type: "text" },
    ...(dimension === "customer" || dimension === "product"
      ? [
          {
            key: "salesperson",
            label: "Salesperson",
            width: 170,
            type: "text",
          },
          { key: "territory", label: "Territory", width: 120, type: "text" },
        ]
      : []),
    ...months,
    {
      key: "sales",
      label: supplier ? "Total purchases" : "Total sales",
      width: 145,
      type: "money",
    },
    {
      key: "received",
      label: supplier ? "Payments made" : "Received",
      width: 155,
      type: "money",
    },
    { key: "outstanding", label: "Outstanding", width: 155, type: "money" },
    { key: "qty", label: "Quantity", width: 110, type: "number" },
    { key: "count", label: "Invoices", width: 100, type: "number" },
    ...(base.id === "commission" || custom
      ? [
          {
            key: "invoiceCommission",
            label: "Invoice commission",
            width: 175,
            type: "money",
          },
          {
            key: "collectionCommission",
            label: "Collection commission",
            width: 180,
            type: "money",
          },
          {
            key: "targetBonus",
            label: "Target bonus",
            width: 155,
            type: "money",
          },
          ...(dimension === "salesperson"
            ? [
                {
                  key: "targetProgress",
                  label: "Target reached",
                  width: 145,
                  type: "percent",
                },
              ]
            : []),
        ]
      : []),
  ];
  const allowed = custom?.columns;
  const hidden = new Set(config.hidden);
  const order = config.order || [];
  let columns = cols.filter(
    (c) =>
      !hidden.has(c.key) &&
      (!allowed ||
        allowed.includes(c.key) ||
        (allowed.includes("commission") &&
          [
            "invoiceCommission",
            "collectionCommission",
            "targetBonus",
            "targetProgress",
          ].includes(c.key)) ||
        c.key === "name" ||
        (c.key.startsWith("month-") && allowed.includes("months"))),
  );
  columns.sort((a, b) => {
    const ap = config.pinnedColumns.includes(a.key),
      bp = config.pinnedColumns.includes(b.key);
    if (ap !== bp) return ap ? -1 : 1;
    const ai = order.indexOf(a.key),
      bi = order.indexOf(b.key);
    return (
      (ai < 0 ? cols.indexOf(a) + 100 : ai) -
      (bi < 0 ? cols.indexOf(b) + 100 : bi)
    );
  });
  const { key, direction } = config.sort;
  rows.sort((a, b) => {
    const ap = config.pinnedRows.includes(a.id),
      bp = config.pinnedRows.includes(b.id);
    if (ap !== bp) return ap ? -1 : 1;
    return (
      (typeof a[key] === "number"
        ? a[key] - b[key]
        : String(a[key] || "").localeCompare(String(b[key] || ""))) * direction
    );
  });
  const totals = Object.fromEntries(
    cols
      .filter((c) => c.type !== "text" && c.type !== "percent")
      .map((c) => [c.key, rows.reduce((s, r) => s + (r[c.key] || 0), 0)]),
  );
  totals.count = new Set(
    rows.flatMap((r) => r.records.map((t) => t.invoiceId || t.id)),
  ).size;
  for (const key of [
    "invoiceCommission",
    "collectionCommission",
    "targetBonus",
  ])
    totals[key] = rows.reduce((s, r) => s + r[key], 0);
  return {
    definition,
    rows,
    columns,
    allColumns: cols,
    totals: {
      ...totals,
      commission: rows.reduce((s, r) => s + r.commission, 0),
    },
    filtered,
    months,
  };
}
export function csvCell(value, numeric = false) {
  const s = String(value ?? "");
  return (
    '"' +
    (!numeric && /^[\s]*[=+@\-\t\r]/.test(s) ? "'" + s : s).replaceAll(
      '"',
      '""',
    ) +
    '"'
  );
}
export function toCSV(columns, rows, totals) {
  return (
    "\uFEFF" +
    [
      columns.map((c) => csvCell(c.label)).join(","),
      ...rows.map((r) =>
        columns
          .map((c) =>
            csvCell(
              c.type === "money" ? (r[c.key] / 100).toFixed(2) : r[c.key],
              c.type !== "text",
            ),
          )
          .join(","),
      ),
      columns
        .map((c) =>
          csvCell(
            c.key === "name"
              ? "Total"
              : c.type === "text"
                ? ""
                : c.type === "money"
                  ? (totals[c.key] / 100).toFixed(2)
                  : totals[c.key],
            c.type !== "text",
          ),
        )
        .join(","),
    ].join("\r\n")
  );
}
