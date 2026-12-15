import React, { useState } from "react";
import {
  Pin,
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  ArrowUpRight,
} from "lucide-react";
import { money, number } from "../reportEngine.js";
import { Empty, Button } from "./UI.jsx";
const value = (row, c) =>
  c.type === "money"
    ? money(row[c.key] || 0)
    : c.type === "percent"
      ? number(row[c.key] || 0) + "%"
      : c.type === "number"
        ? number(row[c.key] || 0)
        : row[c.key];
export default function ReportTable({
  report,
  config,
  onChange,
  selected,
  setSelected,
  onDetail,
  currency = "LKR",
}) {
  const [page, setPage] = useState(1);
  const [cell, setCell] = useState(null);
  const pageSize = Math.max(
    1,
    8 - report.rows.filter((r) => config.pinnedRows.includes(r.id)).length,
  );
  const signature = JSON.stringify([config, report.rows.length]);
  const [previous, setPrevious] = useState(signature);
  if (previous !== signature) {
    setPrevious(signature);
    setPage(1);
  }
  const { rows, columns, totals } = report;
  const pinned = rows.filter((r) => config.pinnedRows.includes(r.id));
  const rest = rows.filter((r) => !config.pinnedRows.includes(r.id));
  const pages = Math.max(1, Math.ceil(rest.length / pageSize));
  const current = Math.min(page, pages);
  const visible = [
    ...pinned,
    ...rest.slice((current - 1) * pageSize, current * pageSize),
  ];
  let left = 72;
  const offsets = {};
  columns.forEach((c) => {
    if (config.pinnedColumns.includes(c.key)) {
      offsets[c.key] = left;
      left += c.width;
    }
  });
  const toggle = (id) =>
    setSelected(
      selected.includes(id)
        ? selected.filter((x) => x !== id)
        : [...selected, id],
    );
  const pin = (id) =>
    onChange({
      pinnedRows: config.pinnedRows.includes(id)
        ? config.pinnedRows.filter((x) => x !== id)
        : [...config.pinnedRows, id],
    });
  const sort = (key) =>
    onChange({
      sort: {
        key,
        direction: config.sort.key === key ? -config.sort.direction : 1,
      },
    });
  if (!rows.length)
    return (
      <Empty
        action={
          <Button
            onClick={() =>
              onChange({ search: "", min: 0, salesperson: "", territory: "" })
            }
          >
            Clear filters
          </Button>
        }
      />
    );
  if (config.view === "Summary")
    return (
      <div className="summary-view">
        <div className="summary-axis">
          <span>{report.definition.title}</span>
          <span>
            {config.report === "collections" ? "Received" : "Total value"} ·{" "}
            {currency}
          </span>
        </div>
        {rows.map((r, i) => (
          <button className="chart-row" key={r.id} onClick={() => onDetail(r)}>
            <span className="chart-label">
              <span className={`initial color-${i % 6}`}>{r.name[0]}</span>
              {r.name}
            </span>
            <span className="bar-track">
              <span
                style={{
                  width: `${Math.max(1, ((config.report === "collections" ? r.received : r.sales) / Math.max(...rows.map((x) => (config.report === "collections" ? x.received : x.sales)), 1)) * 100)}%`,
                }}
              />
            </span>
            <strong>
              {money(config.report === "collections" ? r.received : r.sales)}
            </strong>
            <ArrowUpRight size={15} />
          </button>
        ))}
      </div>
    );
  return (
    <>
      <div
        className={`table-scroll ${config.view === "Table" ? "simple-table" : ""}`}
        tabIndex={0}
        role="region"
        aria-label="Report spreadsheet, scroll horizontally for more columns"
      >
        <table
          className="report-table"
          style={{ minWidth: 72 + columns.reduce((s, c) => s + c.width, 0) }}
        >
          <colgroup>
            <col style={{ width: 38 }} />
            <col style={{ width: 34 }} />
            {columns.map((c) => (
              <col key={c.key} style={{ width: c.width }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th className="selection-col">
                <input
                  type="checkbox"
                  aria-label="Select all visible rows"
                  checked={
                    visible.length > 0 &&
                    visible.every((r) => selected.includes(r.id))
                  }
                  onChange={(e) =>
                    setSelected(
                      e.target.checked
                        ? [
                            ...new Set([
                              ...selected,
                              ...visible.map((r) => r.id),
                            ]),
                          ]
                        : selected.filter(
                            (id) => !visible.some((r) => r.id === id),
                          ),
                    )
                  }
                />
              </th>
              <th className="number-col">#</th>
              {columns.map((c) => (
                <th
                  key={c.key}
                  className={`${c.type !== "text" ? "numeric" : ""} ${offsets[c.key] != null ? "frozen-column" : ""}`}
                  style={offsets[c.key] != null ? { left: offsets[c.key] } : {}}
                  aria-sort={
                    config.sort.key === c.key
                      ? config.sort.direction === 1
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                >
                  <button
                    onClick={() => sort(c.key)}
                    title={`Sort by ${c.label}`}
                  >
                    {c.label}
                    {offsets[c.key] != null && <Pin size={11} />}{" "}
                    {config.sort.key === c.key &&
                      (config.sort.direction === 1 ? (
                        <ArrowUp size={12} />
                      ) : (
                        <ArrowDown size={12} />
                      ))}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((r, i) => {
              const isPinned = config.pinnedRows.includes(r.id);
              const pinnedIndex = pinned.findIndex((p) => p.id === r.id);
              return (
                <tr
                  key={r.id}
                  className={`${isPinned ? "pinned-row" : ""} ${selected.includes(r.id) ? "selected-row" : ""}`}
                  style={
                    isPinned
                      ? {
                          "--pin-index": pinnedIndex,
                          "--pin-top": `${40 + pinnedIndex * 49}px`,
                        }
                      : {}
                  }
                >
                  <td className="selection-col">
                    <input
                      type="checkbox"
                      aria-label={`Select ${r.name}`}
                      checked={selected.includes(r.id)}
                      onChange={() => toggle(r.id)}
                    />
                  </td>
                  <td className="number-col">
                    {isPinned ? <Pin size={12} /> : rest.indexOf(r) + 1}
                  </td>
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      tabIndex={0}
                      onFocus={() => setCell(`${r.id}:${c.key}`)}
                      className={`${c.type !== "text" ? "numeric" : ""} ${c.key === "name" ? "name-cell" : ""} ${offsets[c.key] != null ? "frozen-column" : ""} ${cell === `${r.id}:${c.key}` ? "focused-cell" : ""}`}
                      style={
                        offsets[c.key] != null ? { left: offsets[c.key] } : {}
                      }
                    >
                      {c.key === "name" ? (
                        <div className="customer-cell">
                          <span
                            className={`initial color-${rows.indexOf(r) % 6}`}
                          >
                            {r.name[0]}
                          </span>
                          <button
                            className="record-link"
                            onClick={() => onDetail(r)}
                          >
                            {r.name}
                          </button>
                          <button
                            className={`row-pin ${isPinned ? "is-pinned" : ""}`}
                            aria-label={`${isPinned ? "Unpin" : "Pin"} ${r.name}`}
                            onClick={() => pin(r.id)}
                          >
                            <Pin size={14} />
                          </button>
                        </div>
                      ) : (
                        <span title={String(value(r, c))}>{value(r, c)}</span>
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td className="selection-col" />
              <td className="number-col" />
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={`${c.type !== "text" ? "numeric" : ""} ${offsets[c.key] != null ? "frozen-column" : ""}`}
                  style={offsets[c.key] != null ? { left: offsets[c.key] } : {}}
                >
                  {c.key === "name"
                    ? "Total"
                    : c.type === "money"
                      ? money(totals[c.key])
                      : c.type === "number"
                        ? number(totals[c.key])
                        : ""}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      <footer className="table-footer">
        <span>
          Showing {visible.length} of {rows.length} {report.definition.entity}
          {pinned.length > 0 && (
            <span className="muted"> · {pinned.length} pinned</span>
          )}
        </span>
        <div className="pagination">
          <button
            aria-label="Previous page"
            disabled={current === 1}
            onClick={() => setPage(current - 1)}
          >
            <ChevronLeft size={16} />
          </button>
          {Array.from({ length: pages }, (_, i) => (
            <button
              key={i}
              aria-label={`Page ${i + 1}`}
              aria-current={current === i + 1 ? "page" : undefined}
              className={current === i + 1 ? "current" : ""}
              onClick={() => setPage(i + 1)}
            >
              {i + 1}
            </button>
          ))}
          <button
            aria-label="Next page"
            disabled={current === pages}
            onClick={() => setPage(current + 1)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </footer>
      <div className="mobile-records">
        {visible.map((r, i) => (
          <article key={r.id}>
            <div className="mobile-record-head">
              <span className={`initial color-${i % 6}`}>{r.name[0]}</span>
              <button className="record-link" onClick={() => onDetail(r)}>
                {r.name}
              </button>
              <button
                className="icon-button"
                aria-label={`${config.pinnedRows.includes(r.id) ? "Unpin" : "Pin"} ${r.name}`}
                onClick={() => pin(r.id)}
              >
                <Pin
                  size={15}
                  fill={
                    config.pinnedRows.includes(r.id) ? "currentColor" : "none"
                  }
                />
              </button>
            </div>
            <div className="mobile-values">
              {columns
                .filter((c) => c.type !== "text" && !c.key.startsWith("month-"))
                .map((c) => (
                  <div key={c.key}>
                    <small>{c.label}</small>
                    <strong>{value(r, c)}</strong>
                  </div>
                ))}
            </div>
            <button className="text-button" onClick={() => onDetail(r)}>
              View transactions <ArrowUpRight size={13} />
            </button>
          </article>
        ))}
      </div>
    </>
  );
}
