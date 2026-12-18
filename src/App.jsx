import React, {
  useState,
  useMemo,
  useEffect,
  useCallback,
  useRef,
} from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Columns3,
  Download,
  Filter,
  LayoutGrid,
  List,
  Menu,
  Pin,
  Plus,
  Search,
  Sparkles,
  Table2,
  ChartNoAxesColumn,
  Trash2,
  X,
  RefreshCw,
} from "lucide-react";
import Sidebar from "./components/Sidebar.jsx";
import ReportTable from "./components/ReportTable.jsx";
import { Button, Modal, Empty, Toast } from "./components/UI.jsx";
import {
  DateDialog,
  ColumnsDialog,
  PinDialog,
  SaveDialog,
  CreateDialog,
  GuideDialog,
  DetailDialog,
} from "./components/Dialogs.jsx";
import { reports, initialConfig } from "./data.js";
import useWorkspace from "./useWorkspace.js";
import { isLive, templateRepository } from "./api.js";
import ReportLibrary from "./components/ReportLibrary.jsx";
import OutstandingReport from "./components/OutstandingReport.jsx";
import {
  CommissionSummary,
  CommissionSettingsDialog,
} from "./components/CommissionSettings.jsx";
import { WorkspaceDialog } from "./components/WorkspaceDialog.jsx";
import { currentPeriod } from "./dates.js";
import { buildReport, money, number, toCSV } from "./reportEngine.js";
import {
  loadConfig,
  loadTemplates,
  storeConfig,
  storeTemplates,
  sanitizeConfig,
} from "./storage.js";

const dateLabel = (from, to) => {
  const fmt = (d) =>
    new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  return `${fmt(from)} – ${fmt(to)}`;
};
export default function App() {
  const [config, setConfig] = useState(() =>
      isLive
        ? sanitizeConfig({
            ...initialConfig,
            ...currentPeriod(),
            commissionSettings: {
              invoiceRate: 0,
              collectionRate: 0,
              target: 0,
              bonusRate: 0,
              fixedBonus: 0,
            },
          })
        : loadConfig(),
    ),
    [templates, setTemplates] = useState(() => (isLive ? [] : loadTemplates())),
    [page, setPage] = useState("report"),
    [dialog, setDialog] = useState(null),
    [mobileNav, setMobileNav] = useState(false),
    [selected, setSelected] = useState([]),
    [toast, setToast] = useState(""),
    [templateSearch, setTemplateSearch] = useState("");
  const [templateError, setTemplateError] = useState(""),
    [templateLoading, setTemplateLoading] = useState(isLive),
    [templateBusy, setTemplateBusy] = useState(false);
  const workspace = useWorkspace(config);
  const { salespeople, territories, currency } = workspace;
  const searchRef = useRef(null);
  const toastTimer = useRef(null);
  const notify = useCallback((text) => {
    setToast(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 4200);
  }, []);
  const onChange = useCallback(
    (patch) => setConfig((prev) => ({ ...prev, ...patch })),
    [],
  );
  const close = useCallback(() => setDialog(null), []);
  const report = useMemo(
    () => buildReport(config, workspace.transactions),
    [config, workspace.transactions],
  );
  const { definition, rows, totals } = report;
  useEffect(() => {
    if (!isLive) storeConfig(config);
    setSelected([]);
  }, [config]);
  useEffect(() => {
    if (!isLive || !workspace.session) return;
    let active = true;
    setTemplateLoading(true);
    templateRepository
      .list()
      .then((items) => {
        if (active) {
          setTemplates(
            items.map((t) => ({ ...t, config: sanitizeConfig(t.config) })),
          );
          setTemplateError("");
        }
      })
      .catch((e) => {
        if (active) setTemplateError(e.message);
      })
      .finally(() => {
        if (active) setTemplateLoading(false);
      });
    return () => {
      active = false;
    };
  }, [workspace.session]);
  useEffect(() => () => clearTimeout(toastTimer.current), []);
  useEffect(() => {
    const handle = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    document.addEventListener("keydown", handle);
    return () => document.removeEventListener("keydown", handle);
  }, []);
  const navigate = (id) => {
    setMobileNav(false);
    if (
      id === "overview" ||
      id === "templates" ||
      id === "library" ||
      id === "outstanding"
    ) {
      setPage(id);
      return;
    }
    setPage("report");
    setConfig((c) => ({
      ...c,
      report: id,
      ...(id === "supplier" || c.report === "supplier"
        ? { salesperson: "", territory: "" }
        : {}),
      custom: null,
      search: "",
      min: 0,
      pinnedRows: [],
      hidden: [],
      order: [],
      pinnedColumns: ["name"],
      sort: { key: "name", direction: 1 },
    }));
  };
  const open = (id) => {
    setMobileNav(false);
    setDialog(id);
  };
  const exportCSV = () => {
    const csv = toCSV(report.columns, rows, totals);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${definition.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${config.from}-${config.to}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify(`Exported ${rows.length} rows, including all pages.`);
  };
  const saveTemplate = async (name, keepDates) => {
    if (templateBusy) return;
    setTemplateBusy(true);
    const entry = {
      id: crypto.randomUUID(),
      name,
      created: new Date().toISOString(),
      keepDates,
      config: {
        ...config,
        company: workspace.company,
        search: "",
        outstandingPage: page === "outstanding",
      },
    };
    try {
      const saved = isLive ? await templateRepository.save(entry) : entry;
      const list = [saved, ...templates];
      if (!isLive && !storeTemplates(list))
        throw new Error(
          "Browser storage is full or unavailable. Template was not saved.",
        );
      setTemplates(list);
      close();
      notify(`“${name}” saved to your templates.`);
    } catch (error) {
      notify(error.message);
    } finally {
      setTemplateBusy(false);
    }
  };
  const loadTemplate = (t) => {
    if (isLive && t.config.company) {
      if (
        !workspace.session?.companies.some((c) => c.name === t.config.company)
      ) {
        notify("You no longer have access to the template’s company.");
        return;
      }
      workspace.setCompany(t.config.company);
    }
    setConfig(
      sanitizeConfig({
        ...t.config,
        ...(t.keepDates === false
          ? {
              from: config.from,
              to: config.to,
              outstanding: {
                ...t.config.outstanding,
                asOf:
                  config.outstanding?.asOf ||
                  workspace.session?.today ||
                  new Date().toISOString().slice(0, 10),
                from: config.outstanding?.from || "",
                to: config.outstanding?.to || "",
              },
            }
          : {}),
        search: "",
      }),
    );
    setPage(t.config.outstandingPage ? "outstanding" : "report");
    notify(`Opened “${t.name}”. You can change the dates anytime.`);
  };
  const deleteTemplate = async (id) => {
    if (templateBusy) return;
    setTemplateBusy(true);
    const list = templates.filter((t) => t.id !== id);
    try {
      if (isLive) await templateRepository.remove(id);
      else if (!storeTemplates(list))
        throw new Error("Could not update browser storage.");
      setTemplates(list);
      notify("Template removed. Your current report is unchanged.");
    } catch (error) {
      notify(error.message);
    } finally {
      setTemplateBusy(false);
    }
  };
  const createReport = (c) => {
    setConfig((prev) => ({
      ...initialConfig,
      from: prev.from,
      to: prev.to,
      commissionSettings: prev.commissionSettings,
      report: c.dimension === "supplier" ? "supplier" : "customer",
      view: c.view,
      custom: { name: c.name, dimension: c.dimension, columns: c.columns },
    }));
    setPage("report");
    close();
    notify("Your report is ready. Refine it, then save as a template.");
  };
  const supplier = definition.dimension === "supplier";
  const collections = config.report === "collections";
  const active = page === "report" ? config.report : page;
  const isCommission =
    config.report === "commission" ||
    config.custom?.columns?.includes("commission");
  const visibleName =
    page === "outstanding"
      ? "Outstanding / A/R Aging"
      : page === "library"
        ? "ERPNext report library"
        : page === "templates"
          ? "Saved templates"
          : page === "overview"
            ? "Overview"
            : definition.name;
  return (
    <div className="app-shell">
      <Sidebar
        active={config.custom && page === "report" ? "custom" : active}
        onNavigate={navigate}
        onCreate={() => open("create")}
        onGuide={() => open("guide")}
        count={templates.length}
        open={mobileNav}
        onClose={() => setMobileNav(false)}
        session={workspace.session}
        isLive={isLive}
      />
      <div className="main-shell">
        <header className="topbar">
          <button
            className="icon-button mobile-menu"
            aria-label="Open navigation"
            onClick={() => setMobileNav(true)}
          >
            <Menu size={21} />
          </button>
          <div className="breadcrumb">
            <span>Reports</span>
            <ChevronRight size={14} />
            <strong>{visibleName}</strong>
          </div>
          <div className="topbar-right">
            <button
              className="workspace-button"
              onClick={() => open("workspace")}
            >
              <span className="demo-dot" />
              {isLive ? "ERPNext 16" : "Demo workspace"}
              <ChevronDown size={14} />
            </button>
            <span className="topbar-divider" />
            <span className="avatar small">
              {workspace.session?.fullName?.[0] || "E"}
            </span>
          </div>
        </header>
        <main>
          <div className="page-heading">
            <div>
              <h1>{visibleName}</h1>
              <p>
                {page === "templates"
                  ? "Your best report setups. Ready when you are."
                  : page === "overview"
                    ? "A clear starting point for every business question."
                    : config.custom
                      ? "Your report, your way. Adjust dates and filters anytime."
                      : page === "outstanding"
                        ? "Customer-wise outstanding balances, aging and PDF export."
                        : definition.subtitle}
              </p>
            </div>
            <div className="heading-actions">
              {page === "report" ? (
                <>
                  <Button
                    icon={Download}
                    onClick={exportCSV}
                    disabled={!rows.length || !workspace.canExport}
                    title={
                      workspace.canExport
                        ? "Export all filtered rows"
                        : "Export permission is required in ERPNext"
                    }
                  >
                    Export
                  </Button>
                  <Button
                    icon={Bookmark}
                    variant="primary"
                    onClick={() => open("save")}
                    disabled={
                      templateLoading ||
                      !!templateError ||
                      workspace.loading ||
                      !!workspace.error
                    }
                  >
                    Save template
                  </Button>
                </>
              ) : (
                <Button
                  icon={Plus}
                  variant="primary"
                  onClick={() => open("create")}
                >
                  Create a report
                </Button>
              )}
            </div>
          </div>
          {page === "outstanding" && (
            <OutstandingReport
              workspace={workspace}
              config={config}
              onChange={onChange}
              onSave={() => open("save")}
            />
          )}
          {page === "report" && (
            <>
              {isLive && (
                <section className="connection-bar">
                  <label>
                    Company
                    <select
                      aria-label="Company"
                      value={workspace.company}
                      onChange={(e) => {
                        workspace.setCompany(e.target.value);
                        onChange({ salesperson: "", territory: "" });
                      }}
                    >
                      {workspace.session?.companies.map((c) => (
                        <option key={c.name}>{c.name}</option>
                      ))}
                    </select>
                  </label>
                  <span className="live-label">
                    Live ERPNext · {currency || "Loading currency…"}
                  </span>
                  <Button
                    icon={RefreshCw}
                    onClick={workspace.refresh}
                    disabled={workspace.loading}
                  >
                    Refresh
                  </Button>
                </section>
              )}
              <section className="filter-bar" aria-label="Report filters">
                <label className="date-filter">
                  Date range
                  <button
                    className="select-button"
                    onClick={() => open("dates")}
                  >
                    <CalendarDays size={16} />
                    <span>{dateLabel(config.from, config.to)}</span>
                    <ChevronDown size={14} />
                  </button>
                </label>
                <label>
                  Salesperson
                  <select
                    aria-label="Filter by salesperson"
                    value={config.salesperson}
                    onChange={(e) => onChange({ salesperson: e.target.value })}
                  >
                    <option value="">All salespeople</option>
                    {salespeople.map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Territory
                  <select
                    aria-label="Filter by territory"
                    value={config.territory}
                    onChange={(e) => onChange({ territory: e.target.value })}
                  >
                    <option value="">All territories</option>
                    {territories.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
                <button
                  className="reset-button"
                  onClick={() => {
                    onChange({
                      ...(isLive
                        ? currentPeriod(workspace.session?.today)
                        : { from: initialConfig.from, to: initialConfig.to }),
                      salesperson: "",
                      territory: "",
                      search: "",
                      min: 0,
                    });
                    notify(
                      isLive
                        ? "Filters reset to the current month."
                        : "Filters reset to October–December 2026.",
                    );
                  }}
                >
                  Reset
                </button>
              </section>
              {workspace.loading ? (
                <div className="loading-state" role="status">
                  Loading complete ERPNext invoice and payment data…
                </div>
              ) : workspace.error ? (
                <Empty
                  title="Could not load this report"
                  text={workspace.error}
                  action={
                    <>
                      <Button onClick={workspace.refresh}>Try again</Button>{" "}
                      <a
                        className="button"
                        href="/login?redirect-to=/esafe-reports"
                      >
                        Sign in to ERPNext
                      </a>
                    </>
                  }
                />
              ) : (
                <>
                  <section className="metrics" aria-label="Report totals">
                    <div>
                      <span>{supplier ? "Net purchases" : "Net sales"}</span>
                      <strong>
                        <small>{currency}</small> {money(totals.sales || 0)}
                      </strong>
                    </div>
                    <div>
                      <span>
                        {supplier ? "Payments made" : "Payments received"}
                      </span>
                      <strong>
                        <small>{currency}</small> {money(totals.received || 0)}
                      </strong>
                    </div>
                    <div>
                      <span>Outstanding</span>
                      <strong>
                        <small>{currency}</small>{" "}
                        {money(totals.outstanding || 0)}
                      </strong>
                    </div>
                    <div>
                      <span>
                        {definition.entity[0].toUpperCase() +
                          definition.entity.slice(1)}
                      </span>
                      <strong>{number(rows.length)}</strong>
                    </div>
                  </section>
                  {isCommission && (
                    <CommissionSummary
                      totals={totals}
                      currency={currency}
                      onSettings={() => open("commissionSettings")}
                    />
                  )}
                  <section className="report-region">
                    <div className="report-heading">
                      <div>
                        <h2>{definition.title}</h2>
                        <p>
                          {rows.length} {definition.entity} <span>·</span>{" "}
                          {new Date(
                            config.from + "T00:00:00Z",
                          ).toLocaleDateString("en-GB", {
                            month: "short",
                            year: "numeric",
                            timeZone: "UTC",
                          })}{" "}
                          –{" "}
                          {new Date(
                            config.to + "T00:00:00Z",
                          ).toLocaleDateString("en-GB", {
                            month: "short",
                            year: "numeric",
                            timeZone: "UTC",
                          })}
                        </p>
                      </div>
                      <div
                        className="view-switch"
                        role="group"
                        aria-label="Report view"
                      >
                        {[
                          [Table2, "Spreadsheet"],
                          [List, "Table"],
                          [ChartNoAxesColumn, "Summary"],
                        ].map(([Icon, label]) => (
                          <button
                            key={label}
                            aria-pressed={config.view === label}
                            className={config.view === label ? "selected" : ""}
                            onClick={() => onChange({ view: label })}
                          >
                            <Icon size={16} />
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="report-toolbar">
                      <div className="search-field report-search">
                        <Search size={17} />
                        <input
                          ref={searchRef}
                          aria-label="Find in report"
                          placeholder={
                            definition.dimension === "customer"
                              ? "Find a customer..."
                              : "Find in this report..."
                          }
                          value={config.search}
                          onChange={(e) => onChange({ search: e.target.value })}
                        />
                        {config.search ? (
                          <button
                            className="icon-button"
                            aria-label="Clear search"
                            onClick={() => onChange({ search: "" })}
                          >
                            <X size={14} />
                          </button>
                        ) : (
                          <kbd>Ctrl K</kbd>
                        )}
                      </div>
                      <Button
                        icon={Filter}
                        className={config.min > 0 ? "filter-active" : ""}
                        onClick={() => open("filters")}
                      >
                        Filters
                        {config.min > 0 && (
                          <span className="filter-count">1</span>
                        )}
                      </Button>
                      <Button icon={Columns3} onClick={() => open("columns")}>
                        Columns
                      </Button>
                      <Button
                        icon={Pin}
                        className={
                          config.pinnedRows.length ? "filter-active" : ""
                        }
                        onClick={() => open("pin")}
                      >
                        Pin rows
                        {config.pinnedRows.length > 0 && (
                          <span className="filter-count">
                            {config.pinnedRows.length}
                          </span>
                        )}
                      </Button>
                      {selected.length > 0 && (
                        <span className="selection-count">
                          {selected.length} selected
                        </span>
                      )}
                      <span className="currency-label">{currency}</span>
                    </div>
                    <ReportTable
                      report={report}
                      config={config}
                      onChange={onChange}
                      selected={selected}
                      setSelected={setSelected}
                      onDetail={(row) => setDialog({ type: "detail", row })}
                      currency={currency}
                    />
                  </section>
                  <section className="guide-banner">
                    <Sparkles size={24} />
                    <strong>Make this report yours</strong>
                    <span>
                      Choose columns, pin important rows, and save your view as
                      a template.
                    </span>
                    <button onClick={() => open("guide")}>
                      Show me how
                      <ArrowRight size={16} />
                    </button>
                  </section>
                  <div className="report-note">
                    <span className="demo-dot" />
                    {isLive
                      ? "Live ERPNext · " + workspace.company
                      : "Sample data · 2026"}{" "}
                    <span className="note-separator">/</span>
                    {collections
                      ? "Grouped by receipt date."
                      : "Grouped by invoice date."}{" "}
                    {supplier
                      ? "Purchase values and supplier payments."
                      : "Net sales exclude tax."}
                    <button onClick={() => open("guide")}>
                      How totals work
                      <CircleHelp size={13} />
                    </button>
                  </div>
                  {isLive && (
                    <div className="calculation-notes">
                      {workspace.notes.map((note) => (
                        <p key={note}>{note}</p>
                      ))}
                    </div>
                  )}
                </>
              )}
            </>
          )}
          {page === "templates" && (
            <section className="templates-page">
              <div className="templates-toolbar">
                <div className="search-field">
                  <Search size={17} />
                  <input
                    placeholder="Find a saved template..."
                    aria-label="Find a saved template"
                    value={templateSearch}
                    onChange={(e) => setTemplateSearch(e.target.value)}
                  />
                </div>
                <span>
                  {templates.length} templates ·{" "}
                  {isLive
                    ? "saved in your ERPNext account"
                    : "stored in this browser"}
                </span>
              </div>
              {templateLoading && (
                <div className="loading-state" role="status">
                  Loading your templates…
                </div>
              )}
              {templateError && (
                <div className="error-banner" role="alert">
                  Could not load templates: {templateError}
                </div>
              )}
              <div className="template-list">
                {templates
                  .filter((t) =>
                    t.name.toLowerCase().includes(templateSearch.toLowerCase()),
                  )
                  .map((t) => (
                    <article className="template-row" key={t.id}>
                      <div className="template-icon">
                        <Bookmark size={21} />
                      </div>
                      <div className="template-info">
                        <h3>{t.name}</h3>
                        <p>
                          {t.config.custom?.name ||
                            reports.find((r) => r.id === t.config.report)
                              ?.name}{" "}
                          <span>·</span> {t.config.view} <span>·</span>{" "}
                          {t.keepDates === false
                            ? "Uses your current dates"
                            : dateLabel(t.config.from, t.config.to)}
                        </p>
                      </div>
                      <Button onClick={() => loadTemplate(t)}>
                        Open report
                        <ArrowUpRight size={15} />
                      </Button>
                      <button
                        className="icon-button"
                        aria-label={`Delete template ${t.name}`}
                        onClick={() => deleteTemplate(t.id)}
                        disabled={templateBusy}
                      >
                        <Trash2 size={16} />
                      </button>
                    </article>
                  ))}
              </div>
              {!templates.filter((t) =>
                t.name.toLowerCase().includes(templateSearch.toLowerCase()),
              ).length && (
                <Empty
                  title="No templates here yet"
                  text="Save a report setup to use it again, or try a different search."
                  action={
                    <Button onClick={() => navigate("customer")}>
                      Open customer summary
                    </Button>
                  }
                />
              )}
              <div className="inline-note">
                <CalendarDays size={18} />
                <div>
                  <strong>Your templates are flexible.</strong>
                  <p>
                    Open any template and change the dates. Its columns, pins
                    and layout stay just how you like them.
                  </p>
                </div>
              </div>
            </section>
          )}
          {page === "library" && (
            <ReportLibrary
              isLive={isLive}
              onConnect={() => open("workspace")}
            />
          )}
          {page === "overview" && (
            <section className="overview-page">
              <div className="overview-intro">
                <div>
                  <h2>A report for every perspective.</h2>
                  <p>
                    Start with a ready-made summary, or create one around your
                    own question.
                  </p>
                </div>
                <span className="overview-symbol">
                  <LayoutGrid size={40} />
                </span>
              </div>
              <div className="report-catalog">
                {reports.map((r, i) => (
                  <button key={r.id} onClick={() => navigate(r.id)}>
                    <span className="catalog-number">0{i + 1}</span>
                    <div>
                      <h3>{r.name}</h3>
                      <p>{r.subtitle}</p>
                    </div>
                    <ArrowUpRight size={19} />
                  </button>
                ))}
              </div>
              <div className="catalog-footer">
                <div>
                  <h3>Have a different question?</h3>
                  <p>Combine grouping, dates and totals in your own report.</p>
                </div>
                <Button
                  icon={Plus}
                  variant="primary"
                  onClick={() => open("create")}
                >
                  Create a report
                </Button>
              </div>
              <div className="inline-note">
                <CircleHelp size={18} />
                <p>
                  Use the report library for accounting, stock, purchasing and
                  every other permitted ERPNext report.
                </p>
              </div>
            </section>
          )}
        </main>
        <footer className="app-footer">
          <span>ESAFE Reports</span>
          <span>Less digging. More understanding.</span>
          <button onClick={() => open("guide")}>
            Help & guides
            <ArrowUpRight size={13} />
          </button>
        </footer>
      </div>
      {dialog === "dates" && (
        <DateDialog
          config={config}
          isLive={isLive}
          today={workspace.session?.today}
          onApply={(patch) => {
            onChange(patch);
            close();
          }}
          onClose={close}
        />
      )}
      {dialog === "columns" && (
        <ColumnsDialog
          report={report}
          config={config}
          onChange={onChange}
          onClose={close}
        />
      )}
      {dialog === "pin" && (
        <PinDialog
          report={report}
          config={config}
          onChange={onChange}
          selected={selected}
          onClose={close}
        />
      )}
      {dialog === "save" && (
        <SaveDialog
          config={config}
          onSave={saveTemplate}
          onClose={close}
          isLive={isLive}
          busy={templateBusy}
        />
      )}
      {dialog === "create" && (
        <CreateDialog
          config={config}
          onCreate={createReport}
          onClose={close}
          isLive={isLive}
        />
      )}
      {dialog === "guide" && (
        <GuideDialog
          isLive={isLive}
          onClose={close}
          onTry={(target) => {
            if (page !== "report") setPage("report");
            open(target);
          }}
        />
      )}
      {dialog?.type === "detail" && (
        <DetailDialog
          row={dialog.row}
          report={report}
          config={config}
          onClose={close}
          isLive={isLive}
          currency={currency}
        />
      )}
      {dialog === "filters" && (
        <FilterDialog
          min={config.min}
          supplier={supplier}
          currency={currency}
          onClose={close}
          onApply={(min) => {
            onChange({ min });
            close();
          }}
        />
      )}
      {dialog === "workspace" && (
        <WorkspaceDialog workspace={workspace} onClose={close} />
      )}
      {dialog === "commissionSettings" && (
        <CommissionSettingsDialog
          config={config}
          salespeople={[
            ...new Set([
              ...salespeople,
              ...Object.keys(config.commissionSettings?.perPerson || {}),
            ]),
          ]}
          currency={currency}
          onApply={(commissionSettings) => {
            onChange({ commissionSettings });
            close();
            notify(
              "Commission rates and targets updated. Save a template to keep this plan.",
            );
          }}
          onClose={close}
        />
      )}
      <Toast text={toast} />
    </div>
  );
}
function FilterDialog({ min, supplier, onApply, onClose, currency = "LKR" }) {
  const [amount, setAmount] = useState(min);
  return (
    <Modal
      title="A little more focus"
      subtitle="Refine the current report without changing its layout."
      onClose={onClose}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onApply(Number(amount) || 0);
        }}
      >
        <div className="dialog-body">
          <label>
            Minimum {supplier ? "purchases" : "sales"} per row ({currency})
            <input
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </label>
          <p className="field-note">
            Only groups at or above this total will appear. Totals and exports
            will use the same filtered rows.
          </p>
        </div>
        <footer className="modal-footer">
          <Button type="button" onClick={() => onApply(0)}>
            Clear filter
          </Button>
          <Button type="submit" variant="primary">
            Apply filter
          </Button>
        </footer>
      </form>
    </Modal>
  );
}
