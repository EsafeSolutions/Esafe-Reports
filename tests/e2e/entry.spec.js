import { test, expect } from "@playwright/test";
import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
async function serveEntry(page, { breakScript = false } = {}) {
  const html = await fs.readFile(
    path.join(root, "artifacts/rendered-entry.html"),
    "utf8",
  );
  await page.route("**/esafe-reports*", (route) =>
    route.fulfill({ contentType: "text/html", body: html }),
  );
  await page.route("**/assets/esafe_reports/viewer/**", async (route) => {
    const relative = new URL(route.request().url()).pathname.split(
      "/viewer/",
    )[1];
    if (breakScript && relative.endsWith(".js"))
      return route.fulfill({ status: 404, body: "Missing compiled asset" });
    const body = await fs.readFile(
      path.join(root, "esafe_reports/public/viewer", relative),
    );
    return route.fulfill({
      body,
      contentType: relative.endsWith(".css") ? "text/css" : "text/javascript",
    });
  });
  await page.route("**/api/method/esafe_reports.api.*", async (route) => {
    const method = new URL(route.request().url()).pathname.split(".").at(-1);
    let message;
    if (method === "bootstrap")
      message = {
        user: "test@example.com",
        fullName: "ERPNext user",
        company: "ESAFE",
        today: "2026-12-15",
        companies: [{ name: "ESAFE", default_currency: "LKR" }],
      };
    if (method === "report_data")
      message = {
        transactions: [],
        company: "ESAFE",
        currency: "LKR",
        canExport: false,
        salespeople: [],
        territories: [],
        notes: [],
      };
    if (method === "list_templates") message = [];
    await route.fulfill({ json: { message } });
  });
}
test("rendered Frappe website loads the real compiled viewer instead of an empty page", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await serveEntry(page);
  await page.goto("/esafe-reports");
  await expect(page.locator("h1")).toHaveText("Customer summary");
  await expect(page.getByLabel("Company", { exact: true })).toHaveValue(
    "ESAFE",
  );
  await expect(page.locator(".metrics")).toBeVisible();
  await expect(page.locator("[data-esafe-loading]")).toHaveCount(0);
  expect(errors).toEqual([]);
});
test("failed compiled asset shows a visible rebuild message", async ({
  page,
}) => {
  await serveEntry(page, { breakScript: true });
  await page.goto("/esafe-reports");
  await expect(page.locator("[data-esafe-loading] p")).toContainText(
    "could not load",
  );
});
test("legacy Desk entry exposes an opening link without an iframe", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => {
    document.body.replaceChildren();
    const wrapper = document.createElement("div");
    wrapper.id = "desk-test";
    document.body.append(wrapper);
    window.frappe = {
      pages: { "esafe-reports": {} },
      ui: {
        make_app_page: () => ({
          main: {
            empty() {
              wrapper.replaceChildren();
              return this;
            },
            append(node) {
              wrapper.append(node);
              return this;
            },
          },
        }),
      },
    };
  });
  await page.addScriptTag({
    path: path.join(
      root,
      "esafe_reports/esafe_reports/page/esafe_reports/esafe_reports.js",
    ),
  });
  await page.evaluate(() =>
    frappe.pages["esafe-reports"].on_page_load(
      document.querySelector("#desk-test"),
    ),
  );
  await expect(
    page.getByRole("link", { name: "Open ESAFE Reports" }),
  ).toHaveAttribute("href", "/esafe-reports?v=0.2.1");
  await expect(page.locator("iframe")).toHaveCount(0);
  await serveEntry(page);
  await page.evaluate(() => frappe.pages["esafe-reports"].on_page_show());
  await expect(page).toHaveURL(/\/esafe-reports\?v=0\.2\.1$/);
  await expect(page.locator("h1")).toHaveText("Customer summary");
});
test("Desk cache migration only invalidates this app page", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.setItem("_page:esafe-reports", "stale");
    localStorage.setItem("_page:another-page", "keep");
    localStorage.setItem("esafe.report.templates.v1", "[]");
  });
  await page.addScriptTag({
    path: path.join(root, "esafe_reports/public/js/desk-launcher.js"),
  });
  const state = await page.evaluate(() => ({
    entry: localStorage.getItem("_page:esafe-reports"),
    other: localStorage.getItem("_page:another-page"),
    templates: localStorage.getItem("esafe.report.templates.v1"),
  }));
  expect(state).toEqual({ entry: null, other: "keep", templates: "[]" });
});
