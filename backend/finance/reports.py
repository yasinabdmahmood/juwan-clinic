"""Finance report numbers, all in whole Iraqi dinars.

- Collected: payments received in the period (cash basis; profit uses this).
- Billed: bills for visits in the period, after discounts. The breakdowns by
  department, service and practitioner use billed amounts, because a payment
  can't be split back onto services reliably.
- Outstanding: every unpaid balance today, whatever the period.
"""
from collections import defaultdict
from datetime import date, timedelta
from decimal import Decimal

from accounts.models import Department
from inventory.models import VisitItem

from .models import Expense, Invoice, InvoiceStatus, Payment, to_iqd

ZERO = Decimal(0)


def _periods(start: date, end: date):
    """Daily buckets for ranges up to ~2 months, monthly beyond that."""
    if (end - start).days <= 62:
        keys, d = [], start
        while d <= end:
            keys.append(d.isoformat())
            d += timedelta(days=1)
        return "day", keys, lambda x: x.isoformat()
    keys, y, m = [], start.year, start.month
    while (y, m) <= (end.year, end.month):
        keys.append(f"{y}-{m:02d}")
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    return "month", keys, lambda x: f"{x.year}-{x.month:02d}"


def _name(user):
    return (user.get_full_name() or user.username) if user else ""


def build_report(start: date, end: date, department: int | None = None) -> dict:
    payments = Payment.objects.filter(date__range=(start, end)).select_related("invoice__visit__case")
    expenses = Expense.objects.filter(date__range=(start, end)).select_related("category")
    invoices = (
        Invoice.objects.filter(visit__visit_date__date__range=(start, end))
        .exclude(status=InvoiceStatus.NO_CHARGE)
        .select_related("visit__case", "visit__practitioner")
        .prefetch_related("visit__services_done__service")
    )
    open_invoices = Invoice.objects.filter(status__in=[InvoiceStatus.UNPAID, InvoiceStatus.PARTIAL]).select_related(
        "visit__case__patient")
    items = VisitItem.objects.filter(visit__visit_date__date__range=(start, end)).select_related(
        "item", "visit__invoice")
    if department:
        payments = payments.filter(invoice__visit__case__department_id=department)
        expenses = expenses.filter(department_id=department)
        invoices = invoices.filter(visit__case__department_id=department)
        open_invoices = open_invoices.filter(visit__case__department_id=department)
        items = items.filter(visit__case__department_id=department)

    group, keys, key_of = _periods(start, end)
    series = {k: {"period": k, "income": ZERO, "expenses": ZERO} for k in keys}
    for p in payments:
        series[key_of(p.date)]["income"] += p.amount_iqd
    for e in expenses:
        series[key_of(e.date)]["expenses"] += e.amount_iqd

    depts = {d.id: d for d in Department.objects.all()}
    by_dept, by_service, by_practitioner = defaultdict(lambda: ZERO), {}, defaultdict(lambda: ZERO)
    billed = discounts = ZERO
    for inv in invoices:
        billed += inv.total_iqd
        discounts += inv.discount_iqd
        by_dept[inv.visit.case.department_id] += inv.total_iqd
        by_practitioner[_name(inv.visit.practitioner) or "—"] += inv.total_iqd
        share = (inv.total_iqd / inv.subtotal_iqd) if inv.subtotal_iqd else ZERO
        for vs in inv.visit.services_done.all():
            row = by_service.setdefault(vs.service_id, {
                "name_en": vs.service.name_en, "name_ar": vs.service.name_ar, "count": 0, "amount": ZERO})
            row["count"] += vs.quantity
            row["amount"] += (to_iqd(vs.price * vs.quantity, vs.currency, inv.exchange_rate) * share).quantize(Decimal(1))

    by_category = {}
    for e in expenses:
        row = by_category.setdefault(e.category_id, {
            "name_en": e.category.name_en, "name_ar": e.category.name_ar, "amount": ZERO})
        row["amount"] += e.amount_iqd

    outstanding = {}
    for inv in open_invoices:
        p = inv.visit.case.patient
        row = outstanding.setdefault(p.id, {
            "patient_id": p.id, "name": p.full_name, "file_number": p.file_number, "phone": p.phone,
            "bills": 0, "balance": ZERO, "oldest": inv.visit.visit_date.date()})
        row["bills"] += 1
        row["balance"] += inv.balance_iqd
        row["oldest"] = min(row["oldest"], inv.visit.visit_date.date())

    usage = {}
    for vi in items:
        rate = vi.visit.invoice.exchange_rate if hasattr(vi.visit, "invoice") else Decimal(1310)
        row = usage.setdefault(vi.item_id, {
            "name_en": vi.item.name_en, "name_ar": vi.item.name_ar, "unit": vi.item.unit,
            "quantity": ZERO, "cost": ZERO})
        row["quantity"] += vi.quantity
        row["cost"] += to_iqd(vi.unit_cost * vi.quantity, vi.cost_currency, rate)

    collected = sum((p.amount_iqd for p in payments), ZERO)
    spent = sum((e.amount_iqd for e in expenses), ZERO)
    stock_cost = sum((r["cost"] for r in usage.values()), ZERO)
    return {
        "from": start, "to": end, "department": department, "group": group,
        "totals": {
            "collected": collected, "billed": billed, "discounts": discounts, "expenses": spent,
            "profit": collected - spent, "stock_cost": stock_cost,
            "outstanding": sum((r["balance"] for r in outstanding.values()), ZERO),
        },
        "series": list(series.values()),
        "by_department": sorted(
            [{"department": k, "name_en": depts[k].name_en, "name_ar": depts[k].name_ar, "amount": v}
             for k, v in by_dept.items()], key=lambda r: -r["amount"]),
        "by_service": sorted(by_service.values(), key=lambda r: -r["amount"]),
        "by_practitioner": sorted([{"name": k, "amount": v} for k, v in by_practitioner.items()],
                                  key=lambda r: -r["amount"]),
        "expenses_by_category": sorted(by_category.values(), key=lambda r: -r["amount"]),
        "outstanding": sorted(outstanding.values(), key=lambda r: -r["balance"]),
        "stock_usage": sorted(usage.values(), key=lambda r: -r["cost"]),
    }


def report_workbook(data: dict, lang: str = "en"):
    """The same report as an Excel workbook, one sheet per section."""
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill
    from openpyxl.utils import get_column_letter

    ar = lang == "ar"
    T = (lambda en, a: a if ar else en)
    nm = (lambda r: (r["name_ar"] if ar else r["name_en"]) or r["name_en"])
    money = '#,##0'
    wb = Workbook()
    head_font, head_fill = Font(bold=True, color="FFFFFF"), PatternFill("solid", fgColor="9C2A6B")

    def sheet(title, headers, rows, money_cols=()):
        ws = wb.create_sheet(title[:31])
        ws.sheet_view.rightToLeft = ar
        ws.append(headers)
        for c in ws[1]:
            c.font, c.fill = head_font, head_fill
        for r in rows:
            ws.append(list(r))
        for col in money_cols:
            for cell in ws.iter_rows(min_row=2, min_col=col, max_col=col):
                cell[0].number_format = money
        for i, h in enumerate(headers, 1):
            width = max([len(str(h))] + [len(str(r[i - 1])) for r in rows] + [8])
            ws.column_dimensions[get_column_letter(i)].width = min(width + 4, 50)
        ws.freeze_panes = "A2"
        return ws

    t = data["totals"]
    wb.remove(wb.active)
    sheet(T("Summary", "الملخص"), [T("Measure", "البند"), T("Amount (IQD)", "المبلغ (د.ع)")], [
        (T("Period", "الفترة"), f'{data["from"]} → {data["to"]}'),
        (T("Collected (payments received)", "المقبوض (الدفعات المستلمة)"), t["collected"]),
        (T("Expenses", "المصاريف"), t["expenses"]),
        (T("Profit (collected − expenses)", "الربح (المقبوض − المصاريف)"), t["profit"]),
        (T("Billed (after discounts)", "المفوتر (بعد الخصم)"), t["billed"]),
        (T("Discounts given", "الخصومات"), t["discounts"]),
        (T("Stock used (cost)", "كلفة المواد المستخدمة"), t["stock_cost"]),
        (T("Outstanding balances (today)", "الأرصدة غير المسددة (اليوم)"), t["outstanding"]),
    ], money_cols=(2,))
    sheet(T("Over time", "حسب الفترة"), [T("Period", "الفترة"), T("Income", "الإيراد"), T("Expenses", "المصاريف"),
                                          T("Profit", "الربح")],
          [(r["period"], r["income"], r["expenses"], r["income"] - r["expenses"]) for r in data["series"]],
          money_cols=(2, 3, 4))
    sheet(T("By department", "حسب القسم"), [T("Department", "القسم"), T("Billed", "المفوتر")],
          [(nm(r), r["amount"]) for r in data["by_department"]], money_cols=(2,))
    sheet(T("By service", "حسب الخدمة"), [T("Service", "الخدمة"), T("Times", "المرات"), T("Billed", "المفوتر")],
          [(nm(r), r["count"], r["amount"]) for r in data["by_service"]], money_cols=(3,))
    sheet(T("By practitioner", "حسب الطبيب"), [T("Practitioner", "الطبيب"), T("Billed", "المفوتر")],
          [(r["name"], r["amount"]) for r in data["by_practitioner"]], money_cols=(2,))
    sheet(T("Expenses", "المصاريف"), [T("Category", "الفئة"), T("Amount", "المبلغ")],
          [(nm(r), r["amount"]) for r in data["expenses_by_category"]], money_cols=(2,))
    sheet(T("Outstanding", "غير المسدد"), [T("Patient", "المريض"), T("File no.", "رقم الملف"), T("Phone", "الهاتف"),
                                           T("Bills", "الفواتير"), T("Oldest visit", "أقدم زيارة"),
                                           T("Balance", "الرصيد")],
          [(r["name"], r["file_number"], r["phone"], r["bills"], r["oldest"].isoformat(), r["balance"])
           for r in data["outstanding"]], money_cols=(6,))
    sheet(T("Stock used", "المواد المستخدمة"), [T("Item", "المادة"), T("Quantity", "الكمية"), T("Unit", "الوحدة"),
                                                 T("Cost", "الكلفة")],
          [(nm(r), float(r["quantity"]), r["unit"], r["cost"]) for r in data["stock_usage"]], money_cols=(4,))
    return wb
