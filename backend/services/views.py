from rest_framework import viewsets
from rest_framework.permissions import SAFE_METHODS, BasePermission

from accounts.models import Role
from patients.search import tokens

from .models import Service
from .serializers import ServiceSerializer


class ServiceAccess(BasePermission):
    """Everyone signed in can see the catalog; the admin and manager set prices."""

    def has_permission(self, request, view):
        u = request.user
        if not (u and u.is_authenticated):
            return False
        return request.method in SAFE_METHODS or u.role in (Role.ADMIN, Role.MANAGER)


class ServiceViewSet(viewsets.ModelViewSet):
    """Filters: search, department, is_active."""

    serializer_class = ServiceSerializer
    permission_classes = [ServiceAccess]
    pagination_class = None
    filter_backends = []

    def get_queryset(self):
        qs = Service.objects.prefetch_related("default_items__item")
        ids = self.request.user.visible_department_ids()
        if ids is not None:
            qs = qs.filter(department__in=ids)
        q = self.request.query_params
        for t in tokens(q.get("search", "")):
            qs = qs.filter(search_text__contains=t)
        if q.get("department"):
            qs = qs.filter(department=q["department"])
        if q.get("is_active") in ("true", "false"):
            qs = qs.filter(is_active=q["is_active"] == "true")
        return qs
