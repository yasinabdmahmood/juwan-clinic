from decimal import Decimal

from django.db import transaction
from rest_framework import serializers

from inventory.models import Item

from .models import Service, ServiceItem


class ServiceItemSerializer(serializers.ModelSerializer):
    item = serializers.PrimaryKeyRelatedField(queryset=Item.objects.all())
    name_en = serializers.CharField(source="item.name_en", read_only=True)
    name_ar = serializers.CharField(source="item.name_ar", read_only=True)
    unit = serializers.CharField(source="item.unit", read_only=True)

    class Meta:
        model = ServiceItem
        fields = ["item", "name_en", "name_ar", "unit", "quantity"]
        extra_kwargs = {"quantity": {"min_value": Decimal("0.01")}}


class ServiceSerializer(serializers.ModelSerializer):
    default_items = ServiceItemSerializer(many=True, required=False)

    class Meta:
        model = Service
        fields = ["id", "name_en", "name_ar", "department", "price", "currency", "duration_minutes",
                  "is_active", "default_items"]
        extra_kwargs = {"price": {"min_value": 0}}

    def validate_default_items(self, rows):
        ids = [r["item"].id for r in rows]
        if len(ids) != len(set(ids)):
            raise serializers.ValidationError("Each item can be listed once.")
        return rows

    @transaction.atomic
    def create(self, data):
        rows = data.pop("default_items", [])
        service = super().create(data)
        self._set_items(service, rows)
        return service

    @transaction.atomic
    def update(self, instance, data):
        rows = data.pop("default_items", None)
        service = super().update(instance, data)
        if rows is not None:
            self._set_items(service, rows)
        return service

    def _set_items(self, service, rows):
        service.default_items.all().delete()
        ServiceItem.objects.bulk_create(
            [ServiceItem(service=service, item=r["item"], quantity=r["quantity"]) for r in rows]
        )
