import re
from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth.models import User
from django.core import mail
from django.core.cache import cache
from django.test import Client, TestCase, override_settings
from django.urls import reverse
from django.utils import timezone

from .models import AuthToken, PasswordResetCode
from .password_reset import FEEDBACK


@override_settings(
    EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
    DEFAULT_FROM_EMAIL='recovery@example.invalid',
)
class PasswordResetTests(TestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.url = reverse('password-reset')
        self.user = User.objects.create_user('bridge-user', 'recover@example.invalid', 'OriginalTest-97!')
        self.new_password = 'UpdatedTest-4$Mosaic'

    def send(self, email=None):
        return self.client.post(self.url, {'email': email or self.user.email, 'action': 'send'})

    def sent_code(self):
        self.assertContains(self.send(self.user.email.upper()), FEEDBACK['sent'])
        self.assertEqual(mail.outbox[-1].to, [self.user.email])
        return re.search(r'\b[0-9]{6}\b', mail.outbox[-1].body).group()

    def confirm(self, code, password=None, confirmation=None, **extra):
        password = self.new_password if password is None else password
        return self.client.post(self.url, {
            'email': self.user.email, 'code': code, 'password': password,
            'confirmation': password if confirmation is None else confirmation,
        }, **extra)

    def test_reset_changes_credentials_consumes_code_and_revokes_access(self):
        old_session = Client()
        old_session.force_login(self.user)
        _, token = AuthToken.issue(self.user)
        code = self.sent_code()
        self.assertRegex(PasswordResetCode.objects.get(user=self.user).digest, r'^[a-f0-9]{64}$')
        response = self.confirm(code, follow=True)
        self.assertRedirects(response, reverse('login'))
        self.assertContains(response, 'Password reset. You can now log in.')
        credentials = {'username': self.user.email.upper(), 'accept_terms': 'yes'}
        self.assertContains(
            self.client.post(reverse('login'), {**credentials, 'password': 'OriginalTest-97!'}),
            'The password is incorrect.',
        )
        self.assertNotIn('_auth_user_id', self.client.session)
        self.assertRedirects(
            self.client.post(reverse('login'), {**credentials, 'password': self.new_password}),
            reverse('dashboard'), fetch_redirect_response=False,
        )
        self.assertEqual(self.client.session['_auth_user_id'], str(self.user.pk))
        self.assertContains(self.confirm(code), FEEDBACK['invalid_code'])
        self.assertFalse(old_session.get(reverse('dashboard')).wsgi_request.user.is_authenticated)
        token.refresh_from_db()
        self.assertIsNotNone(token.revoked_at)

    def test_resend_cooldown_and_neutral_response_for_unknown_or_duplicate_email(self):
        self.sent_code()
        self.assertContains(self.send(), FEEDBACK['sent'])
        self.assertContains(self.send('unknown@example.invalid'), FEEDBACK['sent'])
        User.objects.create_user('duplicate', self.user.email.upper(), 'AnotherTest-47!')
        self.assertContains(self.send(), FEEDBACK['sent'])
        self.assertEqual(len(mail.outbox), 1)

    def test_failed_first_delivery_allows_immediate_retry(self):
        with patch('backend.mail.send_mail', return_value=0):
            with self.assertLogs('backend.mail', level='WARNING'):
                self.assertContains(self.send(), FEEDBACK['sent'])
        self.assertFalse(PasswordResetCode.objects.filter(user=self.user).exists())
        self.assertRedirects(self.confirm(self.sent_code()), reverse('login'))

    def test_failed_resend_preserves_the_previous_code_and_attempt_count(self):
        issued_at = timezone.now() - timedelta(seconds=61)
        with patch('accounts.password_reset.timezone.now', return_value=issued_at):
            code = self.sent_code()
        wrong = '000000' if code != '000000' else '000001'
        self.assertContains(self.confirm(wrong), FEEDBACK['invalid_code'])
        previous = PasswordResetCode.objects.get(user=self.user)
        with patch('backend.mail.send_mail', side_effect=OSError('simulated outage')):
            with self.assertLogs('backend.mail', level='WARNING'):
                self.assertContains(self.send(), FEEDBACK['sent'])
        current = PasswordResetCode.objects.get(user=self.user)
        self.assertEqual(
            (current.digest, current.issued_at, current.attempts),
            (previous.digest, previous.issued_at, previous.attempts),
        )
        self.assertRedirects(self.confirm(code), reverse('login'))

    def test_bad_attempts_lock_code_across_client_addresses(self):
        code = self.sent_code()
        wrong = '000000' if code != '000000' else '000001'
        for attempt in range(5):
            self.assertContains(self.confirm(wrong, REMOTE_ADDR=f'192.0.2.{attempt + 1}'), FEEDBACK['invalid_code'])
        self.assertContains(self.confirm(code), FEEDBACK['invalid_code'])

    def test_expired_or_superseded_codes_are_rejected(self):
        code = self.sent_code()
        PasswordResetCode.objects.filter(user=self.user).update(issued_at=timezone.now() - timedelta(minutes=11))
        self.assertContains(self.confirm(code), FEEDBACK['invalid_code'])
        code = self.sent_code()
        self.user.set_password('AnotherTest-Change39!')
        self.user.save(update_fields=['password'])
        self.assertContains(self.confirm(code), FEEDBACK['invalid_code'])

    def test_mismatched_and_weak_passwords_allow_correction_with_same_code(self):
        code = self.sent_code()
        self.assertContains(self.confirm(code, confirmation='wrong'), FEEDBACK['mismatch'])
        response = self.confirm(code, password='password')
        self.assertContains(response, '<li data-i18n-dynamic>Use 12 to 128 characters.</li>', html=True)
        self.assertContains(response, 'class="auth-error-dismiss"', count=1)
        self.assertRedirects(self.confirm(code), reverse('login'))

    def test_password_check_requires_verified_code_and_does_not_consume_it(self):
        code = self.sent_code()
        body = {'action': 'check-password', 'email': self.user.email, 'password': self.new_password}
        self.assertEqual(self.client.post(self.url, body).json(), {'errors': [], 'approved': False})
        bad_code = '000000' if code != '000000' else '000001'
        result = self.client.post(self.url, {**body, 'code': bad_code}).json()
        self.assertEqual(result, {'errors': [FEEDBACK['invalid_code']], 'approved': False})
        result = self.client.post(self.url, {**body, 'code': code, 'password': 'Bridge-User-97!'}).json()
        self.assertFalse(result['approved'])
        self.assertIn('Exclude your username', result['errors'][0])
        self.assertEqual(self.client.post(self.url, {**body, 'code': code}).json(), {'errors': [], 'approved': True})
        self.assertEqual(PasswordResetCode.objects.get(user=self.user).attempts, 1)
        self.assertRedirects(self.confirm(code), reverse('login'))

    @override_settings(EMAIL_BACKEND='django.core.mail.backends.smtp.EmailBackend', EMAIL_HOST='')
    def test_unconfigured_mail_reports_service_unavailable(self):
        self.assertContains(self.send(), FEEDBACK['unavailable'])
        self.assertFalse(PasswordResetCode.objects.exists())

    def test_reset_rejects_posts_without_csrf(self):
        csrf_client = Client(enforce_csrf_checks=True)
        self.assertEqual(csrf_client.post(self.url, {'action': 'send', 'email': self.user.email}).status_code, 403)
