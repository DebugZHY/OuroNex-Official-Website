"""Microsoft Exchange Online SMTP authentication for unattended mail delivery."""

import json
from urllib.parse import urlencode
from urllib.request import urlopen

from django.conf import settings
from django.core.mail.backends.smtp import EmailBackend
from django.views.decorators.debug import sensitive_variables


@sensitive_variables()
def exchange_access_token(timeout):
    endpoint = (
        f'https://login.microsoftonline.com/{settings.OURONEX_SMTP_TENANT_ID}'
        '/oauth2/v2.0/token'
    )
    body = urlencode({
        'grant_type': 'client_credentials',
        'client_id': settings.OURONEX_SMTP_CLIENT_ID,
        'client_secret': settings.OURONEX_SMTP_CLIENT_SECRET,
        'scope': 'https://outlook.office365.com/.default',
    }).encode('ascii')
    try:
        with urlopen(endpoint, data=body, timeout=timeout) as response:
            token = json.load(response)['access_token']
        if isinstance(token, str) and token and token.isascii() and not any(char.isspace() for char in token):
            return token
    except (OSError, ValueError, KeyError, TypeError):
        pass
    raise OSError('Microsoft Exchange Online did not issue an SMTP OAuth access token.')


class MicrosoftOAuthEmailBackend(EmailBackend):
    def __init__(self, host=None, port=None, username=None, password=None, **kwargs):
        self.mailbox = settings.EMAIL_HOST_USER if username is None else username
        super().__init__(host=host, port=port, username='', password='', **kwargs)

    @sensitive_variables()
    def open(self):
        if self.connection:
            return False
        try:
            if self.host != 'smtp.office365.com' or self.port != 587 or not self.use_tls or self.use_ssl:
                raise OSError('Microsoft SMTP OAuth requires smtp.office365.com:587 with STARTTLS.')
            token = exchange_access_token(self.timeout)
            if super().open() is not True:
                self.close()
                return None
            payload = f'user={self.mailbox}\x01auth=Bearer {token}\x01\x01'
            self.connection.auth('XOAUTH2', lambda challenge=None: payload if challenge is None else '')
        except OSError:
            self.close()
            if not self.fail_silently:
                raise
            return None
        return True
