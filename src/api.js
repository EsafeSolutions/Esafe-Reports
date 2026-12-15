export const runtime =
  typeof window !== "undefined"
    ? window.__ESAFE_RUNTIME__ || { mode: "demo" }
    : { mode: "demo" };
export const isLive = runtime.mode === "live";
export async function rpc(method, args = {}, { signal, write = false } = {}) {
  const path = `/api/method/esafe_reports.api.${method}`;
  const options = {
    credentials: "same-origin",
    signal,
    headers: { Accept: "application/json" },
  };
  let url = path;
  if (write) {
    options.method = "POST";
    options.headers["Content-Type"] = "application/json";
    options.headers["X-Frappe-CSRF-Token"] = runtime.csrf || "";
    options.body = JSON.stringify(args);
  } else {
    url +=
      "?" +
      new URLSearchParams(Object.entries(args).map(([k, v]) => [k, String(v)]));
  }
  const controller = new AbortController();
  let timedOut = false;
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  else signal?.addEventListener("abort", cancel, { once: true });
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 60000);
  options.signal = controller.signal;
  let response;
  let data;
  try {
    response = await fetch(url, options);
    try {
      data = await response.json();
    } catch (error) {
      if (controller.signal.aborted) throw error;
      throw new Error(
        "ERPNext returned an unexpected response. Check that the ESAFE Reports app is installed and sign in again.",
      );
    }
  } catch (error) {
    if (timedOut)
      throw new Error(
        "ERPNext took too long to respond. Choose a smaller date range or try again.",
      );
    if (error.name === "AbortError") throw error;
    if (error.message.startsWith("ERPNext returned an unexpected response."))
      throw error;
    throw new Error(
      "Could not reach ERPNext. Check your connection, then try again.",
    );
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
  if (!response.ok || data.exc_type) {
    if (response.status === 401 || data.exc_type === "AuthenticationError")
      throw new Error(
        "Your ERPNext session has expired. Sign in again, then refresh.",
      );
    let message = "ERPNext could not complete this request.";
    try {
      const messages = JSON.parse(data._server_messages || "[]").map((x) =>
        typeof x === "string" ? JSON.parse(x) : x,
      );
      message =
        messages
          .map((x) => x.message)
          .filter(Boolean)
          .join(" ") || message;
    } catch {
      /* Do not expose server tracebacks. */
    }
    message = message.replace(/<[^>]*>/g, "");
    if (
      response.status === 403 &&
      message === "ERPNext could not complete this request."
    )
      message =
        "You do not have permission for this data. Ask your ERPNext administrator to check your company and document access.";
    throw new Error(message);
  }
  return data.message;
}
export const templateRepository = {
  list: () => rpc("list_templates"),
  save: (entry) =>
    rpc(
      "save_template",
      {
        title: entry.name,
        config: entry.config,
        remember_dates: entry.keepDates ? 1 : 0,
      },
      { write: true },
    ),
  remove: (id) => rpc("delete_template", { name: id }, { write: true }),
};
export function nativeReportURL(report) {
  if (report.type === "Report Builder")
    return `/app/${encodeURIComponent(report.doctype.toLowerCase().replaceAll(" ", "-"))}/view/report/${encodeURIComponent(report.name)}`;
  return `/app/query-report/${encodeURIComponent(report.name)}`;
}
