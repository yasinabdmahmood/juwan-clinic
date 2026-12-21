"""Sample appointments around today so the calendar isn't empty in a demo."""
import random
from datetime import datetime, time, timedelta

from django.utils import timezone

from accounts.models import Role, User
from patients.models import Case

from .models import Appointment, AppointmentStatus


def create_sample_appointments() -> int:
    if Appointment.objects.exists():
        return 0
    rng = random.Random(11)
    admin = User.objects.filter(role=Role.ADMIN).first()
    cases = list(Case.objects.select_related("patient", "practitioner").filter(practitioner__isnull=False))
    today = timezone.localdate()
    week_start = today - timedelta(days=(today.weekday() + 2) % 7)  # Saturday
    taken = set()
    created = 0
    for day_offset in range(14):
        day = week_start + timedelta(days=day_offset)
        if day.weekday() == 4:  # Friday off
            continue
        for case in rng.sample(cases, k=min(len(cases), rng.randint(2, 4))):
            hour = rng.randint(10, 18)
            minute = rng.choice([0, 30])
            key = (case.practitioner_id, day, hour, minute)
            pkey = (case.patient_id, day, hour, minute)
            if key in taken or pkey in taken:
                continue
            taken.update({key, pkey})
            start = timezone.make_aware(datetime.combine(day, time(hour, minute)))
            status = AppointmentStatus.BOOKED
            if day < today:
                status = rng.choice([AppointmentStatus.ARRIVED] * 4 + [AppointmentStatus.NO_SHOW])
            Appointment.objects.create(
                patient=case.patient, department=case.department, practitioner=case.practitioner, case=case,
                start=start, end=start + timedelta(minutes=30), status=status, created_by=admin,
            )
            created += 1
    return created
