from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.generics import RetrieveAPIView
from rest_framework.response import Response

from .models import Department, Role, User
from .permissions import IsAdmin, ReadAnyWriteAdmin
from .serializers import DepartmentSerializer, MeSerializer, SetPasswordSerializer, UserSerializer


class MeView(RetrieveAPIView):
    serializer_class = MeSerializer

    def get_object(self):
        return self.request.user


class DepartmentViewSet(viewsets.ModelViewSet):
    """Everyone sees the departments they may work with; only admins edit."""

    serializer_class = DepartmentSerializer
    permission_classes = [ReadAnyWriteAdmin]
    search_fields = ["name_en", "name_ar"]
    filterset_fields = ["is_active"]
    pagination_class = None

    def get_queryset(self):
        qs = Department.objects.all()
        ids = self.request.user.visible_department_ids()
        return qs if ids is None else qs.filter(id__in=ids)


class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.prefetch_related("departments").order_by("username")
    serializer_class = UserSerializer
    permission_classes = [IsAdmin]
    search_fields = ["username", "first_name", "last_name", "phone"]
    filterset_fields = ["role", "is_active", "departments"]

    @action(detail=True, methods=["post"], url_path="set-password")
    def set_password(self, request, pk=None):
        user = self.get_object()
        ser = SetPasswordSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        user.set_password(ser.validated_data["password"])
        user.save()
        return Response({"detail": "Password updated."})

    @action(detail=False, methods=["get"])
    def roles(self, request):
        return Response([{"value": v, "label": l} for v, l in Role.choices])


class PractitionerListView(viewsets.ReadOnlyModelViewSet):
    """Active doctors/practitioners, for pickers. ?department=<id> narrows the list."""

    serializer_class = None
    pagination_class = None

    def get_queryset(self):
        qs = User.objects.filter(role=Role.DOCTOR, is_active=True).prefetch_related("departments")
        dept = self.request.query_params.get("department")
        if dept:
            qs = qs.filter(departments=dept)
        return qs.order_by("first_name", "last_name")

    def list(self, request):
        return Response([
            {
                "id": u.id,
                "name": f"{u.first_name} {u.last_name}".strip() or u.username,
                "department_ids": [d.id for d in u.departments.all()],
            }
            for u in self.get_queryset()
        ])
