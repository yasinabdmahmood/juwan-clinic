from datetime import date
from decimal import Decimal

from rest_framework.test import APITestCase

from accounts.models import Department, Role, User
from finance.models import ExchangeRate, Expense, ExpenseCategory, Invoice
from patients.models import Case, Patient
from services.models import Service

D = Decimal


class BillingTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.skin = Department.objects.create(name_en="Skin care", name_ar="العناية بالبشرة")

        def mk(name, role, depts=()):
            u = User.objects.create_user(username=name, password="x-Strong-pass-1", role=role)
            u.departments.set(depts)
            return u

        cls.admin = mk("admin", Role.ADMIN)
        cls.reception = mk("reception", Role.RECEPTIONIST)
        cls.accountant = mk("accountant", Role.ACCOUNTANT)
        cls.doctor = mk("doc", Role.DOCTOR, [cls.skin])
        ExchangeRate.objects.create(iqd_per_usd=D("1500"))
        cls.facial = Service.objects.create(name_en="Hydrafacial", name_ar="هيدرافيشل", department=cls.skin,
                                            price=D("75000"))
        cls.filler = Service.objects.create(name_en="Filler", name_ar="فيلر", department=cls.skin,
                                            price=D("300"), currency="USD")
        patient = Patient.objects.create(full_name="Fatima")
        cls.case = Case.objects.create(patient=patient, department=cls.skin, title="Facials",
                                       started_on=date(2026, 12, 1))

    def make_visit(self, services):
        self.client.force_authenticate(self.doctor)
        r = self.client.post("/api/visits/", {
            "case": self.case.id, "visit_date": "2026-12-21T10:00:00",
            "services": [{"service": s.id, "quantity": q} for s, q in services],
        }, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        return Invoice.objects.get(visit_id=r.data["id"])

    def pay(self, inv, amount, currency="IQD", user=None):
        self.client.force_authenticate(user or self.reception)
        return self.client.post(f"/api/invoices/{inv.id}/pay/", {"amount": amount, "currency": currency})

    def test_bill_mixes_dinars_and_dollars_at_saved_rate(self):
        inv = self.make_visit([(self.facial, 2), (self.filler, 1)])
        self.assertEqual(inv.subtotal_iqd, D("600000"))  # 2×75,000 + 300×1,500
        self.assertEqual(inv.status, "unpaid")
        # A later rate change doesn't rewrite this bill.
        ExchangeRate.objects.create(iqd_per_usd=D("1400"))
        inv.recalculate()
        self.assertEqual(inv.subtotal_iqd, D("600000"))

    def test_percent_and_amount_discounts(self):
        inv = self.make_visit([(self.facial, 1)])
        self.client.force_authenticate(self.reception)
        r = self.client.patch(f"/api/invoices/{inv.id}/", {"discount_kind": "percent", "discount_value": "10"})
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(D(r.data["total_iqd"]), D("67500"))
        r = self.client.patch(f"/api/invoices/{inv.id}/", {"discount_kind": "amount", "discount_value": "5000"})
        self.assertEqual(D(r.data["total_iqd"]), D("70000"))
        r = self.client.patch(f"/api/invoices/{inv.id}/", {"discount_kind": "percent", "discount_value": "150"})
        self.assertEqual(r.status_code, 400)

    def test_partial_then_full_payment_with_dollars(self):
        inv = self.make_visit([(self.facial, 1), (self.filler, 1)])  # 525,000
        r = self.pay(inv, "200", "USD")  # 300,000
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["status"], "partial")
        self.assertEqual(D(r.data["balance_iqd"]), D("225000"))
        r = self.pay(inv, "225001")
        self.assertEqual(r.status_code, 400)  # more than the balance
        r = self.pay(inv, "225000")
        self.assertEqual(r.data["status"], "paid")
        self.assertEqual(D(r.data["balance_iqd"]), D("0"))

    def test_discount_cannot_drop_below_paid(self):
        inv = self.make_visit([(self.facial, 1)])
        self.pay(inv, "75000")
        self.client.force_authenticate(self.admin)
        r = self.client.patch(f"/api/invoices/{inv.id}/", {"discount_kind": "amount", "discount_value": "1000"})
        self.assertEqual(r.status_code, 400)

    def test_removing_payment_reopens_bill_and_visit_with_payments_cannot_be_deleted(self):
        inv = self.make_visit([(self.facial, 1)])
        pid = self.pay(inv, "75000").data["payments"][0]["id"]
        self.client.force_authenticate(self.doctor)
        self.assertEqual(self.client.delete(f"/api/visits/{inv.visit_id}/").status_code, 400)
        self.client.force_authenticate(self.reception)
        self.assertEqual(self.client.delete(f"/api/payments/{pid}/").status_code, 403)
        self.client.force_authenticate(self.accountant)
        self.assertEqual(self.client.delete(f"/api/payments/{pid}/").status_code, 204)
        inv.refresh_from_db()
        self.assertEqual(inv.status, "unpaid")

    def test_access(self):
        self.client.force_authenticate(self.doctor)
        self.assertEqual(self.client.get("/api/invoices/").status_code, 403)
        self.assertEqual(self.client.get("/api/reports/").status_code, 403)
        self.client.force_authenticate(self.reception)
        self.assertEqual(self.client.get("/api/invoices/").status_code, 200)
        self.assertEqual(self.client.get("/api/expenses/").status_code, 403)
        self.client.force_authenticate(self.accountant)
        self.assertEqual(self.client.post("/api/expense-categories/", {"name_en": "X", "name_ar": "س"}).status_code, 403)

    def test_report_totals_in_dinars(self):
        inv = self.make_visit([(self.filler, 1)])  # 450,000
        self.pay(inv, "100", "USD")  # 150,000
        rent = ExpenseCategory.objects.get(code="rent")
        self.client.force_authenticate(self.accountant)
        r = self.client.post("/api/expenses/", {"date": "2026-12-21", "category": rent.id, "amount": "40",
                                                "currency": "USD"})
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(D(r.data["amount_iqd"]), D("60000"))
        today = Invoice.objects.get(pk=inv.pk).payments.first().date
        r = self.client.get("/api/reports/", {"from": "2026-12-01", "to": max(today, date(2026, 12, 31))})
        t = r.data["totals"]
        self.assertEqual(D(t["collected"]), D("150000"))
        self.assertEqual(D(t["billed"]), D("450000"))
        self.assertEqual(D(t["expenses"]), D("60000"))
        self.assertEqual(D(t["profit"]), D("90000"))
        self.assertEqual(D(t["outstanding"]), D("300000"))
        r = self.client.get("/api/reports/", {"from": "2026-12-01", "to": "2026-12-31", "export": "xlsx"})
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r["Content-Type"].startswith("application/vnd.openxml"))

    def test_stock_purchase_expense_is_locked(self):
        purchases = ExpenseCategory.purchases()
        e = Expense.objects.create(date=date(2026, 12, 1), category=purchases, amount=D("1000"))
        self.client.force_authenticate(self.accountant)
        r = self.client.post("/api/expenses/", {"date": "2026-12-21", "category": purchases.id, "amount": "10"})
        self.assertEqual(r.status_code, 400)
        # Not from stock (no purchase linked), so it can still be edited.
        self.assertEqual(self.client.patch(f"/api/expenses/{e.id}/", {"description": "x"}).status_code, 200)


class DashboardTests(APITestCase):
    def test_each_role_sees_only_its_numbers(self):
        dept = Department.objects.create(name_en="Laser", name_ar="الليزر")
        roles = {}
        for role in (Role.DOCTOR, Role.RECEPTIONIST, Role.ACCOUNTANT, Role.INVENTORY):
            u = User.objects.create_user(username=role, password="x-Strong-pass-1", role=role)
            u.departments.set([dept])
            roles[role] = u
        expect = {
            Role.DOCTOR: ({"appointments_today", "patients"}, {"billing", "month"}),
            Role.RECEPTIONIST: ({"appointments_today", "billing"}, {"month"}),
            Role.ACCOUNTANT: ({"billing", "month", "patients"}, {"appointments_today"}),
            Role.INVENTORY: ({"stock"}, {"patients", "billing", "month", "appointments_today"}),
        }
        for role, (has, hasnt) in expect.items():
            self.client.force_authenticate(roles[role])
            data = self.client.get("/api/dashboard/").data
            self.assertTrue(has <= set(data), (role, data.keys()))
            self.assertFalse(hasnt & set(data), (role, data.keys()))
