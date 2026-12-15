export function isoDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function currentPeriod(today) {
  const d = today ? new Date(today + "T12:00:00") : new Date();
  return {
    from: isoDate(new Date(d.getFullYear(), d.getMonth(), 1)),
    to: isoDate(d),
  };
}
export function quickRanges(today) {
  const d = today ? new Date(today + "T12:00:00") : new Date();
  const y = d.getFullYear(),
    m = d.getMonth();
  return [
    ["This month", isoDate(new Date(y, m, 1)), isoDate(d)],
    ["Last month", isoDate(new Date(y, m - 1, 1)), isoDate(new Date(y, m, 0))],
    [
      "This quarter",
      isoDate(new Date(y, Math.floor(m / 3) * 3, 1)),
      isoDate(d),
    ],
    ["This year", `${y}-01-01`, isoDate(d)],
  ];
}
export function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const d = new Date(value + "T12:00:00Z");
  return !Number.isNaN(d.valueOf()) && d.toISOString().slice(0, 10) === value;
}
