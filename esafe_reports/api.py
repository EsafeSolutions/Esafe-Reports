"""Authenticated ERPNext 16 data endpoints. No guest access, SQL input, or permission bypasses."""
import json
from datetime import date

import frappe

from esafe_reports.ledger import normalize_invoice

PAGE = 200
MAX_INVOICES = 2000
MAX_LEDGER = 20000
MAX_RECORDS = 30000


def _desk_user():
    user = frappe.session.user
    if user == "Guest" or frappe.get_cached_value("User", user, "user_type") != "System User":
        frappe.throw("Sign in with an ERPNext Desk account.", frappe.PermissionError)
    return user


def _read(doctype, filters, fields, limit, order_by="name asc"):
    """get_list applies role, user, field-level and query permissions on every page."""
    result = []
    while True:
        batch = frappe.get_list(doctype, filters=filters, fields=fields, order_by=order_by,
                                start=len(result), page_length=PAGE)
        result.extend(batch)
        if len(result) > limit:
            frappe.throw(f"This report exceeds {limit:,} {doctype} records. Please choose a shorter date range.")
        if len(batch) < PAGE:
            return result


def _dates(start, end):
    try:
        start, end = date.fromisoformat(start), date.fromisoformat(end)
    except (ValueError, TypeError):
        frappe.throw("Choose valid start and end dates.")
    if end < start or (end - start).days > 1826:
        frappe.throw("Choose a date range of five years or less, with the start before the end.")
    return start.isoformat(), end.isoformat()


def _company(company):
    if not company or not frappe.get_list("Company", filters={"name": company}, fields=["name"], page_length=1):
        frappe.throw("Select a company you are permitted to view.", frappe.PermissionError)


@frappe.whitelist()
def bootstrap():
    user = _desk_user()
    companies = _read("Company", {}, ["name", "default_currency"], 500)
    default = frappe.defaults.get_user_default("Company")
    return {"user": user, "fullName": frappe.get_cached_value("User", user, "full_name") or user,
            "companies": companies, "company": default if any(c.name == default for c in companies) else (companies[0].name if companies else ""),
            "version": frappe.get_attr("erpnext.__version__"), "today": frappe.utils.nowdate(), "mode": "live"}


@frappe.whitelist()
def report_data(company, from_date, to_date, source="sales", collections=0, commissions=0):
    _desk_user()
    _company(company)
    start, end = _dates(from_date, to_date)
    if source not in ("sales", "purchase"):
        frappe.throw("Unsupported report source.")
    supplier = source == "purchase"
    doctype = "Purchase Invoice" if supplier else "Sales Invoice"
    if not frappe.has_permission(doctype, "read") or not frappe.has_permission("Payment Ledger Entry", "read"):
        frappe.throw(f"Read access to {doctype} and Payment Ledger Entry is required for complete sales and payment totals.", frappe.PermissionError)
    ledger_fields = ["name", "posting_date", "voucher_type", "voucher_no", "against_voucher_no", "amount"]
    ledger_filters = {"company": company, "delinked": 0, "against_voucher_type": doctype,
                      "account_type": "Payable" if supplier else "Receivable", "posting_date": ["<=", end]}
    invoice_filters = {"company": company, "docstatus": 1}
    if (frappe.utils.cint(collections) or frappe.utils.cint(commissions)) and not supplier:
        paid = _read("Payment Ledger Entry", {**ledger_filters, "voucher_type": "Payment Entry", "posting_date": ["between", [start, end]]}, ledger_fields, MAX_LEDGER)
        pos = _read(doctype, {**invoice_filters, "is_pos": 1, "posting_date": ["between", [start, end]]}, ["name"], MAX_INVOICES)
        names = list({p.against_voucher_no for p in paid} | {p.name for p in pos})
        if frappe.utils.cint(commissions):
            issued = _read(doctype, {**invoice_filters,"posting_date":["between",[start,end]]}, ["name"], MAX_INVOICES)
            names=list(set(names)|{i.name for i in issued})
        # Re-read through get_list: ledger access does not imply access to its referenced invoice.
        invoice_filters["name"] = ["in", names or ["__no_matching_invoice__"]]
    else:
        invoice_filters["posting_date"] = ["between", [start, end]]
    invoices = _read(doctype, invoice_filters, ["name"], MAX_INVOICES)
    entries = []
    for offset in range(0, len(invoices), PAGE):
        names = [i.name for i in invoices[offset:offset + PAGE]]
        entries.extend(_read("Payment Ledger Entry", {**ledger_filters, "against_voucher_no": ["in", names]}, ledger_fields, MAX_LEDGER))
        if len(entries) > MAX_LEDGER:
            frappe.throw("Too many payment ledger entries. Please narrow the dates.")
    by_invoice = {}
    for entry in entries:
        by_invoice.setdefault(entry.against_voucher_no, []).append(entry)
    rows = []
    for invoice in invoices:
        doc = frappe.get_doc(doctype, invoice.name)
        doc.check_permission("read")
        doc.apply_fieldlevel_read_permissions()
        data = doc.as_dict()
        for field in ("base_net_total", "base_grand_total", "items"):
            if data.get(field) is None:
                frappe.throw(f"You do not have field access to {doctype}.{field}.", frappe.PermissionError)
        if any(item.get("base_net_amount") is None or item.get("qty") is None for item in data["items"]):
            frappe.throw("Invoice item amount fields are not readable.", frappe.PermissionError)
        ledger = by_invoice.get(invoice.name, [])
        if not ledger and data.get("base_grand_total") and not data.get("is_pos"):
            frappe.throw(f"No accessible payment ledger found for {invoice.name}. A complete balance cannot be calculated.", frappe.PermissionError)
        try:
            rows.extend(normalize_invoice(data, ledger, end, supplier=supplier))
        except ValueError as exc:
            frappe.throw(f"Cannot calculate {invoice.name}: {exc}")
        if len(rows) > MAX_RECORDS:
            frappe.throw("Too many product/salesperson allocations. Choose a shorter date range.")
    return {"transactions": rows, "company": company,
            "canExport": bool(frappe.has_permission(doctype,"export") and frappe.has_permission("Payment Ledger Entry","export")),
            "currency": frappe.get_cached_value("Company", company, "default_currency"),
            "salespeople": sorted({r["salesperson"] for r in rows}), "territories": sorted({r["territory"] for r in rows}),
            "invoiceCount": len(invoices), "asOf": end,
            "notes": ["Sales are net of taxes in company currency. Receipts and outstanding include taxes.",
                      "Outstanding is the selected invoices' accessible payment ledger balance at the end date, including credits, journals and write-offs.",
                      "Received includes allocated Payment Entries and POS cash; unallocated advances are excluded."]}


@frappe.whitelist()
def outstanding_data(company, as_of):
    """All accessible open receivables through a date; no five-year cohort limit."""
    from esafe_reports.outstanding import document_rows
    from esafe_reports.ledger import minor
    _desk_user()
    _company(company)
    try:
        end = date.fromisoformat(as_of).isoformat()
    except (ValueError, TypeError):
        frappe.throw("Choose a valid As-of date.")
    doctypes = ("Sales Invoice", "Journal Entry")
    for doctype in (*doctypes, "Payment Ledger Entry", "Customer"):
        if not frappe.has_permission(doctype, "read"):
            frappe.throw(f"Read access to {doctype} is required for complete outstanding totals.", frappe.PermissionError)
    entries = _read("Payment Ledger Entry", {
        "company": company, "delinked": 0, "account_type": "Receivable",
        "party_type": "Customer", "posting_date": ["<=", end],
        "against_voucher_type": ["in", list(doctypes)],
    }, ["name", "against_voucher_type", "against_voucher_no", "party", "amount"], MAX_LEDGER)
    balances = {}
    for entry in entries:
        key = (entry.against_voucher_type, entry.against_voucher_no)
        parties = balances.setdefault(key, {})
        parties[entry.party] = parties.get(entry.party, 0) + minor(entry.amount)
    rows = []
    count = 0
    for doctype in doctypes:
        names = [name for (kind, name), parties in balances.items() if kind == doctype and any(parties.values())]
        for offset in range(0, len(names), PAGE):
            batch = names[offset:offset + PAGE]
            accessible = _read(doctype, {"name": ["in", batch], "company": company, "docstatus": 1,
                                          "posting_date": ["<=", end]}, ["name"], MAX_INVOICES)
            if {d.name for d in accessible} != set(batch):
                frappe.throw("Some outstanding documents are not accessible. A complete report cannot be calculated.", frappe.PermissionError)
            for item in accessible:
                count += 1
                if count > MAX_INVOICES:
                    frappe.throw("Too many outstanding documents. A complete report cannot be calculated.")
                doc = frappe.get_doc(doctype, item.name)
                doc.check_permission("read")
                doc.apply_fieldlevel_read_permissions()
                data = doc.as_dict()
                required = ("posting_date", "accounts") if doctype == "Journal Entry" else ("posting_date", "customer", "base_grand_total")
                if any(data.get(field) is None for field in required):
                    frappe.throw("Required outstanding amount fields are not readable.", frappe.PermissionError)
                parties = balances[(doctype, item.name)]
                if doctype == "Journal Entry":
                    for account in data["accounts"]:
                        if account.get("party_type") == "Customer" and any(account.get(f) is None for f in ("party", "debit", "credit")):
                            frappe.throw("Journal receivable fields are not readable.", frappe.PermissionError)
                try:
                    document = document_rows(data, parties, end)
                except ValueError as exc:
                    frappe.throw(f"Cannot calculate {item.name}: {exc}")
                represented = {r["customerId"] for r in document}
                if any(value and party not in represented for party, value in parties.items()):
                    frappe.throw("Outstanding party fields are not readable or do not match the ledger.", frappe.PermissionError)
                # PDF is a printable report, not a raw export of the internal ledger.
                # Check each source document so unrelated journals/customers do not
                # disable PDF output for an otherwise permitted invoice selection.
                can_pdf = bool(frappe.has_permission(doctype, "print", doc=doc)
                               or frappe.has_permission(doctype, "export", doc=doc))
                for row in document:
                    row["doctype"] = doctype
                    row["canExport"] = can_pdf
                    customer = frappe.get_doc("Customer", row["customerId"])
                    customer.check_permission("read")
                    customer.apply_fieldlevel_read_permissions()
                    customer_data = customer.as_dict()
                    if not customer_data.get("name"):
                        frappe.throw("Customer fields are not readable.", frappe.PermissionError)
                    if row["territory"] == "Unassigned":
                        row["territory"] = customer_data.get("territory") or "Unassigned"
                    rows.append(row)
                    if len(rows) > MAX_RECORDS:
                        frappe.throw("Too many outstanding allocations. A complete report cannot be calculated.")
    return {"rows": rows, "company": company, "asOf": end,
            "currency": frappe.get_cached_value("Company", company, "default_currency"),
            "canExport": all(row["canExport"] for row in rows),
            "notes": ["Balances include allocated credits and journals through the As-of date. Unallocated payment advances are excluded.",
                      "Salesperson amounts use invoice sales-team shares. Journals without a sales team are Unassigned."]}


@frappe.whitelist()
def report_catalog():
    _desk_user()
    # Metadata discovery may include an unreadable report; test each report's own permission before returning its name.
    try:
        from frappe.desk.desk_views import DeskViews
    except ImportError:
        # Early v16 builds retain this helper in boot.py.
        from frappe.boot import get_allowed_report_names
        allowed = get_allowed_report_names()
    else:
        allowed = DeskViews.get_allowed_report_names(user=frappe.session.user)
    names = list(allowed.keys()) if isinstance(allowed, dict) else list(allowed)
    result = []
    for name in names:
        doc = frappe.get_doc("Report", name)
        if not doc.disabled and doc.is_permitted() and frappe.has_permission(doc.ref_doctype, "report"):
            result.append({"name": doc.name, "type": doc.report_type, "module": doc.module, "doctype": doc.ref_doctype})
    return sorted(result, key=lambda r: r["name"].lower())


@frappe.whitelist()
def list_templates():
    user = _desk_user()
    rows = _read("ESAFE Report Template", {"owner": user}, ["name", "title", "config_json", "remember_dates", "creation"], 1000, "creation desc")
    return [{"id": row.name, "name": row.title, "config": json.loads(row.config_json), "keepDates": bool(row.remember_dates), "created": str(row.creation)} for row in rows]


@frappe.whitelist(methods=["POST"])
def save_template(title, config, remember_dates=1):
    _desk_user()
    data = frappe.parse_json(config)
    if not isinstance(data, dict):
        frappe.throw("Report configuration must be an object.")
    doc = frappe.get_doc({"doctype": "ESAFE Report Template", "title": title, "config_json": json.dumps(data), "remember_dates": frappe.utils.cint(remember_dates)})
    doc.insert()
    return {"id": doc.name, "name": doc.title, "config": data, "keepDates": bool(doc.remember_dates), "created": str(doc.creation)}


@frappe.whitelist(methods=["POST"])
def delete_template(name):
    user = _desk_user()
    doc = frappe.get_doc("ESAFE Report Template", name)
    if doc.owner != user:
        frappe.throw("You can only remove your own templates.", frappe.PermissionError)
    doc.check_permission("delete")
    frappe.delete_doc("ESAFE Report Template", name)
    return {"deleted": name}
