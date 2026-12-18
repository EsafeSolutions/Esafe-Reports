"""Endpoint contract tests with a strict Frappe double, not a live ERPNext integration test."""
import importlib
import json
import sys
import types
import unittest
from unittest.mock import Mock

class Attr(dict):
    __getattr__ = dict.get

class ApiTests(unittest.TestCase):
    def test_outstanding_asof_includes_older_invoices_and_journals(self):
        def get_list(doctype, **kwargs):
            if doctype == 'Company': return [Attr(name='ESAFE')]
            if doctype == 'Payment Ledger Entry':
                return [Attr(name='L1', against_voucher_type='Sales Invoice', against_voucher_no='OLD', party='C', amount=120),
                        Attr(name='L2', against_voucher_type='Sales Invoice', against_voucher_no='OLD', party='C', amount=-50),
                        Attr(name='L3', against_voucher_type='Journal Entry', against_voucher_no='JE', party='C', amount=30)]
            return [Attr(name='OLD' if doctype == 'Sales Invoice' else 'JE')]
        self.fake.get_list.side_effect = get_list
        def get_doc(doctype, name):
            doc = Mock()
            data = {'doctype': doctype, 'name': name, 'posting_date': '2020-01-01', 'customer': 'C', 'base_grand_total': 120}
            if doctype == 'Journal Entry': data['accounts'] = [{'party_type': 'Customer', 'party': 'C', 'debit': 30, 'credit': 0}]
            if doctype == 'Customer': data = {'name': 'C', 'territory': 'West'}
            doc.as_dict.return_value = data
            return doc
        self.fake.get_doc.side_effect = get_doc
        result = self.api.outstanding_data('ESAFE', '2026-12-18')
        self.assertEqual(sum(r['balance'] for r in result['rows']), 10000)
        self.assertEqual({r['type'] for r in result['rows']}, {'SLS', 'GJE'})
        self.assertTrue(result['canExport'])
        call = next(c for c in self.fake.get_list.call_args_list if c.args[0] == 'Payment Ledger Entry')
        self.assertEqual(call.kwargs['filters']['posting_date'], ['<=', '2026-12-18'])
        self.assertNotIn('ignore_permissions', call.kwargs)
        self.fake.has_permission.side_effect = lambda doctype, permission, **kwargs: permission != 'export'
        printable = self.api.outstanding_data('ESAFE', '2026-12-18')
        self.assertTrue(printable['canExport'])
        self.assertTrue(all(row['canExport'] for row in printable['rows']))
        self.fake.has_permission.side_effect = lambda doctype, permission, **kwargs: permission == 'read' or (permission == 'print' and doctype == 'Sales Invoice')
        mixed = self.api.outstanding_data('ESAFE', '2026-12-18')
        self.assertFalse(mixed['canExport'])
        self.assertTrue(next(r for r in mixed['rows'] if r['type'] == 'SLS')['canExport'])
        self.assertFalse(next(r for r in mixed['rows'] if r['type'] == 'GJE')['canExport'])
        self.fake.has_permission.side_effect = lambda doctype, permission, **kwargs: permission in ('read', 'export')
        self.assertTrue(self.api.outstanding_data('ESAFE', '2026-12-18')['canExport'])
        self.fake.has_permission.side_effect = lambda doctype, permission, **kwargs: permission == 'read'
        self.assertFalse(self.api.outstanding_data('ESAFE', '2026-12-18')['canExport'])

    def test_outstanding_rejects_missing_access_and_invalid_dates(self):
        self.fake.get_list.return_value = [Attr(name='ESAFE')]
        with self.assertRaises(ValueError): self.api.outstanding_data('ESAFE', '2026-02-30')
        self.fake.has_permission.return_value = False
        with self.assertRaises(PermissionError): self.api.outstanding_data('ESAFE', '2026-12-18')

    def test_outstanding_inaccessible_document_never_silently_disappears(self):
        def get_list(doctype, **kwargs):
            if doctype == 'Company': return [Attr(name='ESAFE')]
            if doctype == 'Payment Ledger Entry': return [Attr(name='L1', against_voucher_type='Sales Invoice', against_voucher_no='PRIVATE', party='C', amount=10)]
            return []
        self.fake.get_list.side_effect = get_list
        with self.assertRaisesRegex(PermissionError, 'not accessible'):
            self.api.outstanding_data('ESAFE', '2026-12-18')

    def setUp(self):
        self.fake=types.ModuleType('frappe')
        self.fake.session=types.SimpleNamespace(user='sam@example.com')
        self.fake.PermissionError=PermissionError
        def throws(message,exc=ValueError):raise exc(message)
        self.fake.throw=throws
        self.fake.whitelist=lambda **kwargs:lambda fn:fn
        self.fake.get_cached_value=Mock(return_value='System User')
        self.fake.get_list=Mock(return_value=[])
        self.fake.get_doc=Mock()
        self.fake.has_permission=Mock(return_value=True)
        self.fake.parse_json=json.loads
        self.fake.utils=types.SimpleNamespace(cint=lambda value:int(value or 0))
        self.previous=sys.modules.get('frappe')
        sys.modules['frappe']=self.fake
        sys.modules.pop('esafe_reports.api',None)
        self.api=importlib.import_module('esafe_reports.api')
    def tearDown(self):
        if self.previous is None:sys.modules.pop('frappe',None)
        else:sys.modules['frappe']=self.previous
    def test_guest_and_website_user_are_rejected(self):
        self.fake.session.user='Guest'
        with self.assertRaises(PermissionError):self.api.list_templates()
        self.fake.session.user='website@example.com';self.fake.get_cached_value.return_value='Website User'
        with self.assertRaises(PermissionError):self.api.list_templates()
    def test_templates_are_always_filtered_to_session_owner(self):
        self.api.list_templates()
        call=self.fake.get_list.call_args
        self.assertEqual(call.args[0],'ESAFE Report Template')
        self.assertEqual(call.kwargs['filters'],{'owner':'sam@example.com'})
        self.assertNotIn('ignore_permissions',call.kwargs)
    def test_read_fetches_complete_pages_and_never_uses_get_all(self):
        self.fake.get_list.side_effect=[[Attr(name=str(i)) for i in range(200)],[Attr(name='last')]]
        rows=self.api._read('Sales Invoice',{},['name'],2000)
        self.assertEqual(len(rows),201)
        self.assertEqual(self.fake.get_list.call_args_list[1].kwargs['start'],200)
    def test_oversized_data_fails_instead_of_truncating_totals(self):
        self.fake.get_list.return_value=[Attr(name=str(i)) for i in range(200)]
        with self.assertRaisesRegex(ValueError,'shorter date range'):self.api._read('Sales Invoice',{},['name'],100)
    def test_invalid_ranges_and_inaccessible_company_are_rejected(self):
        with self.assertRaises(ValueError):self.api._dates('2026-02-31','2026-03-01')
        with self.assertRaises(ValueError):self.api._dates('2026-12-01','2026-10-01')
        with self.assertRaises(PermissionError):self.api.report_data('Hidden Co','2026-10-01','2026-10-31')
    def test_missing_ledger_permission_fails_closed(self):
        self.fake.get_list.return_value=[Attr(name='ESAFE')]
        self.fake.has_permission.side_effect=lambda doctype,ptype:doctype!='Payment Ledger Entry'
        with self.assertRaisesRegex(PermissionError,'Payment Ledger Entry'):self.api.report_data('ESAFE','2026-10-01','2026-10-31')
    def test_cannot_delete_another_users_template(self):
        self.fake.get_doc.return_value=types.SimpleNamespace(owner='someone@example.com')
        with self.assertRaisesRegex(PermissionError,'own templates'):self.api.delete_template('secret')
    def test_submitted_company_invoices_and_asof_ledger_filters(self):
        doc=Mock();doc.as_dict.return_value={'name':'INV-1','posting_date':'2026-10-01','customer':'Acme','base_net_total':100,'base_grand_total':120,'items':[{'item_code':'Helmet','base_net_amount':100,'qty':1}]}
        self.fake.get_doc.return_value=doc
        def get_list(doctype,**kwargs):
            if doctype=='Company':return [Attr(name='ESAFE')]
            if doctype=='Sales Invoice':return [Attr(name='INV-1')]
            return [Attr(name='PLE-1',posting_date='2026-10-01',voucher_type='Sales Invoice',voucher_no='INV-1',against_voucher_no='INV-1',amount=120)]
        self.fake.get_list.side_effect=get_list
        result=self.api.report_data('ESAFE','2026-10-01','2026-10-31')
        invoice_call=next(c for c in self.fake.get_list.call_args_list if c.args[0]=='Sales Invoice')
        ledger_call=next(c for c in self.fake.get_list.call_args_list if c.args[0]=='Payment Ledger Entry')
        self.assertEqual(invoice_call.kwargs['filters']['docstatus'],1)
        self.assertEqual(invoice_call.kwargs['filters']['company'],'ESAFE')
        self.assertEqual(ledger_call.kwargs['filters']['posting_date'],['<=','2026-10-31'])
        self.assertEqual(ledger_call.kwargs['filters']['delinked'],0)
        self.assertEqual(result['transactions'][0]['outstanding'],12000)
        doc.check_permission.assert_called_once_with('read')
        doc.apply_fieldlevel_read_permissions.assert_called_once()
    def test_commission_source_unions_issued_invoices_and_older_receipts(self):
        def get_list(doctype,**kwargs):
            filters=kwargs['filters']
            if doctype=='Company':return [Attr(name='ESAFE')]
            if doctype=='Sales Invoice':
                if 'is_pos' in filters:return []
                if 'name' in filters:return [Attr(name='OLD'),Attr(name='NEW')]
                return [Attr(name='NEW')]
            if filters.get('voucher_type')=='Payment Entry':return [Attr(name='PAY',posting_date='2026-10-10',voucher_type='Payment Entry',voucher_no='PAY-1',against_voucher_no='OLD',amount=-60)]
            return [Attr(name='L1',posting_date='2026-09-01',voucher_type='Sales Invoice',voucher_no='OLD',against_voucher_no='OLD',amount=120),Attr(name='L2',posting_date='2026-10-10',voucher_type='Payment Entry',voucher_no='PAY-1',against_voucher_no='OLD',amount=-60),Attr(name='L3',posting_date='2026-10-01',voucher_type='Sales Invoice',voucher_no='NEW',against_voucher_no='NEW',amount=120)]
        self.fake.get_list.side_effect=get_list
        def get_doc(doctype,name):
            doc=Mock();doc.as_dict.return_value={'name':name,'posting_date':'2026-09-01' if name=='OLD' else '2026-10-01','customer':'Acme','base_net_total':100,'base_grand_total':120,'items':[{'item_code':'Helmet','base_net_amount':100,'qty':1}]};return doc
        self.fake.get_doc.side_effect=get_doc
        result=self.api.report_data('ESAFE','2026-10-01','2026-10-31',commissions=1)
        self.assertEqual({r['invoiceId'] for r in result['transactions']},{'OLD','NEW'})
