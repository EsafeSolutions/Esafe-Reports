import { initialConfig, starterTemplates, reports } from "./data.js";
import { normalizeCommissionSettings } from "./commissions.js";
import { validDate } from "./dates.js";
import { outstandingDefaults } from "./outstanding.js";
const CONFIG_KEY = "esafe.report.config.v1",
  TEMPLATES_KEY = "esafe.report.templates.v1";
export function sanitizeConfig(raw) {
  if (!raw || typeof raw !== "object") return { ...initialConfig };
  const next = { ...initialConfig, ...raw };
  const defaults = outstandingDefaults(new Date().toISOString().slice(0, 10));
  next.outstanding = Object.fromEntries(
    Object.entries(defaults).map(([key, value]) => [
      key,
      typeof raw.outstanding?.[key] === "string" ? raw.outstanding[key] : value,
    ]),
  );
  next.outstandingPage = raw.outstandingPage === true;
  next.commissionSettings = normalizeCommissionSettings(
    next.commissionSettings || {
      [next.commissionBasis === "sales" ? "invoiceRate" : "collectionRate"]:
        next.commissionRate,
    },
  );
  next.sort = {
    key: typeof next.sort?.key === "string" ? next.sort.key : "name",
    direction: next.sort?.direction === -1 ? -1 : 1,
  };
  if (!reports.some((r) => r.id === next.report)) next.report = "customer";
  if (!["Spreadsheet", "Table", "Summary"].includes(next.view))
    next.view = "Spreadsheet";
  for (const key of ["pinnedColumns", "pinnedRows", "hidden", "order"])
    next[key] = Array.isArray(next[key])
      ? next[key].filter((x) => typeof x === "string")
      : initialConfig[key];
  for (const key of ["from", "to"])
    if (!validDate(next[key])) next[key] = initialConfig[key];
  if (next.from > next.to) {
    next.from = initialConfig.from;
    next.to = initialConfig.to;
  }
  for (const key of ["search", "salesperson", "territory"])
    if (typeof next[key] !== "string") next[key] = "";
  if (!next.sort || typeof next.sort.key !== "string")
    next.sort = initialConfig.sort;
  if (!Number.isFinite(Number(next.min)) || Number(next.min) < 0) next.min = 0;
  next.commissionRate = Math.max(
    0,
    Math.min(100, Number(next.commissionRate) || 0),
  );
  if (!["sales", "received"].includes(next.commissionBasis))
    next.commissionBasis = "received";
  if (
    next.custom &&
    (!["customer", "salesperson", "territory", "product", "supplier"].includes(
      next.custom.dimension,
    ) ||
      !Array.isArray(next.custom.columns) ||
      typeof next.custom.name !== "string")
  )
    next.custom = null;
  return next;
}
export function loadConfig() {
  try {
    return sanitizeConfig(JSON.parse(localStorage.getItem(CONFIG_KEY)));
  } catch {
    return { ...initialConfig };
  }
}
export function loadTemplates() {
  try {
    const raw = JSON.parse(localStorage.getItem(TEMPLATES_KEY));
    if (!Array.isArray(raw)) return starterTemplates;
    return raw
      .filter(
        (t) =>
          typeof t.id === "string" && typeof t.name === "string" && t.config,
      )
      .map((t) => ({ ...t, config: sanitizeConfig(t.config) }));
  } catch {
    return starterTemplates;
  }
}
export function storeConfig(config) {
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
    return true;
  } catch {
    return false;
  }
}
export function storeTemplates(templates) {
  try {
    localStorage.setItem(TEMPLATES_KEY, JSON.stringify(templates));
    return true;
  } catch {
    return false;
  }
}
