export const defaultCommissionSettings = {
  invoiceRate: 3,
  collectionRate: 3,
  target: 0,
  bonusRate: 1,
  fixedBonus: 10000,
  targetMode: "all",
  perPerson: {},
};
export function isCommissionReport(config) {
  return (
    config.report === "commission" ||
    !!config.custom?.columns?.includes("commission")
  );
}
const finite = (v, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  Math.min(max, Math.max(min, Number.isFinite(Number(v)) ? Number(v) : 0));
export function normalizeCommissionSettings(input = {}) {
  const out = { ...defaultCommissionSettings };
  for (const key of ["invoiceRate", "collectionRate", "bonusRate"])
    out[key] = finite(input[key] ?? out[key], 0, 100);
  for (const key of ["target", "fixedBonus"])
    out[key] = finite(input[key] ?? out[key]);
  out.targetMode = ["all", "excess", "fixed"].includes(input.targetMode)
    ? input.targetMode
    : "all";
  out.perPerson = Object.create(null);
  if (input.perPerson && typeof input.perPerson === "object")
    for (const [name, value] of Object.entries(input.perPerson)) {
      if (!value || typeof value !== "object") continue;
      out.perPerson[name] = {};
      for (const key of [
        "invoiceRate",
        "collectionRate",
        "bonusRate",
        "target",
        "fixedBonus",
      ])
        if (value[key] !== undefined && value[key] !== "")
          out.perPerson[name][key] = finite(
            value[key],
            0,
            key.endsWith("Rate") ? 100 : Number.MAX_SAFE_INTEGER,
          );
    }
  return out;
}
export function personSettings(config, name) {
  const settings = normalizeCommissionSettings(config.commissionSettings);
  return { ...settings, ...settings.perPerson[name] };
}
export function targetBonus(sales, rule) {
  const target = Math.round(rule.target * 100);
  if (target <= 0 || sales < target) return 0;
  if (rule.targetMode === "fixed") return Math.round(rule.fixedBonus * 100);
  return Math.round(
    ((rule.targetMode === "excess" ? Math.max(0, sales - target) : sales) *
      rule.bonusRate) /
      100,
  );
}
export function allocateMinor(total, weights) {
  if (!weights.length) return [];
  const divisor = weights.reduce((a, b) => a + b, 0);
  if (!divisor) return weights.map((_, i) => (i === 0 ? total : 0));
  const exact = weights.map((w) => (total * w) / divisor),
    parts = exact.map(Math.floor);
  let left = total - parts.reduce((a, b) => a + b, 0);
  const order = exact
    .map((x, i) => ({ i, f: x - parts[i] }))
    .sort((a, b) => b.f - a.f);
  for (let i = 0; i < left; i++) parts[order[i % order.length].i]++;
  return parts;
}
