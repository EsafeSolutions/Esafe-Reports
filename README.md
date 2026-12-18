# ESAFE Reports for ERPNext 16

A mobile-friendly report viewer with spreadsheet pinning, simple summaries, a visual report builder, private templates and individual salesperson commission plans.

**Two modes:** local sample-data demo, or an installable Frappe app using your ERPNext login, company permissions, invoices and payment ledger. Live errors never fall back to sample data.

## Use the local demo

```sh
npm ci
npm run dev
```

Open the printed localhost URL. Node.js 20.19+ or 22.12+ is required for the local frontend. Sample transactions cover 2026.

## Install on your ERPNext site

See [INSTALL.md](INSTALL.md) for the bench installer, permissions, calculation rules and first live acceptance checks. The release ZIP includes compiled frontend assets plus the Frappe app and source.

After installation, sign in and click **ESAFE Reports** on the Apps screen, or open `/esafe-reports`. The legacy Desk entry opens the same full-page workspace. No browser API keys or CORS changes are required.

Version 0.2.1 fixes the website controller filename, registers the app tile, and builds the viewer during standard `bench build` and hosted deployments. For an existing blank-page installation, follow the upgrade steps in [INSTALL.md](INSTALL.md).

## What works

- Customer, salesperson, product, supplier, territory, collection and commission summaries.
- Date ranges, dynamic monthly columns, salesperson/territory filters, minimum total filter, relationship/invoice search and sorting.
- Spreadsheet, simplified table and visual summary views. Mobile Table uses readable record summaries.
- Pin rows across pages and pin/reorder/hide columns. Pinned records remain subject to filters and are not double-counted.
- Custom report creation with grouping, monthly totals, sales/purchases, payments, outstanding, quantities, invoice count and commission breakdowns.
- Invoice details with links to original ERPNext documents and customer/product/salesperson/territory relationships.
- Excel-compatible CSV containing all filtered rows, visible columns and totals. Formula-like text is escaped; numeric credits stay numeric.
- Built-in customization guides.
- A searchable **ERPNext report library** showing all report types permitted to the logged-in user. Native reports open in ERPNext with their full original filters and prepared-report support.
- Private templates that save layout, dates or date-inheritance preference, filters, pins, sorting, commission plans and company. Live templates persist in ERPNext across devices; demo templates use browser storage.

## Outstanding / A/R Aging and PDF export

Open **Outstanding / A/R Aging** in the sidebar. Select a company, As-of date, salesperson, customer or territory. **All time** includes all open documents through the As-of date; optional Document From/To filters select a posting-date cohort. The all-time summary keeps entity filters but ignores the document date range.

The report groups customer documents by territory and shows type, posting date, reference, memo, age in days, original tax-inclusive amount and remaining balance, with customer, territory and grand totals. Salesperson shares follow invoice sales-team percentages; journals without a sales team are Unassigned. Credit notes retain their negative balances. Settled documents and unallocated payment advances are excluded.

Use **Preview PDF** or **Export PDF** for the selected report, or **Export salesperson sections PDF** for one download with a section per salesperson. PDF exports include all matching records, repeated headers and page numbers. ERPNext read and export permissions apply; inaccessible documents and oversized reports produce explicit errors. Save a template to reuse the filters. Demo amounts are illustrative; reconcile live totals against ERPNext before operational use.

## Three separate commission calculations

Configure **Commissions → Rates & targets**:

1. Invoice commission on allocated net invoiced sales.
2. Collection commission on the net-of-tax share of allocated receipts.
3. Target achievement bonus, with all three supported methods: percentage of all sales once target is reached, percentage of excess sales only, or a fixed amount when target is reached.

Each salesperson can override invoice rate, collection rate, target and bonus rate/amount. Blank individual fields inherit defaults. A zero target disables its bonus. Live plans start at zero until configured; demo rates are illustrative. Targets apply to the selected date range without automatic proration. Plans are calculator settings saved in templates; they do not modify Sales Person masters or generate payroll/payments. No combined payable commission is assumed.

## Live calculation boundaries

Submitted Sales/Purchase Invoices supply company-currency net values. Items and invoice sales-team shares are allocated without losing cents. Receipts use allocated Payment Entries and POS cash; unallocated advances are excluded. Outstanding uses the selected invoice cohort's payment ledger at the end date, including credits and journal adjustments. It includes tax, so net sales less receipts need not equal outstanding. The viewer displays monetary amounts to two decimals.

Every query uses Frappe permissions and loaded invoices undergo document/field-level checks. Large reports fail explicitly rather than silently truncating totals. Full business-rule details and reconciliation steps are in [INSTALL.md](INSTALL.md).

## Build and validate

```sh
python -m pip install -r requirements-test.txt
npm test
npm run test:e2e
python tests/run_python_tests.py
npm run build
npm run build:frappe
python scripts/package.py
```

The backend tests require Python 3.14+; a real Frappe database is not needed for pure calculation and endpoint-contract tests. For browser tests, first run `npx playwright install chromium`.

The release package is written to `output/esafe_reports-0.2.1.zip`. Test evidence and remaining live acceptance work are recorded in [VERIFICATION.md](VERIFICATION.md). Browser regression tests render the real website template and load the compiled viewer; live account/financial API responses are mocked. Actual installation and accounting reconciliation on your ERPNext site remain necessary.

## Code layout

- `esafe_reports/`: Frappe hooks, authenticated API, allocation helpers, private Template DocType, website route and Desk page.
- `src/`: React workspace, live adapter, report engine, commission settings, report library and customization guides.
- `tests/`: calculation tests, strict Frappe endpoint-contract tests and Playwright workflows.
- `scripts/`: bench installation and release packaging.
