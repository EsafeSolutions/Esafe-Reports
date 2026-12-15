import json
from pathlib import Path

import frappe
import frappe.sessions

from esafe_reports.build import load_viewer_entry

no_cache = 1


def get_context(context):
    if frappe.session.user == "Guest":
        frappe.local.flags.redirect_location = "/login?redirect-to=/esafe-reports"
        raise frappe.Redirect
    if frappe.get_cached_value("User", frappe.session.user, "user_type") != "System User":
        frappe.throw("A Desk user account is required.", frappe.PermissionError)
    try:
        entry = load_viewer_entry(Path(frappe.get_app_path("esafe_reports")).parent)
    except (OSError, ValueError) as exc:
        frappe.throw("ESAFE Reports assets are missing or incomplete. Redeploy the updated app and run bench build --app esafe_reports. " + str(exc))
    context.viewer_js = "/assets/esafe_reports/viewer/" + entry["file"]
    context.viewer_css = ["/assets/esafe_reports/viewer/" + path for path in entry.get("css", [])]
    context.csrf_json = json.dumps(frappe.sessions.get_csrf_token()).replace("<", "\\u003c")
    context.no_cache = 1
