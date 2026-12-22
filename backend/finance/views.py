from datetime import date

from django.db import transaction
from django.db.models import Q
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import Role
from accounts.permissions import has_role
from patients.search import tokens

from .models import ExchangeRate, Expense, ExpenseCategory, Invoice, InvoiceStatus, Payment
from .serializers import (
    ExpenseCategorySerializer, ExpenseSerializer, InvoiceSerializer, PaymentSerializer, PayInput,
)

RATE_EDITORS = {Role.ADMIN, Role.MANAGER, Role.ACCOUNTANT}
# Who handles bills and takes payments at the desk.
BILLING_ROLES = (Role.ADMIN, Role.MANAGER, Role.ACCOUNTANT, Role.RECEPTIONIST)
# Who sees expenses and reports.
FINANCE_ROLES = (Role.ADMIN, Role.MANAGER, Role.ACCOUNTANT)


def _date(value):
    try:
        return date.fromisoformat(value) if value else None
    except ValueError:
        raise ValidationError({"detail": f"Bad date: {value}"})


class RateSerializer(serializers.Serializer):
    iqd_per_usd = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=1)


class ExchangeRateView(APIView):
    """GET the current dinar-per-dollar rate; POST a new one (admin, manager, accountant)."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        latest = ExchangeRate.objects.first()
        return Response({
            "iqd_per_usd": ExchangeRate.current(),
            "effective_from": latest.effective_from if latest else None,
            "can_edit": request.user.role in RATE_EDITORS,
        })

    def post(self, request):
        if request.user.role not in RATE_EDITORS:
            return Response({"detail": "Only the admin, manager or accountant can change the rate."}, status=403)
        ser = RateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        ExchangeRate.objects.create(iqd_per_usd=ser.validated_data["iqd_per_usd"], created_by=request.user)
        return self.get(request)


class InvoiceViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.UpdateModelMixin,
                     viewsets.GenericViewSet):
    """Visit bills. Filters: search, status (comma list, or "open"), department, patient,
    visit, date_from, date_to. Bills with nothing to pay are hidden unless asked for."""

    serializer_class = InvoiceSerializer
    permission_classes = [has_role(*BILLING_ROLES)]
    http_method_names = ["get", "patch", "post", "head", "options"]

    def get_queryset(self):
        qs = Invoice.objects.select_related(
            "visit__case__patient", "visit__practitioner"
        ).prefetch_related("visit__services_done__service", "payments__created_by")
        q = self.request.query_params
        if self.action != "list":
            return qs
        if q.get("visit"):
            return qs.filter(visit_id=q["visit"])
        st = q.get("status", "")
        if st == "open":
            qs = qs.filter(status__in=[InvoiceStatus.UNPAID, InvoiceStatus.PARTIAL])
        elif st:
            qs = qs.filter(status__in=st.split(","))
        elif not q.get("patient"):
            qs = qs.exclude(status=InvoiceStatus.NO_CHARGE)
        if q.get("department"):
            qs = qs.filter(visit__case__department_id=q["department"])
        if q.get("patient"):
            qs = qs.filter(visit__case__patient_id=q["patient"])
        if d := _date(q.get("date_from")):
            qs = qs.filter(visit__visit_date__date__gte=d)
        if d := _date(q.get("date_to")):
            qs = qs.filter(visit__visit_date__date__lte=d)
        for t in tokens(q.get("search", "")):
            qs = qs.filter(
                Q(visit__case__patient__search_text__contains=t) | Q(number__icontains=t)
                | Q(visit__case__patient__phone__contains=t)
            )
        return qs

    @action(detail=True, methods=["post"])
    def pay(self, request, pk=None):
        with transaction.atomic():
            invoice = Invoice.objects.select_for_update().get(pk=self.get_object().pk)
            ser = PayInput(data=request.data, context={"invoice": invoice})
            ser.is_valid(raise_exception=True)
            Payment.objects.create(invoice=invoice, created_by=request.user, **ser.validated_data)
            invoice.recalculate()
        return Response(self.get_serializer(self.get_queryset().get(pk=invoice.pk)).data, status=201)


class PaymentViewSet(mixins.ListModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet):
    """Payments received. Filters: date_from, date_to. Only finance roles may remove one."""

    serializer_class = PaymentSerializer

    def get_permissions(self):
        roles = FINANCE_ROLES if self.action == "destroy" else BILLING_ROLES
        return [has_role(*roles)()]

    def get_queryset(self):
        qs = Payment.objects.select_related("invoice__visit__case__patient", "created_by")
        q = self.request.query_params
        if d := _date(q.get("date_from")):
            qs = qs.filter(date__gte=d)
        if d := _date(q.get("date_to")):
            qs = qs.filter(date__lte=d)
        return qs

    @transaction.atomic
    def perform_destroy(self, payment):
        invoice = payment.invoice
        payment.delete()
        invoice.recalculate()


class ExpenseCategoryViewSet(viewsets.ModelViewSet):
    serializer_class = ExpenseCategorySerializer
    pagination_class = None
    queryset = ExpenseCategory.objects.all()
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_permissions(self):
        roles = FINANCE_ROLES if self.request.method in ("GET", "HEAD", "OPTIONS") else (Role.ADMIN,)
        return [has_role(*roles)()]


class ExpenseViewSet(viewsets.ModelViewSet):
    """Filters: date_from, date_to, category, department, search. Stock purchases are
    created from the inventory page and can't be changed here."""

    serializer_class = ExpenseSerializer
    permission_classes = [has_role(*FINANCE_ROLES)]

    def get_queryset(self):
        qs = Expense.objects.select_related("category", "created_by", "stock_purchase")
        q = self.request.query_params
        if d := _date(q.get("date_from")):
            qs = qs.filter(date__gte=d)
        if d := _date(q.get("date_to")):
            qs = qs.filter(date__lte=d)
        if q.get("category"):
            qs = qs.filter(category_id=q["category"])
        if q.get("department"):
            qs = qs.filter(department_id=q["department"])
        if q.get("search"):
            qs = qs.filter(description__icontains=q["search"])
        return qs

    def _guard(self, expense):
        if getattr(expense, "stock_purchase", None) is not None:
            raise ValidationError({"detail": "This expense came from receiving stock; change it in the inventory."})

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user, exchange_rate=ExchangeRate.current())

    def perform_update(self, serializer):
        self._guard(serializer.instance)
        serializer.save()

    def perform_destroy(self, instance):
        self._guard(instance)
        instance.delete()


class ReportView(APIView):
    """GET /api/reports/?from=YYYY-MM-DD&to=YYYY-MM-DD&department=&format=xlsx"""

    permission_classes = [has_role(*FINANCE_ROLES)]

    def get(self, request):
        from django.http import HttpResponse
        from django.utils import timezone

        from .reports import build_report, report_workbook

        q = request.query_params
        end = _date(q.get("to")) or timezone.localdate()
        start = _date(q.get("from")) or end.replace(day=1)
        if start > end:
            raise ValidationError({"detail": "The start date is after the end date."})
        if (end - start).days > 3 * 366:
            raise ValidationError({"detail": "Please choose a period of 3 years or less."})
        dept = int(q["department"]) if q.get("department") else None
        data = build_report(start, end, dept)
        if q.get("export") == "xlsx":
            import io

            buf = io.BytesIO()
            report_workbook(data, q.get("lang", "en")).save(buf)
            resp = HttpResponse(
                buf.getvalue(), content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
            resp["Content-Disposition"] = f'attachment; filename="clinic-report-{start}-to-{end}.xlsx"'
            return resp
        return Response(data)
