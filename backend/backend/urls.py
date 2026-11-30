from django.contrib import admin
from django.urls import include, path, re_path
from django.views.decorators.csrf import ensure_csrf_cookie
from accounts.admin_access import ADMIN_ROUTE

from . import public_site

urlpatterns = [
    path(ADMIN_ROUTE, admin.site.urls),
    path('health/', public_site.health, name='health'),
    path('', include('accounts.urls')),
    path('early-access.html', ensure_csrf_cookie(public_site.public_file), {'path': 'early-access.html'}),
    # Only package-manifest.json files[].path entries are readable. This is not
    # a repository-root static handler: every other path returns 404.
    re_path(r'^(?P<path>.*)$', public_site.public_file, name='public-file'),
]
