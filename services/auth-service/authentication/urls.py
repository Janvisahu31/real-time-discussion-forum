from django.urls import path
from .views import RegisterView, LoginView, LogoutView, Meview,  ForgotPasswordView, ValidateResetTokenView,ResetPasswordView
from rest_framework_simplejwt.views import TokenRefreshView


urlpatterns = [
    path('register/', RegisterView.as_view(), name='register'),
    path('login/', LoginView.as_view(), name='login'),  
    path('logout/', LogoutView.as_view(), name='logout'),
    path('me/', Meview.as_view(), name='me'),

    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
     path('forgot-password/',      ForgotPasswordView.as_view(),      name='forgot-password'),
    path('validate-reset-token/', ValidateResetTokenView.as_view(),  name='validate-reset-token'),
    path('reset-password/',       ResetPasswordView.as_view(),       name='reset-password'),
]



