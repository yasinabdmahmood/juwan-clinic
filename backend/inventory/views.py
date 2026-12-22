from datetime import timedelta

from django.db.models import F, Q
from django.utils import timezone
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from patients.search import tokens

from .models import Item, StockPurchase, Unit
from .permissions import InventoryAccess
from .serializers import (AdjustSerializer, ItemCreateSerializer, ItemSerializer, MovementSerializer,
                          PurchaseSerializer)
from .stock import adjust_stock, record_purchase

EXPIRY_WARNING_DAYS = 60


def visible_items(user):
    """Items of the user's departments plus shared (no department) items."""
    ids = user.visible_department_ids()
    qs = Item.objects.all()
    return qs if ids is None else qs.filter(Q(department__in=ids) | Q(department__isnull=True))


def expiring_cutoff():
    return timezone.localdate() + timedelta(days=EXPIRY_WARNING_DAYS)


class ItemViewSet(viewsets.ModelViewSet):
    """Filters: search, department, is_active, low=1, expiring=1."""

    permission_classes = [InventoryAccess]
    filter_backends = []

    def get_serializer_class(self):
        return ItemCreateSerializer if self.action == "create" else ItemSerializer

    def get_queryset(self):
        qs = visible_items(self.request.user)
        q = self.request.query_params
        for t in tokens(q.get("search", "")):
            qs = qs.filter(search_text__contains=t)
        if q.get("department"):
            qs = qs.filter(department=q["department"])
        if q.get("is_active") in ("true", "false"):
            qs = qs.filter(is_active=q["is_active"] == "true")
        if q.get("low") == "1":
            qs = qs.filter(quantity__lte=F("low_stock_level"))
        if q.get("expiring") == "1":
            qs = qs.filter(expiry_date__isnull=False, expiry_date__lte=expiring_cutoff())
        return qs.order_by("name_en")

    def perform_create(self, serializer):
        data = serializer.validated_data
        qty = data.pop("opening_quantity", None)
        cost = data.pop("opening_unit_cost", None)
        currency = data.pop("opening_currency", "IQD")
        item = serializer.save()
        if qty:
            record_purchase(item=item, quantity=qty, unit_cost=cost or 0, currency=currency,
                            date=timezone.localdate(), expiry_date=item.expiry_date,
                            supplier="Opening stock", user=self.request.user)
            item.refresh_from_db()

    @action(detail=False)
    def units(self, request):
        return Response([{"value": v, "label": l} for v, l in Unit.choices])

    @action(detail=False)
    def alerts(self, request):
        qs = visible_items(request.user).filter(is_active=True)
        low = qs.filter(quantity__lte=F("low_stock_level"))
        expiring = qs.filter(expiry_date__isnull=False, expiry_date__lte=expiring_cutoff())
        return Response({
            "low_count": low.count(),
            "expiring_count": expiring.count(),
            "expired_count": expiring.filter(expiry_date__lt=timezone.localdate()).count(),
            "low": ItemSerializer(low[:10], many=True, context={"request": request}).data,
            "expiring": ItemSerializer(expiring.order_by("expiry_date")[:10], many=True,
                                       context={"request": request}).data,
        })

    @action(detail=True, methods=["post"])
    def purchase(self, request, pk=None):
        item = self.get_object()
        ser = PurchaseSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        p = record_purchase(item=item, user=request.user, **ser.validated_data)
        return Response(PurchaseSerializer(p).data, status=201)

    @action(detail=True, methods=["post"])
    def adjust(self, request, pk=None):
        item = self.get_object()
        ser = AdjustSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        m = adjust_stock(item=item, user=request.user, **ser.validated_data)
        return Response(MovementSerializer(m).data, status=201)

    @action(detail=True)
    def movements(self, request, pk=None):
        item = self.get_object()
        qs = item.movements.select_related("visit__case__patient", "created_by")[:100]
        return Response(MovementSerializer(qs, many=True).data)


class PurchaseViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = PurchaseSerializer
    permission_classes = [InventoryAccess]
    filter_backends = []

    def get_queryset(self):
        qs = StockPurchase.objects.select_related("item", "expense").filter(item__in=visible_items(self.request.user))
        if self.request.query_params.get("item"):
            qs = qs.filter(item=self.request.query_params["item"])
        return qs
