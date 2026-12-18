import unittest
from esafe_reports.outstanding import document_rows


class OutstandingTests(unittest.TestCase):
    def invoice(self):
        return {"doctype": "Sales Invoice", "name": "INV", "posting_date": "2020-01-01", "customer": "C", "base_grand_total": 100.01,
                "sales_team": [{"sales_person": "A", "allocated_percentage": 60}, {"sales_person": "B", "allocated_percentage": 40}]}

    def test_shares_preserve_cents_and_use_gross_invoice_amount(self):
        rows = document_rows(self.invoice(), {"C": 5001}, "2026-12-18")
        self.assertEqual(sum(r["amount"] for r in rows), 10001)
        self.assertEqual(sum(r["balance"] for r in rows), 5001)
        self.assertEqual(rows[0]["balance"], 3001)
        self.assertGreater(rows[0]["aging"], 2000)

    def test_credit_and_settled_documents(self):
        doc = self.invoice()
        doc.update(is_return=1, base_grand_total=-100.01)
        rows = document_rows(doc, {"C": -5001}, "2026-12-18")
        self.assertEqual(sum(r["balance"] for r in rows), -5001)
        self.assertEqual(rows[0]["type"], "CRM")
        self.assertEqual(document_rows(doc, {"C": 0}, "2026-12-18"), [])

    def test_cheque_return_journal_is_unassigned_and_customer_specific(self):
        doc = {"doctype": "Journal Entry", "name": "JE", "posting_date": "2026-09-29", "user_remark": "Cheque return", "accounts": [
            {"party_type": "Customer", "party": "C", "debit": 108595, "credit": 0},
            {"party_type": "Customer", "party": "D", "debit": 50, "credit": 0},
            {"debit": 0, "credit": 108645}]}
        rows = document_rows(doc, {"C": 3359500, "D": 0}, "2026-12-18")
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["amount"], 10859500)
        self.assertEqual(rows[0]["balance"], 3359500)
        self.assertEqual(rows[0]["salesperson"], "Unassigned")
        self.assertEqual(rows[0]["aging"], 80)

    def test_invalid_team_fails(self):
        doc = self.invoice()
        doc["sales_team"][0]["allocated_percentage"] = 50
        with self.assertRaises(ValueError):
            document_rows(doc, {"C": 100}, "2026-12-18")
