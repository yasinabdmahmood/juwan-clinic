from decimal import Decimal

from django.utils import timezone
from rest_framework import serializers

from .models import (
    Currency, DiscountKind, Expense, ExpenseCategory, ExchangeRate, Invoice, Payment, PaymentMethod, to_iqd,
)


def _name(user):
    return (user.get_full_name() or user.username) if user else ""


class PaymentSerializer(serializers.ModelSerializer):
    received_by = serializers.SerializerMethodField()
    invoice_number = serializers.CharField(source="invoice.number", read_only=True)
    patient_name = serializers.CharField(source="invoice.visit.case.patient.full_name", read_only=True)
    patient_id = serializers.IntegerField(source="invoice.visit.case.patient_id", read_only=True)

    class Meta:
        model = Payment
        fields = ["id", "number", "invoice", "invoice_number", "patient_id", "patient_name", "date", "amount",
                  "currency", "exchange_rate", "amount_iqd", "method", "note", "received_by", "created_at"]
        read_only_fields = fields

    def get_received_by(self, obj):
        return _name(obj.created_by)


class PayInput(serializers.Serializer):
    amount = serializers.DecimalField(max_digits=14, decimal_places=2, min_value=Decimal("0.01"))
    currency = serializers.ChoiceField(choices=Currency.choices, default=Currency.IQD)
    method = serializers.ChoiceField(choices=PaymentMethod.choices, default=PaymentMethod.CASH)
    date = serializers.DateField(required=False)
    note = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")

    def validate(self, attrs):
        invoice: Invoice = self.context["invoice"]
        rate = ExchangeRate.current()
        amount_iqd = to_iqd(attrs["amount"], attrs["currency"], rate)
        balance = invoice.balance_iqd
        if balance <= 0:
            raise serializers.ValidationError({"amount": "This bill is already fully paid."})
        if amount_iqd > balance:
            raise serializers.ValidationError(
                {"amount": f"That is more than the remaining balance ({balance:,.0f} IQD)."})
        attrs["exchange_rate"] = rate
        attrs.setdefault("date", timezone.localdate())
        return attrs


class InvoiceSerializer(serializers.ModelSerializer):
    visit_date = serializers.DateTimeField(source="visit.visit_date", read_only=True)
    patient_id = serializers.IntegerField(source="visit.case.patient_id", read_only=True)
    patient_name = serializers.CharField(source="visit.case.patient.full_name", read_only=True)
    patient_file_number = serializers.CharField(source="visit.case.patient.file_number", read_only=True)
    patient_phone = serializers.CharField(source="visit.case.patient.phone", read_only=True)
    case_title = serializers.CharField(source="visit.case.title", read_only=True)
    department = serializers.IntegerField(source="visit.case.department_id", read_only=True)
    practitioner_name = serializers.SerializerMethodField()
    balance_iqd = serializers.DecimalField(max_digits=16, decimal_places=0, read_only=True)
    lines = serializers.SerializerMethodField()
    payments = PaymentSerializer(many=True, read_only=True)

    class Meta:
        model = Invoice
        fields = ["id", "number", "visit", "visit_date", "patient_id", "patient_name", "patient_file_number",
                  "patient_phone", "case_title", "department", "practitioner_name", "exchange_rate", "lines",
                  "subtotal_iqd", "discount_kind", "discount_value", "discount_iqd", "total_iqd", "paid_iqd",
                  "balance_iqd", "status", "payments"]
        read_only_fields = [f for f in fields if f not in ("discount_kind", "discount_value")]

    def get_practitioner_name(self, obj):
        return _name(obj.visit.practitioner)

    def get_lines(self, obj):
        return [
            {"service": vs.service_id, "name_en": vs.service.name_en, "name_ar": vs.service.name_ar,
             "quantity": vs.quantity, "price": vs.price, "currency": vs.currency,
             "total_iqd": to_iqd(vs.price * vs.quantity, vs.currency, obj.exchange_rate)}
            for vs in obj.visit.services_done.all()
        ]

    def validate(self, attrs):
        kind = attrs.get("discount_kind", self.instance.discount_kind)
        value = Decimal(attrs.get("discount_value", self.instance.discount_value) or 0)
        if value < 0:
            raise serializers.ValidationError({"discount_value": "The discount can't be negative."})
        if kind == DiscountKind.PERCENT and value > 100:
            raise serializers.ValidationError({"discount_value": "A percentage can't be more than 100."})
        if kind == DiscountKind.AMOUNT and value > self.instance.subtotal_iqd:
            raise serializers.ValidationError({"discount_value": "The discount is more than the bill."})
        if kind == DiscountKind.NONE:
            value = Decimal(0)
        attrs["discount_kind"], attrs["discount_value"] = kind, value
        return attrs

    def update(self, instance, data):
        instance.discount_kind, instance.discount_value = data["discount_kind"], data["discount_value"]
        instance.recalculate(save=False)
        if instance.total_iqd < instance.paid_iqd:
            raise serializers.ValidationError(
                {"discount_value": "With this discount the bill would be less than what was already paid."})
        instance.save()
        return instance


class ExpenseCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = ExpenseCategory
        fields = ["id", "name_en", "name_ar", "code", "is_active"]
        read_only_fields = ["code"]


class ExpenseSerializer(serializers.ModelSerializer):
    category_name_en = serializers.CharField(source="category.name_en", read_only=True)
    category_name_ar = serializers.CharField(source="category.name_ar", read_only=True)
    from_stock = serializers.SerializerMethodField()
    created_by_name = serializers.SerializerMethodField()

    class Meta:
        model = Expense
        fields = ["id", "date", "category", "category_name_en", "category_name_ar", "department", "amount",
                  "currency", "exchange_rate", "amount_iqd", "description", "from_stock", "created_by_name",
                  "created_at"]
        read_only_fields = ["exchange_rate", "amount_iqd", "created_at"]
        extra_kwargs = {"amount": {"min_value": Decimal("0.01")}}

    def get_from_stock(self, obj):
        return hasattr(obj, "stock_purchase") and obj.stock_purchase is not None

    def get_created_by_name(self, obj):
        return _name(obj.created_by)

    def validate_category(self, cat):
        if cat.code == "purchases" and (self.instance is None or self.instance.category_id != cat.id):
            raise serializers.ValidationError("Stock purchases are recorded from the inventory page.")
        return cat

    def update(self, instance, data):
        if "amount" in data or "currency" in data:
            data["exchange_rate"] = ExchangeRate.current()
            instance.exchange_rate = data["exchange_rate"]
        return super().update(instance, data)
