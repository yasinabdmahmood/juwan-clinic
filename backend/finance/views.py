from rest_framework import serializers
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import Role

from .models import ExchangeRate

RATE_EDITORS = {Role.ADMIN, Role.MANAGER, Role.ACCOUNTANT}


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
