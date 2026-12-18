# ESAFE Reports 0.2.1 verification

Developed for ERPNext/Frappe 16. The repository includes an installable Frappe app, website/Desk entry points, live API adapter, owner-private templates and an ERPNext native report library.

## Installed-site entry regression fixed

The reported installation returned HTML with unresolved `viewer_js` and `csrf_json` expressions and no asset URLs. Frappe's template loader converts hyphens to underscores when resolving the Python controller, so the old `www/esafe-reports.py` was never executed. It is now `www/esafe_reports.py`.

The patch also registers a permission-aware Apps-screen tile, compiles the viewer through `after_build`, supports copied as well as symlinked assets, clears the old entry-page cache during migration, and replaces the iframe with a direct-opening Desk entry. Missing context or failed frontend assets produce visible diagnostic messages instead of a blank page.

Validation for the patch: 18 JavaScript tests, 27 Python tests (including actual Jinja rendering and entry/controller/auth/manifest contracts), and 12 browser workflows. The new browser entry tests load the actual rendered website template and compiled JS/CSS; their account/data endpoints are mocked. These checks do not mean the patch has been deployed to the installed site.

## Automated checks

- 18 JavaScript calculation/configuration/export tests: inclusive dates, credits, distinct invoice counts, commissions on sales versus receipt dates, older-invoice receipts, each target bonus method, individual rates, rounding and CSV handling.
- 27 Python tests: the original calculation/endpoint contracts plus website controller discovery, actual Jinja rendering, guest/Desk permissions, manifest validation, app registration and hard-link asset publication.
- 12 Playwright browser workflows: the original reports, commissions and template flows plus the rendered website entry with real compiled assets, asset-error fallback, native Desk opening link and targeted cache invalidation.
- Both standard Vite production build and the Frappe manifest/asset build are checked. Python source and app JSON/manifest metadata are parsed before packaging.

Python endpoint tests use a strict Frappe double. Live-mode browser tests use mocked API responses. They do **not** substitute for running the app on a real ERPNext database.

## Browser and visual review

The built-in browser was used for the initial version. After the desktop app update, its browser tool/skill became unavailable; Playwright Chromium was used for the current browser verification.

Working concept: `artifacts/design-concept.png`. Current screenshots: `artifacts/desktop-ready.png`, `artifacts/mobile-ready.png`, and `artifacts/commission-settings-ready.png`.

The concept and current rendered screenshots were opened in the image viewer together. Desktop was checked at 1536 × 1024, matching the concept dimensions; phone at 390 × 844. Prior layout checks also covered 320px and 768px widths. The latest mobile test confirms no document-wide horizontal overflow.

| Comparison              | Verified behavior / intentional difference                                                                                                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Palette                 | Preserved true white content, gray navigation, forest green actions and green pinned-column backgrounds.                                                                                                                       |
| Composition             | Sidebar, breadcrumb, heading/actions, filters, four-total band, table and guide strip remain in the concept's order.                                                                                                           |
| Typography              | Consistent Inter typography, tabular numbers and restrained green labels. Controls and table text were enlarged after the initial review; the overall scale remains more compact than the concept.                             |
| Spreadsheet             | Thin ruled cells, initials, checkboxes, monthly columns, aligned numbers and total row are retained. Pinning does not add a ninth row to an eight-row page.                                                                    |
| Icons                   | Consistent Lucide outline icons. The code-native outlined brand grid intentionally differs from the concept's filled four-square mark.                                                                                         |
| Copy                    | Main report title/subtitle and primary actions are retained. Intentional changes include Net sales, Pin rows, demo/live disclosure, report library and explicit accounting definitions. No marketing sections were introduced. |
| Figures                 | Intentional deviation: figures are computed from the sample ledger or live API, replacing inconsistent illustrative concept totals.                                                                                            |
| New commission controls | The existing visual system extends to rates/targets, individual plans, three separate commission outputs and all-sales/excess/fixed bonus options.                                                                             |
| Mobile                  | Stacked filters, 2×2 totals and readable Table records work; Spreadsheet retains its own horizontal scroll region.                                                                                                             |

This was visually checked against the working concept for composition, typography, palette, table anatomy, copy and responsive behavior. It is not a pixel-identical reproduction; the intentional differences above support the functioning report and live-data workflow.

## Still required on the user's site

The installed-site URL was supplied for this patch, and its public HTML confirmed the unresolved template variables. Authenticated site or hosting/server access was not available. The patch has **not** been deployed to the site, and its real login/CSRF round-trip, custom-role permissions and financial reconciliation remain to be verified after the update.

Use the installer and first-live-acceptance steps in INSTALL.md. Monetary presentation is rounded to two decimals; unallocated advances are excluded; plans are template-based calculator settings, not automatic payroll or Sales Person master updates.

## Outstanding / A/R Aging addition (2026-12-18)

PDF permission fix: the original check incorrectly required Export on invoices, journals, Customer and Payment Ledger Entry. PDF now accepts document-level Print or Export for the selected source documents. Regression coverage verifies print-only users, export-only users, denied documents, and an invoice salesperson selection unaffected by an unprintable journal outside the selection. Existing read and field permissions remain enforced. Apply both backend and compiled viewer updates to the installed site, then clear cache and refresh.

- Frontend unit tests: 22 passed, including document grouping, all-time versus date cohort, credits, and PDF pagination.
- Backend tests: 34 passed, including historical receivables, journals, allocation rounding, permissions, and inaccessible-document failures.
- Browser scenarios: all 14 reported passed, including the new report's filters, PDF download/preview, template reload, mobile overflow check and live export/error behavior. On this Windows host the runner remained in teardown after the last result and was interrupted; no test case failed in the final run.
- Production and Frappe builds succeeded. PDF generation is loaded on demand.
- Rendered and inspected the reference and generated PDF pages. The sample includes customer/territory subtotals, salesperson sections, repeated headers and grand totals. A stress case exercised a journal memo across 14 pages.
- Live browser responses and backend database access remain mocked. Installation on a real ERPNext 16 site and reconciliation against native receivables are still required. PDF uses the standard Helvetica font; non-Latin customer names need an embedded font before use.
