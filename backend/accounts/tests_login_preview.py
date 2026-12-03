import secrets

from django.conf import settings
from django.contrib.auth.models import User
from django.core import mail
from django.core.cache import cache
from django.test import Client, TestCase, override_settings
from django.utils.crypto import salted_hmac

from .admin_access import ADMIN_SESSION_KEY
from .models import AuthToken, PasswordResetCode, RegistrationEmailCode


@override_settings(
    OURONEX_WEB_LOGIN_MODE='preview',
    OURONEX_DESKTOP_LOGIN_ENABLED=False,
    EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
)
class LoginPreviewTests(TestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.code = secrets.token_urlsafe(24)
        self.enterContext(override_settings(OURONEX_AUTH_PREVIEW_CODE_DIGEST=self.digest(self.code)))
        self.client = Client(enforce_csrf_checks=True)
        self.password = secrets.token_urlsafe(18)
        self.user = User.objects.create_user('preview-user', email='preview@example.test', password=self.password)
        self.credentials = {'username': self.user.username, 'password': self.password, 'accept_terms': 'yes'}

    @staticmethod
    def digest(code):
        return salted_hmac('accounts.preview.code', code, algorithm='sha256').hexdigest()

    def post(self, path, payload):
        return self.client.post(path, payload, HTTP_X_CSRFTOKEN=self.client.cookies[settings.CSRF_COOKIE_NAME].value)

    def unlock(self, path='/login/', code=None):
        return self.post(path, {'action': 'unlock-preview', 'preview_code': self.code if code is None else code})

    def test_unlock_requires_csrf_and_allows_normal_login_in_the_same_session(self):
        target = '/login/?next=/profile/'
        response = self.client.get(target)
        self.assertContains(response, 'name="preview_code"')
        self.assertNotContains(response, 'data-account-login')
        self.assertIn('no-store', response['Cache-Control'])
        self.assertEqual(self.client.post(target, {'action': 'unlock-preview', 'preview_code': self.code}).status_code, 403)
        self.assertEqual(self.post(target, self.credentials).status_code, 403)
        self.assertRedirects(self.unlock(target), target, fetch_redirect_response=False)
        self.assertNotIn('_auth_user_id', self.client.session)
        self.assertContains(self.client.get(target), 'data-account-login')
        self.assertContains(self.client.get('/register/'), 'name="username"')
        self.assertContains(self.client.get('/password-reset/'), 'name="email"')
        self.assertContains(Client().get(target), 'Login preview')
        self.assertRedirects(self.post(target, self.credentials), '/profile/', fetch_redirect_response=False)
        self.assertEqual(self.client.get('/profile/').status_code, 200)
        self.assertRedirects(self.post('/logout/', {}), '/login/', fetch_redirect_response=False)
        self.assertContains(self.client.get('/login/'), 'Login preview')

    def test_unconfigured_preview_stays_closed(self):
        self.client.get('/login/')
        with override_settings(OURONEX_AUTH_PREVIEW_CODE_DIGEST=''):
            response = self.client.get('/login/')
            self.assertContains(response, 'Account login is currently unavailable.')
            self.assertNotContains(response, 'name="preview_code"')
            self.assertEqual(self.unlock().status_code, 403)
            self.assertEqual(self.post('/login/', self.credentials).status_code, 403)
        self.assertNotIn('_auth_user_id', self.client.session)

    @override_settings(OURONEX_AUTH_MAX_ATTEMPTS=1, OURONEX_AUTH_WINDOW_SECONDS=60)
    def test_unlock_uses_existing_attempt_limit(self):
        self.client.get('/login/')
        self.assertContains(self.unlock(code=secrets.token_urlsafe(24)), 'The preview code is incorrect.', status_code=403)
        response = self.unlock()
        self.assertEqual(response.status_code, 429)
        self.assertEqual(response['Retry-After'], '60')
        self.assertContains(self.client.get('/login/'), 'Login preview')

    def test_rotation_invalidates_the_preview_grant(self):
        self.client.get('/login/')
        self.assertEqual(self.unlock().status_code, 302)
        with override_settings(OURONEX_AUTH_PREVIEW_CODE_DIGEST=self.digest(secrets.token_urlsafe(24))):
            self.assertContains(self.client.get('/login/'), 'Login preview')
            self.assertEqual(self.post('/login/', self.credentials).status_code, 403)

    def test_registration_and_reset_actions_wait_for_unlock(self):
        self.client.get('/login/')
        for path in ('/register/', '/password-reset/'):
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertRedirects(response, '/login/', fetch_redirect_response=False)
                self.assertIn('no-store', response['Cache-Control'])
                for action in ('send', 'check-password', 'confirm'):
                    self.assertRedirects(
                        self.post(path, {**self.credentials, 'action': action, 'email': self.user.email}),
                        '/login/', fetch_redirect_response=False,
                    )
        self.assertEqual(mail.outbox, [])
        self.assertFalse(RegistrationEmailCode.objects.exists())
        self.assertFalse(PasswordResetCode.objects.exists())

    def test_existing_account_and_staff_sessions_work_while_locked(self):
        self.client.force_login(self.user)
        self.assertEqual(self.client.get('/profile/').status_code, 200)
        self.assertEqual(self.client.get('/profile/security/').status_code, 200)
        staff = User.objects.create_superuser('preview-staff', password=self.password)
        self.client.force_login(staff)
        session = self.client.session
        session[ADMIN_SESSION_KEY] = str(staff.pk)
        session.save()
        self.assertRedirects(self.client.get('/login/'), '/admin/')

    def test_staff_can_clear_one_token_deadline_without_exposing_the_credential(self):
        staff = User.objects.create_superuser('token-admin', password=self.password)
        self.client.force_login(staff)
        session = self.client.session
        session[ADMIN_SESSION_KEY] = str(staff.pk)
        session.save()
        with override_settings(OURONEX_AUTH_TOKEN_TTL_SECONDS=60):
            raw_token, token = AuthToken.issue(self.user)
        path = f'/admin/accounts/authtoken/{token.pk}/change/'
        response = self.client.get(path)
        self.assertContains(response, 'name="expires_at_0"')
        self.assertNotContains(response, raw_token)
        self.assertNotContains(response, token.key_hash)
        self.assertEqual(self.post(path, {'expires_at_0': '', 'expires_at_1': '', '_save': 'Save'}).status_code, 302)
        token.refresh_from_db()
        self.assertIsNone(token.expires_at)
        self.assertEqual(AuthToken.verify(raw_token).pk, token.pk)

    def test_desktop_login_toggle_and_bearer_keeps_web_session_separate(self):
        staff = User.objects.create_superuser('desktop-staff', password=self.password)
        credentials = {'username': staff.username, 'password': self.password}
        path = '/api/v1/auth/login/'
        response = self.client.post(path, credentials, content_type='application/json')
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.json()['error']['code'], 'desktop_login_disabled')
        self.assertFalse(AuthToken.objects.exists())
        self.client.get('/login/')
        self.assertEqual(self.unlock().status_code, 302)
        self.assertEqual(self.client.post(path, credentials, content_type='application/json').status_code, 403)
        desktop = Client()
        with override_settings(OURONEX_DESKTOP_LOGIN_ENABLED=True):
            response = desktop.post(path, credentials, content_type='application/json')
        self.assertEqual(response.status_code, 200)
        self.assertNotIn(settings.SESSION_COOKIE_NAME, response.cookies)
        self.assertNotIn(settings.SESSION_COOKIE_NAME, desktop.cookies)
        headers = {'HTTP_AUTHORIZATION': 'Bearer ' + response.json()['access_token']}
        self.assertEqual(desktop.get('/api/v1/auth/me/', **headers).status_code, 200)
        self.assertEqual(desktop.get('/admin/', **headers).status_code, 404)
        self.assertRedirects(desktop.get('/dashboard/', **headers), '/login/?next=/dashboard/')
        self.assertContains(desktop.get('/login/', **headers), 'Login preview')
        self.assertEqual(desktop.post('/api/v1/auth/logout/', **headers).status_code, 200)

    @override_settings(OURONEX_WEB_LOGIN_MODE='public', OURONEX_AUTH_PREVIEW_CODE_DIGEST='')
    def test_explicit_public_mode_serves_normal_forms(self):
        self.assertContains(self.client.get('/login/'), 'data-account-login')
        self.assertContains(self.client.get('/register/'), 'name="username"')
        self.assertContains(self.client.get('/password-reset/'), 'name="email"')
