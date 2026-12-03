"""Authentication and account-security regression tests.

Behaviours under test:
- session POST forms carry working CSRF tokens; logout is POST-only;
- registration/password-change run Django password validators;
- registration requires a verification code delivered to the submitted email;
- login ``next`` redirects are validated;
- failed web/API login and registration attempts are throttled via cache buckets;
  a successful login clears only its own account bucket, never aggregate failures;
- Bearer API response schemas stay backward compatible.
"""
import importlib
import json
import re
import unittest
from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth.models import User
from django.core import mail
from django.core.cache import cache
from django.db import IntegrityError
from django.test import Client, RequestFactory, TestCase, modify_settings, override_settings
from django.utils import timezone

from . import security
from .models import Profile, RegistrationEmailCode, Subscription
from .registration_email import CODE_SENT, INVALID_CODE, MAIL_UNAVAILABLE

CSRF_MIDDLEWARE = 'django.middleware.csrf.CsrfViewMiddleware'
CSRF_ONLY = modify_settings(MIDDLEWARE={'append': CSRF_MIDDLEWARE})


TOKEN_RE = re.compile(r'name="csrfmiddlewaretoken" value="([^"]+)"')


def make_user(username='alice', password='Str0ng-Pass-9x'):
    user = User.objects.create_user(username=username, email='', password=password)
    Profile.objects.create(user=user)
    return user


def csrf_client(testcase):
    """A CSRF-enforcing client created under the temporarily enabled middleware."""
    return Client(enforce_csrf_checks=True)


def token_from(response):
    match = TOKEN_RE.search(response.content.decode('utf-8'))
    return match.group(1) if match else None


@CSRF_ONLY
class SessionCsrfTests(TestCase):
    def test_anonymous_session_forms_render_a_csrf_token(self):
        client = csrf_client(self)
        for path in ('/login/', '/register/'):
            with self.subTest(path=path):
                response = client.get(path)
                self.assertEqual(response.status_code, 200)
                self.assertIsNotNone(token_from(response), 'missing CSRF token on %s' % path)

    def test_authenticated_session_forms_render_a_csrf_token(self):
        make_user()
        client = csrf_client(self)
        client.force_login(User.objects.get(username='alice'))
        for path in ('/profile/', '/profile/security/'):
            with self.subTest(path=path):
                response = client.get(path)
                self.assertEqual(response.status_code, 200)
                self.assertIsNotNone(token_from(response), 'missing CSRF token on %s' % path)

    def test_login_post_without_csrf_token_is_rejected(self):
        make_user()
        client = csrf_client(self)
        response = client.post('/login/', {'username': 'alice', 'password': 'wrong', 'accept_terms': 'yes'})
        self.assertEqual(response.status_code, 403)

    def test_login_post_with_csrf_token_authenticates(self):
        make_user()
        client = csrf_client(self)
        token = token_from(client.get('/login/'))
        self.assertIsNotNone(token)
        response = client.post(
            '/login/',
            {'username': 'alice', 'password': 'Str0ng-Pass-9x', 'accept_terms': 'yes', 'csrfmiddlewaretoken': token},
        )
        self.assertEqual(response.status_code, 302)
        self.assertEqual(response['Location'], '/dashboard/')

    def test_profile_post_without_csrf_token_is_rejected(self):
        make_user()
        client = csrf_client(self)
        client.force_login(User.objects.get(username='alice'))
        response = client.post('/profile/', {'username': 'alice'})
        self.assertEqual(response.status_code, 403)

    def test_logout_is_post_only(self):
        make_user()
        client = csrf_client(self)
        user = User.objects.get(username='alice')
        client.force_login(user)
        self.assertEqual(client.get('/logout/').status_code, 405)
        self.assertTrue(Client().get('/logout/').status_code == 405)

    def test_logout_post_requires_csrf_token(self):
        make_user()
        client = csrf_client(self)
        client.force_login(User.objects.get(username='alice'))
        response = client.post('/logout/')
        self.assertEqual(response.status_code, 403)

    def test_logout_post_with_csrf_token_ends_the_session(self):
        make_user()
        client = csrf_client(self)
        client.force_login(User.objects.get(username='alice'))
        token = token_from(client.get('/profile/'))
        self.assertIsNotNone(token)
        response = client.post('/logout/', {'csrfmiddlewaretoken': token})
        self.assertEqual(response.status_code, 302)
        self.assertEqual(response['Location'], '/login/')
        self.assertEqual(client.get('/dashboard/').status_code, 302)

    def test_sidebar_sign_out_is_a_post_form_and_no_longer_a_get_link(self):
        make_user()
        client = csrf_client(self)
        client.force_login(User.objects.get(username='alice'))
        html = client.get('/profile/').content.decode('utf-8')
        self.assertNotIn('<a href="/logout/"', html)
        self.assertIsNotNone(
            re.search(r'<form[^>]*action="/logout/"[^>]*method="post"', html)
            or re.search(r'<form[^>]*method="post"[^>]*action="/logout/"', html),
            'sidebar must submit POST to /logout/',
        )
        self.assertNotIn('name="csrfmiddlewaretoken" value=""', html)


@override_settings(EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend', DEFAULT_FROM_EMAIL='signup@example.invalid')
class RegistrationEmailTests(TestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.email = 'subscriber@example.invalid'
        self.fields = {'username': 'new-user', 'email': self.email, 'password': 'Str0ng-Pass-9x', 'password2': 'Str0ng-Pass-9x'}

    def send_code(self):
        response = self.client.post('/register/', {'action': 'send', 'email': self.email.upper()})
        self.assertContains(response, CODE_SENT)
        self.assertEqual(mail.outbox[-1].to, [self.email])
        match = re.search(r'\b[0-9]{6}\b', mail.outbox[-1].body)
        assert match is not None
        code = match.group()
        self.assertNotContains(response, f'value="{code}"')
        return code

    def test_registration_requires_each_field(self):
        for field in self.fields:
            with self.subTest(field=field):
                response = self.client.post('/register/', {**self.fields, field: ''})
                self.assertContains(response, 'Username, email, password and confirmation are required.')
        self.assertFalse(User.objects.filter(username=self.fields['username']).exists())

    def test_valid_email_code_creates_account_once_and_resend_is_rate_limited(self):
        code = self.send_code()
        self.assertEqual(self.send_code(), code)
        self.assertEqual(len(mail.outbox), 1)
        response = self.client.post('/register/', {**self.fields, 'code': code})
        self.assertRedirects(response, '/dashboard/', fetch_redirect_response=False)
        user = User.objects.get(email=self.email)
        self.assertEqual(self.client.session['_auth_user_id'], str(user.pk))
        self.assertTrue(user.check_password(self.fields['password']))
        self.assertTrue(Profile.objects.get(user=user).email_verified)
        self.assertTrue(Subscription.objects.filter(user=user, plan__name='free').exists())
        self.assertEqual(RegistrationEmailCode.objects.get(email=self.email).digest, '')

    @override_settings(EMAIL_BACKEND='django.core.mail.backends.smtp.EmailBackend', EMAIL_HOST='')
    def test_unconfigured_transport_reports_unavailable(self):
        response = self.client.post('/register/', {'action': 'send', 'email': self.email})
        self.assertContains(response, MAIL_UNAVAILABLE)
        self.assertNotIn('registration_email_timer', self.client.session)
        self.assertFalse(RegistrationEmailCode.objects.exists())

    def test_delivery_failure_clears_reservation_and_allows_retry(self):
        with patch('backend.mail.send_mail', side_effect=OSError('simulated outage')):
            with self.assertLogs('backend.mail', level='WARNING') as logs:
                response = self.client.post('/register/', {'action': 'send', 'email': self.email})
        self.assertContains(response, CODE_SENT)
        self.assertNotIn(self.email, ' '.join(logs.output))
        self.assertNotIn('simulated outage', ' '.join(logs.output))
        self.assertFalse(RegistrationEmailCode.objects.exists())
        code = self.send_code()
        self.assertRedirects(self.client.post('/register/', {**self.fields, 'code': code}), '/dashboard/', fetch_redirect_response=False)

    def test_registered_email_has_the_same_send_notice_without_sending_mail(self):
        User.objects.create_user('existing', self.email.upper(), 'AlreadyRegistered-97!')
        with patch('backend.mail.send_mail') as send:
            response = self.client.post('/register/', {'action': 'send', 'email': self.email})
        self.assertContains(response, CODE_SENT)
        self.assertIn('registration_email_timer', self.client.session)
        send.assert_not_called()

    def test_account_creation_failure_rolls_back_the_account_and_code_claim(self):
        code = self.send_code()
        challenge = RegistrationEmailCode.objects.get(email=self.email)
        with patch('accounts.views.Subscription.objects.create', side_effect=IntegrityError('simulated database failure')):
            with self.assertLogs('django.request', level='ERROR'):
                with self.assertRaises(IntegrityError):
                    self.client.post('/register/', {**self.fields, 'code': code})
        self.assertFalse(User.objects.filter(email=self.email).exists())
        self.assertFalse(Profile.objects.filter(user__email=self.email).exists())
        challenge.refresh_from_db()
        self.assertTrue(challenge.digest)
        self.assertRedirects(self.client.post('/register/', {**self.fields, 'code': code}), '/dashboard/', fetch_redirect_response=False)

    def test_missing_wrong_or_other_email_code_does_not_create_account(self):
        code = self.send_code()
        wrong_code = '000000' if code != '000000' else '000001'
        for fields in (self.fields, {**self.fields, 'code': wrong_code}, {**self.fields, 'email': 'other@example.invalid', 'code': code}):
            self.assertContains(self.client.post('/register/', fields), INVALID_CODE)
        self.assertEqual(RegistrationEmailCode.objects.get(email=self.email).attempts, 1)
        self.assertFalse(User.objects.filter(username=self.fields['username']).exists())

    def test_code_expires_after_120_seconds_and_resend_starts_a_new_timer(self):
        now = timezone.now()
        with patch('accounts.registration_email.timezone.now', return_value=now):
            with patch('accounts.registration_email.secrets.randbelow', return_value=123456):
                code = self.send_code()
            timer = self.client.session['registration_email_timer']
            self.assertEqual(timer['expires_at'], int((now + timedelta(seconds=120)).timestamp() * 1000))
            self.assertIn('expires in 120 seconds', mail.outbox[-1].body)
        with patch('accounts.registration_email.timezone.now', return_value=now + timedelta(seconds=119)):
            self.assertEqual(self.send_code(), code)
            self.assertEqual(self.client.session['registration_email_timer'], timer)
            self.assertEqual(len(mail.outbox), 1)
        with patch('accounts.registration_email.timezone.now', return_value=now + timedelta(seconds=120)):
            self.assertContains(self.client.post('/register/', {**self.fields, 'code': code}), INVALID_CODE)
            with patch('accounts.registration_email.secrets.randbelow', return_value=654321):
                new_code = self.send_code()
            self.assertEqual(len(mail.outbox), 2)
            self.assertEqual(self.client.session['registration_email_timer']['expires_at'], timer['expires_at'] + 120_000)
            self.assertContains(self.client.post('/register/', {**self.fields, 'code': code}), INVALID_CODE)
            self.assertRedirects(self.client.post('/register/', {**self.fields, 'code': new_code}), '/dashboard/', fetch_redirect_response=False)


class PasswordValidationTests(TestCase):
    def test_registration_password_check_does_not_create_account_or_code(self):
        data = {'action': 'check-password', 'username': 'orchard', 'email': 'user@example.invalid'}
        invalid = self.client.post('/register/', {**data, 'password': 'OrchardTree-219!'}).json()
        self.assertFalse(invalid['approved'])
        self.assertIn('Exclude your username', invalid['errors'][0])
        valid = self.client.post('/register/', {**data, 'password': 'LanternTree-219!'}).json()
        self.assertEqual(valid, {'errors': [], 'approved': True})
        self.assertFalse(RegistrationEmailCode.objects.exists())
        self.assertFalse(User.objects.filter(username='orchard').exists())

    def test_legacy_password_remains_valid_for_login(self):
        make_user(password='old-pass')
        response = self.client.post('/login/', {
            'username': 'alice', 'password': 'old-pass', 'accept_terms': 'yes',
        })
        self.assertRedirects(response, '/dashboard/', fetch_redirect_response=False)

    def test_registration_rejects_a_weak_password(self):
        response = self.client.post('/register/', {
            'username': 'bob',
            'email': 'bob@example.invalid',
            'password': '12345678',
            'password2': '12345678',
        })
        self.assertEqual(response.status_code, 200)
        self.assertFalse(User.objects.filter(username='bob').exists())
        self.assertContains(response, '<span role="status" data-i18n-dynamic>Use 12 to 128 characters.</span>', html=True)
        self.assertContains(response, '<span role="status" data-i18n-dynamic>This password is too common.</span>', html=True)
        self.assertContains(response, 'class="auth-error-dismiss"', count=2)

    def test_password_change_rejects_a_weak_password(self):
        make_user()
        client = Client()
        client.force_login(User.objects.get(username='alice'))
        response = client.post('/profile/security/', {
            'action': 'change_password',
            'old_password': 'Str0ng-Pass-9x',
            'new_password': '12345678',
            'new_password2': '12345678',
        })
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, '<div class="alert alert-error" data-i18n-dynamic>Use 12 to 128 characters.</div>', html=True)
        user = User.objects.get(username='alice')
        self.assertTrue(user.check_password('Str0ng-Pass-9x'))

    def test_password_change_still_accepts_a_strong_password(self):
        make_user()
        client = Client()
        client.force_login(User.objects.get(username='alice'))
        response = client.post('/profile/security/', {
            'action': 'change_password',
            'old_password': 'Str0ng-Pass-9x',
            'new_password': 'N3w-Str0ng-Pass!',
            'new_password2': 'N3w-Str0ng-Pass!',
        })
        self.assertEqual(response.status_code, 302)
        user = User.objects.get(username='alice')
        self.assertTrue(user.check_password('N3w-Str0ng-Pass!'))


class LoginRedirectTests(TestCase):
    def _login(self, query):
        User.objects.get_or_create(username='alice')[0].set_password('Str0ng-Pass-9x')
        user = User.objects.get(username='alice')
        user.set_password('Str0ng-Pass-9x')
        user.save()
        response = Client().post('/login/?next=%s' % query, {'username': 'alice', 'password': 'Str0ng-Pass-9x', 'accept_terms': 'yes'})
        return response

    def test_login_next_rejects_offsite_redirect(self):
        for target in ('https://evil.example/', '//evil.example/', 'http://evil.example/x'):
            with self.subTest(target=target):
                response = self._login(target)
                self.assertEqual(response.status_code, 302)
                self.assertEqual(response['Location'], '/dashboard/')

    def test_login_next_accepts_a_local_path(self):
        response = self._login('/profile/')
        self.assertEqual(response.status_code, 302)
        self.assertEqual(response['Location'], '/profile/')


@override_settings(
    OURONEX_AUTH_MAX_ATTEMPTS=3,
    OURONEX_AUTH_WINDOW_SECONDS=300,
    OURONEX_TRUSTED_PROXY_IPS='127.0.0.1,::1',
)
class ThrottleTests(TestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)

    def _api_login(self, password='wrong'):
        return Client().post(
            '/api/v1/auth/login/',
            data=json.dumps({'username': 'alice', 'password': password}),
            content_type='application/json',
        )

    def _web_login(self, password='wrong'):
        return Client().post('/login/', {'username': 'alice', 'password': password, 'accept_terms': 'yes'})

    def test_security_module_hashes_the_throttle_key(self):
        security = importlib.import_module('accounts.security')
        key = security.throttle_key('web-login', '203.0.113.7')
        self.assertEqual(key, security.throttle_key('web-login', '203.0.113.7'))
        self.assertNotIn('203.0.113.7', key)
        self.assertNotEqual(key, security.throttle_key('api-login', '203.0.113.7'))

    def test_web_login_returns_429_with_retry_after(self):
        make_user()
        for _ in range(3):
            self.assertEqual(self._web_login().status_code, 200)
        response = self._web_login()
        self.assertEqual(response.status_code, 429)
        self.assertTrue(int(response['Retry-After']) > 0)

    def _request(self):
        return RequestFactory().post('/login/', {'username': 'alice'})

    def test_successful_web_login_clears_only_its_account_bucket(self):
        make_user()
        self._web_login()
        self._web_login()
        ok = self._web_login('Str0ng-Pass-9x')
        self.assertEqual(ok.status_code, 302)
        request = self._request()
        self.assertEqual(security.attempt_count(security.WEB_LOGIN_SCOPE, request), 2)
        self.assertEqual(
            security.account_attempt_count(security.WEB_LOGIN_SCOPE, request, 'alice'), 0
        )
        self.assertEqual(self._web_login().status_code, 200)
        self.assertEqual(self._web_login().status_code, 429)

    def test_web_success_of_another_account_does_not_unlock_a_victim(self):
        make_user()
        make_user('bob', 'Other-Pass-9x')
        self.assertEqual(self._web_login().status_code, 200)
        self.assertEqual(self._web_login().status_code, 200)
        own = Client().post('/login/', {'username': 'bob', 'password': 'Other-Pass-9x', 'accept_terms': 'yes'})
        self.assertEqual(own.status_code, 302)
        self.assertEqual(self._web_login().status_code, 200)
        self.assertEqual(self._web_login().status_code, 429)

    def test_either_bucket_can_block_a_web_login(self):
        make_user()
        request = self._request()
        cache.set(
            security.account_key(security.WEB_LOGIN_SCOPE, request, 'alice'),
            security.max_attempts(),
            security.window_seconds(),
        )
        self.assertEqual(security.attempt_count(security.WEB_LOGIN_SCOPE, request), 0)
        response = self._web_login()
        self.assertEqual(response.status_code, 429)
        self.assertTrue(int(response['Retry-After']) > 0)

    def test_account_bucket_normalizes_the_username(self):
        request = self._request()
        self.assertEqual(
            security.account_key(security.API_LOGIN_SCOPE, request, '  Alice '),
            security.account_key(security.API_LOGIN_SCOPE, request, 'alice'),
        )
        self.assertNotIn('alice', security.account_key(security.API_LOGIN_SCOPE, request, 'alice'))

    def test_success_keeps_other_usernames_account_failures(self):
        make_user()
        for _ in range(2):
            self.assertEqual(
                Client().post('/login/', {'username': 'carol', 'password': 'wrong', 'accept_terms': 'yes'}).status_code,
                200,
            )
        self.assertEqual(self._web_login('Str0ng-Pass-9x').status_code, 302)
        request = self._request()
        self.assertEqual(
            security.account_attempt_count(security.WEB_LOGIN_SCOPE, request, 'carol'), 2
        )
        self.assertEqual(
            security.account_attempt_count(security.WEB_LOGIN_SCOPE, request, 'alice'), 0
        )
        self.assertEqual(security.attempt_count(security.WEB_LOGIN_SCOPE, request), 2)

    def test_api_login_returns_429_with_retry_after(self):
        make_user()
        for _ in range(3):
            self.assertEqual(self._api_login().status_code, 401)
        response = self._api_login()
        self.assertEqual(response.status_code, 429)
        self.assertTrue(int(response['Retry-After']) > 0)
        payload = response.json()
        self.assertEqual(payload['error']['code'], 'too_many_requests')
        self.assertNotIn('alice', payload['error']['message'])

    def test_successful_api_login_clears_only_its_account_bucket(self):
        make_user()
        self._api_login()
        self._api_login()
        ok = self._api_login('Str0ng-Pass-9x')
        self.assertEqual(ok.status_code, 200)
        request = self._request()
        self.assertEqual(security.attempt_count(security.API_LOGIN_SCOPE, request), 2)
        self.assertEqual(
            security.account_attempt_count(security.API_LOGIN_SCOPE, request, 'alice'), 0
        )
        self.assertEqual(self._api_login().status_code, 401)
        self.assertEqual(self._api_login().status_code, 429)

    def test_api_success_of_another_account_does_not_unlock_a_victim(self):
        make_user()
        make_user('bob', 'Other-Pass-9x')
        self.assertEqual(self._api_login().status_code, 401)
        self.assertEqual(self._api_login().status_code, 401)
        own = Client().post(
            '/api/v1/auth/login/',
            data=json.dumps({'username': 'bob', 'password': 'Other-Pass-9x'}),
            content_type='application/json',
        )
        self.assertEqual(own.status_code, 200)
        self.assertEqual(self._api_login().status_code, 401)
        self.assertEqual(self._api_login().status_code, 429)

    def test_throttled_api_response_keeps_the_contract_schema(self):
        make_user()
        for _ in range(3):
            self._api_login()
        response = self._api_login()
        self.assertEqual(response.status_code, 429)
        self.assertEqual(set(response.json()), {'error'})
        self.assertEqual(set(response.json()['error']), {'code', 'message'})
        self.assertEqual(response.json()['error']['code'], 'too_many_requests')
        self.assertTrue(int(response['Retry-After']) > 0)
        self.assertNotIn('retry_after', response.json()['error'])

    def test_registration_returns_429_with_retry_after(self):
        with override_settings(OURONEX_AUTH_MAX_ATTEMPTS=2):
            for _ in range(2):
                response = Client().post('/register/', {
                    'username': 'bob',
                    'password': 'Str0ng-Pass-9x',
                    'password2': 'Str0ng-Pass-9x',
                    'email': 'bob@example.invalid', 'code': '000000',
                })
                self.assertEqual(response.status_code, 200)
            response = Client().post('/register/', {
                'username': 'bob',
                'password': 'Str0ng-Pass-9x',
                'password2': 'Str0ng-Pass-9x',
                'email': 'bob@example.invalid', 'code': '000000',
            })
        self.assertEqual(response.status_code, 429)
        self.assertTrue(int(response['Retry-After']) > 0)

    def test_trusted_proxy_rule_uses_forwarded_for_only_from_trusted_peers(self):
        security = importlib.import_module('accounts.security')

        class FakeRequest:
            META = {'REMOTE_ADDR': '127.0.0.1', 'HTTP_X_FORWARDED_FOR': '198.51.100.9, 10.0.0.1'}

        class UntrustedRequest:
            META = {'REMOTE_ADDR': '203.0.113.50', 'HTTP_X_FORWARDED_FOR': '198.51.100.9'}

        self.assertEqual(security.client_ip(FakeRequest()), '198.51.100.9')
        self.assertEqual(security.client_ip(UntrustedRequest()), '203.0.113.50')


class BearerSchemaCompatibilityTests(TestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)

    def test_login_success_schema_is_unchanged(self):
        make_user()
        response = Client().post(
            '/api/v1/auth/login/',
            data=json.dumps({'username': 'alice', 'password': 'Str0ng-Pass-9x'}),
            content_type='application/json',
        )
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(
            set(payload),
            {'access_token', 'token_type', 'expires_in', 'user'},
        )
        self.assertEqual(payload['token_type'], 'Bearer')
        self.assertEqual(
            set(payload['user']),
            {'uid', 'username', 'email', 'phone', 'plan', 'avatar'},
        )

    def test_invalid_credentials_message_stays_generic(self):
        make_user()
        response = Client().post(
            '/api/v1/auth/login/',
            data=json.dumps({'username': 'alice', 'password': 'wrong'}),
            content_type='application/json',
        )
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.json()['error']['code'], 'invalid_credentials')
        self.assertEqual(response.json()['error']['message'], 'Invalid username or password.')


if __name__ == '__main__':
    unittest.main()