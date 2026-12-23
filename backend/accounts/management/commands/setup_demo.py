import os

from django.core.management.base import BaseCommand

from accounts.models import Department, Role, User

DEPARTMENTS = [
    ("Dermatology", "الجلدية"),
    ("Laser", "الليزر"),
    ("Hair", "الشعر"),
    ("Skin care", "العناية بالبشرة"),
]

# username, first, last, role, departments (by English name)
USERS = [
    ("admin", "Sara", "Admin", Role.ADMIN, []),
    ("manager", "Omar", "Hassan", Role.MANAGER, []),
    ("doctor", "Layla", "Kareem", Role.DOCTOR, ["Dermatology", "Laser"]),
    ("doctor2", "Rana", "Jassim", Role.DOCTOR, ["Hair", "Skin care"]),
    ("doctor3", "Hiba", "Salman", Role.DOCTOR, ["Laser", "Skin care"]),
    ("doctor4", "Mustafa", "Adel", Role.DOCTOR, ["Dermatology", "Hair"]),
    ("reception", "Noor", "Ali", Role.RECEPTIONIST, []),
    ("accountant", "Ahmed", "Saleh", Role.ACCOUNTANT, []),
    ("inventory", "Zainab", "Mahdi", Role.INVENTORY, ["Skin care"]),
]

# On a public server set DEMO_PASSWORD: the default is written in the README.
PASSWORD = os.environ.get("DEMO_PASSWORD") or "demo1234"


class Command(BaseCommand):
    help = "Create demo departments and one login per role (password: DEMO_PASSWORD or demo1234)."

    def handle(self, *args, **options):
        depts = {}
        for en, ar in DEPARTMENTS:
            depts[en], _ = Department.objects.get_or_create(name_en=en, defaults={"name_ar": ar})
        for username, first, last, role, dept_names in USERS:
            user, created = User.objects.get_or_create(
                username=username, defaults={"first_name": first, "last_name": last, "role": role}
            )
            if created:
                user.set_password(PASSWORD)
                if role == Role.ADMIN:
                    user.is_staff = user.is_superuser = True
                user.save()
                user.departments.set([depts[n] for n in dept_names])
        from patients.demo import create_sample_patients

        created = create_sample_patients()
        if created:
            self.stdout.write(f"Added {created} sample patients.")
        from appointments.demo import create_sample_appointments

        created = create_sample_appointments()
        if created:
            self.stdout.write(f"Added {created} sample appointments.")
        from services.demo import create_catalog

        n_items, n_services = create_catalog()
        if n_items:
            self.stdout.write(f"Added {n_items} stock items and {n_services} services.")
        from finance.demo import create_sample_finance

        n_pay, n_exp = create_sample_finance()
        if n_pay or n_exp:
            self.stdout.write(f"Added {n_pay} sample payments and {n_exp} expenses.")
        self.stdout.write(self.style.SUCCESS(
            f"Demo ready. Log in as any of: {', '.join(u[0] for u in USERS)} (password: {'from DEMO_PASSWORD' if os.environ.get('DEMO_PASSWORD') else PASSWORD})"
        ))
