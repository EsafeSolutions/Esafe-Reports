import frappe


def clear_entry_cache():
    from frappe.website.utils import clear_website_cache

    # Older releases could cache an HTML page whose controller never ran.
    clear_website_cache("esafe-reports")
    frappe.clear_document_cache("Page", "esafe-reports")
