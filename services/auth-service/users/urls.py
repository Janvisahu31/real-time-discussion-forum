from django.urls import path
from .views import (
    MyProfileView,
    AvatarUploadView,
    PublicProfileView,
    AdminUserListView,
    AdminRoleUpdateView,
    AdminUserStatusView,
    UserSearchView,
    BatchUserView
)

urlpatterns = [
    # Own profile
    path('profile/',               MyProfileView.as_view(),       name='my-profile'),
    path('profile/avatar/',        AvatarUploadView.as_view(),    name='avatar-upload'),
    path('search/',                UserSearchView.as_view(),      name='user-search'),
    path('batch/',                 BatchUserView.as_view(),        name='batch-users'),

    # Admin endpoints
    path('',                       AdminUserListView.as_view(),   name='user-list'),
    path('<uuid:user_id>/role/',   AdminRoleUpdateView.as_view(), name='role-update'),
    path('<uuid:user_id>/status/', AdminUserStatusView.as_view(), name='user-status'),

    # Public profile — last to avoid conflicts
    path('<str:username>/',        PublicProfileView.as_view(),   name='public-profile'),
]