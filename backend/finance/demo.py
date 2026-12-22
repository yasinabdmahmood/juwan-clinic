"""Sample payments on the demo bills and three months of running expenses. Runs once."""
import random
from datetime import timedelta
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from accounts.models import Department, Role, User

from .models import (
    Currency, DiscountKind, ExchangeRate, Expense, ExpenseCategory, Invoice, InvoiceStatus, Payment, PaymentMethod,
)

# (category code, monthly amount IQD, department name or None, description)
# Sized to the ~50 demo patients so the clinic shows a modest profit.
MONTHLY = [
    ("rent", 900_000, None, "إيجار البناية / Building rent"),
    ("salaries", 1_800_000, None, "رواتب الموظفين / Staff salaries"),
    ("utilities", 250_000, None, "كهرباء ومولدة وإنترنت / Power, generator, internet"),
    ("marketing", 200_000, None, "إعلانات إنستغرام / Instagram ads"),
]
ONE_OFF = [
    ("maintenance", 150_000, "Laser", "صيانة جهاز الليزر / Laser machine service"),
    ("maintenance", 60_000, None, "صيانة التكييف / Air-conditioning service"),
    ("other", 90_000, None, "قرطاسية ومطبوعات / Stationery and printing"),
    ("other", 150_000, "Skin care", "مستلزمات تنظيف / Cleaning supplies"),
]


@transaction.atomic
def create_sample_finance() -> tuple[int, int]:
    if Payment.objects.exists() or Expense.objects.exclude(category__code="purchases").exists():
        return 0, 0
    rng = random.Random(5)
    today = timezone.localdate()
    reception = User.objects.filter(role=Role.RECEPTIONIST).first()
    accountant = User.objects.filter(role=Role.ACCOUNTANT).first() or reception
    rate = ExchangeRate.current()

    n_pay = 0
    invoices = list(Invoice.objects.select_related("visit").exclude(status=InvoiceStatus.NO_CHARGE)
                    .order_by("visit__visit_date"))
    for i, inv in enumerate(invoices):
        if rng.random() < 0.2:
            inv.discount_kind, inv.discount_value = rng.choice(
                [(DiscountKind.PERCENT, Decimal(10)), (DiscountKind.PERCENT, Decimal(15)),
                 (DiscountKind.AMOUNT, Decimal(10000))])
            inv.recalculate()
        day = timezone.localtime(inv.visit.visit_date).date()
        recent = (today - day).days < 10
        roll = rng.random()
        if day == today and roll >= 0.2:
            roll = 0.9  # most of this morning's patients have paid
        if recent and roll < 0.35:
            continue  # still unpaid
        usd = inv.visit.services_done.filter(currency=Currency.USD).exists() and rng.random() < 0.6
        if recent and roll < 0.6 or (not recent and roll < 0.12):
            # Paid part now; the rest is still owed.
            part = (inv.total_iqd * Decimal("0.5") / 1000).quantize(Decimal(1)) * 1000
            Payment.objects.create(invoice=inv, date=day, amount=part, currency=Currency.IQD,
                                   exchange_rate=rate, method=PaymentMethod.CASH, created_by=reception)
            n_pay += 1
        elif usd:
            dollars = (inv.total_iqd / rate).quantize(Decimal("1"), rounding="ROUND_DOWN")
            Payment.objects.create(invoice=inv, date=day, amount=dollars, currency=Currency.USD,
                                   exchange_rate=rate, method=PaymentMethod.CASH, created_by=reception)
            rest = inv.total_iqd - (dollars * rate).quantize(Decimal(1))
            if rest > 0:
                Payment.objects.create(invoice=inv, date=day, amount=rest, currency=Currency.IQD,
                                       exchange_rate=rate, method=PaymentMethod.CASH, created_by=reception)
            n_pay += 2
        else:
            Payment.objects.create(invoice=inv, date=day, amount=inv.total_iqd, currency=Currency.IQD,
                                   exchange_rate=rate, created_by=reception,
                                   method=rng.choice([PaymentMethod.CASH] * 4 + [PaymentMethod.CARD]))
            n_pay += 1
        inv.recalculate()

    cats = {c.code: c for c in ExpenseCategory.objects.exclude(code=None)}
    depts = {d.name_en: d for d in Department.objects.all()}
    n_exp = 0
    first = (today.replace(day=1) - timedelta(days=70)).replace(day=1)
    month = first
    while month <= today:
        for code, amount, dept, desc in MONTHLY:
            Expense.objects.create(date=month, category=cats[code], amount=amount, currency=Currency.IQD,
                                   exchange_rate=rate, department=depts.get(dept) if dept else None,
                                   description=desc, created_by=accountant)
            n_exp += 1
        month = (month + timedelta(days=32)).replace(day=1)
    for code, amount, dept, desc in ONE_OFF:
        Expense.objects.create(date=today - timedelta(days=rng.randint(3, 80)), category=cats[code], amount=amount,
                               currency=Currency.IQD, exchange_rate=rate,
                               department=depts.get(dept) if dept else None, description=desc,
                               created_by=accountant)
        n_exp += 1
    return n_pay, n_exp
