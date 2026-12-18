import React, { useEffect, useState } from "react";
import { Button } from "./UI.jsx";
import { rpc, isLive } from "../api.js";
import { money } from "../reportEngine.js";
import {
  demoOutstanding,
  filterOutstanding,
  outstandingDefaults,
  outstandingGroups,
  outstandingTotal,
  validateOutstanding,
} from "../outstanding.js";
import { isoDate } from "../dates.js";
import "./outstanding.css";

export default function OutstandingReport({
  workspace,
  config,
  onChange,
  onSave,
}) {
  const today = (isLive && workspace.session?.today) || isoDate(new Date());
  const f = { ...outstandingDefaults(today), ...config.outstanding };
  const [snapshot, setSnapshot] = useState(null),
    [error, setError] = useState(""),
    [reload, setReload] = useState(0),
    [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(""),
    [previewError, setPreviewError] = useState("");
  const key = `${workspace.company}|${f.asOf}`;
  const validation = validateOutstanding(f);
  useEffect(() => {
    if (!isLive) return;
    setError("");
    setSnapshot(null);
    if (!workspace.company || validation) return;
    const controller = new AbortController();
    rpc(
      "outstanding_data",
      { company: workspace.company, as_of: f.asOf },
      { signal: controller.signal },
    )
      .then((data) => {
        if (!Array.isArray(data.rows) || !data.currency)
          throw new Error("ERPNext returned an incomplete outstanding report.");
        if (!controller.signal.aborted) setSnapshot({ ...data, key });
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [key, reload, validation]);
  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);
  useEffect(() => {
    setPreview("");
  }, [key, f.from, f.to, f.customer, f.salesperson, f.territory, reload]);
  const data = isLive
    ? snapshot?.key === key
      ? snapshot
      : null
    : {
        rows: demoOutstanding(f.asOf || today),
        company: "ESAFE Demo Company",
        currency: "LKR",
        canExport: true,
      };
  const source = data?.rows || [];
  const rows = filterOutstanding(source, f),
    allTime = filterOutstanding(source, f, true);
  const groups = outstandingGroups(rows);
  const canPDF = rows.every((row) =>
    typeof row.canExport === "boolean"
      ? row.canExport
      : data?.canExport === true,
  );
  const blockedSources = [
    ...new Set(
      rows
        .filter((row) => row.canExport === false)
        .map((row) => row.doctype || "source documents"),
    ),
  ].join(", ");
  const permissionMessage = `PDF requires Print or Export permission for ${blockedSources || "the invoices and journals included in this report"}. Ask your ERPNext administrator to check those document permissions.`;
  const loading = isLive && !data && !error && !validation;
  const update = (patch) => onChange({ outstanding: { ...f, ...patch } });
  const people = [...new Set(source.map((r) => r.salesperson))].sort();
  const territories = [...new Set(source.map((r) => r.territory))].sort();
  const customers = [
    ...new Map(source.map((r) => [r.customerId, r.customer])).entries(),
  ].sort((a, b) => a[1].localeCompare(b[1]));
  const disabled =
    !rows.length || !!validation || loading || !!error || !canPDF || busy;
  const exportPDF = async (combined = false, showPreview = false) => {
    setBusy(true);
    setPreviewError("");
    try {
      const { createOutstandingPDF } = await import("../outstandingPdf.js");
      const pdf = createOutstandingPDF(rows, f, {
        company: data.company,
        currency: data.currency,
        combined,
        allTimeBalance: outstandingTotal(allTime),
      });
      if (showPreview) setPreview(URL.createObjectURL(pdf.output("blob")));
      else
        pdf.save(`outstanding-${combined ? "salespeople-" : ""}${f.asOf}.pdf`);
    } catch (e) {
      setPreviewError(`Could not generate PDF: ${e.message}`);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="outstanding-report">
      <div className="outstanding-toolbar">
        {isLive && (
          <label>
            Company
            <select
              aria-label="Outstanding company"
              value={workspace.company}
              onChange={(e) => workspace.setCompany(e.target.value)}
            >
              {workspace.session?.companies.map((c) => (
                <option key={c.name}>{c.name}</option>
              ))}
            </select>
          </label>
        )}
        <label>
          As-of date
          <input
            aria-label="As-of date"
            type="date"
            value={f.asOf}
            onChange={(e) => update({ asOf: e.target.value })}
          />
        </label>
        <label>
          Document From
          <input
            aria-label="Document From"
            type="date"
            value={f.from}
            onChange={(e) => update({ from: e.target.value })}
          />
        </label>
        <label>
          Document To
          <input
            aria-label="Document To"
            type="date"
            value={f.to}
            onChange={(e) => update({ to: e.target.value })}
          />
        </label>
        <Button onClick={() => update({ from: "", to: "" })}>All time</Button>
        <label>
          Salesperson
          <select
            aria-label="Outstanding salesperson"
            value={f.salesperson}
            onChange={(e) => update({ salesperson: e.target.value })}
          >
            <option value="">All salespeople</option>
            {people.map((p) => (
              <option key={p}>{p}</option>
            ))}
            {f.salesperson && !people.includes(f.salesperson) && (
              <option>{f.salesperson}</option>
            )}
          </select>
        </label>
        <label>
          Customer
          <select
            aria-label="Outstanding customer"
            value={f.customer}
            onChange={(e) => update({ customer: e.target.value })}
          >
            <option value="">All customers</option>
            {customers.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
            {f.customer && !customers.some(([id]) => id === f.customer) && (
              <option>{f.customer}</option>
            )}
          </select>
        </label>
        <label>
          Territory
          <select
            aria-label="Outstanding territory"
            value={f.territory}
            onChange={(e) => update({ territory: e.target.value })}
          >
            <option value="">All territories</option>
            {territories.map((t) => (
              <option key={t}>{t}</option>
            ))}
            {f.territory && !territories.includes(f.territory) && (
              <option>{f.territory}</option>
            )}
          </select>
        </label>
      </div>
      <div className="outstanding-actions">
        <Button
          variant="primary"
          disabled={disabled}
          title={
            !canPDF ? permissionMessage : "Download the selected report as PDF"
          }
          onClick={() => exportPDF()}
        >
          Export PDF
        </Button>
        <Button disabled={disabled} onClick={() => exportPDF(false, true)}>
          Preview PDF
        </Button>
        <Button disabled={disabled} onClick={() => exportPDF(true)}>
          Export salesperson sections PDF
        </Button>
        <Button
          onClick={() => {
            if (!config.outstanding) update({});
            onSave();
          }}
        >
          Save template
        </Button>
        {isLive && (
          <Button onClick={() => setReload((n) => n + 1)}>Refresh</Button>
        )}
      </div>
      {(validation || error || previewError) && (
        <p role="alert">{validation || error || previewError}</p>
      )}
      {loading ? (
        <p role="status">Loading complete outstanding balances...</p>
      ) : (
        !validation &&
        !error &&
        data && (
          <>
            <div className="outstanding-summary">
              <div>
                <span>Filtered outstanding ({data.currency})</span>
                <strong data-testid="outstanding-total">
                  {money(outstandingTotal(rows))}
                </strong>
              </div>
              <div>
                <span>
                  All-time outstanding through {f.asOf} ({data.currency})
                </span>
                <strong data-testid="outstanding-alltime">
                  {money(outstandingTotal(allTime))}
                </strong>
              </div>
              <div>
                <span>Customers / documents</span>
                <strong>
                  {new Set(rows.map((r) => r.customerId)).size} /{" "}
                  {new Set(rows.map((r) => r.number)).size}
                </strong>
              </div>
            </div>
            <p>
              Age is days since posting. Amounts and balances include tax.
              Salesperson amounts follow invoice sales-team shares. Unassigned
              journals appear separately. Unallocated payment advances are
              excluded.
            </p>
            {rows.length > 0 && !canPDF && (
              <p role="status">{permissionMessage}</p>
            )}
            {!rows.length ? (
              <p>No outstanding documents match these filters.</p>
            ) : (
              <div className="outstanding-table-wrap">
                <table className="outstanding-table">
                  <thead>
                    <tr>
                      {[
                        "Type",
                        "Date",
                        "Number",
                        "Memo",
                        "Aging",
                        "Amount",
                        "Balance",
                      ].map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {groups.map((territory) => (
                      <React.Fragment key={territory.name}>
                        <tr className="territory-row">
                          <th colSpan={7}>{territory.name}</th>
                        </tr>
                        {territory.customers.map((customer) => (
                          <React.Fragment key={customer.name}>
                            <tr className="customer-row">
                              <th colSpan={7}>{customer.name}</th>
                            </tr>
                            {customer.rows.map((r) => (
                              <tr key={r.id}>
                                <td>{r.type}</td>
                                <td>{r.date}</td>
                                <td>{r.number}</td>
                                <td>{r.memo}</td>
                                <td>{r.aging}</td>
                                <td>{money(r.amount)}</td>
                                <td>{money(r.balance)}</td>
                              </tr>
                            ))}
                            <tr className="subtotal-row">
                              <th colSpan={5}>Customer total</th>
                              <td>{money(customer.amount)}</td>
                              <td>{money(customer.balance)}</td>
                            </tr>
                          </React.Fragment>
                        ))}
                        <tr className="subtotal-row">
                          <th colSpan={6}>{territory.name} total</th>
                          <td>{money(territory.balance)}</td>
                        </tr>
                      </React.Fragment>
                    ))}
                    <tr className="grand-total-row">
                      <th colSpan={6}>GRAND TOTAL</th>
                      <td>{money(outstandingTotal(rows))}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </>
        )
      )}
      {preview && (
        <div className="outstanding-preview">
          <Button onClick={() => setPreview("")}>Close preview</Button>
          <iframe title="Outstanding PDF preview" src={preview} />
        </div>
      )}
    </section>
  );
}
