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
    ("reception", "Noor", "Ali", Role.RECEPTIONIST, []),
    ("accountant", "Ahmed", "Saleh", Role.ACCOUNTANT, []),
    ("inventory", "Zainab", "Mahdi", Role.INVENTORY, ["Skin care"]),
]

PASSWORD = "demo1234"


class Command(BaseCommand):
    help = "Create demo departments and one login per role (password: demo1234)."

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
        self.stdout.write(self.style.SUCCESS(
            f"Demo ready. Log in as any of: {', '.join(u[0] for u in USERS)} (password {PASSWORD})"
        ))
