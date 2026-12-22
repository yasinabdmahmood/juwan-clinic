from django.db.models.signals import post_save
from django.dispatch import receiver

from patients.models import Visit

from .models import Invoice


@receiver(post_save, sender=Visit)
def create_invoice(sender, instance, created, **kwargs):
    """Every visit gets a bill (empty until services are added)."""
    if created:
        Invoice.for_visit(instance)
