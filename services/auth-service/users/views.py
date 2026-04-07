from urllib import request

from django.shortcuts import render

# Create your views here.
from rest_framework import status, generics
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.parsers import MultiPartParser, FormParser
from django.shortcuts import get_object_or_404
from django.contrib.auth import get_user_model
from django.db import models

from .models import Profile
from .serializers import (
    PrivateUserSerializer,
    PublicUserSerializer,
    UpdateProfileSerializer,
    AdminUserSerializer,
    RoleUpdateSerializer,
)
from .permissions import IsAdmin, IsOwnerOrAdmin

User = get_user_model()


class MyProfileView(APIView):
    """
    GET  /api/users/profile/  → returns own full profile
    PUT  /api/users/profile/  → updates own profile
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        serializer = PrivateUserSerializer(request.user,context={'request': request})
        return Response(serializer.data)

    def put(self, request):
        profile = get_object_or_404(Profile, user=request.user)
        serializer = UpdateProfileSerializer(
            profile,
            data=request.data,
            partial=True,
            context={'request': request}
        )
        if serializer.is_valid():
            serializer.save()
            return Response(PrivateUserSerializer(request.user, context={'request': request}).data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class AvatarUploadView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes     = [MultiPartParser, FormParser]

    def post(self, request):
        profile = get_object_or_404(Profile, user=request.user)

        if 'avatar' not in request.FILES:
            return Response(
                {'error': 'No image file provided'},
                status=status.HTTP_400_BAD_REQUEST
            )

        avatar_file = request.FILES['avatar']

        # Validate file type
        allowed_types = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
        if avatar_file.content_type not in allowed_types:
            return Response(
                {'error': 'File must be an image (jpeg, png, gif, webp)'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Validate file size — max 5MB
        if avatar_file.size > 5 * 1024 * 1024:
            return Response(
                {'error': 'Image must be smaller than 5MB'},
                status=status.HTTP_400_BAD_REQUEST
            )

        profile.avatar = avatar_file
        profile.save()
        profile.refresh_from_db()

        avatar_url = request.build_absolute_uri(profile.avatar.url)

        return Response(
            {'avatar_url': avatar_url},
            status=status.HTTP_200_OK
        )


class PublicProfileView(APIView):
    """
    GET /api/users/<username>/
    Returns public profile — visible to anyone logged in.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request, username):
        user = get_object_or_404(User, username=username)
        serializer = PublicUserSerializer(user, context={'request': request})
        return Response(serializer.data)


class AdminUserListView(generics.ListAPIView):
    """
    GET /api/users/
    Admin only — returns all users with full details.
    Supports filtering by role via ?role=member
    """
    permission_classes = [IsAuthenticated, IsAdmin]
    serializer_class   = AdminUserSerializer

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context['request'] = self.request
        return context

    def get_queryset(self):
        queryset = User.objects.select_related('profile').all()
        role     = self.request.query_params.get('role')
        if role:
            queryset = queryset.filter(role=role)
        return queryset.order_by('-created_at')


class AdminRoleUpdateView(APIView):
    """
    PATCH /api/users/<id>/role/
    Admin only — promotes or demotes a user's global role.
    """
    permission_classes = [IsAuthenticated, IsAdmin]

    def patch(self, request, user_id):
        target_user = get_object_or_404(User, id=user_id)

        # Prevent admin from demoting themselves
        if target_user == request.user:
            return Response(
                {'error': 'You cannot change your own role'},
                status=status.HTTP_400_BAD_REQUEST
            )

        serializer = RoleUpdateSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        target_user.role = serializer.validated_data['role']
        target_user.save()

        return Response({
            'message': f'Role updated to {target_user.role}',
            'user':    AdminUserSerializer(target_user).data
        })


class AdminUserStatusView(APIView):
    """
    PATCH /api/users/<id>/status/
    Admin only — activates or deactivates a user account.
    """
    permission_classes = [IsAuthenticated, IsAdmin]

    def patch(self, request, user_id):
        target_user = get_object_or_404(User, id=user_id)

        if target_user == request.user:
            return Response(
                {'error': 'You cannot deactivate your own account'},
                status=status.HTTP_400_BAD_REQUEST
            )

        is_active = request.data.get('is_active')
        if is_active is None:
            return Response(
                {'error': 'is_active field is required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        target_user.is_active = is_active
        target_user.save()

        status_text = 'activated' if is_active else 'deactivated'
        return Response({'message': f'User account {status_text}'})
    
class UserSearchView(APIView):
    """
    GET /api/users/search/?q=keyword
    Search users by username or full name.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        q = request.query_params.get('q', '').strip()

        if not q:
            return Response([], status=status.HTTP_200_OK)

        users = User.objects.filter(
            models.Q(username__icontains=q) |
            models.Q(full_name__icontains=q)
        ).select_related('profile')[:20]

        serializer = PublicUserSerializer(users, many=True)
        return Response(serializer.data)
    

class BatchUserView(APIView):
    """
    GET /api/users/batch/?ids=uuid1,uuid2,uuid3
    Returns basic public info for multiple users at once.
    Used by thread service frontend to fetch avatars.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        ids_param = request.query_params.get('ids', '')

        if not ids_param:
            return Response({})

        ids = [id.strip() for id in ids_param.split(',') if id.strip()]

        if len(ids) > 50:
            return Response(
                {'error': 'Maximum 50 users per request'},
                status=status.HTTP_400_BAD_REQUEST
            )

        users = User.objects.filter(
            id__in=ids
        ).select_related('profile')

        result = {}
        for user in users:
            avatar_url = None
            try:
                if user.profile.avatar:
                    avatar_url = request.build_absolute_uri(user.profile.avatar.url)
            except Exception:
                pass

            result[str(user.id)] = {
                'id'       : str(user.id),
                'username' : user.username,
                'full_name': user.full_name,
                'avatar'   : avatar_url,
                'role'     : user.role,
            }

        return Response(result)