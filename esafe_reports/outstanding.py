"""Document-level receivables, with exact salesperson allocation."""
from datetime import date
from esafe_reports.ledger import minor, allocate, decimal, label


def document_rows(doc, balance, as_of):
    journal = doc.get("doctype") == "Journal Entry"
    if journal:
        parties = {}
        for account in doc.get("accounts", []):
            if account.get("party_type") == "Customer" and account.get("party"):
                party = account["party"]
                parties[party] = parties.get(party, 0) + minor(decimal(account.get("debit")) - decimal(account.get("credit")))
    else:
        parties = {doc.get("customer"): minor(doc.get("base_grand_total"))}
    rows = []
    for customer, amount in parties.items():
        outstanding = balance.get(customer, 0)
        if not outstanding:
            continue
        team = doc.get("sales_team") or [{"sales_person": "Unassigned", "allocated_percentage": 100}]
        weights = [decimal(t.get("allocated_percentage")) for t in team]
        if any(w < 0 for w in weights) or abs(sum(weights) - 100) > decimal("0.01"):
            raise ValueError("Sales team contributions must total 100%")
        amounts, balances = allocate(amount, weights), allocate(outstanding, weights)
        for index, person in enumerate(team):
            if not balances[index]:
                continue
            rows.append({"id": f'{doc["name"]}:{customer}:{index}', "number": doc["name"],
                         "type": "GJE" if journal else ("CRM" if doc.get("is_return") else "SLS"),
                         "date": str(doc["posting_date"]), "memo": doc.get("user_remark") or doc.get("remarks") or "",
                         "customerId": customer, "customer": label(customer, doc.get("customer_name")),
                         "territory": doc.get("territory") or "Unassigned",
                         "salesperson": person.get("sales_person") or "Unassigned",
                         "aging": (date.fromisoformat(as_of) - date.fromisoformat(str(doc["posting_date"]))).days,
                         "amount": amounts[index], "balance": balances[index]})
    return rows
