from django.db import models

from accounts.models import Department
from finance.models import Currency
from inventory.models import Item
from patients.models import Visit
from patients.search import normalize


class Service(models.Model):
    """A treatment the clinic sells, e.g. "Hydrafacial", with its price."""

    name_en = models.CharField(max_length=150)
    name_ar = models.CharField(max_length=150)
    department = models.ForeignKey(Department, on_delete=models.PROTECT, related_name="services")
    price = models.DecimalField(max_digits=14, decimal_places=2)
    currency = models.CharField(max_length=3, choices=Currency.choices, default=Currency.IQD)
    duration_minutes = models.PositiveIntegerField(default=30)
    is_active = models.BooleanField(default=True)
    search_text = models.TextField(blank=True, editable=False)

    class Meta:
        ordering = ["name_en"]

    def __str__(self):
        return self.name_en

    def save(self, *args, **kwargs):
        self.search_text = normalize(f"{self.name_en} {self.name_ar}")
        super().save(*args, **kwargs)


class ServiceItem(models.Model):
    """Stock a service normally uses; filled in on the visit, where staff can adjust it."""

    service = models.ForeignKey(Service, on_delete=models.CASCADE, related_name="default_items")
    item = models.ForeignKey(Item, on_delete=models.PROTECT, related_name="+")
    quantity = models.DecimalField(max_digits=12, decimal_places=2)

    class Meta:
        unique_together = [("service", "item")]


class VisitService(models.Model):
    """A service performed in a visit, with its price at the time (for the invoice)."""

    visit = models.ForeignKey(Visit, on_delete=models.CASCADE, related_name="services_done")
    service = models.ForeignKey(Service, on_delete=models.PROTECT, related_name="+")
    quantity = models.PositiveIntegerField(default=1)
    price = models.DecimalField(max_digits=14, decimal_places=2)
    currency = models.CharField(max_length=3, choices=Currency.choices, default=Currency.IQD)

    class Meta:
        unique_together = [("visit", "service")]
