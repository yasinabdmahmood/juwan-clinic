from decimal import ROUND_HALF_UP, Decimal

from django.conf import settings
from django.db import models

from accounts.models import Department


class Currency(models.TextChoices):
    IQD = "IQD", "Iraqi dinar"
    USD = "USD", "US dollar"


class ExchangeRate(models.Model):
    """How many dinars one US dollar is worth, from a point in time on.

    Each money entry stores the rate it was recorded with, so changing the
    rate never rewrites old reports.
    """

    iqd_per_usd = models.DecimalField(max_digits=10, decimal_places=2)
    effective_from = models.DateTimeField(auto_now_add=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )

    class Meta:
        ordering = ["-effective_from", "-id"]

    DEFAULT = Decimal("1310")

    @classmethod
    def current(cls) -> Decimal:
        latest = cls.objects.first()
        return latest.iqd_per_usd if latest else cls.DEFAULT


def to_iqd(amount: Decimal, currency: str, rate: Decimal) -> Decimal:
    """Convert to whole dinars (the dinar has no fractions in practice)."""
    value = Decimal(amount) * (Decimal(rate) if currency == Currency.USD else 1)
    return value.quantize(Decimal("1"), rounding=ROUND_HALF_UP)


class ExpenseCategory(models.Model):
    name_en = models.CharField(max_length=100, unique=True)
    name_ar = models.CharField(max_length=100, unique=True)
    # Fixed code for categories the system itself uses, e.g. "purchases".
    code = models.SlugField(max_length=30, unique=True, null=True, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name_en"]
        verbose_name_plural = "expense categories"

    def __str__(self):
        return self.name_en

    @classmethod
    def purchases(cls):
        cat, _ = cls.objects.get_or_create(code="purchases", defaults={"name_en": "Purchases", "name_ar": "المشتريات"})
        return cat


class Expense(models.Model):
    date = models.DateField()
    category = models.ForeignKey(ExpenseCategory, on_delete=models.PROTECT, related_name="expenses")
    department = models.ForeignKey(Department, null=True, blank=True, on_delete=models.SET_NULL, related_name="expenses")
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    currency = models.CharField(max_length=3, choices=Currency.choices, default=Currency.IQD)
    exchange_rate = models.DecimalField(max_digits=10, decimal_places=2)
    amount_iqd = models.DecimalField(max_digits=16, decimal_places=0, editable=False)
    description = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )

    class Meta:
        ordering = ["-date", "-id"]

    def save(self, *args, **kwargs):
        if self.exchange_rate is None:
            self.exchange_rate = ExchangeRate.current()
        self.amount_iqd = to_iqd(self.amount, self.currency, self.exchange_rate)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.date} {self.category} {self.amount} {self.currency}"


class DiscountKind(models.TextChoices):
    NONE = "none", "No discount"
    AMOUNT = "amount", "Amount (IQD)"
    PERCENT = "percent", "Percent"


class InvoiceStatus(models.TextChoices):
    NO_CHARGE = "no_charge", "Nothing to pay"
    UNPAID = "unpaid", "Unpaid"
    PARTIAL = "partial", "Partly paid"
    PAID = "paid", "Paid"


class Invoice(models.Model):
    """The bill for one visit. Totals are kept in whole dinars.

    Service prices in dollars are converted with the rate saved on the
    invoice when it was created, so later rate changes don't alter it.
    """

    number = models.CharField(max_length=20, unique=True, editable=False)
    visit = models.OneToOneField("patients.Visit", on_delete=models.CASCADE, related_name="invoice")
    exchange_rate = models.DecimalField(max_digits=10, decimal_places=2)
    subtotal_iqd = models.DecimalField(max_digits=16, decimal_places=0, default=0)
    discount_kind = models.CharField(max_length=10, choices=DiscountKind.choices, default=DiscountKind.NONE)
    discount_value = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    discount_iqd = models.DecimalField(max_digits=16, decimal_places=0, default=0)
    total_iqd = models.DecimalField(max_digits=16, decimal_places=0, default=0)
    paid_iqd = models.DecimalField(max_digits=16, decimal_places=0, default=0)
    status = models.CharField(max_length=10, choices=InvoiceStatus.choices, default=InvoiceStatus.NO_CHARGE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-visit__visit_date", "-id"]

    def __str__(self):
        return self.number

    @property
    def balance_iqd(self) -> Decimal:
        return self.total_iqd - self.paid_iqd

    @classmethod
    def for_visit(cls, visit) -> "Invoice":
        try:
            return visit.invoice
        except cls.DoesNotExist:
            inv, _ = cls.objects.get_or_create(visit=visit, defaults={"exchange_rate": ExchangeRate.current()})
            return inv

    def save(self, *args, **kwargs):
        if not self.number:
            last = Invoice.objects.order_by("-id").values_list("id", flat=True).first() or 0
            self.number = f"INV-{last + 1:05d}"
        super().save(*args, **kwargs)

    def recalculate(self, save=True):
        subtotal = sum(
            (to_iqd(vs.price * vs.quantity, vs.currency, self.exchange_rate) for vs in self.visit.services_done.all()),
            Decimal(0),
        )
        if self.discount_kind == DiscountKind.PERCENT:
            discount = (subtotal * min(self.discount_value, Decimal(100)) / 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
        elif self.discount_kind == DiscountKind.AMOUNT:
            discount = min(Decimal(self.discount_value).quantize(Decimal("1")), subtotal)
        else:
            discount = Decimal(0)
        self.subtotal_iqd, self.discount_iqd = subtotal, discount
        self.total_iqd = subtotal - discount
        self.paid_iqd = sum((p.amount_iqd for p in self.payments.all()), Decimal(0))
        if self.total_iqd <= 0 and self.paid_iqd <= 0:
            self.status = InvoiceStatus.NO_CHARGE
        elif self.paid_iqd <= 0:
            self.status = InvoiceStatus.UNPAID
        elif self.paid_iqd < self.total_iqd:
            self.status = InvoiceStatus.PARTIAL
        else:
            self.status = InvoiceStatus.PAID
        if save:
            self.save()
        return self


class PaymentMethod(models.TextChoices):
    CASH = "cash", "Cash"
    CARD = "card", "Card"
    TRANSFER = "transfer", "Transfer"


class Payment(models.Model):
    number = models.CharField(max_length=20, unique=True, editable=False)
    invoice = models.ForeignKey(Invoice, on_delete=models.PROTECT, related_name="payments")
    date = models.DateField()
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    currency = models.CharField(max_length=3, choices=Currency.choices, default=Currency.IQD)
    exchange_rate = models.DecimalField(max_digits=10, decimal_places=2)
    amount_iqd = models.DecimalField(max_digits=16, decimal_places=0, editable=False)
    method = models.CharField(max_length=10, choices=PaymentMethod.choices, default=PaymentMethod.CASH)
    note = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )

    class Meta:
        ordering = ["-date", "-id"]

    def save(self, *args, **kwargs):
        if self.exchange_rate is None:
            self.exchange_rate = ExchangeRate.current()
        self.amount_iqd = to_iqd(self.amount, self.currency, self.exchange_rate)
        if not self.number:
            last = Payment.objects.order_by("-id").values_list("id", flat=True).first() or 0
            self.number = f"R-{last + 1:05d}"
        super().save(*args, **kwargs)
