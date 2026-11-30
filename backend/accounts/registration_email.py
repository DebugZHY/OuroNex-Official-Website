import logging
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.models import User
from django.core.mail import send_mail
from django.db.models import F
from django.utils import timezone
from django.utils.crypto import constant_time_compare, salted_hmac
from django.views.decorators.debug import sensitive_variables

from .models import RegistrationEmailCode
from .password_reset import CODE_FORMAT, MAX_CODE_ATTEMPTS


SEND_SCOPE = 'registration-email-send'
CODE_LIFETIME = timedelta(seconds=120)
CODE_SENT = 'If this email can be used to register, a verification code will be sent.'
MAIL_UNAVAILABLE = 'Registration email is temporarily unavailable.'
INVALID_CODE = 'The code is invalid or expired. Request a new code if needed.'
logger = logging.getLogger(__name__)


@sensitive_variables('code')
def code_digest(email, code, issued_at):
    return salted_hmac('accounts.registration_email', f'{email}:{issued_at.isoformat()}:{code}', algorithm='sha256').hexdigest()


@sensitive_variables('code')
def send_registration_code(email):
    now = timezone.now()
    code = f'{secrets.randbelow(1_000_000):06d}'
    registered = User.objects.filter(email__iexact=email).exists()
    digest = '' if registered else code_digest(email, code, now)
    _, created = RegistrationEmailCode.objects.get_or_create(email=email, defaults={'digest': digest, 'issued_at': now})
    if not created and not RegistrationEmailCode.objects.filter(
        email=email, issued_at__lte=now - CODE_LIFETIME,
    ).update(digest=digest, issued_at=now, attempts=0):
        return RegistrationEmailCode.objects.get(email=email).issued_at + CODE_LIFETIME
    if registered:
        return now + CODE_LIFETIME

    try:
        delivered = send_mail(
            'OuroNex registration verification code',
            f'Your OuroNex registration verification code is {code}. '
            f'It expires in {CODE_LIFETIME.total_seconds():.0f} seconds.\n\n'
            'If you did not request this code, you can ignore this email.',
            settings.DEFAULT_FROM_EMAIL,
            [email],
        )
    except (OSError, ValueError):
        delivered = 0
    if not delivered:
        RegistrationEmailCode.objects.filter(email=email, digest=digest).update(digest='')
        logger.warning('Could not deliver an OuroNex registration verification email.')
    return now + CODE_LIFETIME


@sensitive_variables('code')
def claim_registration_code(email, code):
    if not CODE_FORMAT.fullmatch(code):
        return False
    eligible = RegistrationEmailCode.objects.filter(
        email=email, issued_at__gt=timezone.now() - CODE_LIFETIME, attempts__lt=MAX_CODE_ATTEMPTS,
    ).exclude(digest='')
    challenge = eligible.first()
    if challenge is None:
        return False
    current = eligible.filter(digest=challenge.digest)
    if not constant_time_compare(code_digest(email, code, challenge.issued_at), challenge.digest):
        current.update(attempts=F('attempts') + 1)
        return False
    return bool(current.update(digest=''))
