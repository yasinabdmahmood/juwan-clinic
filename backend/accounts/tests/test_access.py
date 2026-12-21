from rest_framework.test import APITestCase

from accounts.models import Department, Role, User


class DepartmentAccessTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.derm = Department.objects.create(name_en="Dermatology", name_ar="الجلدية")
        cls.laser = Department.objects.create(name_en="Laser", name_ar="الليزر")
        cls.hair = Department.objects.create(name_en="Hair", name_ar="الشعر")

    def make(self, role, depts=()):
        u = User.objects.create_user(username=f"u_{role}_{len(depts)}", password="x-Strong-pass-1", role=role)
        u.departments.set(depts)
        return u

    def dept_ids_seen_by(self, user):
        self.client.force_authenticate(user)
        res = self.client.get("/api/departments/")
        self.assertEqual(res.status_code, 200)
        return {d["id"] for d in res.json()}

    def test_clinic_wide_roles_see_all_departments(self):
        everything = {self.derm.id, self.laser.id, self.hair.id}
        for role in (Role.ADMIN, Role.MANAGER, Role.ACCOUNTANT, Role.RECEPTIONIST):
            with self.subTest(role=role):
                # Even with a single assigned department they still see all.
                self.assertEqual(self.dept_ids_seen_by(self.make(role, [self.derm])), everything)

    def test_limited_roles_see_only_their_departments(self):
        for role in (Role.DOCTOR, Role.INVENTORY):
            with self.subTest(role=role):
                user = self.make(role, [self.derm, self.laser])
                self.assertEqual(self.dept_ids_seen_by(user), {self.derm.id, self.laser.id})

    def test_limited_role_without_departments_sees_nothing(self):
        self.assertEqual(self.dept_ids_seen_by(self.make(Role.DOCTOR)), set())

    def test_only_admin_can_edit_departments(self):
        self.client.force_authenticate(self.make(Role.MANAGER))
        res = self.client.post("/api/departments/", {"name_en": "Spa", "name_ar": "سبا"})
        self.assertEqual(res.status_code, 403)
        self.client.force_authenticate(self.make(Role.ADMIN))
        res = self.client.post("/api/departments/", {"name_en": "Spa", "name_ar": "سبا"})
        self.assertEqual(res.status_code, 201)

    def test_only_admin_manages_users(self):
        self.client.force_authenticate(self.make(Role.MANAGER))
        self.assertEqual(self.client.get("/api/users/").status_code, 403)
        admin = self.make(Role.ADMIN)
        self.client.force_authenticate(admin)
        res = self.client.post("/api/users/", {
            "username": "newdoc", "password": "x-Strong-pass-1", "role": Role.DOCTOR,
            "department_ids": [self.laser.id],
        }, format="json")
        self.assertEqual(res.status_code, 201, res.content)
        newdoc = User.objects.get(username="newdoc")
        self.assertTrue(newdoc.check_password("x-Strong-pass-1"))
        self.assertEqual(list(newdoc.departments.all()), [self.laser])

    def test_login_and_me(self):
        self.make(Role.DOCTOR, [self.hair])
        res = self.client.post("/api/auth/token/", {"username": "u_doctor_1", "password": "x-Strong-pass-1"})
        self.assertEqual(res.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.json()['access']}")
        me = self.client.get("/api/auth/me/").json()
        self.assertEqual(me["role"], Role.DOCTOR)
        self.assertFalse(me["sees_all_departments"])
        self.assertEqual([d["id"] for d in me["departments"]], [self.hair.id])
