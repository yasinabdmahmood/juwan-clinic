from django.conf import settings
from django.db import models

from accounts.models import Department
from finance.models import Currency, Expense
from patients.models import Visit
from patients.search import normalize


class Unit(models.TextChoices):
    PIECE = "piece", "Piece"
    ML = "ml", "ml"
    GRAM = "g", "Gram"
    VIAL = "vial", "Vial"
    SYRINGE = "syringe", "Syringe"
    BOTTLE = "bottle", "Bottle"
    BOX = "box", "Box"
    PAIR = "pair", "Pair"


class Item(models.Model):
    name_en = models.CharField(max_length=150)
    name_ar = models.CharField(max_length=150)
    unit = models.CharField(max_length=20, choices=Unit.choices, default=Unit.PIECE)
    # Empty department = shared stock any department can use.
    department = models.ForeignKey(Department, null=True, blank=True, on_delete=models.SET_NULL, related_name="items")
    quantity = models.DecimalField(max_digits=12, decimal_places=2, default=0, editable=False)
    low_stock_level = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    expiry_date = models.DateField(null=True, blank=True)
    # Last purchase cost per unit, used to value stock usage.
    cost_price = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    cost_currency = models.CharField(max_length=3, choices=Currency.choices, default=Currency.IQD)
    is_active = models.BooleanField(default=True)
    search_text = models.TextField(blank=True, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name_en"]

    def __str__(self):
        return self.name_en

    def save(self, *args, **kwargs):
        self.search_text = normalize(f"{self.name_en} {self.name_ar}")
        super().save(*args, **kwargs)

    @property
    def is_low(self):
        return self.quantity <= self.low_stock_level


class StockPurchase(models.Model):
    """A delivery received. Adds stock and records the matching expense."""

    item = models.ForeignKey(Item, on_delete=models.PROTECT, related_name="purchases")
    quantity = models.DecimalField(max_digits=12, decimal_places=2)
    unit_cost = models.DecimalField(max_digits=14, decimal_places=2)
    currency = models.CharField(max_length=3, choices=Currency.choices, default=Currency.IQD)
    supplier = models.CharField(max_length=150, blank=True)
    date = models.DateField()
    expiry_date = models.DateField(null=True, blank=True)
    expense = models.OneToOneField(Expense, null=True, blank=True, on_delete=models.SET_NULL, related_name="stock_purchase")
    created_at = models.DateTimeField(auto_now_add=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )

    class Meta:
        ordering = ["-date", "-id"]


class MovementKind(models.TextChoices):
    PURCHASE = "purchase", "Purchase"
    VISIT = "visit", "Used in visit"
    RETURN = "return", "Returned from visit"
    ADJUSTMENT = "adjustment", "Adjustment"


class StockMovement(models.Model):
    """Every change to an item's quantity, so stock can always be explained."""

    item = models.ForeignKey(Item, on_delete=models.CASCADE, related_name="movements")
    change = models.DecimalField(max_digits=12, decimal_places=2)
    balance_after = models.DecimalField(max_digits=12, decimal_places=2)
    kind = models.CharField(max_length=20, choices=MovementKind.choices)
    visit = models.ForeignKey(Visit, null=True, blank=True, on_delete=models.SET_NULL, related_name="stock_movements")
    purchase = models.ForeignKey(StockPurchase, null=True, blank=True, on_delete=models.SET_NULL, related_name="movements")
    note = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )

    class Meta:
        ordering = ["-created_at", "-id"]


class VisitItem(models.Model):
    """Stock used during a visit."""

    visit = models.ForeignKey(Visit, on_delete=models.CASCADE, related_name="items_used")
    item = models.ForeignKey(Item, on_delete=models.PROTECT, related_name="visit_uses")
    quantity = models.DecimalField(max_digits=12, decimal_places=2)
    # Cost per unit at the time, for the "stock usage cost" report.
    unit_cost = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    cost_currency = models.CharField(max_length=3, choices=Currency.choices, default=Currency.IQD)

    class Meta:
        unique_together = [("visit", "item")]
