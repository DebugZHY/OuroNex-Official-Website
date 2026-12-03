from functools import wraps

from django.conf import settings
from django.http import HttpResponseRedirect
from django.middleware.csrf import rotate_token
from django.shortcuts import redirect, render
from django.utils.crypto import constant_time_compare, salted_hmac
from django.views.debug import SafeExceptionReporterFilter
from django.views.decorators.debug import sensitive_variables

from . import security

SESSION_KEY = 'login_preview_grant'
UNLOCK_ACTION = 'unlock-preview'


class PreviewExceptionReporterFilter(SafeExceptionReporterFilter):
    def cleanse_setting(self, key, value):
        if key == 'OURONEX_LOGIN_PREVIEW_CODE':
            return self.cleansed_substitute
        return super().cleanse_setting(key, value)

    def is_active(self, request):
        return True


def preview_required(request):
    if settings.OURONEX_WEB_LOGIN_MODE == 'public':
        return False
    digest = settings.OURONEX_AUTH_PREVIEW_CODE_DIGEST
    grant = request.session.get(SESSION_KEY, '')
    return not digest or not constant_time_compare(digest, grant)


def require_preview_unlock(view):
    @wraps(view)
    def wrapped(request, *args, **kwargs):
        if preview_required(request):
            return redirect('login')
        return view(request, *args, **kwargs)

    return wrapped


@sensitive_variables('code', 'digest', 'candidate')
def lock_screen(request):
    digest = settings.OURONEX_AUTH_PREVIEW_CODE_DIGEST
    context = {'can_unlock': bool(digest)}
    status = 200
    retry_after = None
    if request.method == 'POST':
        status = 403
        if digest and request.POST.get('action') == UNLOCK_ACTION:
            if security.is_throttled(security.PREVIEW_UNLOCK_SCOPE, request):
                status = 429
                retry_after = security.retry_after_seconds(security.PREVIEW_UNLOCK_SCOPE, request)
                context['feedback'] = 'limited'
            else:
                code = request.POST.get('preview_code', '')
                candidate = salted_hmac('accounts.preview.code', code, algorithm='sha256').hexdigest()
                if constant_time_compare(digest, candidate):
                    request.session.cycle_key()
                    request.session[SESSION_KEY] = digest
                    rotate_token(request)
                    return HttpResponseRedirect(request.get_full_path())
                security.record_failure(security.PREVIEW_UNLOCK_SCOPE, request)
                context['feedback'] = 'invalid'

    response = render(request, 'accounts/login_preview.html', context, status=status)
    if retry_after is not None:
        response['Retry-After'] = str(retry_after)
    return response
