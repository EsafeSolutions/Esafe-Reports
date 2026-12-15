import React, { useState } from "react";
import {
  Pin,
  ArrowUp,
  ArrowDown,
  Columns3,
  CalendarDays,
  Bookmark,
  SlidersHorizontal,
  Check,
  Plus,
  ArrowRight,
  BookOpen,
  Table2,
  Download,
  Search,
} from "lucide-react";
import { Modal, Button } from "./UI.jsx";
import { dimensions } from "../data.js";
import { money, receivedFor } from "../reportEngine.js";
import { quickRanges, validDate } from "../dates.js";
import { isCommissionReport } from "../commissions.js";

export function DateDialog({
  config,
  onApply,
  onClose,
  isLive = false,
  today,
}) {
  const [from, setFrom] = useState(config.from),
    [to, setTo] = useState(config.to);
  const error =
    !validDate(from) || !validDate(to)
      ? "Choose both dates."
      : from > to
        ? "The end date must be on or after the start date."
        : Number(to.slice(0, 4)) - Number(from.slice(0, 4)) > 5
          ? "Choose a range of five years or less."
          : "";
  const presets = isLive
    ? quickRanges(today)
    : [
        ["Q4 2026", "2026-10-01", "2026-12-31"],
        ["December 2026", "2026-12-01", "2026-12-31"],
        ["November 2026", "2026-11-01", "2026-11-30"],
        ["Year 2026", "2026-01-01", "2026-12-31"],
      ];
  return (
    <Modal
      title="Choose your dates"
      subtitle="Change the period without rebuilding your report."
      onClose={onClose}
    >
      <div className="dialog-body">
        <div className="preset-grid">
          {presets.map(([label, f, t]) => (
            <button
              key={label}
              className={`preset ${from === f && to === t ? "chosen" : ""}`}
              onClick={() => {
                setFrom(f);
                setTo(t);
              }}
            >
              {label}
              {from === f && to === t && <Check size={15} />}
            </button>
          ))}
        </div>
        <div className="form-grid">
          <label>
            From date
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label>
            To date
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <p className="field-note">
          Dates include both the start and end day.{" "}
          {isLive
            ? "Large periods may need to be narrowed to keep calculations complete."
            : "Sample transactions are available for January–December 2026."}
        </p>
      </div>
      <footer className="modal-footer">
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="primary"
          disabled={!!error}
          onClick={() => onApply({ from, to })}
        >
          Apply dates
          <ArrowRight size={15} />
        </Button>
      </footer>
    </Modal>
  );
}
export function ColumnsDialog({ report, config, onChange, onClose }) {
  const [search, setSearch] = useState("");
  const order = config.order.length
    ? [...new Set([...config.order, ...report.allColumns.map((c) => c.key)])]
    : report.allColumns.map((c) => c.key);
  const ordered = [...report.allColumns].sort(
    (a, b) => order.indexOf(a.key) - order.indexOf(b.key),
  );
  const move = (key, d) => {
    const index = order.indexOf(key);
    const list = [...order];
    [list[index], list[index + d]] = [list[index + d], list[index]];
    onChange({ order: list });
  };
  return (
    <Modal
      title="Make the columns yours"
      subtitle="Choose what you see, reorder it, and keep key columns in view."
      onClose={onClose}
    >
      <div className="dialog-body">
        <div className="inline-note">
          <Pin size={16} />
          Pinned columns stay on the left when you scroll.
        </div>
        <div className="search-field">
          <Search size={16} />
          <input
            aria-label="Find a column"
            placeholder="Find a column..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="column-list">
          {ordered
            .filter(
              (c) =>
                c.label.toLowerCase().includes(search.toLowerCase()) &&
                (!config.custom?.columns ||
                  c.key === "name" ||
                  config.custom.columns.includes(c.key) ||
                  (c.key.startsWith("month-") &&
                    config.custom.columns.includes("months"))),
            )
            .map((c) => (
              <div className="column-option" key={c.key}>
                <label>
                  <input
                    type="checkbox"
                    checked={!config.hidden.includes(c.key)}
                    disabled={c.key === "name"}
                    onChange={(e) =>
                      onChange({
                        hidden: e.target.checked
                          ? config.hidden.filter((x) => x !== c.key)
                          : [...config.hidden, c.key],
                      })
                    }
                  />
                  {c.label}
                </label>
                <div>
                  <button
                    className={`icon-button ${config.pinnedColumns.includes(c.key) ? "active-icon" : ""}`}
                    aria-label={`${config.pinnedColumns.includes(c.key) ? "Unpin" : "Pin"} column ${c.label}`}
                    title="Pin or unpin column"
                    onClick={() =>
                      onChange({
                        pinnedColumns: config.pinnedColumns.includes(c.key)
                          ? config.pinnedColumns.filter((x) => x !== c.key)
                          : [...config.pinnedColumns, c.key],
                      })
                    }
                  >
                    <Pin size={15} />
                  </button>
                  <button
                    className="icon-button"
                    disabled={order.indexOf(c.key) === 0}
                    aria-label={`Move ${c.label} earlier`}
                    onClick={() => move(c.key, -1)}
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    className="icon-button"
                    disabled={order.indexOf(c.key) === order.length - 1}
                    aria-label={`Move ${c.label} later`}
                    onClick={() => move(c.key, 1)}
                  >
                    <ArrowDown size={14} />
                  </button>
                </div>
              </div>
            ))}
        </div>
      </div>
      <footer className="modal-footer">
        <Button
          onClick={() =>
            onChange({ hidden: [], pinnedColumns: ["name"], order: [] })
          }
        >
          Reset columns
        </Button>
        <Button variant="primary" onClick={onClose}>
          Done
        </Button>
      </footer>
    </Modal>
  );
}
export function PinDialog({ report, config, onChange, selected, onClose }) {
  const [query, setQuery] = useState("");
  const toggle = (id) =>
    onChange({
      pinnedRows: config.pinnedRows.includes(id)
        ? config.pinnedRows.filter((x) => x !== id)
        : [...config.pinnedRows, id],
    });
  return (
    <Modal
      title="Keep important rows in view"
      subtitle="Pinned rows appear first and stay visible as you scroll."
      onClose={onClose}
    >
      <div className="dialog-body">
        <div className="inline-note">
          <Pin size={16} />
          Use Columns to pin any column on the left.
        </div>
        {selected.length > 0 && (
          <Button
            icon={Pin}
            onClick={() =>
              onChange({
                pinnedRows: [...new Set([...config.pinnedRows, ...selected])],
              })
            }
          >
            Pin {selected.length} selected rows
          </Button>
        )}
        <div className="search-field">
          <Search size={16} />
          <input
            aria-label="Find a row to pin"
            placeholder="Find a row..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="column-list">
          {report.rows
            .filter((r) => r.name.toLowerCase().includes(query.toLowerCase()))
            .map((r) => (
              <label className="pin-option" key={r.id}>
                <input
                  type="checkbox"
                  checked={config.pinnedRows.includes(r.id)}
                  onChange={() => toggle(r.id)}
                />
                <span>{r.name}</span>
                <Pin size={15} />
              </label>
            ))}
          {!report.rows.length && (
            <p className="field-note">
              No rows in this date range. Change dates to find records.
            </p>
          )}
        </div>
      </div>
      <footer className="modal-footer">
        <Button onClick={() => onChange({ pinnedRows: [] })}>
          Unpin all rows
        </Button>
        <Button variant="primary" onClick={onClose}>
          Done
        </Button>
      </footer>
    </Modal>
  );
}
export function SaveDialog({
  config,
  onSave,
  onClose,
  isLive = false,
  busy = false,
}) {
  const [name, setName] = useState(config.custom?.name || "");
  const [keepDates, setKeepDates] = useState(true);
  return (
    <Modal
      title="Save as a template"
      subtitle="Your columns, pins, filters and view, ready to use again."
      onClose={onClose}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) onSave(name.trim(), keepDates);
        }}
      >
        <div className="dialog-body">
          <label>
            Template name
            <input
              autoComplete="off"
              placeholder="e.g. Monthly customer collections"
              maxLength={70}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>
          <label className="check-label">
            <input
              type="checkbox"
              checked={keepDates}
              onChange={(e) => setKeepDates(e.target.checked)}
            />
            Remember this date range
          </label>
          <p className="field-note">
            You can always change dates after opening a template. If unchecked,
            the template uses the dates of the report you are currently viewing.
          </p>
          <div className="inline-note">
            <Bookmark size={16} />
            {isLive
              ? "Saved privately in your ERPNext account. Available on your other devices."
              : "Private to this browser. Install on ERPNext to save templates to your account."}
          </div>
        </div>
        <footer className="modal-footer">
          <Button type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            type="submit"
            icon={Bookmark}
            disabled={!name.trim() || busy}
          >
            {busy ? "Saving…" : "Save template"}
          </Button>
        </footer>
      </form>
    </Modal>
  );
}
export function CreateDialog({ onCreate, onClose, config, isLive = false }) {
  const [name, setName] = useState(""),
    [dimension, setDimension] = useState("customer"),
    [columns, setColumns] = useState([
      "name",
      "months",
      "sales",
      "received",
      "outstanding",
    ]);
  const [view, setView] = useState("Spreadsheet");
  const choices = [
    ["months", "Monthly breakdown"],
    ["sales", "Total sales / purchases"],
    ["received", "Payments received / made"],
    ["outstanding", "Outstanding balance"],
    ["qty", "Quantity"],
    ["count", "Invoice count"],
    ["commission", "Calculated commission"],
  ];
  return (
    <Modal
      title="Create your own report"
      subtitle="No formulas or code needed. Start with a question you want answered."
      onClose={onClose}
      wide
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim())
            onCreate({
              name: name.trim(),
              dimension,
              columns:
                dimension === "supplier"
                  ? columns.filter((key) => key !== "commission")
                  : columns,
              view,
            });
        }}
      >
        <div className="dialog-body">
          <div className="form-step">
            <span>1</span>
            <div>
              <h3>Give your report a name</h3>
              <label className="sr-only" htmlFor="report-name">
                Report name
              </label>
              <input
                id="report-name"
                required
                maxLength={70}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Customer collections by month"
              />
            </div>
          </div>
          <div className="form-step">
            <span>2</span>
            <div>
              <h3>What would you like to group by?</h3>
              <div className="dimension-grid">
                {Object.entries(dimensions).map(([id, label]) => (
                  <button
                    type="button"
                    key={id}
                    className={`preset ${dimension === id ? "chosen" : ""}`}
                    onClick={() => setDimension(id)}
                  >
                    {label}
                    {dimension === id && <Check size={14} />}
                  </button>
                ))}
              </div>
              <p className="field-note">
                {dimension === "supplier"
                  ? isLive
                    ? "Uses submitted purchase invoices and supplier payments."
                    : "Uses sample purchase values and supplier payments."
                  : isLive
                    ? "Uses submitted sales invoices and their allocated receipts."
                    : "Uses sample sales invoices and their allocated receipts."}
              </p>
            </div>
          </div>
          <div className="form-step">
            <span>3</span>
            <div>
              <h3>Choose the information you need</h3>
              <div className="checkbox-grid">
                {choices
                  .filter(
                    ([key]) => dimension !== "supplier" || key !== "commission",
                  )
                  .map(([key, label]) => (
                    <label className="check-label" key={key}>
                      <input
                        type="checkbox"
                        checked={columns.includes(key)}
                        onChange={(e) =>
                          setColumns(
                            e.target.checked
                              ? [...columns, key]
                              : columns.filter((c) => c !== key),
                          )
                        }
                      />
                      {label}
                    </label>
                  ))}
              </div>
            </div>
          </div>
          <div className="form-step">
            <span>4</span>
            <div>
              <h3>Choose your starting view</h3>
              <select
                aria-label="Starting view"
                value={view}
                onChange={(e) => setView(e.target.value)}
              >
                {["Spreadsheet", "Table", "Summary"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
              <p className="field-note">
                Starts with your current dates. You can adjust dates, filters
                and columns afterwards.
              </p>
            </div>
          </div>
        </div>
        <footer className="modal-footer">
          <Button type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            type="submit"
            disabled={!name.trim() || columns.length < 2}
          >
            Create report
            <ArrowRight size={16} />
          </Button>
        </footer>
      </form>
    </Modal>
  );
}
const guides = [
  {
    icon: CalendarDays,
    title: "1. Choose your date range",
    text: "Click Date range above the report. Choose a quick preset or enter any start and end dates, then Apply dates. Both days are included. Empty periods show an empty report, not old totals.",
    action: "Choose dates",
    target: "dates",
  },
  {
    icon: SlidersHorizontal,
    title: "2. Find exactly what you need",
    text: "Use Salesperson and Territory to narrow the results. Find searches names, relationships and invoice numbers. Filters lets you set a minimum sales or purchase total. Summary numbers always follow your filters.",
    action: "Try filters",
    target: "filters",
  },
  {
    icon: Columns3,
    title: "3. Choose and arrange columns",
    text: "Open Columns. Tick the columns you want, use the arrows to change their order, and click a pin to keep a column on the left. The name column is always available. Click a heading to sort ascending or descending.",
    action: "Customize columns",
    target: "columns",
  },
  {
    icon: Pin,
    title: "4. Pin rows and columns",
    text: "Click the pin beside a customer or open Pin rows to choose records. Pinned rows stay at the top, even as you scroll. They still respect your filters. To pin multiple rows, select their checkboxes and choose Pin rows. Use Columns to pin columns.",
    action: "Try pinning rows",
    target: "pin",
  },
  {
    icon: Table2,
    title: "5. Switch to a simpler view",
    text: "Spreadsheet shows the full grid with horizontal scrolling. Table removes vertical grid lines and shows easy-to-read records on mobile. Summary compares totals visually. Click a record name to explore its transactions.",
  },
  {
    icon: Plus,
    title: "6. Build a custom report",
    text: "Choose Create a report, name it, select a grouping such as Customer or Supplier, then choose monthly totals, payments, quantities or commissions. Create the report, refine it, and save it as a template.",
    action: "Create a report",
    target: "create",
  },
  {
    icon: Bookmark,
    title: "7. Save and reuse a template",
    text: "Choose Save template to remember your grouping, columns, order, pins, sorting, filters, commission settings and view. Choose whether to remember the dates. Open it from Saved templates and adjust dates anytime. Templates are stored privately in this browser.",
    action: "Save this view",
    target: "save",
  },
  {
    icon: Download,
    title: "8. Export your results",
    text: "Export downloads all filtered rows and visible columns as an Excel-compatible CSV, including the totals row. It includes every page. Use your browser’s Print command to print the report or save a PDF.",
  },
];
export function GuideDialog({ onClose, onTry, isLive = false }) {
  return (
    <Modal
      title="A little guidance. A lot of possibilities."
      subtitle="Your quick guide to making reports feel like your own."
      onClose={onClose}
      wide
    >
      <div className="guide-body">
        <div className="guide-intro">
          <BookOpen size={23} />
          <div>
            <strong>Start simple. Customize when you need to.</strong>
            <p>
              Choose a report, set your dates, and explore. Everything else is
              optional.
            </p>
          </div>
        </div>
        {guides.map((g) => (
          <article className="guide-item" key={g.title}>
            <g.icon size={20} />
            <div>
              <h3>{g.title}</h3>
              <p>
                {isLive
                  ? g.text.replace(
                      "Templates are stored privately in this browser.",
                      "Templates are saved privately in your ERPNext account.",
                    )
                  : g.text}
              </p>
              {g.action && (
                <button className="text-button" onClick={() => onTry(g.target)}>
                  {g.action}
                  <ArrowRight size={14} />
                </button>
              )}
            </div>
          </article>
        ))}
        <section className="guide-definitions">
          <h3>How the reports calculate numbers</h3>
          <p>
            Sales are net invoice values, excluding taxes.{" "}
            {isLive
              ? "Receipts and ledger balances include taxes. Received means"
              : "Received means"}
            allocated receipts on the selected invoices up to the end date;
            outstanding is their remaining balance. Collections uses receipt
            dates instead of invoice dates. Supplier reports use purchase
            invoices and supplier payments. Invoice and collection commissions
            are shown separately. Collection commission uses the net-of-tax
            proportion of received amounts. Set each salesperson’s rates and
            target in Rates & targets, then save them as a template. Target
            bonus can use all sales after target, only excess sales, or a fixed
            amount.
          </p>
          <p>
            {isLive
              ? "Salesperson allocations follow invoice contribution percentages. Outstanding comes from the payment ledger at your end date, including credits and journal adjustments. Unallocated advances are excluded from collections. The report library opens native ERPNext reports with all of their own filters. Templates are private to your ERPNext account."
              : "This workspace has sample transactions for 2026. Install the included Frappe app for live invoices, payment ledger balances, company currencies, shared sales allocations and account-based templates."}
          </p>
        </section>
      </div>
    </Modal>
  );
}
export function DetailDialog({
  row,
  report,
  config,
  onClose,
  isLive = false,
  currency = "LKR",
}) {
  const supplier = report.definition.dimension === "supplier";
  const commissionPeriod = !supplier && isCommissionReport(config);
  return (
    <Modal
      title={row.name}
      subtitle={`${row.count} ${isLive ? "" : "sample "}invoices · ${config.from} to ${config.to}`}
      onClose={onClose}
      wide
    >
      <div className="dialog-body">
        <div className="detail-metrics">
          <div>
            <small>{supplier ? "Purchases" : "Sales"}</small>
            <strong>
              {currency} {money(row.sales)}
            </strong>
          </div>
          <div>
            <small>{supplier ? "Paid" : "Received"}</small>
            <strong>
              {currency} {money(row.received)}
            </strong>
          </div>
          <div>
            <small>Outstanding</small>
            <strong>
              {currency} {money(row.outstanding)}
            </strong>
          </div>
        </div>
        <h3>Relationships</h3>
        <div className="relationship-list">
          {["customer", "salesperson", "territory", "product", "supplier"]
            .filter((k) => k !== report.definition.dimension)
            .map((k) => (
              <div key={k}>
                <small>{dimensions[k]}</small>
                <span>
                  {[...new Set(row.records.map((t) => t[k]))].join(" · ")}
                </span>
              </div>
            ))}
        </div>
        <h3>Invoice details</h3>
        <div className="detail-table-scroll">
          <table className="detail-table">
            <thead>
              <tr>
                <th>Invoice / customer</th>
                <th>Date</th>
                <th>Product</th>
                <th className="numeric">
                  {supplier ? "Purchases" : "Sales"} ({currency})
                </th>
                <th className="numeric">
                  {supplier ? "Paid" : "Received"} ({currency})
                </th>
              </tr>
            </thead>
            <tbody>
              {row.records.map((t) => (
                <tr key={t.id}>
                  <td>
                    <strong>
                      {isLive ? (
                        <a
                          target="_blank"
                          rel="noopener noreferrer"
                          href={`/app/${supplier ? "purchase-invoice" : "sales-invoice"}/${encodeURIComponent(t.invoiceId)}`}
                        >
                          {t.invoiceId}
                        </a>
                      ) : supplier ? (
                        t.id.replace("SINV", "PINV")
                      ) : (
                        t.id
                      )}
                    </strong>
                    <small>{t.customer}</small>
                  </td>
                  <td>{t.date}</td>
                  <td>{t.product}</td>
                  <td className="numeric">
                    {money(
                      commissionPeriod &&
                        (t.date < config.from || t.date > config.to)
                        ? 0
                        : supplier
                          ? t.cost
                          : t.amount,
                    )}
                  </td>
                  <td className="numeric">
                    {money(
                      t.receipts
                        ? receivedFor(
                            t,
                            config.report === "collections" || commissionPeriod
                              ? config.from
                              : "",
                            config.to,
                          )
                        : supplier
                          ? t.purchasePaid
                          : t.receiptDate <= config.to
                            ? t.paid
                            : 0,
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="field-note">
          {isLive
            ? "Each row is an item/salesperson allocation. Open an invoice to review its original ERPNext document."
            : "Demonstration records only. Names show relationships, and amounts are calculated from the sample ledger."}
        </p>
      </div>
    </Modal>
  );
}
