from datetime import date
from decimal import Decimal

from rest_framework.test import APITestCase

from accounts.models import Department, Role, User
from finance.models import ExchangeRate, Expense
from inventory.models import Item, StockMovement
from patients.models import Case, Patient, Visit
from services.models import Service, ServiceItem

D = Decimal


class StockTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.skin = Department.objects.create(name_en="Skin care", name_ar="العناية بالبشرة")
        cls.laser = Department.objects.create(name_en="Laser", name_ar="الليزر")

        def mk(name, role, depts=()):
            u = User.objects.create_user(username=name, password="x-Strong-pass-1", role=role)
            u.departments.set(depts)
            return u

        cls.admin = mk("admin", Role.ADMIN)
        cls.keeper = mk("keeper", Role.INVENTORY, [cls.skin])
        cls.doctor = mk("doc", Role.DOCTOR, [cls.skin])
        cls.reception = mk("reception", Role.RECEPTIONIST)
        ExchangeRate.objects.create(iqd_per_usd=D("1500"))

        cls.serum = Item.objects.create(name_en="Serum", name_ar="سيروم", unit="ml", department=cls.skin,
                                        low_stock_level=D("20"))
        cls.mask = Item.objects.create(name_en="Mask", name_ar="ماسك", department=cls.skin)
        cls.laser_gel = Item.objects.create(name_en="Laser gel", name_ar="جل الليزر", department=cls.laser)
        cls.gloves = Item.objects.create(name_en="Gloves", name_ar="قفازات", unit="pair")  # shared
        cls.facial = Service.objects.create(name_en="Hydrafacial", name_ar="هايدرافيشل", department=cls.skin,
                                            price=D("75000"))
        ServiceItem.objects.create(service=cls.facial, item=cls.serum, quantity=D("10"))
        patient = Patient.objects.create(full_name="Fatima")
        cls.case = Case.objects.create(patient=patient, department=cls.skin, title="Facials",
                                       started_on=date(2026, 12, 1))

    def setUp(self):
        self.client.force_authenticate(self.keeper)

    def buy(self, item, qty, cost="1000", currency="IQD"):
        return self.client.post(f"/api/items/{item.id}/purchase/", {
            "quantity": qty, "unit_cost": cost, "currency": currency, "date": "2026-12-20", "supplier": "Acme"})

    def visit(self, items, services=(), user=None):
        self.client.force_authenticate(user or self.doctor)
        return self.client.post("/api/visits/", {
            "case": self.case.id, "visit_date": "2026-12-21T10:00:00",
            "services": [{"service": s, "quantity": 1} for s in services],
            "items": [{"item": i.id, "quantity": q} for i, q in items],
        }, format="json")

    def qty(self, item):
        item.refresh_from_db()
        return item.quantity

    def test_purchase_adds_stock_and_records_expense(self):
        res = self.buy(self.serum, "100", cost="2000")
        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(self.qty(self.serum), D("100"))
        exp = Expense.objects.get()
        self.assertEqual(exp.category.code, "purchases")
        self.assertEqual(exp.amount_iqd, D("200000"))
        self.assertEqual(exp.department, self.skin)
        self.assertEqual(StockMovement.objects.get().kind, "purchase")

    def test_dollar_purchase_converts_with_current_rate(self):
        self.buy(self.serum, "10", cost="3", currency="USD")
        exp = Expense.objects.get()
        self.assertEqual(exp.exchange_rate, D("1500"))
        self.assertEqual(exp.amount_iqd, D("45000"))
        # A later rate change doesn't rewrite the old expense.
        ExchangeRate.objects.create(iqd_per_usd=D("1300"))
        exp.refresh_from_db()
        self.assertEqual(exp.amount_iqd, D("45000"))

    def test_visit_deducts_items_and_records_service_price(self):
        self.buy(self.serum, "100")
        res = self.visit([(self.serum, "10")], services=[self.facial.id])
        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(self.qty(self.serum), D("90"))
        body = res.json()
        self.assertEqual(body["services_done"][0]["price"], D("75000.00"))
        self.assertEqual(body["items_used"][0]["quantity"], D("10.00"))

    def test_editing_visit_only_applies_the_difference(self):
        self.buy(self.serum, "100")
        vid = self.visit([(self.serum, "10")]).json()["id"]
        res = self.client.patch(f"/api/visits/{vid}/", {"items": [{"item": self.serum.id, "quantity": "15"}]},
                                format="json")
        self.assertEqual(res.status_code, 200, res.content)
        self.assertEqual(self.qty(self.serum), D("85"))
        self.client.patch(f"/api/visits/{vid}/", {"items": [{"item": self.serum.id, "quantity": "5"}]}, format="json")
        self.assertEqual(self.qty(self.serum), D("95"))
        # Removing the item returns it all.
        self.client.patch(f"/api/visits/{vid}/", {"items": []}, format="json")
        self.assertEqual(self.qty(self.serum), D("100"))

    def test_deleting_visit_returns_items(self):
        self.buy(self.serum, "100")
        vid = self.visit([(self.serum, "30")]).json()["id"]
        self.assertEqual(self.client.delete(f"/api/visits/{vid}/").status_code, 204)
        self.assertEqual(self.qty(self.serum), D("100"))
        self.assertTrue(StockMovement.objects.filter(kind="return").exists())

    def test_not_enough_stock_blocks_the_whole_visit(self):
        self.buy(self.serum, "5")
        self.buy(self.mask, "10")
        res = self.visit([(self.mask, "1"), (self.serum, "10")], services=[self.facial.id])
        self.assertEqual(res.status_code, 400)
        self.assertIn("Serum", str(res.json()["items"]))
        # Nothing was saved or deducted.
        self.assertEqual(Visit.objects.count(), 0)
        self.assertEqual(self.qty(self.serum), D("5"))
        self.assertEqual(self.qty(self.mask), D("10"))

    def test_service_from_another_department_is_rejected(self):
        other = Service.objects.create(name_en="Laser", name_ar="ليزر", department=self.laser, price=1)
        res = self.visit([], services=[other.id], user=self.admin)
        self.assertEqual(res.status_code, 400)

    def test_keeper_sees_own_department_and_shared_items(self):
        names = {i["name_en"] for i in self.client.get("/api/items/").json()["results"]}
        self.assertEqual(names, {"Serum", "Mask", "Gloves"})

    def test_keeper_cannot_create_items_for_other_departments(self):
        res = self.client.post("/api/items/", {"name_en": "X", "name_ar": "س", "department": self.laser.id})
        self.assertEqual(res.status_code, 400)

    def test_new_item_with_opening_stock(self):
        res = self.client.post("/api/items/", {"name_en": "Toner", "name_ar": "تونر", "department": self.skin.id,
                                               "opening_quantity": "12", "opening_unit_cost": "5000"})
        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(Item.objects.get(name_en="Toner").quantity, D("12"))
        self.assertEqual(Expense.objects.get().amount_iqd, D("60000"))

    def test_only_stock_staff_change_items(self):
        self.client.force_authenticate(self.reception)
        self.assertEqual(self.client.get("/api/items/").status_code, 200)
        self.assertEqual(self.buy(self.serum, "1").status_code, 403)

    def test_low_and_expiring_alerts(self):
        self.buy(self.serum, "10")  # below 20 → low
        self.gloves.expiry_date = date(2020, 1, 1)
        self.gloves.save()
        alerts = self.client.get("/api/items/alerts/").json()
        self.assertIn("Serum", [i["name_en"] for i in alerts["low"]])
        self.assertEqual(alerts["expired_count"], 1)

    def test_adjustment_is_logged(self):
        self.buy(self.serum, "10")
        res = self.client.post(f"/api/items/{self.serum.id}/adjust/", {"new_quantity": "8", "note": "Broken bottle"})
        self.assertEqual(res.status_code, 201)
        self.assertEqual(self.qty(self.serum), D("8"))
        self.assertEqual(StockMovement.objects.filter(kind="adjustment").get().change, D("-2"))
