from rest_framework.routers import DefaultRouter

from .views import ItemViewSet, PurchaseViewSet

router = DefaultRouter()
router.register("items", ItemViewSet, basename="item")
router.register("purchases", PurchaseViewSet, basename="purchase")
urlpatterns = router.urls
