from datetime import date

from django.db import transaction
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


class VisitServiceInput(serializers.Serializer):
    service = serializers.IntegerField()
    quantity = serializers.IntegerField(min_value=1, default=1)


class VisitItemInput(serializers.Serializer):
    item = serializers.IntegerField()
    quantity = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=0)


class VisitSerializer(serializers.ModelSerializer):
    """A visit with the services done and stock used.

    Writing `items` deducts stock (only the difference on edits); writing
    `services` records them at today's catalog price.
    """

    services = VisitServiceInput(many=True, required=False, write_only=True)
    items = VisitItemInput(many=True, required=False, write_only=True)
    services_done = serializers.SerializerMethodField()
    items_used = serializers.SerializerMethodField()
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
                  "services", "items", "services_done", "items_used", "created_at"]
        read_only_fields = ["created_at"]

    def get_practitioner_name(self, obj):
        return _name(obj.practitioner)

    def get_services_done(self, obj):
        return [
            {"service": vs.service_id, "name_en": vs.service.name_en, "name_ar": vs.service.name_ar,
             "quantity": vs.quantity, "price": vs.price, "currency": vs.currency}
            for vs in obj.services_done.all()
        ]

    def get_items_used(self, obj):
        return [
            {"item": vi.item_id, "name_en": vi.item.name_en, "name_ar": vi.item.name_ar,
             "unit": vi.item.unit, "quantity": vi.quantity}
            for vi in obj.items_used.all()
        ]

    @transaction.atomic
    def create(self, data):
        services, items = data.pop("services", None), data.pop("items", None)
        visit = super().create(data)
        self._apply(visit, services, items)
        return visit

    @transaction.atomic
    def update(self, instance, data):
        services, items = data.pop("services", None), data.pop("items", None)
        visit = super().update(instance, data)
        self._apply(visit, services, items)
        return visit

    def _apply(self, visit, services, items):
        from inventory.stock import apply_visit_items
        from services.models import Service, VisitService

        if services is not None:
            ids = [s["service"] for s in services]
            catalog = {s.id: s for s in Service.objects.filter(id__in=ids)}
            if set(ids) - set(catalog):
                raise serializers.ValidationError({"services": "Unknown service."})
            if len(ids) != len(set(ids)):
                raise serializers.ValidationError({"services": "Each service can be listed once."})
            for svc in catalog.values():
                if svc.department_id != visit.case.department_id:
                    raise serializers.ValidationError(
                        {"services": f"{svc.name_en} belongs to another department."})
            kept = {vs.service_id: vs for vs in visit.services_done.all()}
            visit.services_done.exclude(service_id__in=ids).delete()
            for row in services:
                svc = catalog[row["service"]]
                if svc.id in kept:
                    # Keep the original price; only the quantity can change.
                    vs = kept[svc.id]
                    if vs.quantity != row["quantity"]:
                        vs.quantity = row["quantity"]
                        vs.save(update_fields=["quantity"])
                else:
                    VisitService.objects.create(visit=visit, service=svc, quantity=row["quantity"],
                                                price=svc.price, currency=svc.currency)
        if items is not None:
            wanted = {}
            for row in items:
                if row["item"] in wanted:
                    raise serializers.ValidationError({"items": "Each item can be listed once."})
                wanted[row["item"]] = row["quantity"]
            request = self.context["request"]
            lang = "ar" if request.headers.get("Accept-Language", "").startswith("ar") else "en"
            apply_visit_items(visit, wanted, request.user, lang)
        if services is not None:
            from finance.models import Invoice

            Invoice.for_visit(visit).recalculate()

    def validate_case(self, case):
        if not visible_cases(self.context["request"].user).filter(pk=case.pk).exists():
            raise serializers.ValidationError("You can't add visits to this case.")
        return case
