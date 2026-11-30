from django.contrib.auth.models import User
from django.core.cache import cache
from django.test import Client, TestCase
from django.urls import reverse


class AdminAccessTests(TestCase):
    password = 'ExampleTest-219!'

    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.staff = User.objects.create_user('admin-preview', password=self.password, is_staff=True)
        self.member = User.objects.create_user('member-preview', password=self.password)

    def sign_in(self, user, **extra):
        return self.client.post(reverse('login'), {
            'username': user.username, 'password': self.password, 'accept_terms': 'yes', **extra,
        })

    def test_admin_urls_have_no_public_login(self):
        client = Client(enforce_csrf_checks=True)
        for path in ('/admin', '/admin/', '/admin/login/', '/admin/auth/user/'):
            with self.subTest(path=path):
                response = client.get(path)
                self.assertEqual(response.status_code, 404)
                self.assertIn('no-store', response['Cache-Control'])
        self.assertEqual(client.post('/admin/login/').status_code, 404)

    def test_staff_must_authenticate_at_website_login(self):
        self.client.force_login(self.staff)
        self.assertEqual(self.client.get(reverse('admin:index')).status_code, 404)
        self.assertContains(self.client.get(reverse('login')), 'Account login')
        self.assertRedirects(self.sign_in(self.staff, next='/profile/'), reverse('admin:index'))
        self.assertRedirects(self.client.get(reverse('login')), reverse('admin:index'))
        self.assertEqual(self.client.get(reverse('admin:login')).status_code, 404)
        self.assertEqual(self.client.get(reverse('admin:auth_user_changelist')).status_code, 403)
        self.client.post(reverse('logout'))
        self.assertEqual(self.client.get(reverse('admin:index')).status_code, 404)

    def test_member_login_keeps_dashboard_and_does_not_grant_admin_access(self):
        self.assertRedirects(self.sign_in(self.member), '/dashboard/', fetch_redirect_response=False)
        self.assertEqual(self.client.get(reverse('admin:index')).status_code, 404)

        User.objects.filter(pk=self.member.pk).update(is_staff=True)
        self.assertEqual(self.client.get(reverse('admin:index')).status_code, 404)

    def test_staff_permission_is_rechecked_after_login(self):
        self.assertRedirects(self.sign_in(self.staff), reverse('admin:index'))
        User.objects.filter(pk=self.staff.pk).update(is_staff=False)
        self.assertEqual(self.client.get(reverse('admin:index')).status_code, 404)
