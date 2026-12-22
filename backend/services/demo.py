"""Sample stock items, a service catalog, and services/items on the sample visits.

Runs once: it does nothing if any stock item already exists.
"""
import random
from datetime import timedelta
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from accounts.models import Department, Role, User
from finance.models import Currency, Invoice
from inventory.models import Item
from inventory.stock import adjust_stock, apply_visit_items, record_purchase
from patients.models import Visit

from .models import Service, ServiceItem, VisitService

IQD, USD = Currency.IQD, Currency.USD

# key: (name_en, name_ar, unit, department or None for shared, low level,
#       bought qty, unit cost, currency, days until expiry or None, supplier)
ITEMS = {
    "botox": ("Botox 100U", "بوتوكس 100 وحدة", "vial", "Dermatology", 3, 12, "180", USD, 200, "Medi Pharma"),
    "peel": ("Chemical peel solution", "محلول التقشير الكيميائي", "ml", "Dermatology", 50, 300, "1500", IQD, 45, "Baghdad Derma Supply"),
    "acne_gel": ("Acne treatment gel", "جل علاج حب الشباب", "g", "Dermatology", 40, 400, "250", IQD, 300, "Baghdad Derma Supply"),
    "laser_gel": ("Laser cooling gel", "جل تبريد الليزر", "ml", "Laser", 500, 5000, "20", IQD, 365, "Al-Noor Medical"),
    "laser_tips": ("Laser hand-piece tips", "رؤوس جهاز الليزر", "piece", "Laser", 5, 20, "12", USD, None, "Al-Noor Medical"),
    "prp_kit": ("PRP kit", "عدة البلازما PRP", "piece", "Hair", 4, 20, "25", USD, 150, "Medi Pharma"),
    "minoxidil": ("Minoxidil 5% solution", "محلول المينوكسيديل 5%", "bottle", "Hair", 5, 15, "18000", IQD, 25, "Al-Noor Medical"),
    "serum": ("Hydrafacial serum", "سيروم الهيدرافيشل", "ml", "Skin care", 100, 1200, "400", IQD, 50, "Skin Pro Iraq"),
    "filler": ("Hyaluronic filler 1ml", "فيلر هيالورونيك 1 مل", "syringe", "Skin care", 4, 15, "95", USD, 400, "Medi Pharma"),
    "mask": ("Sheet face mask", "قناع الوجه", "piece", "Skin care", 20, 100, "1500", IQD, 500, "Skin Pro Iraq"),
    "numbing": ("Numbing cream (lidocaine)", "كريم مخدر موضعي", "g", None, 60, 600, "150", IQD, 180, "Medi Pharma"),
    "gloves": ("Examination gloves", "كفوف فحص", "pair", None, 50, 500, "250", IQD, None, "Al-Noor Medical"),
    "gauze": ("Sterile gauze", "شاش معقم", "piece", None, 50, 600, "100", IQD, None, "Al-Noor Medical"),
    "swabs": ("Alcohol swabs", "مسحات كحولية", "piece", None, 100, 1000, "50", IQD, None, "Al-Noor Medical"),
}

# (name_en, name_ar, department, price, currency, minutes, [(item key, qty)])
SERVICES = [
    ("Consultation", "استشارة", "Dermatology", "25000", IQD, 15, []),
    ("Acne treatment session", "جلسة علاج حب الشباب", "Dermatology", "40000", IQD, 30,
     [("acne_gel", 10), ("gloves", 1), ("gauze", 2)]),
    ("Chemical peel", "تقشير كيميائي", "Dermatology", "75000", IQD, 45,
     [("peel", 5), ("gloves", 1), ("gauze", 4)]),
    ("Botox injection", "حقن البوتوكس", "Dermatology", "250", USD, 30,
     [("botox", "0.5"), ("numbing", 5), ("swabs", 2), ("gloves", 1)]),
    ("Pigmentation treatment", "علاج التصبغات", "Dermatology", "60000", IQD, 30,
     [("peel", 3), ("gloves", 1)]),
    ("Laser hair removal, full legs", "إزالة الشعر بالليزر - الساقين", "Laser", "150000", IQD, 60,
     [("laser_gel", 40), ("gloves", 1)]),
    ("Laser hair removal, underarms", "إزالة الشعر بالليزر - الإبطين", "Laser", "50000", IQD, 20,
     [("laser_gel", 10), ("gloves", 1)]),
    ("Laser skin resurfacing", "تجديد البشرة بالليزر", "Laser", "200", USD, 45,
     [("laser_tips", 1), ("numbing", 10), ("gloves", 1)]),
    ("PRP hair session", "جلسة بلازما للشعر", "Hair", "200000", IQD, 45,
     [("prp_kit", 1), ("numbing", 5), ("swabs", 3), ("gloves", 1)]),
    ("Hair transplant follow-up", "متابعة زراعة الشعر", "Hair", "25000", IQD, 20, [("gauze", 2)]),
    ("Hair loss treatment", "علاج تساقط الشعر", "Hair", "45000", IQD, 20, [("minoxidil", 1)]),
    ("Hydrafacial", "هيدرافيشل", "Skin care", "90000", IQD, 60, [("serum", 15), ("mask", 1), ("gloves", 1)]),
    ("Deep facial cleansing", "تنظيف البشرة العميق", "Skin care", "50000", IQD, 45, [("mask", 1), ("gloves", 1)]),
    ("Lip filler", "فيلر الشفاه", "Skin care", "300", USD, 30,
     [("filler", 1), ("numbing", 3), ("swabs", 2), ("gloves", 1)]),
]

# Words in a case title that point to a service (otherwise a random one from the department).
HINTS = [
    ("بوتوكس", "Botox injection"), ("Botox", "Botox injection"), ("حب الشباب", "Acne treatment session"),
    ("التصبغات", "Pigmentation treatment"), ("تقشير", "Chemical peel"),
    ("الإبطين", "Laser hair removal, underarms"), ("إزالة الشعر", "Laser hair removal, full legs"),
    ("resurfacing", "Laser skin resurfacing"), ("PRP", "PRP hair session"), ("زراعة", "Hair transplant follow-up"),
    ("تساقط", "Hair loss treatment"), ("Hydrafacial", "Hydrafacial"), ("هيدرافيشل", "Hydrafacial"),
    ("تنظيف", "Deep facial cleansing"), ("فيلر", "Lip filler"),
]


@transaction.atomic
def create_catalog() -> tuple[int, int]:
    if Item.objects.exists():
        return 0, 0
    rng = random.Random(11)
    depts = {d.name_en: d for d in Department.objects.all()}
    keeper = User.objects.filter(role=Role.INVENTORY).first() or User.objects.filter(role=Role.ADMIN).first()
    today = timezone.localdate()

    items = {}
    for key, (en, ar, unit, dept, low, qty, cost, cur, exp_days, supplier) in ITEMS.items():
        item = Item.objects.create(name_en=en, name_ar=ar, unit=unit, department=depts.get(dept) if dept else None,
                                   low_stock_level=low)
        record_purchase(item=item, quantity=qty, unit_cost=cost, currency=cur, supplier=supplier,
                        date=today - timedelta(days=100 + rng.randint(0, 5)),
                        expiry_date=today + timedelta(days=exp_days) if exp_days else None, user=keeper)
        items[key] = item
    by_id = {i.id: ITEMS[k] for k, i in items.items()}

    def restock(item_id, day):
        """A new delivery, the day before stock would have run out."""
        _, _, _, _, _, qty, cost, cur, exp_days, supplier = by_id[item_id]
        record_purchase(item=Item.objects.get(pk=item_id), quantity=qty, unit_cost=cost, currency=cur,
                        supplier=supplier, date=day - timedelta(days=1), user=keeper,
                        expiry_date=today + timedelta(days=exp_days) if exp_days else None)

    services = {}
    for en, ar, dept, price, cur, minutes, rows in SERVICES:
        s = Service.objects.create(name_en=en, name_ar=ar, department=depts[dept], price=price, currency=cur,
                                   duration_minutes=minutes)
        ServiceItem.objects.bulk_create([ServiceItem(service=s, item=items[k], quantity=Decimal(str(q))) for k, q in rows])
        services[en] = s

    # Put a service (and its items) on each sample visit.
    for visit in Visit.objects.select_related("case").order_by("visit_date"):
        if visit.services_done.exists():
            continue
        title = visit.case.title
        name = next((svc for word, svc in HINTS if word in title), None)
        service = services.get(name) if name else None
        if not service or service.department_id != visit.case.department_id:
            options = [s for s in services.values() if s.department_id == visit.case.department_id]
            service = rng.choice(options)
        VisitService.objects.create(visit=visit, service=service, price=service.price, currency=service.currency)
        wanted = {r.item_id: r.quantity for r in service.default_items.all()}
        for item_id, q in wanted.items():
            if Item.objects.get(pk=item_id).quantity < q:
                restock(item_id, timezone.localtime(visit.visit_date).date())
        apply_visit_items(visit, wanted, visit.created_by or keeper)
        Invoice.for_visit(visit).recalculate()

    # A mid-period delivery so the purchases show up in recent reports.
    record_purchase(item=Item.objects.get(pk=items["botox"].pk), quantity=6, unit_cost="185", currency=USD,
                    supplier="Medi Pharma", date=today - timedelta(days=40), user=keeper,
                    expiry_date=today + timedelta(days=200))
    # A couple of corrections so the alerts have something to show.
    for key, note in (("prp_kit", "Stock-take"), ("minoxidil", "2 bottles broken"), ("filler", "Stock-take")):
        item = Item.objects.get(pk=items[key].pk)
        target = min(item.quantity, item.low_stock_level - 1)
        if target != item.quantity:
            adjust_stock(item=item, new_quantity=target, note=note, user=keeper)
    return len(items), len(services)
