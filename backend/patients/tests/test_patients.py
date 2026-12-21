from datetime import date, datetime

from django.utils import timezone
from rest_framework.test import APITestCase

from accounts.models import Department, Role, User
from patients.models import Case, Patient, Visit
from patients.search import normalize


def aware(y, m, d):
    return timezone.make_aware(datetime(y, m, d, 10, 0))


class NormalizeTests(APITestCase):
    def test_arabic_variants_match(self):
        self.assertEqual(normalize("أحمد"), normalize("احمد"))
        self.assertEqual(normalize("إيمان"), normalize("ايمان"))
        self.assertEqual(normalize("فاطمة"), normalize("فاطمه"))
        self.assertEqual(normalize("مصطفى"), normalize("مصطفي"))
        self.assertEqual(normalize("مُحَمَّد"), "محمد")
        self.assertEqual(normalize("٠٧٧٠١٢٣"), "0770123")


class PatientAccessTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.derm = Department.objects.create(name_en="Dermatology", name_ar="الجلدية")
        cls.laser = Department.objects.create(name_en="Laser", name_ar="الليزر")

        def mk(name, role, depts=()):
            u = User.objects.create_user(username=name, password="x-Strong-pass-1", role=role)
            u.departments.set(depts)
            return u

        cls.admin = mk("admin", Role.ADMIN)
        cls.reception = mk("reception", Role.RECEPTIONIST)
        cls.derm_doc = mk("dermdoc", Role.DOCTOR, [cls.derm])
        cls.laser_doc = mk("laserdoc", Role.DOCTOR, [cls.laser])
        cls.inventory = mk("inv", Role.INVENTORY, [cls.derm])
        cls.accountant = mk("acc", Role.ACCOUNTANT)

        cls.fatima = Patient.objects.create(full_name="فاطمة أحمد علي", phone="07701234567")
        cls.sara = Patient.objects.create(full_name="Sara Hassan", phone="07809998877")
        cls.new_patient = Patient.objects.create(full_name="Noor Kareem")  # no cases yet

        cls.acne = Case.objects.create(patient=cls.fatima, department=cls.derm, title="علاج حب الشباب",
                                       started_on=date(2026, 10, 1))
        cls.hair_removal = Case.objects.create(patient=cls.sara, department=cls.laser,
                                               title="Laser hair removal", started_on=date(2026, 11, 1))
        Visit.objects.create(case=cls.acne, visit_date=aware(2026, 10, 5), practitioner=cls.derm_doc)
        Visit.objects.create(case=cls.hair_removal, visit_date=aware(2026, 11, 20), practitioner=cls.laser_doc)

    def ids(self, user, url="/api/patients/", **params):
        self.client.force_authenticate(user)
        res = self.client.get(url, params)
        self.assertEqual(res.status_code, 200, res.content)
        return {p["id"] for p in res.json()["results"]}

    def test_clinic_wide_roles_see_every_patient(self):
        everyone = {self.fatima.id, self.sara.id, self.new_patient.id}
        for user in (self.admin, self.reception, self.accountant):
            with self.subTest(user=user.username):
                self.assertEqual(self.ids(user), everyone)

    def test_doctor_sees_only_patients_with_a_case_in_their_department(self):
        self.assertEqual(self.ids(self.derm_doc), {self.fatima.id})
        self.assertEqual(self.ids(self.laser_doc), {self.sara.id})

    def test_doctor_cannot_open_other_department_patient(self):
        self.client.force_authenticate(self.derm_doc)
        self.assertEqual(self.client.get(f"/api/patients/{self.sara.id}/").status_code, 404)

    def test_new_case_in_department_makes_patient_visible(self):
        self.assertNotIn(self.new_patient.id, self.ids(self.laser_doc))
        Case.objects.create(patient=self.new_patient, department=self.laser, title="Laser",
                            started_on=date(2026, 12, 1))
        self.assertIn(self.new_patient.id, self.ids(self.laser_doc))

    def test_doctor_cannot_open_case_in_another_department(self):
        self.client.force_authenticate(self.derm_doc)
        res = self.client.post("/api/cases/", {"patient": self.fatima.id, "department": self.laser.id,
                                               "title": "x", "started_on": "2026-12-01"})
        self.assertEqual(res.status_code, 400)
        self.assertIn("department", res.json())

    def test_doctor_registers_patient_then_sees_it(self):
        self.client.force_authenticate(self.derm_doc)
        res = self.client.post("/api/patients/", {"full_name": "Huda Saad", "gender": "F"})
        self.assertEqual(res.status_code, 201, res.content)
        self.assertTrue(res.json()["file_number"].startswith("P-"))
        self.assertIn(res.json()["id"], self.ids(self.derm_doc))

    def test_doctor_sees_only_own_department_visits_and_cases(self):
        self.client.force_authenticate(self.derm_doc)
        visits = self.client.get("/api/visits/").json()["results"]
        self.assertEqual({v["case"] for v in visits}, {self.acne.id})
        cases = self.client.get("/api/cases/").json()
        self.assertEqual({c["id"] for c in cases}, {self.acne.id})

    def test_inventory_keeper_has_no_patient_access(self):
        self.client.force_authenticate(self.inventory)
        self.assertEqual(self.client.get("/api/patients/").status_code, 403)

    def test_accountant_is_read_only(self):
        self.client.force_authenticate(self.accountant)
        self.assertEqual(self.client.post("/api/patients/", {"full_name": "X"}).status_code, 403)

    def test_search_matches_arabic_spelling_variants(self):
        for q in ("فاطمه", "احمد", "فاطمة أحمد"):
            with self.subTest(q=q):
                self.assertEqual(self.ids(self.admin, search=q), {self.fatima.id})

    def test_search_by_phone_file_number_and_case_title(self):
        self.assertEqual(self.ids(self.admin, search="0780999"), {self.sara.id})
        self.assertEqual(self.ids(self.admin, search=self.sara.file_number), {self.sara.id})
        self.assertEqual(self.ids(self.admin, search="hair removal"), {self.sara.id})
        self.assertEqual(self.ids(self.admin, search="حب الشباب"), {self.fatima.id})

    def test_filters(self):
        self.assertEqual(self.ids(self.admin, department=self.laser.id), {self.sara.id})
        self.assertEqual(self.ids(self.admin, practitioner=self.derm_doc.id), {self.fatima.id})
        self.assertEqual(self.ids(self.admin, visit_from="2026-11-01"), {self.sara.id})
        self.assertEqual(self.ids(self.admin, visit_to="2026-10-31"), {self.fatima.id})

    def test_doctor_visit_defaults_to_themselves(self):
        self.client.force_authenticate(self.derm_doc)
        res = self.client.post("/api/visits/", {"case": self.acne.id, "visit_date": "2026-12-10T10:00:00"})
        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(res.json()["practitioner"], self.derm_doc.id)

    def test_counts_are_not_inflated_by_filters(self):
        Visit.objects.create(case=self.acne, visit_date=aware(2026, 10, 12), practitioner=self.derm_doc)
        self.client.force_authenticate(self.admin)
        row = self.client.get("/api/patients/", {"search": "فاطمه", "practitioner": self.derm_doc.id}).json()["results"][0]
        self.assertEqual(row["case_count"], 1)
