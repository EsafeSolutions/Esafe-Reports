import { useEffect, useState, useCallback } from "react";
import { transactions, salespeople, territories } from "./data.js";
import { isLive, rpc } from "./api.js";
import { isCommissionReport } from "./commissions.js";

export default function useWorkspace(config) {
  const [session, setSession] = useState(
    isLive
      ? null
      : {
          fullName: "Arshad",
          user: "demo",
          mode: "demo",
          companies: [],
          company: "",
          today: "2026-12-15",
        },
  );
  const [company, setCompany] = useState(""),
    [bootError, setBootError] = useState(""),
    [reload, setReload] = useState(0);
  const [snapshot, setSnapshot] = useState({
    key: "",
    transactions: [],
    status: "loading",
  });
  const dimension = config.custom?.dimension || config.report;
  const source = dimension === "supplier" ? "purchase" : "sales";
  const key = JSON.stringify([
    company,
    config.from,
    config.to,
    source,
    config.report === "collections",
    isCommissionReport(config),
    reload,
  ]);
  useEffect(() => {
    if (!isLive) return;
    let active = true;
    setBootError("");
    rpc("bootstrap")
      .then((data) => {
        if (active) {
          setSession(data);
          setCompany((c) => c || data.company);
          if (!data.company)
            setBootError(
              "No accessible company was found. Ask your ERPNext administrator to grant access.",
            );
        }
      })
      .catch((error) => {
        if (active) setBootError(error.message);
      });
    return () => {
      active = false;
    };
  }, [reload]);
  useEffect(() => {
    if (!isLive || !company || !session) return;
    const controller = new AbortController();
    setSnapshot({ key, transactions: [], status: "loading" });
    rpc(
      "report_data",
      {
        company,
        from_date: config.from,
        to_date: config.to,
        source,
        collections: config.report === "collections" ? 1 : 0,
        commissions: isCommissionReport(config) ? 1 : 0,
      },
      { signal: controller.signal },
    )
      .then((data) => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(data.transactions) || !data.currency)
          throw new Error(
            "ERPNext returned an incomplete report. No totals were displayed.",
          );
        setSnapshot({ ...data, key, status: "ready" });
      })
      .catch((error) => {
        if (!controller.signal.aborted && error.name !== "AbortError")
          setSnapshot({
            key,
            transactions: [],
            status: "error",
            error: error.message,
          });
      });
    return () => controller.abort();
  }, [key, company, session]);
  const refresh = useCallback(() => setReload((n) => n + 1), []);
  if (!isLive)
    return {
      isLive: false,
      session,
      company: "",
      setCompany,
      transactions,
      salespeople,
      territories,
      currency: "LKR",
      loading: false,
      error: "",
      refresh,
      notes: [],
      canExport: true,
    };
  const current = snapshot.key === key && snapshot.status === "ready";
  return {
    isLive: true,
    session,
    company,
    setCompany,
    transactions: current ? snapshot.transactions : [],
    salespeople: current ? snapshot.salespeople : [],
    territories: current ? snapshot.territories : [],
    currency: current
      ? snapshot.currency
      : session?.companies.find((c) => c.name === company)?.default_currency ||
        "",
    loading:
      !bootError &&
      (!session ||
        !company ||
        snapshot.key !== key ||
        snapshot.status === "loading"),
    error: bootError || (snapshot.key === key && snapshot.error) || "",
    refresh,
    notes: current ? snapshot.notes : [],
    canExport: current && snapshot.canExport === true,
  };
}
