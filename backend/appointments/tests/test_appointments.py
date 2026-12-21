from datetime import date, datetime

from django.utils import timezone
from rest_framework.test import APITestCase

from accounts.models import Department, Role, User
from appointments.models import Appointment
from patients.models import Case, Patient, Visit


def at(h, m=0, day=22):
    return timezone.make_aware(datetime(2026, 12, day, h, m)).isoformat()


class AppointmentTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.derm = Department.objects.create(name_en="Dermatology", name_ar="الجلدية")
        cls.laser = Department.objects.create(name_en="Laser", name_ar="الليزر")

        def mk(name, role, depts=()):
            u = User.objects.create_user(username=name, password="x-Strong-pass-1", role=role, first_name=name)
            u.departments.set(depts)
            return u

        cls.reception = mk("reception", Role.RECEPTIONIST)
        cls.derm_doc = mk("dermdoc", Role.DOCTOR, [cls.derm])
        cls.laser_doc = mk("laserdoc", Role.DOCTOR, [cls.laser])
        cls.patient = Patient.objects.create(full_name="Fatima")
        cls.other = Patient.objects.create(full_name="Sara")

    def book(self, user=None, **kw):
        self.client.force_authenticate(user or self.reception)
        body = {"patient": self.patient.id, "department": self.derm.id, "practitioner": self.derm_doc.id,
                "start": at(10), "end": at(10, 30)}
        body.update(kw)
        return self.client.post("/api/appointments/", body)

    def test_book_and_list_by_range(self):
        self.assertEqual(self.book().status_code, 201)
        self.client.force_authenticate(self.reception)
        res = self.client.get("/api/appointments/", {"start": at(0), "end": at(23, 59)})
        self.assertEqual(len(res.json()), 1)
        res = self.client.get("/api/appointments/", {"start": at(0, day=23), "end": at(23, day=23)})
        self.assertEqual(len(res.json()), 0)

    def test_practitioner_double_booking_is_blocked(self):
        self.assertEqual(self.book().status_code, 201)
        res = self.book(patient=self.other.id, start=at(10, 15), end=at(10, 45))
        self.assertEqual(res.status_code, 400)
        self.assertIn("start", res.json())

    def test_back_to_back_is_allowed(self):
        self.assertEqual(self.book().status_code, 201)
        self.assertEqual(self.book(patient=self.other.id, start=at(10, 30), end=at(11)).status_code, 201)

    def test_cancelled_appointment_frees_the_slot(self):
        appt_id = self.book().json()["id"]
        self.client.patch(f"/api/appointments/{appt_id}/", {"status": "cancelled"})
        self.assertEqual(self.book(patient=self.other.id).status_code, 201)

    def test_moving_an_appointment_onto_another_is_blocked(self):
        self.book()
        second = self.book(patient=self.other.id, start=at(11), end=at(11, 30)).json()["id"]
        res = self.client.patch(f"/api/appointments/{second}/", {"start": at(10, 10), "end": at(10, 40)})
        self.assertEqual(res.status_code, 400)
        # Moving an appointment within its own slot is fine.
        res = self.client.patch(f"/api/appointments/{second}/", {"start": at(11, 15), "end": at(11, 45)})
        self.assertEqual(res.status_code, 200, res.content)

    def test_patient_cannot_be_in_two_places(self):
        self.book()
        res = self.book(department=self.laser.id, practitioner=self.laser_doc.id)
        self.assertEqual(res.status_code, 400)

    def test_practitioner_must_work_in_department(self):
        res = self.book(practitioner=self.laser_doc.id)
        self.assertEqual(res.status_code, 400)
        self.assertIn("practitioner", res.json())

    def test_end_after_start(self):
        self.assertEqual(self.book(end=at(9)).status_code, 400)

    def test_doctor_sees_and_books_only_own_departments(self):
        self.book()
        self.book(patient=self.other.id, department=self.laser.id, practitioner=self.laser_doc.id)
        self.client.force_authenticate(self.derm_doc)
        self.assertEqual(len(self.client.get("/api/appointments/").json()), 1)
        Case.objects.create(patient=self.other, department=self.laser, title="x", started_on=date(2026, 12, 1))
        res = self.book(user=self.derm_doc, patient=self.patient.id, department=self.laser.id,
                        practitioner=self.laser_doc.id, start=at(15), end=at(15, 30))
        self.assertEqual(res.status_code, 400)

    def test_check_in_with_new_case_creates_visit(self):
        appt_id = self.book(notes="First consultation").json()["id"]
        res = self.client.post(f"/api/appointments/{appt_id}/check-in/", {"new_case_title": "Acne treatment"})
        self.assertEqual(res.status_code, 200, res.content)
        appt = Appointment.objects.get(pk=appt_id)
        self.assertEqual(appt.status, "arrived")
        self.assertEqual(appt.case.title, "Acne treatment")
        self.assertEqual(appt.case.department, self.derm)
        self.assertEqual(appt.visit.practitioner, self.derm_doc)
        self.assertEqual(appt.visit.notes, "First consultation")
        # Can't check in twice.
        res = self.client.post(f"/api/appointments/{appt_id}/check-in/", {"new_case_title": "again"})
        self.assertEqual(res.status_code, 400)
        self.assertEqual(Visit.objects.count(), 1)

    def test_check_in_into_existing_case(self):
        case = Case.objects.create(patient=self.patient, department=self.derm, title="Botox",
                                   started_on=date(2026, 12, 1))
        appt_id = self.book().json()["id"]
        res = self.client.post(f"/api/appointments/{appt_id}/check-in/", {"case": case.id})
        self.assertEqual(res.status_code, 200, res.content)
        self.assertEqual(case.visits.count(), 1)

    def test_check_in_needs_a_case(self):
        appt_id = self.book().json()["id"]
        res = self.client.post(f"/api/appointments/{appt_id}/check-in/", {})
        self.assertEqual(res.status_code, 400)
        self.assertIn("new_case_title", res.json())
