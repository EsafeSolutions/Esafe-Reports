# ESAFE Reports 0.2.0 verification

Developed for ERPNext/Frappe 16. The repository includes an installable Frappe app, website/Desk entry points, live API adapter, owner-private templates and an ERPNext native report library.

## Automated checks

- 18 JavaScript calculation/configuration/export tests: inclusive dates, credits, distinct invoice counts, commissions on sales versus receipt dates, older-invoice receipts, each target bonus method, individual rates, rounding and CSV handling.
- 17 Python tests: signed allocations, shared salespeople/items, partial receipts, returns, journal adjustments, as-of balances, supplier ledger signs, complete paging, oversized-report rejection, guest/company/field/document permission contracts, private templates and the commission invoice/receipt union.
- 8 Playwright browser workflows: custom reports, pinning across pages, dynamic dates, template persistence, CSV download, individual commission plans and all three target methods, phone guides/navigation, mocked live company/currency/template/native-report integration, permission errors, failed template writes, export permission and screenshots.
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

No ERPNext site URL, hosting/server connection or test database was provided. Therefore the following have **not** been performed: real bench installation/migration, real login/CSRF round-trip, permission validation against the site's custom roles, native report route verification on its specific v16 patch, and reconciliation against its accounting records.

Use the installer and first-live-acceptance steps in INSTALL.md. Monetary presentation is rounded to two decimals; unallocated advances are excluded; plans are template-based calculator settings, not automatic payroll or Sales Person master updates.
