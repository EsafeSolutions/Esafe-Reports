import { test, expect } from "@playwright/test";
import { demoOutstanding } from "../../src/outstanding.js";

test("live outstanding uses its endpoint and blocks exports and totals on errors", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.__ESAFE_RUNTIME__ = { mode: "live", csrf: "test" };
  });
  let fail = false;
  let printableInvoices = false;
  await page.route("**/api/method/esafe_reports.api.*", async (route) => {
    const url = new URL(route.request().url()),
      method = url.pathname.split(".").at(-1);
    if (method === "outstanding_data" && fail)
      return route.fulfill({
        status: 403,
        json: { exc_type: "PermissionError" },
      });
    const messages = {
      bootstrap: {
        company: "ESAFE",
        today: "2026-12-18",
        fullName: "User",
        companies: [{ name: "ESAFE", default_currency: "LKR" }],
      },
      list_templates: [],
      report_data: {
        transactions: [],
        notes: [],
        currency: "LKR",
        salespeople: [],
        territories: [],
        canExport: false,
      },
      outstanding_data: {
        rows: demoOutstanding(
          url.searchParams.get("as_of") || "2026-12-18",
        ).map((row) =>
          printableInvoices
            ? {
                ...row,
                doctype: row.type === "GJE" ? "Journal Entry" : "Sales Invoice",
                canExport: row.type !== "GJE",
              }
            : row,
        ),
        company: "ESAFE",
        currency: "LKR",
        canExport: false,
      },
    };
    await route.fulfill({ json: { message: messages[method] } });
  });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Outstanding / A/R Aging", exact: true })
    .click();
  await expect(page.getByTestId("outstanding-total")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Export PDF", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByText(/PDF requires Print or Export permission/),
  ).toBeVisible();
  printableInvoices = true;
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(
    page.getByText(/PDF requires Print or Export permission for Journal Entry/),
  ).toBeVisible();
  await page
    .getByLabel("Outstanding salesperson", { exact: true })
    .selectOption("Nuwan Perera");
  await expect(
    page.getByRole("button", { name: "Export PDF", exact: true }),
  ).toBeEnabled();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export PDF", exact: true }).click();
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
  fail = true;
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("permission");
  await expect(page.getByTestId("outstanding-total")).toHaveCount(0);
});

test("outstanding filters, all-time summary, downloadable PDF and template reload", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Outstanding / A/R Aging", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Outstanding / A/R Aging", exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId("outstanding-total")).toBeVisible();
  await page
    .getByLabel("Outstanding customer", { exact: true })
    .selectOption("Abans PLC");
  await page.getByLabel("Document From", { exact: true }).fill("2026-12-01");
  const allTime = await page.getByTestId("outstanding-alltime").textContent();
  expect(await page.getByTestId("outstanding-total").textContent()).not.toEqual(
    allTime,
  );
  await page.getByRole("button", { name: "All time", exact: true }).click();
  await expect(page.getByTestId("outstanding-total")).toHaveText(allTime);
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export PDF", exact: true }).click();
  const download = await downloaded;
  expect(download.suggestedFilename()).toMatch(/^outstanding-.*\.pdf$/);
  await download.saveAs("artifacts/outstanding-customer.pdf");
  await page.getByRole("button", { name: "Preview PDF", exact: true }).click();
  await expect(page.getByTitle("Outstanding PDF preview")).toHaveAttribute(
    "src",
    /^blob:/,
  );
  await page
    .getByRole("button", { name: "Close preview", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Save template", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("textbox")
    .fill("Customer outstanding");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Save template", exact: true })
    .click();
  await page.reload();
  await page.getByRole("button", { name: /Saved templates/ }).click();
  await page
    .getByRole("button", { name: "Open report", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "Outstanding / A/R Aging", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Outstanding customer", { exact: true }),
  ).toHaveValue("Abans PLC");
  await page.screenshot({
    path: "artifacts/outstanding-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(async () =>
      page
        .locator(".sidebar")
        .evaluate((element) => element.getBoundingClientRect().right),
    )
    .toBeLessThanOrEqual(1);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await expect(
    page.getByRole("button", { name: "Export PDF", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: "artifacts/outstanding-mobile.png",
    fullPage: true,
  });
});
