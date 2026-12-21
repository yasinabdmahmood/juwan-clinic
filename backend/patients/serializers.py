from datetime import date

from rest_framework import serializers

from .access import visible_cases, visible_patients
from .models import Case, Patient, Visit


def _name(user):
    if not user:
        return ""
    return f"{user.first_name} {user.last_name}".strip() or user.username


class PatientListSerializer(serializers.ModelSerializer):
    age = serializers.SerializerMethodField()
    case_count = serializers.IntegerField(read_only=True)
    open_case_count = serializers.IntegerField(read_only=True)
    last_visit = serializers.DateTimeField(read_only=True)

    class Meta:
        model = Patient
        fields = ["id", "file_number", "full_name", "phone", "gender", "birth_date", "age",
                  "case_count", "open_case_count", "last_visit"]

    def get_age(self, obj):
        if not obj.birth_date:
            return None
        t = date.today()
        b = obj.birth_date
        return t.year - b.year - ((t.month, t.day) < (b.month, b.day))


class PatientSerializer(PatientListSerializer):
    class Meta(PatientListSerializer.Meta):
        fields = PatientListSerializer.Meta.fields + [
            "address", "allergies", "medical_history", "notes", "created_at"]
        read_only_fields = ["file_number", "created_at"]


class CaseSerializer(serializers.ModelSerializer):
    practitioner_name = serializers.SerializerMethodField()
    visit_count = serializers.IntegerField(read_only=True)
    last_visit = serializers.DateTimeField(read_only=True)

    class Meta:
        model = Case
        fields = ["id", "patient", "department", "title", "description", "status", "practitioner",
                  "practitioner_name", "started_on", "visit_count", "last_visit", "created_at"]
        read_only_fields = ["created_at"]

    def get_practitioner_name(self, obj):
        return _name(obj.practitioner)

    def validate_patient(self, patient):
        user = self.context["request"].user
        if not visible_patients(user).filter(pk=patient.pk).exists():
            raise serializers.ValidationError("You can't add cases for this patient.")
        return patient

    def validate_department(self, dept):
        ids = self.context["request"].user.visible_department_ids()
        if ids is not None and dept.id not in ids:
            raise serializers.ValidationError("You can only open cases in your own departments.")
        return dept


class VisitSerializer(serializers.ModelSerializer):
    practitioner_name = serializers.SerializerMethodField()
    patient_id = serializers.IntegerField(source="case.patient_id", read_only=True)
    patient_name = serializers.CharField(source="case.patient.full_name", read_only=True)
    patient_file_number = serializers.CharField(source="case.patient.file_number", read_only=True)
    case_title = serializers.CharField(source="case.title", read_only=True)
    department = serializers.IntegerField(source="case.department_id", read_only=True)

    class Meta:
        model = Visit
        fields = ["id", "case", "visit_date", "practitioner", "practitioner_name", "notes",
                  "patient_id", "patient_name", "patient_file_number", "case_title", "department",
                  "created_at"]
        read_only_fields = ["created_at"]

    def get_practitioner_name(self, obj):
        return _name(obj.practitioner)

    def validate_case(self, case):
        if not visible_cases(self.context["request"].user).filter(pk=case.pk).exists():
            raise serializers.ValidationError("You can't add visits to this case.")
        return case
