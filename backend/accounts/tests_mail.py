import io
import smtplib
from unittest.mock import Mock, patch
from urllib.parse import parse_qs

from django.core.mail import send_mail
from django.test import SimpleTestCase, override_settings


@override_settings(
    EMAIL_BACKEND='backend.mail.MicrosoftOAuthEmailBackend',
    EMAIL_HOST='smtp.office365.com', EMAIL_PORT=587,
    EMAIL_HOST_USER='mailbox@example.invalid',
    EMAIL_HOST_PASSWORD='unused-test-password', EMAIL_USE_TLS=True, EMAIL_USE_SSL=False,
    OURONEX_SMTP_TENANT_ID='381fc829-b2f8-41d2-97a6-25ce8717bbc2',
    OURONEX_SMTP_CLIENT_ID='9eb70a1a-8bde-4dcb-834f-eb84a16845d6',
    OURONEX_SMTP_CLIENT_SECRET='test-oauth-secret',
)
class MicrosoftOAuthMailTests(SimpleTestCase):
    def setUp(self):
        self.smtp = Mock()
        self.smtp.sendmail.return_value = {}
        self.smtp_patcher = patch('smtplib.SMTP', return_value=self.smtp)
        self.connect = self.smtp_patcher.start()
        self.addCleanup(self.smtp_patcher.stop)
        self.token_patcher = patch('backend.mail.urlopen', return_value=io.BytesIO(b'{"access_token":"test-token"}'))
        self.token = self.token_patcher.start()
        self.addCleanup(self.token_patcher.stop)

    def deliver(self, **kwargs):
        return send_mail('Code', 'Test message', 'alias@example.invalid', ['recipient@example.invalid'], **kwargs)

    def test_authentication_is_after_starttls_and_preserves_alias_sender(self):
        self.assertEqual(self.deliver(), 1)
        self.assertEqual(self.connect.call_args.args, ('smtp.office365.com', 587))
        self.assertEqual([call[0] for call in self.smtp.method_calls], ['starttls', 'auth', 'sendmail', 'quit'])
        auth_method, challenge_handler = self.smtp.auth.call_args.args
        self.assertEqual(auth_method, 'XOAUTH2')
        self.assertEqual(challenge_handler(), 'user=mailbox@example.invalid\x01auth=Bearer test-token\x01\x01')
        self.assertEqual(challenge_handler(b'challenge'), '')
        sender, recipients, message = self.smtp.sendmail.call_args.args
        self.assertEqual(sender, 'alias@example.invalid')
        self.assertEqual(recipients, ['recipient@example.invalid'])
        self.assertIn(b'From: alias@example.invalid', message)
        self.assertEqual(self.token.call_args.args[0], 'https://login.microsoftonline.com/381fc829-b2f8-41d2-97a6-25ce8717bbc2/oauth2/v2.0/token')
        form = parse_qs(self.token.call_args.kwargs['data'].decode('ascii'))
        self.assertEqual(form['grant_type'], ['client_credentials'])
        self.assertEqual(form['scope'], ['https://outlook.office365.com/.default'])

    def test_rejected_smtp_auth_closes_connection_without_sending(self):
        self.smtp.auth.side_effect = smtplib.SMTPAuthenticationError(535, b'Authentication rejected')
        self.assertEqual(self.deliver(fail_silently=True), 0)
        self.smtp.sendmail.assert_not_called()
        self.smtp.quit.assert_called_once()

    def test_failed_token_request_does_not_connect_to_smtp(self):
        self.token.side_effect = OSError('upstream unavailable')
        with self.assertRaisesMessage(OSError, 'did not issue an SMTP OAuth access token'):
            self.deliver()
        self.connect.assert_not_called()

    @override_settings(EMAIL_USE_TLS=False)
    def test_login_refuses_to_send_an_oauth_token_without_tls(self):
        with self.assertRaisesMessage(OSError, 'requires smtp.office365.com:587 with STARTTLS'):
            self.deliver()
        self.token.assert_not_called()
        self.connect.assert_not_called()
