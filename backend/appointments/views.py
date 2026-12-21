from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from patients.permissions import ClinicalAccess

from .models import Appointment
from .serializers import AppointmentSerializer, CheckInSerializer


class AppointmentViewSet(viewsets.ModelViewSet):
    """Filters: start, end (ISO datetimes; returns appointments overlapping the range),
    practitioner, department, patient, status."""

    serializer_class = AppointmentSerializer
    permission_classes = [ClinicalAccess]
    pagination_class = None
    filter_backends = []

    def get_queryset(self):
        user = self.request.user
        qs = Appointment.objects.select_related("patient", "practitioner", "case")
        ids = user.visible_department_ids()
        if ids is not None:
            qs = qs.filter(department__in=ids)
        q = self.request.query_params
        if q.get("start"):
            qs = qs.filter(end__gt=q["start"])
        if q.get("end"):
            qs = qs.filter(start__lt=q["end"])
        for field in ("practitioner", "department", "patient", "status"):
            if q.get(field):
                qs = qs.filter(**{field: q[field]})
        return qs

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=True, methods=["post"], url_path="check-in")
    def check_in(self, request, pk=None):
        appt = self.get_object()
        ser = CheckInSerializer(data=request.data, context={"request": request, "appointment": appt})
        ser.is_valid(raise_exception=True)
        appt = ser.save()
        return Response(AppointmentSerializer(appt, context={"request": request}).data)
