import React, { useEffect, useState } from "react";
import { Search, ExternalLink, RefreshCw, Library } from "lucide-react";
import { rpc, nativeReportURL } from "../api.js";
import { Button, Empty } from "./UI.jsx";

export default function ReportLibrary({ isLive, onConnect }) {
  const [reports, setReports] = useState([]),
    [query, setQuery] = useState(""),
    [type, setType] = useState(""),
    [status, setStatus] = useState("loading"),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!isLive) return;
    let active = true;
    setStatus("loading");
    rpc("report_catalog")
      .then((data) => {
        if (active) {
          setReports(data);
          setStatus("ready");
        }
      })
      .catch((e) => {
        if (active) {
          setError(e.message);
          setStatus("error");
        }
      });
    return () => {
      active = false;
    };
  }, [isLive, retry]);
  if (!isLive)
    return (
      <Empty
        title="Your complete ERPNext report library"
        text="Install ESAFE Reports on ERPNext 16 to browse every report your account is allowed to access, including accounting, stock, purchasing, query and script reports."
        action={
          <Button variant="primary" onClick={onConnect}>
            Connect ERPNext
          </Button>
        }
      />
    );
  if (status === "error")
    return (
      <Empty
        title="Could not load reports"
        text={error}
        action={
          <Button onClick={() => setRetry((n) => n + 1)}>Try again</Button>
        }
      />
    );
  const visible = reports.filter(
    (r) =>
      (!type || r.type === type) &&
      `${r.name} ${r.module} ${r.doctype}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    <section className="library-page">
      <div className="templates-toolbar">
        <div className="search-field">
          <Search size={16} />
          <input
            aria-label="Find ERPNext report"
            placeholder="Find any ERPNext report..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select
          aria-label="Report type"
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          <option value="">All report types</option>
          {[
            "Report Builder",
            "Query Report",
            "Script Report",
            "Custom Report",
          ].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <Button icon={RefreshCw} onClick={() => setRetry((n) => n + 1)}>
          Refresh
        </Button>
      </div>
      <div className="inline-note">
        <Library size={18} />
        <p>
          Reports open in ERPNext with their full filters, charts,
          prepared-report support and access controls. Use the simplified
          summaries here for spreadsheet customization.
        </p>
      </div>
      {status === "loading" ? (
        <div className="loading-state" role="status">
          Loading your permitted reports…
        </div>
      ) : (
        <>
          <p className="field-note library-count">
            {visible.length} accessible reports
          </p>
          <div className="native-report-list">
            {visible.map((r) => (
              <article key={r.name}>
                <div>
                  <h3>{r.name}</h3>
                  <p>
                    {r.module} · {r.doctype} · {r.type}
                  </p>
                </div>
                <a
                  className="button"
                  target="_blank"
                  rel="noopener noreferrer"
                  href={nativeReportURL(r)}
                >
                  Open in ERPNext
                  <ExternalLink size={14} />
                </a>
              </article>
            ))}
          </div>
          {!visible.length && (
            <Empty
              title="No matching reports"
              text="Change your search or report type. Your ERPNext permissions control which reports appear."
            />
          )}
        </>
      )}
    </section>
  );
}
