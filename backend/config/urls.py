from django.contrib import admin
from config.dashboard import DashboardView
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/dashboard/", DashboardView.as_view(), name="dashboard"),
    path("api/", include("accounts.urls")),
    path("api/", include("patients.urls")),
    path("api/", include("appointments.urls")),
    path("api/", include("inventory.urls")),
    path("api/", include("services.urls")),
    path("api/", include("finance.urls")),
]
