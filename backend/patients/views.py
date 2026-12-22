from rest_framework.exceptions import ValidationError
from django.db import transaction
from django.db.models import Count, Max, Q
from rest_framework import viewsets

from .access import visible_cases, visible_patients, visible_visits
from .permissions import ClinicalAccess
from .search import tokens
from .serializers import CaseSerializer, PatientListSerializer, PatientSerializer, VisitSerializer


def _param(request, name):
    v = request.query_params.get(name, "").strip()
    return v or None


class PatientViewSet(viewsets.ModelViewSet):
    """Patients the user may see.

    Filters: search, department, practitioner, visit_from, visit_to (YYYY-MM-DD),
    gender, case_status.
    """

    permission_classes = [ClinicalAccess]
    ordering_fields = ["full_name", "file_number", "created_at", "last_visit"]
    filter_backends = []  # filtering is done by hand below

    def get_serializer_class(self):
        return PatientListSerializer if self.action == "list" else PatientSerializer

    def get_queryset(self):
        user = self.request.user
        qs = visible_patients(user)
        p = lambda n: _param(self.request, n)  # noqa: E731

        for t in tokens(p("search") or ""):
            qs = qs.filter(Q(search_text__contains=t) | Q(cases__search_text__contains=t))
        if p("department"):
            qs = qs.filter(cases__department=p("department"))
        if p("practitioner"):
            qs = qs.filter(Q(cases__practitioner=p("practitioner")) | Q(cases__visits__practitioner=p("practitioner")))
        if p("visit_from"):
            qs = qs.filter(cases__visits__visit_date__date__gte=p("visit_from"))
        if p("visit_to"):
            qs = qs.filter(cases__visits__visit_date__date__lte=p("visit_to"))
        if p("gender"):
            qs = qs.filter(gender=p("gender"))
        if p("case_status"):
            qs = qs.filter(cases__status=p("case_status"))

        # Re-select by id so the joins above don't inflate the counts below.
        cases = visible_cases(user)
        qs = (
            visible_patients(user)
            .filter(id__in=qs.values("id"))
            .annotate(
                case_count=Count("cases", filter=Q(cases__in=cases), distinct=True),
                open_case_count=Count("cases", filter=Q(cases__in=cases, cases__status="open"), distinct=True),
                last_visit=Max("cases__visits__visit_date", filter=Q(cases__in=cases)),
            )
        )
        order = p("ordering")
        allowed = {f for f in self.ordering_fields} | {f"-{f}" for f in self.ordering_fields}
        return qs.order_by(order if order in allowed else "-created_at")

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class CaseViewSet(viewsets.ModelViewSet):
    serializer_class = CaseSerializer
    permission_classes = [ClinicalAccess]
    filterset_fields = ["patient", "department", "status", "practitioner"]
    pagination_class = None

    def get_queryset(self):
        return (
            visible_cases(self.request.user)
            .select_related("practitioner")
            .annotate(visit_count=Count("visits"), last_visit=Max("visits__visit_date"))
        )

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class VisitViewSet(viewsets.ModelViewSet):
    """Filters: case, patient, department, practitioner, date_from, date_to, search."""

    serializer_class = VisitSerializer
    permission_classes = [ClinicalAccess]
    filter_backends = []

    def get_queryset(self):
        qs = visible_visits(self.request.user).select_related("case__patient", "practitioner").prefetch_related(
            "services_done__service", "items_used__item")
        p = lambda n: _param(self.request, n)  # noqa: E731
        if p("case"):
            qs = qs.filter(case=p("case"))
        if p("patient"):
            qs = qs.filter(case__patient=p("patient"))
        if p("department"):
            qs = qs.filter(case__department=p("department"))
        if p("practitioner"):
            qs = qs.filter(practitioner=p("practitioner"))
        if p("date_from"):
            qs = qs.filter(visit_date__date__gte=p("date_from"))
        if p("date_to"):
            qs = qs.filter(visit_date__date__lte=p("date_to"))
        for t in tokens(p("search") or ""):
            qs = qs.filter(Q(case__patient__search_text__contains=t) | Q(case__search_text__contains=t))
        return qs

    def perform_create(self, serializer):
        user = self.request.user
        extra = {"created_by": user}
        if not serializer.validated_data.get("practitioner") and user.role == "doctor":
            extra["practitioner"] = user
        serializer.save(**extra)

    @transaction.atomic
    def perform_destroy(self, instance):
        from inventory.stock import apply_visit_items

        from finance.models import Payment

        if Payment.objects.filter(invoice__visit=instance).exists():
            raise ValidationError({"detail": "This visit has payments. Remove them before deleting the visit."})
        # Give the visit's items back to stock before deleting it.
        apply_visit_items(instance, {}, self.request.user)
        instance.delete()
