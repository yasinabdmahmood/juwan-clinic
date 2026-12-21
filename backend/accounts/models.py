from django.contrib.auth.models import AbstractUser
from django.db import models


class Department(models.Model):
    name_en = models.CharField(max_length=100, unique=True)
    name_ar = models.CharField(max_length=100, unique=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name_en"]

    def __str__(self):
        return self.name_en


class Role(models.TextChoices):
    ADMIN = "admin", "Admin"
    MANAGER = "manager", "Manager"
    DOCTOR = "doctor", "Doctor / Practitioner"
    RECEPTIONIST = "receptionist", "Receptionist"
    ACCOUNTANT = "accountant", "Accountant"
    INVENTORY = "inventory", "Inventory keeper"


# Roles that see every department's data. The others see only the
# departments they are assigned to.
CLINIC_WIDE_ROLES = {Role.ADMIN, Role.MANAGER, Role.ACCOUNTANT, Role.RECEPTIONIST}


class User(AbstractUser):
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.RECEPTIONIST)
    departments = models.ManyToManyField(Department, blank=True, related_name="staff")
    phone = models.CharField(max_length=30, blank=True)

    def save(self, *args, **kwargs):
        # Superusers created from the command line act as clinic admins.
        if self.is_superuser:
            self.role = Role.ADMIN
        super().save(*args, **kwargs)

    @property
    def sees_all_departments(self):
        return self.role in CLINIC_WIDE_ROLES

    def visible_department_ids(self):
        """None means no restriction (all departments)."""
        if self.sees_all_departments:
            return None
        return list(self.departments.values_list("id", flat=True))
