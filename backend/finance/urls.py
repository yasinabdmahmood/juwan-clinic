from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    ExchangeRateView, ExpenseCategoryViewSet, ExpenseViewSet, InvoiceViewSet, PaymentViewSet, ReportView,
)

router = DefaultRouter()
router.register("invoices", InvoiceViewSet, basename="invoice")
router.register("payments", PaymentViewSet, basename="payment")
router.register("expenses", ExpenseViewSet, basename="expense")
router.register("expense-categories", ExpenseCategoryViewSet, basename="expense-category")

urlpatterns = [
    path("exchange-rate/", ExchangeRateView.as_view(), name="exchange-rate"),
    path("reports/", ReportView.as_view(), name="reports"),
    path("", include(router.urls)),
]
