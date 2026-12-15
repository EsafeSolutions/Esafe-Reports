import json
from pathlib import Path

import frappe

no_cache = 1


def get_context(context):
    if frappe.session.user == "Guest":
        frappe.local.flags.redirect_location = "/login?redirect-to=/esafe-reports"
        raise frappe.Redirect
    if frappe.get_cached_value("User", frappe.session.user, "user_type") != "System User":
        frappe.throw("A Desk user account is required.", frappe.PermissionError)
    manifest_path = Path(frappe.get_app_path("esafe_reports", "public", "viewer", ".vite", "manifest.json"))
    if not manifest_path.exists():
        frappe.throw("Build the report viewer first: npm ci && npm run build:frappe")
    entry = json.loads(manifest_path.read_text())["index.html"]
    context.viewer_js = "/assets/esafe_reports/viewer/" + entry["file"]
    context.viewer_css = ["/assets/esafe_reports/viewer/" + path for path in entry.get("css", [])]
    context.csrf_json = json.dumps(frappe.sessions.get_csrf_token()).replace("<", "\\u003c")
    context.no_cache = 1
