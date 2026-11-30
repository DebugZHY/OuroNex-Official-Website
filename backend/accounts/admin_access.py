from django.contrib import admin
from django.http import HttpResponseNotFound
from django.utils.cache import add_never_cache_headers


ADMIN_ROUTE = 'admin/'
ADMIN_SESSION_KEY = 'admin_web_login_user'


def has_admin_session(request):
    return (
        admin.site.has_permission(request)
        and request.session.get(ADMIN_SESSION_KEY) == str(request.user.pk)
    )


class AdminAccessMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        path = request.path_info.removeprefix('/')
        if path == ADMIN_ROUTE.rstrip('/') or path.startswith(ADMIN_ROUTE):
            if path.rstrip('/') == f'{ADMIN_ROUTE}login' or not has_admin_session(request):
                response = HttpResponseNotFound('Not found.')
                add_never_cache_headers(response)
                return response
        return self.get_response(request)
