import json

import frappe
from frappe.model.document import Document


class ESAFEReportTemplate(Document):
    def validate(self):
        if not self.title or not self.title.strip() or len(self.title.strip()) > 70:
            frappe.throw("A template name of 1–70 characters is required.")
        self.title = self.title.strip()
        if len(self.config_json or "") > 100_000:
            frappe.throw("This template is too large.")
        try:
            config = json.loads(self.config_json)
        except (ValueError, TypeError):
            frappe.throw("Report configuration must be valid JSON.")
        if not isinstance(config, dict):
            frappe.throw("Report configuration must be an object.")
