import frappe


def template_query(user=None):
    return "`tabESAFE Report Template`.owner = " + frappe.db.escape(user or frappe.session.user)


def template_permission(doc, ptype=None, user=None):
    user = user or frappe.session.user
    return user != "Guest" and doc.owner == user
