"""Email verification for account recovery."""

import logging
import re
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib import messages
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.mail import send_mail
from django.core.validators import validate_email
from django.db import transaction
from django.db.models import F
from django.http import JsonResponse
from django.shortcuts import redirect, render
from django.utils import timezone
from django.utils.crypto import constant_time_compare, salted_hmac
from django.views.decorators.cache import never_cache
from django.views.decorators.debug import sensitive_post_parameters, sensitive_variables
from django.views.decorators.http import require_http_methods

from . import security
from .models import AuthToken, PasswordResetCode

LOGGER = logging.getLogger(__name__)
SEND_SCOPE = 'password-reset-send'
VERIFY_SCOPE = 'password-reset-verify'
CODE_LIFETIME = timedelta(minutes=10)
RESEND_DELAY = timedelta(minutes=1)
MAX_CODE_ATTEMPTS = 5
CODE_FORMAT = re.compile(r'[0-9]{6}')
SMTP_BACKEND = 'django.core.mail.backends.smtp.EmailBackend'
FEEDBACK = {
    'sent': 'If this email can be used for recovery, a verification code will be sent.',
    'unavailable': 'Password reset email is temporarily unavailable.',
    'limited': 'Too many attempts. Please try again later.',
    'invalid_email': 'Enter a valid email address.',
    'invalid_code': 'The code is invalid or expired. Request a new code if needed.',
    'mismatch': 'Passwords do not match.',
}


def email_available():
    return bool(settings.DEFAULT_FROM_EMAIL and (
        settings.EMAIL_BACKEND != SMTP_BACKEND or settings.EMAIL_HOST
    ))


def unique_email_user(email):
    users = list(User.objects.filter(email__iexact=email).order_by('pk')[:2])
    if len(users) == 1 and users[0].is_active and users[0].has_usable_password():
        return users[0]
    return None


def code_digest(user, code, issued_at):
    # Bind the code to the email and password in effect when it was issued.
    value = f'{user.pk}:{user.email}:{user.password}:{issued_at.isoformat()}:{code}'
    return salted_hmac('ouronex.password-reset', value, algorithm='sha256').hexdigest()


@sensitive_variables('code', 'digest')
def send_reset_code(user):
    issued_at = timezone.now()
    code = f'{secrets.randbelow(1_000_000):06d}'
    digest = code_digest(user, code, issued_at)
    _, created = PasswordResetCode.objects.get_or_create(
        user=user, defaults={'digest': digest, 'issued_at': issued_at},
    )
    if not created and not PasswordResetCode.objects.filter(
        user=user, issued_at__lte=issued_at - RESEND_DELAY,
    ).update(digest=digest, issued_at=issued_at, attempts=0):
        return

    try:
        delivered = send_mail(
            'OuroNex password reset code',
            f'Your OuroNex verification code is {code}. It expires in 10 minutes.\n\n'
            'If you did not request a password reset, you can ignore this email.',
            settings.DEFAULT_FROM_EMAIL,
            [user.email],
        )
    except (OSError, ValueError):
        delivered = 0
    if not delivered:
        PasswordResetCode.objects.filter(user=user, digest=digest).update(digest='')
        LOGGER.warning('Could not deliver an OuroNex password reset email.')


@sensitive_variables('code')
def verified_reset_code(user, code):
    if user is None:
        return None
    now = timezone.now()
    eligible = PasswordResetCode.objects.filter(
        user=user, issued_at__gt=now - CODE_LIFETIME, attempts__lt=MAX_CODE_ATTEMPTS,
    ).exclude(digest='')
    challenge = eligible.first()
    if challenge is None:
        return None
    current = eligible.filter(digest=challenge.digest)
    if not constant_time_compare(code_digest(user, code, challenge.issued_at), challenge.digest):
        current.update(attempts=F('attempts') + 1)
        return None
    return current


@sensitive_variables('code', 'password', 'confirmation', 'old_password')
def reset_with_code(user, code, password, confirmation):
    current = verified_reset_code(user, code)
    if current is None:
        return 'invalid_code'
    if not password or password != confirmation:
        return 'mismatch'
    validate_password(password, user=user)

    old_password = user.password
    user.set_password(password)
    with transaction.atomic():
        # Claim the code and replace the password only if both are still current.
        if not current.update(digest=''):
            return 'invalid_code'
        if not User.objects.filter(
            pk=user.pk, password=old_password, email=user.email, is_active=True,
        ).update(password=user.password):
            return 'invalid_code'
        AuthToken.objects.filter(user=user, revoked_at__isnull=True).update(revoked_at=timezone.now())
    return 'complete'


@sensitive_post_parameters('code', 'password')
@sensitive_variables('code', 'password')
def check_reset_password(request, email):
    password = request.POST.get('password', '')
    code = request.POST.get('code', '').strip()
    user = None
    try:
        validate_password(password, user=User(email=email))
        if CODE_FORMAT.fullmatch(code) and email and len(email) <= User._meta.get_field('email').max_length:
            if security.is_throttled(VERIFY_SCOPE, request):
                return JsonResponse({'errors': [FEEDBACK['limited']], 'approved': False})
            user = unique_email_user(email)
            if verified_reset_code(user, code) is None:
                security.record_failure(VERIFY_SCOPE, request)
                return JsonResponse({'errors': [FEEDBACK['invalid_code']], 'approved': False})
            validate_password(password, user=user)
    except ValidationError as exc:
        return JsonResponse({'errors': exc.messages, 'approved': False})
    return JsonResponse({'errors': [], 'approved': user is not None})


@never_cache
@sensitive_post_parameters('code', 'password', 'confirmation')
@require_http_methods(['GET', 'HEAD', 'POST'])
def password_reset(request):
    email = ''
    feedback = ''
    password_errors = []
    status = 200
    retry_after = None
    if request.method == 'POST':
        email = request.POST.get('email', '').strip()
        if request.POST.get('action') == 'check-password':
            return check_reset_password(request, email)
        send = request.POST.get('action') == 'send'
        scope = SEND_SCOPE if send else VERIFY_SCOPE
        if security.is_throttled(scope, request):
            feedback = 'limited'
            status = 429
            retry_after = security.retry_after_seconds(scope, request)
        else:
            security.record_failure(scope, request)
            try:
                if len(email) > User._meta.get_field('email').max_length:
                    raise ValidationError('Email is too long.')
                validate_email(email)
            except ValidationError:
                feedback = 'invalid_email'
            else:
                if send:
                    if email_available():
                        user = unique_email_user(email)
                        if user is not None:
                            send_reset_code(user)
                        feedback = 'sent'
                    else:
                        feedback = 'unavailable'
                else:
                    code = request.POST.get('code', '').strip()
                    feedback = 'invalid_code'
                    if CODE_FORMAT.fullmatch(code):
                        try:
                            feedback = reset_with_code(
                                unique_email_user(email), code, request.POST.get('password', ''),
                                request.POST.get('confirmation', ''),
                            )
                        except ValidationError as exc:
                            feedback = ''
                            password_errors = exc.messages
                    if feedback == 'complete':
                        messages.success(request, 'Password reset. You can now log in.')
                        return redirect('login')

    response = render(request, 'accounts/password_reset.html', {
        'email': email[:254], 'feedback': FEEDBACK.get(feedback), 'code_sent': feedback == 'sent',
        'password_errors': password_errors,
    }, status=status)
    if retry_after is not None:
        response['Retry-After'] = str(retry_after)
    return response
