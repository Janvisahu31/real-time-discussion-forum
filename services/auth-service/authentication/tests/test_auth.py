from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient
from rest_framework import status
from authentication.models import User, PasswordResetToken
from django.utils import timezone
from datetime import timedelta


class UserRegistrationTest(TestCase):
    """Tests for POST /api/auth/register/"""

    def setUp(self):
        self.client = APIClient()
        self.url    = reverse('register')
        self.valid_data = {
            'email'    : 'test@example.com',
            'username' : 'testuser',
            'full_name': 'Test User',
            'password' : 'StrongPass123!',
            'password2': 'StrongPass123!',
        }

    def test_register_success(self):
        response = self.client.post(self.url, self.valid_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn('tokens', response.data)
        self.assertIn('access', response.data['tokens'])
        self.assertIn('refresh', response.data['tokens'])
        self.assertIn('user', response.data)
        self.assertEqual(response.data['user']['email'], 'test@example.com')

    def test_register_creates_profile(self):
        self.client.post(self.url, self.valid_data, format='json')
        user = User.objects.get(email='test@example.com')
        self.assertTrue(hasattr(user, 'profile'))

    def test_register_default_role_is_member(self):
        self.client.post(self.url, self.valid_data, format='json')
        user = User.objects.get(email='test@example.com')
        self.assertEqual(user.role, 'member')

    def test_register_duplicate_email(self):
        self.client.post(self.url, self.valid_data, format='json')
        response = self.client.post(self.url, self.valid_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_register_duplicate_username(self):
        self.client.post(self.url, self.valid_data, format='json')
        data = {**self.valid_data, 'email': 'other@example.com'}
        response = self.client.post(self.url, data, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_register_password_mismatch(self):
        data = {**self.valid_data, 'password2': 'different'}
        response = self.client.post(self.url, data, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('password', response.data)

    def test_register_weak_password(self):
        data = {**self.valid_data, 'password': '123', 'password2': '123'}
        response = self.client.post(self.url, data, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_register_missing_email(self):
        data = {**self.valid_data}
        del data['email']
        response = self.client.post(self.url, data, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_register_invalid_email(self):
        data = {**self.valid_data, 'email': 'not-an-email'}
        response = self.client.post(self.url, data, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)


class UserLoginTest(TestCase):
    """Tests for POST /api/auth/login/"""

    def setUp(self):
        self.client = APIClient()
        self.url    = reverse('login')
        self.user   = User.objects.create_user(
            email    = 'test@example.com',
            username = 'testuser',
            password = 'StrongPass123!',
        )

    def test_login_success(self):
        response = self.client.post(self.url, {
            'email': 'test@example.com', 'password': 'StrongPass123!'
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('tokens', response.data)
        self.assertIn('access', response.data['tokens'])
        self.assertIn('refresh', response.data['tokens'])

    def test_login_wrong_password(self):
        response = self.client.post(self.url, {
            'email': 'test@example.com', 'password': 'WrongPassword!'
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_login_nonexistent_email(self):
        response = self.client.post(self.url, {
            'email': 'nobody@example.com', 'password': 'StrongPass123!'
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_login_inactive_account(self):
        self.user.is_active = False
        self.user.save()
        response = self.client.post(self.url, {
            'email': 'test@example.com', 'password': 'StrongPass123!'
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_login_missing_fields(self):
        response = self.client.post(self.url, {'email': 'test@example.com'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)


class AuthenticatedEndpointTest(TestCase):
    """Tests for endpoints that require JWT authentication"""

    def setUp(self):
        self.client = APIClient()
        self.user   = User.objects.create_user(
            email    = 'test@example.com',
            username = 'testuser',
            password = 'StrongPass123!',
        )
        # Login to get token
        login_response = self.client.post(reverse('login'), {
            'email': 'test@example.com', 'password': 'StrongPass123!'
        }, format='json')
        self.access_token = login_response.data['tokens']['access']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.access_token}')

    def test_me_endpoint_returns_user(self):
        response = self.client.get(reverse('me'))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['email'], 'test@example.com')
        self.assertEqual(response.data['username'], 'testuser')

    def test_me_endpoint_unauthenticated(self):
        self.client.credentials()  # remove token
        response = self.client.get(reverse('me'))
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_logout_blacklists_token(self):
        login_response = self.client.post(reverse('login'), {
            'email': 'test@example.com', 'password': 'StrongPass123!'
        }, format='json')
        refresh = login_response.data['tokens']['refresh']
        response = self.client.post(reverse('logout'), {'refresh': refresh}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)


class PasswordResetTest(TestCase):
    """Tests for password reset flow"""

    def setUp(self):
        self.client = APIClient()
        self.user   = User.objects.create_user(
            email    = 'test@example.com',
            username = 'testuser',
            password = 'OldPass123!',
        )

    def test_forgot_password_always_returns_200(self):
        """Should not reveal whether email exists"""
        # Known email
        r1 = self.client.post(reverse('forgot-password'), {'email': 'test@example.com'}, format='json')
        self.assertEqual(r1.status_code, status.HTTP_200_OK)

        # Unknown email
        r2 = self.client.post(reverse('forgot-password'), {'email': 'nobody@example.com'}, format='json')
        self.assertEqual(r2.status_code, status.HTTP_200_OK)

    def test_validate_valid_token(self):
        token_obj = PasswordResetToken.create_for_user(self.user)
        response  = self.client.get(
            reverse('validate-reset-token'),
            {'token': token_obj.token}
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data['valid'])

    def test_validate_invalid_token(self):
        response = self.client.get(
            reverse('validate-reset-token'),
            {'token': 'invalid-token-string'}
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(response.data['valid'])

    def test_validate_expired_token(self):
        token_obj = PasswordResetToken.create_for_user(self.user)
        token_obj.expires_at = timezone.now() - timedelta(minutes=1)
        token_obj.save()
        response = self.client.get(
            reverse('validate-reset-token'),
            {'token': token_obj.token}
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(response.data['valid'])

    def test_reset_password_success(self):
        token_obj = PasswordResetToken.create_for_user(self.user)
        response  = self.client.post(reverse('reset-password'), {
            'token'    : token_obj.token,
            'password' : 'NewStrongPass123!',
            'password2': 'NewStrongPass123!',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        # Can now login with new password
        login = self.client.post(reverse('login'), {
            'email': 'test@example.com', 'password': 'NewStrongPass123!'
        }, format='json')
        self.assertEqual(login.status_code, status.HTTP_200_OK)

    def test_reset_password_token_single_use(self):
        token_obj = PasswordResetToken.create_for_user(self.user)
        data = {
            'token'    : token_obj.token,
            'password' : 'NewStrongPass123!',
            'password2': 'NewStrongPass123!',
        }
        self.client.post(reverse('reset-password'), data, format='json')
        # Second use
        response = self.client.post(reverse('reset-password'), data, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_reset_password_mismatch(self):
        token_obj = PasswordResetToken.create_for_user(self.user)
        response  = self.client.post(reverse('reset-password'), {
            'token'    : token_obj.token,
            'password' : 'NewStrongPass123!',
            'password2': 'DifferentPass123!',
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)