from django.shortcuts import render
from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.exceptions import TokenError 
from django.contrib.auth import authenticate
from django.core.mail import send_mail
from django.conf import settings as django_settings
from django.utils import timezone

from rest_framework_simplejwt.token_blacklist.models import OutstandingToken, BlacklistedToken


from .models import User , PasswordResetToken
from .serializers import RegisterSerializer, UserSerializer, LoginSerializer

def get_tokens_for_user(user):
    refresh = RefreshToken.for_user(user)
    refresh['user_id']  = str(user.id)
    refresh['email']    = user.email
    refresh['username'] = user.username
    refresh['role']     = user.role
    return {
        'refresh': str(refresh),
        'access': str(refresh.access_token),
    }

class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            tokens = get_tokens_for_user(user)
            return Response({
                "user": UserSerializer(user).data,
                "tokens": tokens
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    

        email = serializer.validated_data['email']
        password = serializer.validated_data['password']

        user = authenticate(request, email=email, password=password)

        if not user:
            return Response({"Error": "Invalid credentials"}, status=status.HTTP_401_UNAUTHORIZED)
        
        if not user.is_active:
            return Response({"Error": "User account is disabled"}, status=status.HTTP_403_FORBIDDEN)
        
        tokens = get_tokens_for_user(user)
        return Response({
            "message": "Login successful",
            "user": UserSerializer(user).data,
            "tokens": tokens
        }, status=status.HTTP_200_OK)
    

class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        try:
            refresh_token = request.data.get("refresh")
            
            if not refresh_token:
                return Response({"Error": "Refresh token is required"}, status=status.HTTP_400_BAD_REQUEST)
            
            token = RefreshToken(refresh_token)
            token.blacklist()

            return Response({"message": "Logout successful"}, status=status.HTTP_205_RESET_CONTENT)
        except TokenError:
            return Response({"Error": "Invalid refresh token"}, status=status.HTTP_400_BAD_REQUEST)
        

class Meview(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        serializer = UserSerializer(request.user)
        return Response(serializer.data, status=status.HTTP_200_OK)
    

class ForgotPasswordView(APIView):
    """
    POST /api/auth/forgot-password/
    Sends password reset email.
    Always returns 200 even if email not found (security — don't reveal if email exists).
    """
    permission_classes = [AllowAny]

    def post(self, request):
        email = request.data.get('email', '').strip().lower()

        if not email:
            return Response(
                {'error': 'Email is required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Find user — don't reveal if not found
        try:
            user = User.objects.get(email=email)
            token_obj = PasswordResetToken.create_for_user(user)

            # Build reset URL
            reset_url = (
                f"{django_settings.FRONTEND_URL}"
                f"/reset-password?token={token_obj.token}"
            )

            # Send email
            send_mail(
                subject='Reset your Stacktalk password',
                message=f"""
                            Hi {user.username},

                            You requested a password reset for your Stacktalk account.

                            Click the link below to reset your password (expires in 15 minutes):

                            {reset_url}

                            If you didn't request this, ignore this email — your password won't change.

                            — The Stacktalk Team
                                            """.strip(),
                                            html_message=f"""
                            <!DOCTYPE html>
                            <html>
                            <body style="font-family: -apple-system, sans-serif; max-width: 480px; margin: 0 auto; padding: 2rem; color: #1a1a1a;">
                                <h1 style="font-size: 1.5rem; font-weight: 700; margin-bottom: 0.5rem;">Reset your password</h1>
                                <p style="color: #555; margin-bottom: 1.5rem;">
                                    Hi <strong>{user.username}</strong>, you requested a password reset for your Stacktalk account.
                                </p>
                                <a href="{reset_url}"
                                style="display: inline-block; padding: 0.75rem 1.5rem; background: #5c6ac4;
                                        color: white; text-decoration: none; border-radius: 8px; font-weight: 600;">
                                    Reset password
                                </a>
                                <p style="color: #888; font-size: 0.85rem; margin-top: 1.5rem;">
                                    This link expires in <strong>15 minutes</strong>.
                                    If you didn't request this, you can safely ignore this email.
                                </p>
                                <hr style="border: none; border-top: 1px solid #f0f0f0; margin: 1.5rem 0;">
                                <p style="color: #aaa; font-size: 0.8rem;">— The Stacktalk Team</p>
                            </body>
                            </html>
                                            """.strip(),
                from_email=django_settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=False,
            )
        except User.DoesNotExist:
            pass  # don't reveal email doesn't exist
        except Exception as e:
            print(f"Email send error: {e}")
            return Response(
                {'error': 'Failed to send email. Please try again.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        return Response({
            'message': 'If an account exists with this email, a reset link has been sent.'
        })


class ValidateResetTokenView(APIView):
    """
    GET /api/auth/validate-reset-token/?token=abc123
    Checks if a token is valid before showing the reset form.
    """
    permission_classes = [AllowAny]

    def get(self, request):
        token = request.query_params.get('token', '')

        if not token:
            return Response(
                {'valid': False, 'error': 'Token is required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            token_obj = PasswordResetToken.objects.select_related('user').get(token=token)
            if not token_obj.is_valid():
                return Response(
                    {'valid': False, 'error': 'Token has expired or already been used'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            return Response({
                'valid'   : True,
                'username': token_obj.user.username,
            })
        except PasswordResetToken.DoesNotExist:
            return Response(
                {'valid': False, 'error': 'Invalid token'},
                status=status.HTTP_400_BAD_REQUEST
            )


class ResetPasswordView(APIView):
    """
    POST /api/auth/reset-password/
    Validates token and sets new password.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        token    = request.data.get('token', '')
        password = request.data.get('password', '')
        password2= request.data.get('password2', '')

        # Validate inputs
        if not token or not password or not password2:
            return Response(
                {'error': 'Token, password and confirm password are required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if password != password2:
            return Response(
                {'error': 'Passwords do not match'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Validate password strength
        from django.contrib.auth.password_validation import validate_password
        from django.core.exceptions import ValidationError
        try:
            validate_password(password)
        except ValidationError as e:
            return Response(
                {'error': e.messages[0]},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Find and validate token
        try:
            token_obj = PasswordResetToken.objects.select_related('user').get(token=token)
        except PasswordResetToken.DoesNotExist:
            return Response(
                {'error': 'Invalid or expired reset link'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if not token_obj.is_valid():
            return Response(
                {'error': 'This reset link has expired or already been used'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Set new password
        user = token_obj.user
        user.set_password(password)
        user.save()

        # Mark token as used — can never be reused
        token_obj.is_used = True
        token_obj.save()

        # Invalidate all refresh tokens (log out all devices)
        
        tokens = OutstandingToken.objects.filter(user=user)
        for t in tokens:
            BlacklistedToken.objects.get_or_create(token=t)

        return Response({
            'message': 'Password reset successful. You can now log in with your new password.'
        })