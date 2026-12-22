from rest_framework.permissions import SAFE_METHODS, BasePermission

from accounts.models import Role

INVENTORY_MANAGERS = {Role.ADMIN, Role.MANAGER, Role.INVENTORY}


class InventoryAccess(BasePermission):
    """Everyone signed in can look items up (to record usage); stock staff change them."""

    def has_permission(self, request, view):
        u = request.user
        if not (u and u.is_authenticated):
            return False
        return request.method in SAFE_METHODS or u.role in INVENTORY_MANAGERS
