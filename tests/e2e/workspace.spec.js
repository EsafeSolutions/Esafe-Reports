import { test, expect } from "@playwright/test";
import { transactions } from "../../src/data.js";

test("demo pinning, custom report, date changes, template reload and export", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("h1")).toHaveText("Customer summary");
  await page.getByRole("button", { name: "Columns", exact: true }).click();
  await page
    .getByRole("button", { name: "Pin column Salesperson", exact: true })
    .click();
  await page.getByRole("checkbox", { name: "Quantity", exact: true }).uncheck();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page
    .getByRole("button", { name: "Pin Abans PLC", exact: true })
    .click();
  await page.getByRole("button", { name: "Next page", exact: true }).click();
  await expect(page.locator("tbody tr").first()).toContainText("Abans PLC");
  await expect(page.locator(".table-footer")).toContainText("Showing 8 of 24");
  await page
    .getByRole("button", { name: "Create a report", exact: true })
    .click();
  await page
    .getByLabel("Report name", { exact: true })
    .fill("Monthly product report");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Product", exact: true })
    .click();
  await page.getByRole("checkbox", { name: "Quantity", exact: true }).check();
  await page
    .getByRole("button", { name: "Create report", exact: true })
    .click();
  await expect(page.locator("h1")).toHaveText("Monthly product report");
  await page
    .getByRole("button", { name: "Save template", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save template", exact: true })
    .click();
  await page.reload();
  await page
    .getByRole("button", { name: "Saved templates 4", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Open report", exact: true })
    .first()
    .click();
  await expect(page.locator("h1")).toHaveText("Monthly product report");
  await page.getByRole("button", { name: "Date range", exact: true }).click();
  await page
    .getByRole("button", { name: "November 2026", exact: true })
    .click();
  await page.getByRole("button", { name: "Apply dates", exact: true }).click();
  await expect(page.locator("thead")).toContainText("Nov 2026");
  await expect(page.locator("thead")).not.toContainText("Oct 2026");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  expect((await downloadPromise).suggestedFilename()).toContain("2026-11-01");
});

test("individual commission plans and all three target bonus methods work", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Commissions", exact: true }).click();
  await page
    .getByRole("button", { name: "Rates & targets", exact: true })
    .click();
  await page
    .getByLabel("Default sales target (LKR)", { exact: true })
    .fill("1000");
  await page.getByLabel("Nuwan Perera Invoice %", { exact: true }).fill("5");
  await page.getByLabel("Nuwan Perera Collection %", { exact: true }).fill("4");
  await page
    .getByLabel("Nuwan Perera Target (LKR)", { exact: true })
    .fill("500");
  await page
    .getByRole("button", { name: "Apply rates & targets", exact: true })
    .click();
  await expect(page.locator(".commission-totals")).toContainText(
    "Invoice commission",
  );
  await expect(page.locator(".commission-totals")).toContainText(
    "Collection commission",
  );
  const allBonus = await page
    .locator(".commission-totals strong")
    .nth(2)
    .innerText();
  expect(allBonus).not.toContain("0.00");
  await page
    .getByRole("button", { name: "Rates & targets", exact: true })
    .click();
  await page
    .getByLabel("Target bonus method", { exact: true })
    .selectOption("excess");
  await page
    .getByRole("button", { name: "Apply rates & targets", exact: true })
    .click();
  expect(
    await page.locator(".commission-totals strong").nth(2).innerText(),
  ).not.toEqual(allBonus);
  await page
    .getByRole("button", { name: "Rates & targets", exact: true })
    .click();
  await page
    .getByLabel("Target bonus method", { exact: true })
    .selectOption("fixed");
  await page
    .getByLabel("Default fixed bonus (LKR)", { exact: true })
    .fill("100");
  await page
    .getByRole("button", { name: "Apply rates & targets", exact: true })
    .click();
  await expect(page.locator(".commission-totals strong").nth(2)).toHaveText(
    "LKR 400.00",
  );
});

test("phone table, guide, library and connection steps have no page overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Table", exact: true }).click();
  await expect(page.locator(".mobile-records")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Show me how", exact: true }).click();
  await page
    .getByRole("button", { name: "Customize columns", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText(
    "Make the columns yours",
  );
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page
    .getByRole("button", { name: "Open navigation", exact: true })
    .click();
  await page
    .getByRole("button", { name: "ERPNext report library", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Connect ERPNext", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText(
    "Connect your ERPNext 16",
  );
  await page
    .getByPlaceholder("https://erp.your-company.com")
    .fill("https://erp.example.com");
  await expect(
    page.getByRole("link", { name: "Open on your ERPNext site" }),
  ).toHaveAttribute("href", "https://erp.example.com/esafe-reports");
});

async function setupLive(
  page,
  { failData = false, failSave = false, canExport = true } = {},
) {
  await page.addInitScript(() => {
    window.__ESAFE_RUNTIME__ = { mode: "live", csrf: "test-csrf-token" };
  });
  const saved = [];
  const calls = [];
  await page.route("**/api/method/esafe_reports.api.*", async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      method = url.pathname.split(".").at(-1);
    calls.push({
      method,
      url: url.toString(),
      body: req.postDataJSON?.bind(req),
      headers: req.headers(),
    });
    let message;
    if (method === "bootstrap")
      message = {
        user: "sales@example.com",
        fullName: "Sales User",
        mode: "live",
        company: "ESAFE",
        today: "2026-12-15",
        version: "16.0.0",
        companies: [{ name: "ESAFE", default_currency: "USD" }],
      };
    if (method === "list_templates") message = saved;
    if (method === "report_data") {
      if (failData) {
        await route.fulfill({
          status: 403,
          json: {
            exc_type: "PermissionError",
            _server_messages: JSON.stringify([
              JSON.stringify({
                message: "You cannot read the payment ledger.",
              }),
            ]),
          },
        });
        return;
      }
      message = {
        transactions: transactions
          .filter((t) => t.date.startsWith("2026-12"))
          .map((t) => ({
            ...t,
            kind: "sales",
            invoiceId: t.id,
            receipts: [{ date: t.receiptDate, amount: t.paid }],
            outstanding: t.amount - t.paid,
            netRatio: 1,
          })),
        company: "ESAFE",
        currency: "USD",
        canExport,
        salespeople: ["Nuwan Perera", "Ishara Silva"],
        territories: ["Western"],
        notes: ["Net sales exclude taxes."],
      };
    }
    if (method === "save_template") {
      if (failSave) {
        await route.fulfill({
          status: 403,
          json: {
            exc_type: "PermissionError",
            _server_messages: JSON.stringify([
              JSON.stringify({ message: "Saving templates is not permitted." }),
            ]),
          },
        });
        return;
      }
      const data = req.postDataJSON();
      expect(req.headers()["x-frappe-csrf-token"]).toBe("test-csrf-token");
      expect(req.method()).toBe("POST");
      message = {
        id: "server-template-1",
        name: data.title,
        config: data.config,
        keepDates: !!data.remember_dates,
      };
      saved.push(message);
    }
    if (method === "report_catalog")
      message = [
        {
          name: "General Ledger",
          type: "Script Report",
          doctype: "GL Entry",
          module: "Accounts",
        },
        {
          name: "Sales register",
          type: "Report Builder",
          doctype: "Sales Invoice",
          module: "Accounts",
        },
      ];
    if (method === "delete_template") {
      saved.length = 0;
      message = { deleted: "server-template-1" };
    }
    await route.fulfill({ json: { message } });
  });
  return { saved, calls };
}
test("live adapter loads company currency, saves with CSRF and browses native reports", async ({
  page,
}) => {
  const mock = await setupLive(page);
  await page.goto("/");
  await expect(page.locator(".metrics")).toContainText("USD");
  await expect(page.locator(".metrics")).not.toContainText("LKR");
  await expect(page.getByLabel("Company", { exact: true })).toHaveValue(
    "ESAFE",
  );
  await page
    .getByRole("button", { name: "Save template", exact: true })
    .click();
  await page
    .getByLabel("Template name", { exact: true })
    .fill("Live monthly review");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save template", exact: true })
    .click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  expect(mock.saved).toHaveLength(1);
  await page.reload();
  await page
    .getByRole("button", { name: "Saved templates 1", exact: true })
    .click();
  await expect(page.locator(".template-list")).toContainText(
    "Live monthly review",
  );
  await page
    .getByRole("button", { name: "ERPNext report library", exact: true })
    .click();
  await expect(page.getByRole("link", { name: "Open in ERPNext" })).toHaveCount(
    2,
  );
  await expect(
    page.getByRole("link", { name: "Open in ERPNext" }).first(),
  ).toHaveAttribute("href", "/app/query-report/General%20Ledger");
  await expect(
    page.getByRole("link", { name: "Open in ERPNext" }).nth(1),
  ).toHaveAttribute("href", "/app/sales-invoice/view/report/Sales%20register");
});
test("live permission errors never display demo totals", async ({ page }) => {
  await setupLive(page, { failData: true });
  await page.goto("/");
  await expect(page.locator(".empty")).toContainText(
    "You cannot read the payment ledger.",
  );
  await expect(page.locator(".metrics")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Export", exact: true }),
  ).toBeDisabled();
});
test("failed live template save stays open and does not create local success", async ({
  page,
}) => {
  await setupLive(page, { failSave: true });
  await page.goto("/");
  await expect(page.locator(".metrics")).toBeVisible();
  await page
    .getByRole("button", { name: "Save template", exact: true })
    .click();
  await page.getByLabel("Template name", { exact: true }).fill("No permission");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save template", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("status")).toContainText(
    "Saving templates is not permitted.",
  );
  expect(
    await page.evaluate(() =>
      localStorage.getItem("esafe.report.templates.v1"),
    ),
  ).toBeNull();
});
test("capture desktop and phone layouts with commission settings", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1536, height: 1024 });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Pin Abans PLC", exact: true })
    .click();
  await page.screenshot({
    path: "artifacts/desktop-ready.png",
    animations: "disabled",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Commissions", exact: true }).click();
  await page
    .getByRole("button", { name: "Rates & targets", exact: true })
    .click();
  await page.screenshot({
    path: "artifacts/commission-settings-ready.png",
    animations: "disabled",
    fullPage: false,
  });
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole("button", { name: "Open navigation", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Customer summary", exact: true })
    .click();
  await page.getByRole("button", { name: "Table", exact: true }).click();
  await page.locator("h1").scrollIntoViewIfNeeded();
  await page.screenshot({
    path: "artifacts/mobile-ready.png",
    animations: "disabled",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("live export obeys ERPNext export permission", async ({ page }) => {
  await setupLive(page, { canExport: false });
  await page.goto("/");
  await expect(page.locator(".metrics")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Export", exact: true }),
  ).toBeDisabled();
});
