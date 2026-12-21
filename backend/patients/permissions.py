from rest_framework.permissions import SAFE_METHODS, BasePermission

from .access import CLINICAL_WRITE_ROLES, PATIENT_READ_ROLES


class ClinicalAccess(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        if not (user and user.is_authenticated):
            return False
        roles = PATIENT_READ_ROLES if request.method in SAFE_METHODS else CLINICAL_WRITE_ROLES
        return user.role in roles
