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
