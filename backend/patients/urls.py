from rest_framework.routers import DefaultRouter

from .views import CaseViewSet, PatientViewSet, VisitViewSet

router = DefaultRouter()
router.register("patients", PatientViewSet, basename="patient")
router.register("cases", CaseViewSet, basename="case")
router.register("visits", VisitViewSet, basename="visit")

urlpatterns = router.urls
