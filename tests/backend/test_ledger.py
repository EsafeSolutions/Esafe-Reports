import unittest
from esafe_reports.ledger import allocate, minor, normalize_invoice

class LedgerTests(unittest.TestCase):
    def invoice(self):
        return {"name":"INV-1", "posting_date":"2026-10-01", "customer":"Acme", "territory":"West", "base_net_total":100, "base_grand_total":120,
                "items":[{"item_code":"Helmet", "base_net_amount":60, "qty":2}, {"item_code":"Gloves", "base_net_amount":40, "qty":3}],
                "sales_team":[{"sales_person":"Sam", "allocated_percentage":60},{"sales_person":"Alex", "allocated_percentage":40}]}
    def ledger(self):
        return [{"posting_date":"2026-10-01", "voucher_type":"Sales Invoice", "voucher_no":"INV-1", "amount":120},
                {"posting_date":"2026-10-10", "voucher_type":"Payment Entry", "voucher_no":"PAY-1", "amount":-60}]
    def test_integer_rounding_and_signed_allocation(self):
        self.assertEqual(minor("10.005"),1001)
        self.assertEqual(sum(allocate(-101,[1,1,1])),-101)
        self.assertEqual(allocate(100,[120,-20]),[120,-20])
    def test_shared_salespeople_products_do_not_duplicate_money(self):
        rows=normalize_invoice(self.invoice(),self.ledger(),'2026-10-31')
        self.assertEqual(len(rows),4)
        self.assertEqual(sum(r['amount'] for r in rows),10000)
        self.assertEqual(sum(r['paid'] for r in rows),6000)
        self.assertEqual(sum(r['outstanding'] for r in rows),6000)
        self.assertEqual(sum(r['receivedNet'] for r in rows),5000)
    def test_asof_balance_excludes_future_payment(self):
        entries=self.ledger()+[{"posting_date":"2026-11-10","voucher_type":"Payment Entry","amount":-60}]
        rows=normalize_invoice(self.invoice(),entries,'2026-10-31')
        self.assertEqual(sum(r['outstanding'] for r in rows),6000)
        self.assertEqual(sum(r['paid'] for r in rows),6000)
    def test_journal_credit_reduces_balance_but_is_not_cash_received(self):
        entries=self.ledger()+[{"posting_date":"2026-10-15","voucher_type":"Journal Entry","amount":-20}]
        rows=normalize_invoice(self.invoice(),entries,'2026-10-31')
        self.assertEqual(sum(r['outstanding'] for r in rows),4000)
        self.assertEqual(sum(r['paid'] for r in rows),6000)
    def test_purchase_ledger_signs(self):
        doc=self.invoice();doc.update(supplier='Supply Co',sales_team=[])
        entries=[{**e,'amount':-e['amount']} for e in self.ledger()]
        rows=normalize_invoice(doc,entries,'2026-10-31',supplier=True)
        self.assertEqual(sum(r['amount'] for r in rows),10000)
        self.assertEqual(sum(r['purchasePaid'] for r in rows),6000)
        self.assertEqual(sum(r['outstanding'] for r in rows),6000)
    def test_returns_remain_negative(self):
        doc=self.invoice();doc.update(base_net_total=-100,base_grand_total=-120)
        doc['items']=[{**i,'base_net_amount':-i['base_net_amount'],'qty':-i['qty']} for i in doc['items']]
        rows=normalize_invoice(doc,[{**e,'amount':-e['amount']} for e in self.ledger()],'2026-10-31')
        self.assertEqual(sum(r['amount'] for r in rows),-10000)
        self.assertEqual(sum(r['outstanding'] for r in rows),-6000)
    def test_invalid_sales_team_fails_instead_of_inventing_shares(self):
        doc=self.invoice();doc['sales_team'][0]['allocated_percentage']=50
        with self.assertRaises(ValueError):normalize_invoice(doc,self.ledger(),'2026-10-31')
    def test_zero_value_and_no_team(self):
        doc=self.invoice();doc.update(base_net_total=0,base_grand_total=0,sales_team=[])
        rows=normalize_invoice(doc,[],'2026-10-31')
        self.assertTrue(all(r['salesperson']=='Unassigned' for r in rows))
        self.assertEqual(sum(r['amount'] for r in rows),0)
