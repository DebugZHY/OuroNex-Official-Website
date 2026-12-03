# OuroNex Deployment Guide

This guide covers local development and summarizes the production layout. The
operator procedure for Windows Server 2022, IIS, WinSW, certificates, updates,
backups and rollback is in [WINDOWS_SERVER_DEPLOYMENT.md](WINDOWS_SERVER_DEPLOYMENT.md).

## Local development

Requirements: Python 3.12 or newer (the pinned Django 6.1.2 requires it). The
pinned dependencies are in `backend/requirements.txt`.

```powershell
cd D:\Development\OuroNex-Official-Website
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
cd backend
..\.venv\Scripts\python.exe manage.py migrate
..\.venv\Scripts\python.exe manage.py runserver 8000
```

`scripts\dev.ps1` and `start-local.cmd` are development conveniences only. Do
not use `runserver` as the production service.

Local URLs:

- Home: `http://localhost:8000/`
- Login: `http://localhost:8000/login/`
- Register: `http://localhost:8000/register/`
- Reset password: `http://localhost:8000/password-reset/`
- Dashboard: `http://localhost:8000/dashboard/`
- Token Usage: `http://localhost:8000/dashboard/usage/`
- Admin: Sign in at `http://localhost:8000/login/` with an active staff account.
- Health: `http://localhost:8000/health/`

Development defaults use `backend/db.sqlite3`, local hosts and a development-only
secret. Create an administrator explicitly with `python manage.py createsuperuser`;
there is no default production administrator.
The website sign-in grants administrator access for that browser session and
redirects staff to `/admin/`. Direct requests require that session, and the
Django Admin login form is disabled. Django still enforces staff and model permissions.

With no SMTP configuration, development captures registration and password reset
messages in `outbox/development-mail/` at the repository root. After `migrate`,
request a code in the form and read the newest `.log` file in that directory.
Set `OURONEX_DEV_EMAIL_FILE_PATH` to use a different private writable directory.
A configured capture directory takes precedence over SMTP in development.
Use only test addresses and remove the captured messages when finished. They
contain codes and email addresses. The default directory is Git-ignored and
outside the public file allowlist.

## Environment configuration

Only the documented `OURONEX_*` variables are read by the application. Copy
`.env.example` to a location outside the repository and replace every placeholder.
Never commit the resulting `.env`.

| Variable | Purpose |
| --- | --- |
| `OURONEX_ENV` | `development` or `production`; development is the local default |
| `OURONEX_SECRET_KEY` | Random production secret, at least 50 characters |
| `OURONEX_ALLOWED_HOSTS` | Comma-separated exact hostnames; no wildcard |
| `OURONEX_CSRF_TRUSTED_ORIGINS` | Exact HTTPS origins used by browser forms |
| `OURONEX_DB_PATH` | Absolute SQLite path outside code and public directories |
| `OURONEX_SQLITE_TIMEOUT_SECONDS` | SQLite busy timeout, default 30 |
| `OURONEX_SECURE_HSTS_SECONDS` | HSTS duration; keep 0 until HTTPS is verified |
| `OURONEX_TRUSTED_PROXY_IPS` | Proxy addresses allowed to supply forwarded client IPs |
| `OURONEX_AUTH_MAX_ATTEMPTS` | Failed authentication attempts per scope/IP window |
| `OURONEX_AUTH_WINDOW_SECONDS` | Authentication throttle window |
| `OURONEX_WEB_LOGIN_MODE` | `preview` by default in production and `public` by default in development |
| `OURONEX_LOGIN_PREVIEW_CODE` | Preview unlock code from the private service environment |
| `OURONEX_DESKTOP_LOGIN_ENABLED` | `0` or `1`, defaults to `0` in preview and `1` in public mode |
| `OURONEX_AUTH_TOKEN_TTL_SECONDS` | Lifetime in seconds for newly issued Bearer tokens. The default `0` means no expiry |
| `OURONEX_SMTP_HOST` | SMTP relay hostname for registration and password reset emails |
| `OURONEX_SMTP_PORT` | SMTP relay port, default 587 for STARTTLS or 465 for implicit TLS |
| `OURONEX_SMTP_SECURITY` | `starttls` (default) or `ssl` |
| `OURONEX_SMTP_USER` | SMTP username, if required by the relay |
| `OURONEX_SMTP_PASSWORD` | SMTP credential, provided through the server's private environment |
| `OURONEX_EMAIL_FROM` | Sender address authorized by the provider |
| `OURONEX_SMTP_AUTH` | `smtp` (default) or `microsoft-oauth` for Exchange Online client credentials |
| `OURONEX_SMTP_TENANT_ID` | Microsoft Entra directory (tenant) ID for OAuth |
| `OURONEX_SMTP_CLIENT_ID` | Microsoft Entra application (client) ID for OAuth |
| `OURONEX_SMTP_CLIENT_SECRET` | Microsoft Entra client secret value, provided through the server's private environment |
| `OURONEX_DEV_EMAIL_FILE_PATH` | Development-only directory for capturing test emails locally |

In production preview mode, configure the preview code only in the private service
environment, outside the repository and release package. With the code unset,
account entry stays locked. Enter the code at `/login/` to unlock login,
registration and password reset for that browser session. Changing or removing
the code invalidates preview grants. Existing authenticated account and admin
sessions continue to work. Set `OURONEX_WEB_LOGIN_MODE=public` to open the account
forms and restart the service after changing environment variables. The shared
public header shows the account link only to signed-in users in either mode.

Desktop login issues Bearer tokens independently of browser sessions. Set
`OURONEX_DESKTOP_LOGIN_ENABLED=1` explicitly to issue desktop tokens during
preview. Existing Bearer tokens remain usable on API endpoints subject to their
stored expiry, revocation and account status. For local preview testing set
`OURONEX_WEB_LOGIN_MODE=preview` in the development service environment.

Production needs an SMTP transport and authorized sender before registration and
password reset can send codes. Run `python manage.py migrate` against the intended
database and `python manage.py check --deploy` with the service environment.
An entirely absent mail configuration leaves the rest of the site available.
The deploy check reports `accounts.W001` and both forms show that email is
unavailable. Partial or invalid transport configuration stops startup with the
relevant setting names. `OURONEX_DEV_EMAIL_FILE_PATH` is development-only.

For a standard SMTP relay, supply `OURONEX_SMTP_HOST` and `OURONEX_EMAIL_FROM`.
Use STARTTLS or implicit TLS according to the relay. Set both `OURONEX_SMTP_USER`
and `OURONEX_SMTP_PASSWORD` if the relay requires authentication. Leave both
unset for an authorized relay that accepts connections without credentials.

For Microsoft 365, set `OURONEX_SMTP_AUTH=microsoft-oauth`, set `OURONEX_SMTP_USER`
to the mailbox that authenticates, and set `OURONEX_EMAIL_FROM` to the authorized
sender address. This mode uses `smtp.office365.com:587` with STARTTLS. Register a
single-tenant app, grant its Exchange Online `SMTP.SendAsApp` application permission
admin consent, and register its enterprise application service principal in
Exchange Online. Grant mailbox access and Send As for the sending mailbox only.
Confirm SMTP AUTH is allowed for the mailbox. For an alias, enable sending from
aliases and verify the actual From address in your controlled test inbox before
opening registration. Keep the client secret in the private service environment.

If the transport fails after startup, the forms return the same send notice for
all eligible and ineligible addresses. The application logs the mail purpose
and exception type without logging the recipient, code or provider response.
A failed send releases the new challenge. A failed recovery resend preserves
the previous code until its original expiry. The registration form uses its
normal two-minute resend timer regardless of delivery result.

Production fails closed when required values are missing or unsafe. Secure
cookies, HTTPS redirects and proxy protocol handling are enabled there; local
development keeps non-secure cookies so `runserver` remains usable.

## Production layout

The supported route is IIS terminating HTTPS and proxying to Waitress on
`127.0.0.1:8000`. Gunicorn is not used on native Windows.

```text
D:\OuroNex\
  current -> releases\<release-name>
  releases\<release-name>\
    app\       application tree and package-manifest.json
    public\    files copied exclusively from the public manifest
  shared\
    config\.env
    data\ouronex.sqlite3
    logs\
    backups\
    venv\
    iis\
```

In production Django serves public files from `current\public`; the manifest
allowlist remains in `current\app`. The database, configuration, logs and backups
are never inside a release. IIS serves collected admin assets through the
`/static/` virtual directory described in the operator runbook.

Build the public package only after all public-file writers have stopped and the
manifest hashes are current:

```powershell
.\deploy\windows\Build-PublicSite.ps1 -Destination D:\build\release\public
```

The builder rejects stale hashes, extra files, private paths and non-empty output
directories. Do not copy the repository root into an IIS public directory.

## Authentication and browser security

- Django password validation is enabled for registration and password changes.
- The registration challenge is stored in the server-side session, compared once
  without case sensitivity and replaced after failures. The answer is not a
  hidden form value.
- Session-backed login, registration, profile, security and logout forms use CSRF
  tokens. Logout accepts POST only.
- Login `next` redirects allow local paths only.
- Web and Bearer login throttle repeated failures. Successful authentication
  clears the applicable failure scope. The defaults are 10 failures in 300 seconds.
- The existing JSON response schema for Session/Bearer authentication remains in
  [APPLICATION_AUTH_API.md](APPLICATION_AUTH_API.md). Bearer tokens are stored as
  SHA-256 hashes; plaintext is returned only when issued.

## Database and updates

SQLite remains the single-server database. Production requires an absolute path
outside both `app` and `public`. The busy timeout reduces short lock conflicts;
it does not make SQLite suitable for multiple application instances.

Use the online backup helper before every update or migration:

```powershell
.\deploy\windows\Backup-SqliteDatabase.ps1 `
  -DatabasePath D:\OuroNex\shared\data\ouronex.sqlite3 `
  -Destination D:\OuroNex\shared\backups\ouronex-<timestamp>.sqlite3
```

The helper uses SQLite's online backup API, verifies integrity and schema, and
refuses to overwrite an existing backup. Keep an off-server copy. Restore only
with the application service stopped; restoring an older backup discards later
writes.

A conservative update order is: stage the new release, back up the database, stop
the service, activate the new release, install its requirements, migrate, collect
static files, run preflight checks, start and verify. Never run migrations against
the old running service. The runbook also explains lock-file and temporary-file
handling for the online backup helper.
Code rollback does not require a database restore when no schema change occurred.
After a schema change, follow the runbook's database-restore trade-off instead of
assuming old code and new data are compatible.

## Verification

Run the project-side checks before staging a release:

```powershell
cd backend
python manage.py test
python manage.py check --deploy
python manage.py makemigrations --check --dry-run
```

`check --deploy` requires a complete production environment and a temporary
external database path; it does not use the production database. The full
operator checklist also covers real Waitress startup, IIS HTTPS, private-file
404 probes, login/CSRF, backups, service restart and rollback.
