from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient
from rest_framework import status
from authentication.models import User


class ProfileTest(TestCase):
    """Tests for user profile endpoints"""

    def setUp(self):
        self.client = APIClient()
        self.user   = User.objects.create_user(
            email    = 'test@example.com',
            username = 'testuser',
            password = 'StrongPass123!',
        )
        login = self.client.post(reverse('login'), {
            'email': 'test@example.com', 'password': 'StrongPass123!'
        }, format='json')
        self.client.credentials(
            HTTP_AUTHORIZATION=f'Bearer {login.data["tokens"]["access"]}'
        )

    def test_get_own_profile(self):
        response = self.client.get(reverse('my-profile'))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['email'], 'test@example.com')
        self.assertIn('profile', response.data)

    def test_update_profile_bio(self):
        response = self.client.put(reverse('my-profile'), {
            'bio': 'Hello from Stacktalk'
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['profile']['bio'], 'Hello from Stacktalk')

    def test_update_profile_location(self):
        response = self.client.put(reverse('my-profile'), {
            'location': 'Hyderabad'
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['profile']['location'], 'Hyderabad')

    def test_get_public_profile(self):
        response = self.client.get(reverse('public-profile', kwargs={'username': 'testuser'}))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['username'], 'testuser')
        self.assertNotIn('email', response.data)  # email not in public profile

    def test_get_nonexistent_public_profile(self):
        response = self.client.get(reverse('public-profile', kwargs={'username': 'nobody'}))
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_profile_unauthenticated(self):
        self.client.credentials()
        response = self.client.get(reverse('my-profile'))
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)


class RoleManagementTest(TestCase):
    """Tests for admin role management"""

    def setUp(self):
        self.client = APIClient()
        self.admin  = User.objects.create_user(
            email    = 'admin@example.com',
            username = 'adminuser',
            password = 'StrongPass123!',
            role     = 'admin',
        )
        self.member = User.objects.create_user(
            email    = 'member@example.com',
            username = 'memberuser',
            password = 'StrongPass123!',
        )
        login = self.client.post(reverse('login'), {
            'email': 'admin@example.com', 'password': 'StrongPass123!'
        }, format='json')
        self.client.credentials(
            HTTP_AUTHORIZATION=f'Bearer {login.data["tokens"]["access"]}'
        )

    def test_admin_can_promote_to_moderator(self):
        url      = reverse('role-update', kwargs={'user_id': self.member.id})
        response = self.client.patch(url, {'role': 'moderator'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.member.refresh_from_db()
        self.assertEqual(self.member.role, 'moderator')

    def test_admin_can_promote_to_admin(self):
        url      = reverse('role-update', kwargs={'user_id': self.member.id})
        response = self.client.patch(url, {'role': 'admin'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_admin_cannot_change_own_role(self):
        url      = reverse('role-update', kwargs={'user_id': self.admin.id})
        response = self.client.patch(url, {'role': 'member'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_member_cannot_change_roles(self):
        login = self.client.post(reverse('login'), {
            'email': 'member@example.com', 'password': 'StrongPass123!'
        }, format='json')
        self.client.credentials(
            HTTP_AUTHORIZATION=f'Bearer {login.data["tokens"]["access"]}'
        )
        url      = reverse('role-update', kwargs={'user_id': self.admin.id})
        response = self.client.patch(url, {'role': 'member'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_can_deactivate_user(self):
        url      = reverse('user-status', kwargs={'user_id': self.member.id})
        response = self.client.patch(url, {'is_active': False}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.member.refresh_from_db()
        self.assertFalse(self.member.is_active)

    def test_admin_cannot_deactivate_self(self):
        url      = reverse('user-status', kwargs={'user_id': self.admin.id})
        response = self.client.patch(url, {'is_active': False}, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_admin_user_list(self):
        response = self.client.get(reverse('user-list'))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIsInstance(response.data, list)
        self.assertGreaterEqual(len(response.data), 2)

    def test_member_cannot_access_user_list(self):
        login = self.client.post(reverse('login'), {
            'email': 'member@example.com', 'password': 'StrongPass123!'
        }, format='json')
        self.client.credentials(
            HTTP_AUTHORIZATION=f'Bearer {login.data["tokens"]["access"]}'
        )
        response = self.client.get(reverse('user-list'))
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)