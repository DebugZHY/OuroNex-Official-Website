# OuroNex Application Authentication API

Use this API when a separately developed application needs to authenticate against the same OuroNex user accounts as the website. The application must not open or copy `db.sqlite3`; only the Django backend accesses the database.

## Base URL

Configure the base URL in the application instead of hard-coding it:

- Same development computer: `http://127.0.0.1:8080`
- Different computers: use an HTTPS tunnel or the deployed Django URL.

All endpoints below are relative to that base URL. Requests and responses use JSON.

## POST /api/v1/auth/login/

Authenticates with Django's existing `authenticate()` backend and issues a Bearer token. It does not create a browser session cookie.

Request:

    {
      "username": "example-user",
      "password": "user-supplied-password"
    }

Successful response, HTTP 200:

    {
      "access_token": "onx_example_token_returned_once",
      "token_type": "Bearer",
      "expires_in": null,
      "user": {
        "uid": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
        "username": "example-user",
        "email": "user@example.com",
        "phone": "+852 0000 0000",
        "plan": "Free"
      }
    }

`expires_in` is `null` for tokens with no expiry, the default for newly issued
tokens. If the service sets a positive lifetime, the value is the remaining time
in seconds. Consumers should handle both values and use `invalid_token` from the
API to detect a token that is no longer valid. `uid` and `plan` can be `null`.
`phone` can be an empty string. Django returns the raw token only at issuance
and stores its SHA-256 hash.

## GET /api/v1/auth/me/

Returns the current user contract and validates that the token exists, has not expired, has not been revoked, and belongs to an active user.

Request header:

    Authorization: Bearer <access_token>

Successful response, HTTP 200:

    {
      "user": {
        "uid": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
        "username": "example-user",
        "email": "user@example.com",
        "phone": "+852 0000 0000",
        "plan": "Free"
      }
    }

## POST /api/v1/auth/logout/

Revokes the presented token immediately. Use the same `Authorization` header as `/me/`.

Successful response, HTTP 200:

    {
      "success": true
    }

The application must then delete its local copy of the token. A revoked token cannot be used with `/me/` or `/logout/` again.

## Errors

Error responses have a stable envelope:

    {
      "error": {
        "code": "invalid_credentials",
        "message": "Invalid username or password."
      }
    }

| HTTP status | Code | Meaning |
| --- | --- | --- |
| 400 | `invalid_json` | The body is not valid JSON or is not a JSON object. |
| 401 | `invalid_credentials` | Username/password authentication failed. |
| 401 | `invalid_token` | The Bearer token is missing, unknown, expired, revoked, or belongs to an inactive user. |
| 403 | `desktop_login_disabled` | Desktop token issuance is disabled by the service. It defaults to disabled during production web preview. |
| 405 | `method_not_allowed` | The endpoint was called with the wrong HTTP method. |
| 429 | `too_many_requests` | The login scope/IP exceeded its failed-attempt window. |

A throttled login includes a `Retry-After` header. Back off for that many seconds
instead of retrying immediately. Failed attempts are counted in both an aggregate
scope/IP bucket and a username+scope/IP bucket. A successful API login clears only
its own account bucket; it never erases aggregate or other-account failures.
Configure `OURONEX_AUTH_MAX_ATTEMPTS` and `OURONEX_AUTH_WINDOW_SECONDS` to tune the
policy. Forwarded client IPs are trusted only from `OURONEX_TRUSTED_PROXY_IPS`.

Applications should branch on `error.code`, not on the human-readable `message`.

## Application integration

1. Collect credentials in the application and send them only to `/api/v1/auth/login/`.
2. Store the returned token in OS-backed secure storage where available. Do not commit it, log it, or embed it in source code.
3. Send `Authorization: Bearer ***` when calling `/api/v1/auth/me/` or future protected endpoints.
4. On `invalid_token`, clear local login state and ask the user to log in again.
5. On `too_many_requests`, wait for the advertised retry interval and preserve the user's entered username where appropriate.
6. On logout, call `/api/v1/auth/logout/` and delete the local token even if the network call fails.

## Database and API contract changes

The database schema and the API contract are separate:

- A database-only change that leaves `serialize_user()` and endpoint behavior unchanged requires no application change.
- Adding a new optional response field is backward-compatible when the application ignores unknown fields. Notify the application developer so the field can be adopted.
- Renaming or removing a field, changing its type or meaning, or changing authentication behavior is a breaking change. Coordinate it and introduce `/api/v2/` instead of silently changing `/api/v1/`.
- New internal tables, indexes, migrations, and token bookkeeping do not belong in the application contract unless their data is intentionally exposed.

The application should ignore unknown user fields and must never depend on Django table or column names.

## Operations

Set `OURONEX_AUTH_TOKEN_TTL_SECONDS` to a positive number of seconds to give newly
issued tokens a deadline. Omit it or set `0` for no expiry. Restart the service
to load configuration changes. Each token keeps the expiry it was issued with,
including existing tokens migrated from the previous schema. Logout and password
reset still revoke the applicable tokens, and inactive accounts cannot use their
tokens.

Staff with the Auth token change permission can edit one token’s `Expires at`
in Django admin. Locate the record using its ID or the account and issue time.
Clear the date and time for no expiry. The admin form exposes neither the raw
token nor its hash and keeps revocation read-only.

Apply migrations as part of a stopped-service release:

    python manage.py migrate

Run the API and authentication-security tests:

    python manage.py test accounts.tests.AuthApiTests accounts.tests_security

The token API uses Bearer credentials rather than browser cookies and does not
require a CSRF token. Session-backed browser forms have CSRF protection enabled.
Use HTTPS in production, keep tokens out of logs, and configure CORS only if a
browser-hosted application with a different origin explicitly needs it.
