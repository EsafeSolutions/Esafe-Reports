# Install ESAFE Reports on ERPNext 16

This package is a Frappe app, not an ERPNext Server Script. Install it on the **same bench as ERPNext 16**. It uses the existing login and does not require browser API secrets or relaxed CORS settings.

## Server installation

### Existing installation: update to 0.2.1

This patch fixes the missing Apps-screen icon and the blank report page. Frappe requires `www/esafe_reports.py` as the controller for `/esafe-reports`; the old hyphenated filename prevented the JavaScript/CSS paths and login checks from being populated. The update also adds app-tile registration and an automatic frontend build hook.

For Frappe Cloud or a Press-based hosting panel:

1. Merge the fix into the branch tracked by your bench (the reported installation tracks `main`).
2. In the bench group's Apps section, fetch the latest app update and start **Deploy and Update**, selecting the existing site. Do not uninstall the app or remove its templates.
3. Wait for the asset build and migration to finish. The new build hook generates the viewer; migration clears the old blank-page cache.
4. Hard-refresh Desk or sign out and back in. Click **ESAFE Reports** on the Apps screen, or open `/esafe-reports` directly. The legacy Desk entry opens the same full-page workspace.

See the provider's [application update/deploy steps](https://docs.frappe.io/cloud/installing-an-app). For a self-managed bench, update the checkout, install Node dependencies, then run:

```bash
bench build --app esafe_reports
bench --site YOUR_SITE migrate
bench --site YOUR_SITE clear-cache
```

Restart the deployment services if your hosting workflow does not restart them. A fresh build is required; updating only the Python controller does not generate missing frontend assets.

### New installation

Requirements: an existing working ERPNext/Frappe 16 bench, its supported Python runtime, Node.js/npm, Git, and permission to install custom apps. Use the normal bench operating-system account. Frappe's current [installation requirements](https://docs.frappe.io/framework/user/en/installation) apply.

Extract the release ZIP into its own directory named `esafe_reports`, outside your bench's `apps` directory. From that directory run:

```bash
bash scripts/install-bench.sh /home/frappe/frappe-bench your-site-name
```

Replace the two arguments with your existing bench path and site name. The installer backs up the site, registers the app from the local source, installs dependencies, builds the viewer, installs the DocType and Desk page, migrates, and clears cache. It stops on errors. It does not restart your supervisor, container or hosting service automatically; restart it through your usual deployment process afterwards.

The installer initializes a local Git repository in the extracted directory if necessary so Bench can register the source. It creates a local packaging commit with an installation-only identity; nothing is pushed or published. For ongoing development, use your normal private Git repository and release/deployment workflow instead.

If the app is already registered in `apps/esafe_reports`, the installer uses that checkout. To upgrade, update that checkout with the new source **before** running the installer. Existing private templates are preserved by the normal Frappe migration.

For Frappe Cloud, Docker or managed hosting, use the provider's custom-app deployment workflow with this source. A shared hosting plan that does not allow custom apps cannot install this package. The browser demo cannot bypass that restriction.

## Open and configure

1. Sign in to your ERPNext site using a Desk account.
2. Click **ESAFE Reports** on the Apps screen, or open `https://YOUR-SITE/esafe-reports`. The legacy Desk entry opens the same full-page workspace.
3. Choose a permitted company and a small date range first.
4. Open **Commissions → Rates & targets**. Set each salesperson's invoice rate, collection rate, sales target and target bonus. Choose the bonus method: all sales after target, excess sales only, or a fixed amount.
5. Save the configured view as a template. Live templates belong privately to that ERPNext user and work on their other devices.
6. Open **ERPNext report library** for all report types permitted to that user. Native reports open in ERPNext with their original filters and behavior.

## Permissions

- Outstanding PDF output requires **Print or Export** permission on each Sales Invoice or Journal Entry in the filtered report, in addition to the report's existing read permissions. Export permission on Customer or Payment Ledger Entry is not required for PDF. An unrelated journal outside the selected salesperson/customer/date range does not disable an invoice-only PDF. If output is denied, the page identifies the source document types requiring permission.
- Summary data requires read access to Company, Sales Invoice or Purchase Invoice, and Payment Ledger Entry. Accounts users normally have the ledger permissions; administrators should grant only the access appropriate for each reporting user.
- Every list query applies Frappe permissions. Loaded invoices are checked again and field-level read restrictions are applied before extracting data.
- Draft/cancelled invoices and delinked ledger entries are excluded. Results are restricted to the chosen accessible company.
- The template DocType has Desk User owner permissions plus explicit owner checks. Users cannot list or remove another user's private templates through these endpoints.
- Permission errors are shown in the viewer. There is no automatic switch from live records to demo records.
- Native reports use Frappe's allowed-report discovery and native permission checks. These permissions can differ from summary permissions.

## Calculation rules to review with your accounts team

- Sales/purchases use the submitted invoice's **base net total**, including returns, excluding tax, in company currency. Discounted invoice net value is allocated to its items and then to salespeople using invoice contribution percentages.
- Receipts include allocated **Payment Entries** plus POS paid amounts, by posting date. Unallocated advances are excluded; use the native Payment Entry or cash reports to include them.
- Outstanding is the selected invoices' accessible **Payment Ledger Entry** balance as of the end date, including credit notes, journals and write-offs. It includes tax. Therefore net sales minus receipts does not necessarily equal outstanding.
- Collections selects invoices with allocated receipts in the period, including older invoices, and groups receipt amounts by receipt month.
- Invoice commission uses allocated net sales dated in the period. Collection commission uses the net-of-tax proportion of receipts dated in the period, including receipts for older invoices. The commission report loads both populations; an older invoice paid now does not become a new sale. Rates are configurable calculator settings; the viewer does not automatically make payments or payroll entries, and does not add the two types into one assumed payable total.
- Targets are for the **selected report period**. They are not automatically prorated. Targets and rates are stored in the user's saved template, not written to ERPNext Sales Person master data. A zero target disables its bonus.
- Target achievement uses salesperson performance after company/date/salesperson/territory filters, before display search/minimum-total filtering. A bonus is allocated across the salesperson's contributing report rows without duplicating its total.
- The viewer rounds monetary values to two decimal places. For currencies or accounting setups requiring more precision, use the native report library for exact ledger presentation.

## First live acceptance check

Use a staging site or a small known period before relying on the results:

- Compare net sales to submitted Sales Invoice totals in company currency.
- Check a partial payment and confirm the end-date balance against the native receivable report for the same invoice cohort.
- Check one return/credit note, POS invoice and shared-salesperson invoice if your business uses them.
- Compare supplier payments to the purchase invoice ledger.
- Verify a restricted user sees only their permitted company/documents and cannot open another user's template.
- Confirm native report links, mobile views, CSV export and template reopening after sign-out/sign-in.

The local test suite validates calculations, endpoint contracts and mocked live browser workflows. A real Frappe server/database was not available during development; this live acceptance check has not yet been performed.

## Troubleshooting

- **Missing icon or blank page after an older installation:** deploy 0.2.1 or later using the upgrade steps above, then hard-refresh Desk. The controller must be named `esafe_reports.py`, not `esafe-reports.py`.
- **Build the viewer first:** run `npm ci` from `apps/esafe_reports`, then `bench build --app esafe_reports`. The app build hook compiles and checks the viewer automatically.
- **Missing ledger permissions:** have an administrator review the user's Payment Ledger Entry access. Do not remove the permission checks to make the error disappear.
- **No accessible ledger for an invoice:** reconcile that invoice's accounting records and account/user permissions. The app deliberately refuses to invent a balance.
- **Report too large:** narrow the dates. Complete calculations are capped at 2,000 invoices, 20,000 ledger entries and 30,000 allocated rows per request; the app fails explicitly rather than returning truncated totals. Use ERPNext's native/prepared reports for larger workloads.
- **Expired session:** sign in again and refresh the report page.
- **Site error:** inspect `bench --site YOUR-SITE doctor`, the site's Error Log and your normal Frappe web logs. No API secret should be entered into the viewer.

Official references: [Frappe REST/session authentication](https://docs.frappe.io/framework/user/en/api/rest), [permissions](https://docs.frappe.io/framework/user/en/basics/users-and-permissions), [Bench application installation](https://github.com/frappe/bench/blob/develop/docs/bench_usage.md).
