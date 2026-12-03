from django.apps import AppConfig
from django.conf import settings
from django.core.checks import Tags, Warning, register

from backend.mail import account_email_available


@register(Tags.security, deploy=True)
def check_account_email(app_configs, **kwargs):
    if settings.OURONEX_ENV == 'production' and not account_email_available():
        return [Warning(
            'Registration and password reset cannot send verification codes.',
            hint='Configure OURONEX_EMAIL_FROM and an SMTP transport. See docs/DEPLOYMENT.md.',
            id='accounts.W001',
        )]
    return []


class AccountsConfig(AppConfig):
    name = 'accounts'
