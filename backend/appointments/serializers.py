from django.db import transaction
from rest_framework import serializers

from accounts.models import Role
from patients.access import visible_cases, visible_patients
from patients.models import Case, Visit

from .models import INACTIVE_STATUSES, Appointment, AppointmentStatus


def _name(user):
    return (f"{user.first_name} {user.last_name}".strip() or user.username) if user else ""


class AppointmentSerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    patient_file_number = serializers.CharField(source="patient.file_number", read_only=True)
    patient_phone = serializers.CharField(source="patient.phone", read_only=True)
    practitioner_name = serializers.SerializerMethodField()
    case_title = serializers.CharField(source="case.title", read_only=True, default="")

    class Meta:
        model = Appointment
        fields = ["id", "patient", "patient_name", "patient_file_number", "patient_phone",
                  "department", "practitioner", "practitioner_name", "case", "case_title",
                  "start", "end", "status", "notes", "visit", "created_at"]
        read_only_fields = ["visit", "created_at"]

    def get_practitioner_name(self, obj):
        return _name(obj.practitioner)

    def validate(self, attrs):
        user = self.context["request"].user
        inst = self.instance
        get = lambda k: attrs.get(k, getattr(inst, k, None))  # noqa: E731
        patient, dept, prac, case = get("patient"), get("department"), get("practitioner"), get("case")
        start, end, status = get("start"), get("end"), get("status") or AppointmentStatus.BOOKED
        errors = {}

        if start and end and end <= start:
            errors["end"] = "The end time must be after the start time."
        ids = user.visible_department_ids()
        if dept and ids is not None and dept.id not in ids:
            errors["department"] = "You can only book appointments in your own departments."
        if patient and "patient" in attrs and not visible_patients(user).filter(pk=patient.pk).exists():
            errors["patient"] = "You can't book appointments for this patient."
        if prac and prac.role != Role.DOCTOR:
            errors["practitioner"] = "Choose a doctor or practitioner."
        elif prac and dept and not prac.departments.filter(pk=dept.pk).exists():
            errors["practitioner"] = "This practitioner doesn't work in the chosen department."
        if case and (case.patient_id != getattr(patient, "id", None) or case.department_id != getattr(dept, "id", None)):
            errors["case"] = "The case must belong to this patient and department."
        if errors:
            raise serializers.ValidationError(errors)

        if status not in INACTIVE_STATUSES and start and end:
            clashes = Appointment.objects.exclude(status__in=INACTIVE_STATUSES).filter(start__lt=end, end__gt=start)
            if inst:
                clashes = clashes.exclude(pk=inst.pk)
            if prac and clashes.filter(practitioner=prac).exists():
                raise serializers.ValidationError(
                    {"start": "This practitioner already has an appointment at this time."}
                )
            if patient and clashes.filter(patient=patient).exists():
                raise serializers.ValidationError(
                    {"start": "This patient already has an appointment at this time."}
                )
        return attrs


class CheckInSerializer(serializers.Serializer):
    """Patient arrived: turn the appointment into a visit.

    Uses the appointment's case, else `case`, else opens a new case titled `new_case_title`.
    """

    case = serializers.PrimaryKeyRelatedField(queryset=Case.objects.all(), required=False, allow_null=True)
    new_case_title = serializers.CharField(required=False, allow_blank=True)

    def validate(self, attrs):
        appt: Appointment = self.context["appointment"]
        user = self.context["request"].user
        if appt.status != AppointmentStatus.BOOKED:
            raise serializers.ValidationError("Only booked appointments can be checked in.")
        case = appt.case or attrs.get("case")
        if case:
            if case.patient_id != appt.patient_id or case.department_id != appt.department_id:
                raise serializers.ValidationError({"case": "The case must belong to this patient and department."})
            if not visible_cases(user).filter(pk=case.pk).exists():
                raise serializers.ValidationError({"case": "You can't add visits to this case."})
        elif not attrs.get("new_case_title", "").strip():
            raise serializers.ValidationError(
                {"new_case_title": "Choose an existing case or give the new case a title."}
            )
        attrs["case"] = case
        return attrs

    @transaction.atomic
    def save(self):
        appt: Appointment = self.context["appointment"]
        user = self.context["request"].user
        case = self.validated_data["case"]
        if case is None:
            case = Case.objects.create(
                patient=appt.patient, department=appt.department, practitioner=appt.practitioner,
                title=self.validated_data["new_case_title"].strip(), started_on=appt.start.date(), created_by=user,
            )
        visit = Visit.objects.create(case=case, visit_date=appt.start, practitioner=appt.practitioner,
                                     notes=appt.notes, created_by=user)
        appt.case = case
        appt.visit = visit
        appt.status = AppointmentStatus.ARRIVED
        appt.save(update_fields=["case", "visit", "status"])
        return appt
