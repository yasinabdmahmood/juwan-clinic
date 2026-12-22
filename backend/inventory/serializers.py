from decimal import Decimal

from rest_framework import serializers

from finance.models import Currency

from .models import Item, StockMovement, StockPurchase


class ItemSerializer(serializers.ModelSerializer):
    is_low = serializers.BooleanField(read_only=True)

    class Meta:
        model = Item
        fields = ["id", "name_en", "name_ar", "unit", "department", "quantity", "low_stock_level",
                  "expiry_date", "cost_price", "cost_currency", "is_active", "is_low"]
        read_only_fields = ["quantity", "cost_price", "cost_currency"]

    def validate_department(self, dept):
        ids = self.context["request"].user.visible_department_ids()
        if dept and ids is not None and dept.id not in ids:
            raise serializers.ValidationError("You can only manage items of your own departments.")
        return dept


class ItemCreateSerializer(ItemSerializer):
    """When creating an item, optionally receive its first delivery right away."""

    opening_quantity = serializers.DecimalField(max_digits=12, decimal_places=2, required=False, min_value=0,
                                                write_only=True)
    opening_unit_cost = serializers.DecimalField(max_digits=14, decimal_places=2, required=False, min_value=0,
                                                 write_only=True)
    opening_currency = serializers.ChoiceField(choices=Currency.choices, required=False, write_only=True)

    class Meta(ItemSerializer.Meta):
        fields = ItemSerializer.Meta.fields + ["opening_quantity", "opening_unit_cost", "opening_currency"]


class PurchaseSerializer(serializers.ModelSerializer):
    item_name_en = serializers.CharField(source="item.name_en", read_only=True)
    item_name_ar = serializers.CharField(source="item.name_ar", read_only=True)
    total = serializers.SerializerMethodField()
    amount_iqd = serializers.DecimalField(source="expense.amount_iqd", max_digits=16, decimal_places=0, read_only=True)

    class Meta:
        model = StockPurchase
        fields = ["id", "item", "item_name_en", "item_name_ar", "quantity", "unit_cost", "currency", "total",
                  "amount_iqd", "supplier", "date", "expiry_date", "created_at"]
        read_only_fields = ["item", "created_at"]
        extra_kwargs = {"quantity": {"min_value": Decimal("0.01")}, "unit_cost": {"min_value": Decimal("0")}}

    def get_total(self, obj):
        return obj.quantity * obj.unit_cost


class AdjustSerializer(serializers.Serializer):
    new_quantity = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=0)
    note = serializers.CharField(max_length=255)


class MovementSerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(source="visit.case.patient.full_name", read_only=True, default="")
    patient_id = serializers.IntegerField(source="visit.case.patient_id", read_only=True, default=None)
    by = serializers.SerializerMethodField()

    class Meta:
        model = StockMovement
        fields = ["id", "kind", "change", "balance_after", "note", "visit", "patient_id", "patient_name",
                  "purchase", "created_at", "by"]

    def get_by(self, obj):
        u = obj.created_by
        return (f"{u.first_name} {u.last_name}".strip() or u.username) if u else ""
