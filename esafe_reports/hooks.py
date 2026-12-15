app_name = "esafe_reports"
app_title = "ESAFE Reports"
app_publisher = "ESAFE Solutions"
app_description = "Simple reports, spreadsheets and commission planning"
app_email = ""
app_license = "MIT"
required_apps = ["erpnext"]
app_logo_url = "/assets/esafe_reports/images/esafe-reports.svg"
app_home = "/esafe-reports?v=0.2.1"
add_to_apps_screen = [
    {
        "name": app_name,
        "title": app_title,
        "logo": app_logo_url,
        "route": app_home,
        "has_permission": "esafe_reports.permissions.can_open_app",
    }
]

# Frappe Cloud runs bench build, not the manual frontend build command.
after_build = "esafe_reports.build.build_viewer"
after_install = "esafe_reports.install.clear_entry_cache"
after_migrate = "esafe_reports.install.clear_entry_cache"
# Invalidate only this app's cached legacy Desk page when a new build is loaded.
app_include_js = ["/assets/esafe_reports/js/desk-launcher.js"]

permission_query_conditions = {
    "ESAFE Report Template": "esafe_reports.permissions.template_query"
}
has_permission = {"ESAFE Report Template": "esafe_reports.permissions.template_permission"}
