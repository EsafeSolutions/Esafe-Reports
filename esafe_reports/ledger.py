"""Pure allocation helpers. All public amounts are integer hundredths of company currency."""
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP, ROUND_FLOOR


def decimal(value):
    try:
        value = Decimal(str(value or 0))
    except InvalidOperation as exc:
        raise ValueError("An amount or rate is not numeric") from exc
    if not value.is_finite():
        raise ValueError("An amount must be finite")
    return value


def minor(value):
    return int((decimal(value) * 100).quantize(Decimal(1), rounding=ROUND_HALF_UP))


def label(name, title):
    if not name:
        return "—"
    return f"{title} · {name}" if title and title != name else name


def allocate(total, weights):
    """Largest remainder allocation, including signed totals, without losing cents."""
    if not weights:
        return []
    weights = [decimal(w) for w in weights]
    divisor = sum(weights)
    if not divisor:
        weights = [Decimal(1)] * len(weights)
        divisor = len(weights)
    exact = [Decimal(total) * w / divisor for w in weights]
    result = [int(x.to_integral_value(rounding=ROUND_FLOOR)) for x in exact]
    rest = total - sum(result)
    order = sorted(range(len(weights)), key=lambda i: exact[i] - result[i], reverse=True)
    for i in order[:rest]:
        result[i] += 1
    return result


def normalize_invoice(doc, entries, end, supplier=False):
    """Allocate a permission-checked invoice across its item and sales-team rows."""
    entries = [e for e in entries if str(e.get("posting_date")) <= end]
    items = doc.get("items") or []
    if not items:
        raise ValueError("Invoice items are missing or not readable")
    team = doc.get("sales_team") or []
    if supplier:
        team = []
    if team:
        percentages = [decimal(t.get("allocated_percentage")) for t in team]
        if any(p < 0 for p in percentages) or abs(sum(percentages) - 100) > Decimal("0.01"):
            raise ValueError("Sales team contributions must total 100%")
    else:
        team = [{"sales_person": "Unassigned", "allocated_percentage": 100}]
    item_weights = [decimal(i.get("base_net_amount")) for i in items]
    net = minor(doc.get("base_net_total"))
    item_sales = allocate(net, item_weights)
    # Discounts can alter the invoice net total: allocate that total, never sum pre-discount prices.
    cash = []
    for e in entries:
        if str(e.get("posting_date")) > end:
            continue
        if e.get("voucher_type") == "Payment Entry":
            amount = minor(e.get("amount")) * (1 if supplier else -1)
            cash.append({"date": str(e["posting_date"]), "amount": amount, "reference": e.get("voucher_no")})
    if not supplier and doc.get("is_pos"):
        cash.append({"date": str(doc["posting_date"]), "amount": minor(doc.get("base_paid_amount")), "reference": doc["name"]})
    balance = sum(minor(e.get("amount")) for e in entries) * (-1 if supplier else 1)
    item_balances = allocate(balance, item_weights)
    item_receipts = [allocate(e["amount"], item_weights) for e in cash]
    gross = minor(doc.get("base_grand_total"))
    result = []
    for index, item in enumerate(items):
        team_weights = [t.get("allocated_percentage", 0) for t in team]
        sales = allocate(item_sales[index], team_weights)
        balances = allocate(item_balances[index], team_weights)
        payments = [allocate(amounts[index], team_weights) for amounts in item_receipts]
        qtys = [float(decimal(item.get("qty")) * decimal(w) / 100) for w in team_weights]
        for person_index, person in enumerate(team):
            receipts = [{**event, "amount": payments[e][person_index]} for e, event in enumerate(cash)]
            paid = sum(e["amount"] for e in receipts)
            result.append({
                "id": f'{doc["name"]}:{index}:{person_index}', "invoiceId": doc["name"],
                "doctype": "Purchase Invoice" if supplier else "Sales Invoice", "kind": "purchase" if supplier else "sales",
                "date": str(doc["posting_date"]), "customer": label(doc.get("customer"),doc.get("customer_name")),
                "customerId": doc.get("customer"), "supplier": label(doc.get("supplier"),doc.get("supplier_name")),
                "salesperson": person.get("sales_person") or "Unassigned", "territory": doc.get("territory") or "Unassigned",
                "product": label(item.get("item_code") or "Unspecified item",item.get("item_name")), "qty": qtys[person_index],
                "amount": sales[person_index], "paid": paid, "outstanding": balances[person_index],
                "netRatio": float(decimal(net) / gross) if gross else 0,
                "receivedNet": minor(decimal(paid) / 100 * decimal(net) / gross) if gross else 0,
                "cost": sales[person_index] if supplier else 0, "purchasePaid": paid if supplier else 0,
                "receipts": receipts, "receiptDate": max((e["date"] for e in receipts), default=""),
            })
    return result
