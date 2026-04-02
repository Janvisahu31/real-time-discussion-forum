from rest_framework.permissions import BasePermission


class IsAdmin(BasePermission):
    message = 'You do not have admin privileges.'

    def has_permission(self, request, view):
        return (
            request.user and
            request.user.is_authenticated and
            request.user.role == 'admin'
        )


class IsOwnerOrAdmin(BasePermission):
    message = 'You do not have permission to modify this profile.'

    def has_object_permission(self, request, view, obj):
        if request.user.role == 'admin':
            return True
        return obj.user == request.user