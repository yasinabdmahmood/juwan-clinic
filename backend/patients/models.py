from django.conf import settings
from django.db import models
from django.db.models import Max

from accounts.models import Department

from .search import normalize


class Gender(models.TextChoices):
    FEMALE = "F", "Female"
    MALE = "M", "Male"


class Patient(models.Model):
    file_number = models.CharField(max_length=20, unique=True, editable=False)
    full_name = models.CharField(max_length=200)
    phone = models.CharField(max_length=30, blank=True)
    gender = models.CharField(max_length=1, choices=Gender.choices, default=Gender.FEMALE)
    birth_date = models.DateField(null=True, blank=True)
    address = models.CharField(max_length=255, blank=True)
    allergies = models.TextField(blank=True)
    medical_history = models.TextField(blank=True)
    notes = models.TextField(blank=True)
    # Normalized copy of name, phone and file number used for search.
    search_text = models.TextField(blank=True, editable=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.file_number} {self.full_name}"

    def save(self, *args, **kwargs):
        if not self.file_number:
            last = Patient.objects.aggregate(m=Max("id"))["m"] or 0
            self.file_number = f"P-{last + 1:05d}"
        self.search_text = normalize(f"{self.full_name} {self.phone} {self.file_number}")
        super().save(*args, **kwargs)


class CaseStatus(models.TextChoices):
    OPEN = "open", "Open"
    COMPLETED = "completed", "Completed"
    CANCELLED = "cancelled", "Cancelled"


class Case(models.Model):
    """A treatment course for one patient in one department."""

    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name="cases")
    department = models.ForeignKey(Department, on_delete=models.PROTECT, related_name="cases")
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=CaseStatus.choices, default=CaseStatus.OPEN)
    practitioner = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="cases"
    )
    started_on = models.DateField()
    search_text = models.TextField(blank=True, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )

    class Meta:
        ordering = ["-started_on", "-id"]

    def __str__(self):
        return self.title

    def save(self, *args, **kwargs):
        self.search_text = normalize(self.title)
        super().save(*args, **kwargs)


class Visit(models.Model):
    """One session within a case. Services, items used and payment come in later steps."""

    case = models.ForeignKey(Case, on_delete=models.CASCADE, related_name="visits")
    visit_date = models.DateTimeField()
    practitioner = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="visits"
    )
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )

    class Meta:
        ordering = ["-visit_date", "-id"]

    def __str__(self):
        return f"{self.case} @ {self.visit_date:%Y-%m-%d}"
