"""GET /api/dashboard/ — the home page numbers, limited to what the user's role may see."""
from datetime import datetime, time, timedelta
from decimal import Decimal

from django.db.models import F, Sum
from django.utils import timezone
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import Role
from appointments.models import Appointment, INACTIVE_STATUSES
from finance.models import Expense, Invoice, InvoiceStatus, Payment
from finance.views import BILLING_ROLES, FINANCE_ROLES
from inventory.views import expiring_cutoff, visible_items
from patients.access import PATIENT_READ_ROLES, visible_patients, visible_visits

CALENDAR_ROLES = (Role.ADMIN, Role.MANAGER, Role.DOCTOR, Role.RECEPTIONIST)


def _sum(qs, field):
    return qs.aggregate(s=Sum(field))["s"] or Decimal(0)


def _name(user):
    return (user.get_full_name() or user.username) if user else ""


class DashboardView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        today = timezone.localdate()
        month_start = today.replace(day=1)
        out = {"date": today}

        if user.role in CALENDAR_ROLES:
            start = timezone.make_aware(datetime.combine(today, time.min))
            qs = Appointment.objects.filter(start__gte=start, start__lt=start + timedelta(days=1)).exclude(
                status__in=INACTIVE_STATUSES).select_related("patient", "practitioner").order_by("start")
            ids = user.visible_department_ids()
            if ids is not None:
                qs = qs.filter(department__in=ids)
            if user.role == Role.DOCTOR:
                qs = qs.filter(practitioner=user)
            out["appointments_today"] = [
                {"id": a.id, "start": a.start, "end": a.end, "status": a.status, "department": a.department_id,
                 "patient_id": a.patient_id, "patient_name": a.patient.full_name,
                 "practitioner_name": _name(a.practitioner)}
                for a in qs
            ]

        if user.role in PATIENT_READ_ROLES:
            visits = visible_visits(user)
            if user.role == Role.DOCTOR:
                visits = visits.filter(practitioner=user)
            out["patients"] = visible_patients(user).count()
            out["visits_today"] = visits.filter(visit_date__date=today).count()
            out["visits_month"] = visits.filter(visit_date__date__gte=month_start).count()

        if user.role in BILLING_ROLES:
            open_bills = Invoice.objects.filter(status__in=[InvoiceStatus.UNPAID, InvoiceStatus.PARTIAL])
            out["billing"] = {
                "open_bills": open_bills.count(),
                "outstanding": _sum(open_bills, "total_iqd") - _sum(open_bills, "paid_iqd"),
                "collected_today": _sum(Payment.objects.filter(date=today), "amount_iqd"),
            }

        if user.role in FINANCE_ROLES:
            collected = _sum(Payment.objects.filter(date__gte=month_start, date__lte=today), "amount_iqd")
            spent = _sum(Expense.objects.filter(date__gte=month_start, date__lte=today), "amount_iqd")
            out["month"] = {"collected": collected, "expenses": spent, "profit": collected - spent}

        items = visible_items(user).filter(is_active=True)
        low = items.filter(quantity__lte=F("low_stock_level")).order_by("quantity")
        expiring = items.filter(expiry_date__isnull=False, expiry_date__lte=expiring_cutoff()).order_by("expiry_date")
        out["stock"] = {"low": low.count(), "expiring": expiring.count()}
        if user.role in (Role.ADMIN, Role.MANAGER, Role.INVENTORY):
            row = lambda i: {"id": i.id, "name_en": i.name_en, "name_ar": i.name_ar, "unit": i.unit,  # noqa: E731
                             "quantity": i.quantity, "low_stock_level": i.low_stock_level,
                             "expiry_date": i.expiry_date}
            out["stock"]["low_items"] = [row(i) for i in low[:8]]
            out["stock"]["expiring_items"] = [row(i) for i in expiring[:8]]
            out["stock"]["items"] = items.count()
        return Response(out)
