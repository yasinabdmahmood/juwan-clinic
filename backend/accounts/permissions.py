from rest_framework.permissions import SAFE_METHODS, BasePermission

from .models import Role


def has_role(*roles):
    """Permission class allowing only the given roles."""

    class _HasRole(BasePermission):
        def has_permission(self, request, view):
            user = request.user
            return bool(user and user.is_authenticated and user.role in roles)

    _HasRole.__name__ = "HasRole_" + "_".join(roles)
    return _HasRole


IsAdmin = has_role(Role.ADMIN)


class ReadAnyWriteAdmin(BasePermission):
    """Any signed-in user can read; only admins can change."""

    def has_permission(self, request, view):
        user = request.user
        if not (user and user.is_authenticated):
            return False
        return request.method in SAFE_METHODS or user.role == Role.ADMIN


class DepartmentScopedMixin:
    """Limits a viewset's queryset to the departments the user may see.

    Set `department_field` to the lookup path from the model to Department,
    e.g. "department" or "case__department".
    """

    department_field = "department"

    def get_queryset(self):
        qs = super().get_queryset()
        ids = self.request.user.visible_department_ids()
        if ids is None:
            return qs
        return qs.filter(**{f"{self.department_field}__in": ids}).distinct()
