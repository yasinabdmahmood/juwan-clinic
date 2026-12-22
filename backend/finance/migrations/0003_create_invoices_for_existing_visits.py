from decimal import ROUND_HALF_UP, Decimal

from django.db import migrations


def forwards(apps, schema_editor):
    Visit = apps.get_model("patients", "Visit")
    Invoice = apps.get_model("finance", "Invoice")
    ExchangeRate = apps.get_model("finance", "ExchangeRate")
    VisitService = apps.get_model("services", "VisitService")
    latest = ExchangeRate.objects.order_by("-effective_from", "-id").first()
    rate = latest.iqd_per_usd if latest else Decimal("1310")
    n = Invoice.objects.count()
    for visit in Visit.objects.filter(invoice__isnull=True).order_by("visit_date", "id"):
        subtotal = Decimal(0)
        for vs in VisitService.objects.filter(visit=visit):
            value = vs.price * vs.quantity * (rate if vs.currency == "USD" else 1)
            subtotal += value.quantize(Decimal("1"), rounding=ROUND_HALF_UP)
        n += 1
        Invoice.objects.create(
            visit=visit, number=f"INV-{n:05d}", exchange_rate=rate, subtotal_iqd=subtotal,
            total_iqd=subtotal, status="unpaid" if subtotal > 0 else "no_charge",
        )


class Migration(migrations.Migration):
    dependencies = [
        ("finance", "0002_invoices_payments"),
        ("services", "0001_initial"),
        ("patients", "0001_initial"),
    ]

    operations = [migrations.RunPython(forwards, migrations.RunPython.noop)]
