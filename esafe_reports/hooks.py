app_name = "esafe_reports"
app_title = "ESAFE Reports"
app_publisher = "ESAFE Solutions"
app_description = "Simple reports, spreadsheets and commission planning"
app_email = ""
app_license = "MIT"
required_apps = ["erpnext"]

permission_query_conditions = {
    "ESAFE Report Template": "esafe_reports.permissions.template_query"
}
has_permission = {"ESAFE Report Template": "esafe_reports.permissions.template_permission"}
