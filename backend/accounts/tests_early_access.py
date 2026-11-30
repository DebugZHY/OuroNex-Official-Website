from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from urllib.parse import urlencode

from django.conf import settings
from django.contrib.auth.models import Permission, User
from django.core import mail
from django.test import Client, TestCase, override_settings
from django.urls import reverse

from .early_access import notify_contact
from .models import EarlyAccessRequest


class EarlyAccessTests(TestCase):
    url = '/api/v1/early-access/'

    def setUp(self):
        self.client = Client(enforce_csrf_checks=True)

    def page_token(self):
        response = self.client.get('/early-access.html', secure=True)
        self.assertContains(response, b'id="early-access-form"')
        self.assertIn(settings.CSRF_COOKIE_NAME, response.cookies)
        return response.cookies[settings.CSRF_COOKIE_NAME].value

    def post_form(self, fields, origin='https://testserver', **headers):
        return self.client.post(
            self.url, urlencode(fields), secure=True,
            content_type='application/x-www-form-urlencoded;charset=UTF-8',
            HTTP_ORIGIN=origin, **headers,
        )

    def test_anonymous_form_submission_persists_all_fields(self):
        fields = {
            'name': '李明', 'email': 'pilot+intake@example.org',
            'organisation': 'Design & Review', 'phone': '+852 5555 0100',
            'role': 'Structural engineer', 'team': '1–10 people', 'notes': 'Review A&B\n第二行',
        }
        with self.captureOnCommitCallbacks(execute=True):
            response = self.post_form(fields, HTTP_X_CSRFTOKEN=self.page_token())
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {'ok': True})
        self.assertEqual(EarlyAccessRequest.objects.values(*fields).get(), fields)
        entry = EarlyAccessRequest.objects.get()
        self.assertEqual(entry.mail_status, entry.MailStatus.ACCEPTED)
        message, = mail.outbox
        self.assertEqual((message.from_email, message.to, message.reply_to),
                         ('contact@ouronex.ai', ['contact@ouronex.ai'], [entry.email]))
        for value in fields.values():
            self.assertIn(value, message.body)
        self.assertFalse(notify_contact(entry.pk))
        self.assertEqual(len(mail.outbox), 1)

    def test_mail_failure_preserves_application_for_retry(self):
        with patch('accounts.early_access.EmailMessage.send', side_effect=OSError), \
                self.captureOnCommitCallbacks(execute=True):
            response = self.post_form({'name': 'Jo', 'email': 'jo@example.org'},
                                      HTTP_X_CSRFTOKEN=self.page_token())
        self.assertEqual(response.json(), {'ok': True})
        entry = EarlyAccessRequest.objects.get()
        self.assertEqual(entry.mail_status, entry.MailStatus.FAILED)
        self.assertTrue(notify_contact(entry.pk))
        entry.refresh_from_db()
        self.assertEqual(entry.mail_status, entry.MailStatus.ACCEPTED)
        self.assertEqual(EarlyAccessRequest.objects.count(), 1)

    def test_only_name_and_email_are_required(self):
        response = self.post_form({'name': '  Jo  ', 'email': ' jo@example.org '},
                                  HTTP_X_CSRFTOKEN=self.page_token())
        self.assertEqual(response.status_code, 200)
        row = EarlyAccessRequest.objects.get()
        self.assertEqual((row.name, row.email, row.organisation), ('Jo', 'jo@example.org', ''))
        self.assertIsNotNone(row.created_at)

    def test_validation_returns_field_errors_without_saving(self):
        token = self.page_token()
        for fields, expected in [
            ({}, {'name', 'email'}),
            ({'name': ' ', 'email': 'invalid'}, {'name', 'email'}),
            ({'name': 'Jo', 'email': 'jo@example.org', 'notes': 'x' * 5001}, {'notes'}),
        ]:
            with self.subTest(expected=expected):
                response = self.post_form(fields, HTTP_X_CSRFTOKEN=token)
                self.assertEqual(response.status_code, 400)
                errors = response.json()['errors']
                self.assertEqual(set(errors), expected)
                for messages in errors.values():
                    self.assertIsInstance(messages[0], str)
        self.assertFalse(EarlyAccessRequest.objects.exists())

    def test_csrf_rejects_missing_header_and_foreign_origin(self):
        fields = {'name': 'Jo', 'email': 'jo@example.org'}
        token = self.page_token()
        self.assertEqual(self.post_form(fields).status_code, 403)
        response = self.post_form(fields, origin='https://elsewhere.example', HTTP_X_CSRFTOKEN=token)
        self.assertEqual(response.status_code, 403)
        self.assertFalse(EarlyAccessRequest.objects.exists())

    def test_endpoint_is_post_only(self):
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 405)
        self.assertEqual(response['Allow'], 'POST')

    def test_release_page_uses_public_package_and_app_allowlist(self):
        with TemporaryDirectory() as release:
            app = Path(release, 'app')
            public = Path(release, 'public')
            app.mkdir()
            public.mkdir()
            (public / 'early-access.html').write_text('packaged form', encoding='utf-8')
            manifest = app / 'package-manifest.json'
            manifest.write_text('{"files": []}', encoding='utf-8')
            with override_settings(BASE_DIR=app / 'backend', STATIC_SITE_ROOT=public):
                self.assertEqual(self.client.get('/early-access.html').status_code, 404)
                manifest.write_text('{"files": [{"path": "early-access.html"}]}', encoding='utf-8')
                response = self.client.get('/early-access.html')
                self.assertContains(response, 'packaged form')
                self.assertIn(settings.CSRF_COOKIE_NAME, response.cookies)


class EarlyAccessAdminTests(TestCase):
    def test_staff_with_view_permission_can_search_and_read_submissions(self):
        row = EarlyAccessRequest.objects.create(name='Pilot One', email='one@example.org', notes='Review drawings')
        EarlyAccessRequest.objects.create(name='Pilot Two', email='two@example.org')
        listing = reverse('admin:accounts_earlyaccessrequest_changelist')
        detail = reverse('admin:accounts_earlyaccessrequest_change', args=[row.pk])
        self.assertEqual(self.client.get(detail).status_code, 404)
        staff = User.objects.create_user('intake-reviewer', password='ExampleTest-219!', is_staff=True)
        self.client.post(reverse('login'), {
            'username': staff.username, 'password': 'ExampleTest-219!', 'accept_terms': 'yes',
        })
        self.assertEqual(self.client.get(detail).status_code, 403)
        staff.user_permissions.add(Permission.objects.get(codename='view_earlyaccessrequest'))
        response = self.client.get(listing, {'q': 'one@example.org'})
        self.assertContains(response, 'Pilot One')
        self.assertNotContains(response, 'Pilot Two')
        self.assertContains(self.client.get(detail), 'Review drawings')
