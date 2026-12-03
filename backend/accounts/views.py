from django.shortcuts import render, redirect
from django.contrib.auth import login, logout, authenticate, update_session_auth_hash
from django.contrib.auth.models import User
from django.contrib.auth.decorators import login_required
from django.contrib.auth.password_validation import validate_password
from django.contrib import messages
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.http import Http404, HttpResponse, JsonResponse
from django.utils import timezone
from django.utils.http import url_has_allowed_host_and_scheme
from django.db import IntegrityError, models, transaction
from django.views.decorators.cache import never_cache
from django.views.decorators.debug import sensitive_post_parameters, sensitive_variables
from django.views.decorators.http import require_GET, require_POST

from backend.mail import account_email_available

from . import registration_email, security
from .admin_access import ADMIN_SESSION_KEY, has_admin_session
from .login_preview import UNLOCK_ACTION, lock_screen, preview_required, require_preview_unlock
from .models import Profile, Plan, Subscription, TokenUsage

LOGIN_REDIRECT_NAME = 'dashboard'
AVATAR_MAX_BYTES = 2 * 1024 * 1024
AVATAR_FILENAMES = {
    'image/png': 'avatar.png',
    'image/jpeg': 'avatar.jpg',
    'image/webp': 'avatar.webp',
}


def registration_fields(request):
    return {name: request.POST.get(name, '').strip() for name in ('username', 'email', 'phone')}


def render_register(request, status=200):
    fields = registration_fields(request)
    timer = request.session.get('registration_email_timer')
    if timer:
        if request.method != 'POST':
            fields['email'] = timer['email']
        fields['email_timer'] = {**timer, 'expires_at': str(timer['expires_at'])}
        fields['server_time'] = str(int(timezone.now().timestamp() * 1000))
    return render(request, 'accounts/register.html', fields, status=status)


def password_policy_errors(password, user=None):
    """Return Django validator messages for a candidate password."""
    try:
        validate_password(password, user=user)
    except ValidationError as exc:
        return list(exc.messages)
    return []


def safe_next_target(request, fallback=LOGIN_REDIRECT_NAME):
    """Only follow next targets on an allowed host and scheme."""
    target = request.POST.get('next') or request.GET.get('next') or ''
    if target and url_has_allowed_host_and_scheme(
        target,
        allowed_hosts={request.get_host()},
        require_https=request.is_secure(),
    ):
        return target
    return fallback


def throttled(request, scope, template, username=None):
    messages.error(request, 'Too many attempts. Please try again later.')
    response = render_register(request, status=429) if template == 'accounts/register.html' else render(request, template, status=429)
    if username is None:
        retry_after = security.retry_after_seconds(scope, request)
    else:
        retry_after = security.login_retry_after_seconds(scope, request, username)
    response['Retry-After'] = str(retry_after)
    return response


def failed_registration(request):
    security.record_failure(security.REGISTER_SCOPE, request)
    return render_register(request)


def valid_registration_email(email):
    if len(email) > User._meta.get_field('email').max_length:
        return False
    try:
        validate_email(email)
    except ValidationError:
        return False
    return True


def send_registration_email(request, email):
    scope = registration_email.SEND_SCOPE
    if security.is_throttled(scope, request):
        return throttled(request, scope, 'accounts/register.html')
    security.record_failure(scope, request)
    if not valid_registration_email(email):
        messages.error(request, 'Enter a valid email address.')
    elif not account_email_available():
        messages.error(request, registration_email.MAIL_UNAVAILABLE)
    else:
        expires_at = registration_email.send_registration_code(email)
        request.session['registration_email_timer'] = {'email': email, 'expires_at': int(expires_at.timestamp() * 1000)}
        messages.success(request, registration_email.CODE_SENT)
    return render_register(request)


@sensitive_variables('password')
def create_registered_account(username, email, phone, password):
    user = User.objects.create_user(username=username, email=email, password=password)
    Profile.objects.create(user=user, phone=phone, email_verified=True)
    free_plan, _ = Plan.objects.get_or_create(
        name='free',
        defaults={
            'display_name': 'Free',
            'price_monthly': 0,
            'price_yearly': 0,
            'tokens_monthly': 5_000_000,
            'features': ['5M tokens/month', 'Basic models', 'Community support'],
        },
    )
    Subscription.objects.create(user=user, plan=free_plan, tokens_remaining=5_000_000)
    return user


@never_cache
@sensitive_post_parameters('password', 'password2', 'code')
@sensitive_variables('password', 'password2', 'code')
@require_preview_unlock
def register(request):
    if request.method == 'POST':
        fields = registration_fields(request)
        username, email, phone = (fields[name] for name in ('username', 'email', 'phone'))
        email = email.lower()
        action = request.POST.get('action')
        if action == 'send':
            return send_registration_email(request, email)
        if action == 'check-password':
            candidate = User(username=username, email=email)
            errors = password_policy_errors(request.POST.get('password', ''), user=candidate)
            return JsonResponse({'errors': errors, 'approved': not errors}, headers={'Cache-Control': 'no-store'})
        if security.is_throttled(security.REGISTER_SCOPE, request):
            return throttled(request, security.REGISTER_SCOPE, 'accounts/register.html')

        password = request.POST.get('password', '')
        password2 = request.POST.get('password2', '')
        code = request.POST.get('code', '').strip()

        if not all((username, email, password, password2)):
            messages.error(request, 'Username, email, password and confirmation are required.')
            return failed_registration(request)
        if not valid_registration_email(email):
            messages.error(request, 'Enter a valid email address.')
            return failed_registration(request)

        if password != password2:
            messages.error(request, 'Passwords do not match.')
            return failed_registration(request)


        if User.objects.filter(username=username).exists():
            messages.error(request, 'Username already taken.')
            return failed_registration(request)

        if User.objects.filter(email__iexact=email).exists():
            messages.error(request, 'Email already registered.')
            return failed_registration(request)

        candidate = User(username=username, email=email)
        policy_errors = password_policy_errors(password, user=candidate)
        if policy_errors:
            for message in policy_errors:
                messages.error(request, message)
            return failed_registration(request)

        try:
            with transaction.atomic():
                if not registration_email.claim_registration_code(email, code):
                    messages.error(request, registration_email.INVALID_CODE)
                    return failed_registration(request)
                user = create_registered_account(username, email, phone, password)
        except IntegrityError:
            if not User.objects.filter(username=username).exists():
                raise
            messages.error(request, 'Username already taken.')
            return failed_registration(request)

        request.session.pop('registration_email_timer', None)
        login(request, user)
        return redirect(LOGIN_REDIRECT_NAME)

    return render_register(request)


def resolve_login_account(identifier):
    accounts = User.objects.only('username', 'is_active', 'password')
    account = accounts.filter(username=identifier).first()
    if account is not None or '@' not in identifier:
        return account
    matches = list(accounts.filter(email__iexact=identifier)[:2])
    return matches[0] if len(matches) == 1 else None


@never_cache
@sensitive_post_parameters('password', 'preview_code')
def login_view(request):
    if request.user.is_authenticated:
        if has_admin_session(request):
            return redirect('admin:index')
        if not request.user.is_staff:
            return redirect(LOGIN_REDIRECT_NAME)

    if preview_required(request):
        return lock_screen(request)

    if request.method == 'POST':
        if request.POST.get('action') == UNLOCK_ACTION:
            return redirect(request.get_full_path())
        identifier = request.POST.get('username', '').strip()
        password = request.POST.get('password', '')
        if request.POST.get('accept_terms') != 'yes':
            messages.error(request, 'Accept the Terms of Service and Privacy Policy to log in.')
            return render(request, 'accounts/login.html', {'identifier': identifier}, status=400)

        account = resolve_login_account(identifier)
        username = account.username if account is not None else identifier

        if security.is_login_throttled(security.WEB_LOGIN_SCOPE, request, username):
            return throttled(
                request, security.WEB_LOGIN_SCOPE, 'accounts/login.html', username
            )

        user = authenticate(request, username=username, password=password)
        if user is not None:
            security.clear_login_success(security.WEB_LOGIN_SCOPE, request, username)
            login(request, user)
            if user.is_active and user.is_staff:
                request.session[ADMIN_SESSION_KEY] = str(user.pk)
                return redirect('admin:index')
            return redirect(safe_next_target(request))

        security.record_login_failure(security.WEB_LOGIN_SCOPE, request, username)
        if account is None:
            messages.error(request, 'No account found. Check your sign-in details or try your username.')
        elif not account.is_active or not account.has_usable_password():
            messages.error(request, 'This account is unavailable for password login.')
        else:
            messages.error(request, 'The password is incorrect.')
        return render(request, 'accounts/login.html', {'identifier': identifier, 'terms_accepted': True})

    return render(request, 'accounts/login.html')


@require_POST
def logout_view(request):
    logout(request)
    return redirect('login')


def detect_avatar_content_type(data):
    """Return the image type of the given bytes, or '' when unsupported."""
    if data.startswith(b'\x89PNG\r\n\x1a\n'):
        return 'image/png'
    if data.startswith(b'\xff\xd8\xff'):
        return 'image/jpeg'
    if len(data) >= 12 and data[:4] == b'RIFF' and data[8:12] == b'WEBP':
        return 'image/webp'
    return ''


@login_required
def dashboard(request):
    """Send existing dashboard links to the merged profile page."""
    return redirect('profile')


@login_required
def token_usage(request):
    subscription = Subscription.objects.select_related('plan').filter(user=request.user).first()
    profile = getattr(request.user, 'profile', None)
    return render(request, 'accounts/token_usage.html', {'subscription': subscription, 'profile': profile})


def account_overview(user, profile):
    """Build the account context: profile, active subscription and token total."""
    subscription = user.subscriptions.filter(status='active').select_related('plan').first()
    token_usage = user.token_usages.aggregate(total=models.Sum('tokens_used'))['total'] or 0
    return {
        'user': user,
        'profile': profile,
        'subscription': subscription,
        'token_usage': token_usage,
    }


def store_avatar(request, profile):
    """Validate the uploaded image by magic bytes and store it on the profile."""
    upload = request.FILES.get('avatar')
    if upload is None:
        messages.error(request, 'Choose an image file to upload.')
        return redirect('profile')

    # Reject declared sizes before touching the payload, then confirm by reading
    # one byte past the limit so a stream cannot smuggle extra data past us.
    if upload.size and upload.size > AVATAR_MAX_BYTES:
        messages.error(request, 'Image must be 2 MB or smaller.')
        return redirect('profile')

    data = upload.read(AVATAR_MAX_BYTES + 1)
    if not data:
        messages.error(request, 'Choose an image file to upload.')
        return redirect('profile')
    if len(data) > AVATAR_MAX_BYTES:
        messages.error(request, 'Image must be 2 MB or smaller.')
        return redirect('profile')

    content_type = detect_avatar_content_type(data)
    if not content_type:
        messages.error(request, 'Image must be a PNG, JPEG or WebP file.')
        return redirect('profile')

    profile.avatar_data = data
    profile.avatar_content_type = content_type
    profile.avatar_updated_at = timezone.now()
    profile.save(update_fields=['avatar_data', 'avatar_content_type', 'avatar_updated_at'])
    messages.success(request, 'Avatar updated.')
    return redirect('profile')


@login_required
@require_GET
def avatar_view(request):
    """Serve the signed-in user's stored avatar bytes."""
    profile = getattr(request.user, 'profile', None)
    if profile is None or not profile.avatar_data:
        raise Http404('No avatar stored.')

    content_type = profile.avatar_content_type or 'application/octet-stream'
    response = HttpResponse(bytes(profile.avatar_data), content_type=content_type)
    response['Content-Disposition'] = 'inline; filename="%s"' % AVATAR_FILENAMES.get(
        content_type, 'avatar'
    )
    response['X-Content-Type-Options'] = 'nosniff'
    response['Cache-Control'] = 'private, no-store'
    return response


@login_required
def profile_view(request):
    profile, _ = Profile.objects.get_or_create(user=request.user)
    if request.method == 'POST':
        if request.POST.get('action') == 'avatar':
            return store_avatar(request, profile)

        username = request.POST.get('username', '').strip()
        email = request.POST.get('email', '').strip()
        phone = request.POST.get('phone', '').strip()

        if username and username != request.user.username:
            if User.objects.filter(username=username).exists():
                messages.error(request, 'Username already taken.')
            else:
                request.user.username = username
                request.user.save(update_fields=['username'])
                messages.success(request, 'Username updated.')

        if email and email != request.user.email:
            with transaction.atomic():
                request.user.email = email
                request.user.save(update_fields=['email'])
                profile.email_verified = False
                profile.save(update_fields=['email_verified'])
            messages.success(request, 'Email updated.')

        if phone != profile.phone:
            profile.phone = phone
            profile.save(update_fields=['phone'])
            messages.success(request, 'Phone updated.')

        return redirect('profile')

    return render(request, 'accounts/profile.html', account_overview(request.user, profile))


@login_required
def security_view(request):
    if request.method == 'POST':
        action = request.POST.get('action')

        if action == 'change_password':
            old_password = request.POST.get('old_password', '')
            new_password = request.POST.get('new_password', '')
            new_password2 = request.POST.get('new_password2', '')

            policy_errors = password_policy_errors(new_password, user=request.user)

            if not request.user.check_password(old_password):
                messages.error(request, 'Current password is incorrect.')
            elif new_password != new_password2:
                messages.error(request, 'New passwords do not match.')
            elif policy_errors:
                for message in policy_errors:
                    messages.error(request, message)
            else:
                request.user.set_password(new_password)
                request.user.save()
                update_session_auth_hash(request, request.user)
                messages.success(request, 'Password changed successfully.')
                return redirect('security')

        elif action == 'delete_account':
            password = request.POST.get('password', '')
            if request.user.check_password(password):
                request.user.delete()
                messages.success(request, 'Account deleted.')
                return redirect('login')
            else:
                messages.error(request, 'Incorrect password.')

    return render(request, 'accounts/security.html', {'user': request.user, 'profile': getattr(request.user, 'profile', None)})
