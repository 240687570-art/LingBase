# Platform Accounts And Free Project Limit

## Decision

Basevora Hosted needs a platform account layer before public self-serve signup. Project API keys are for customer apps. Platform accounts are for people who use the Basevora console and own projects.

## Current Implementation

The API now supports:

- Control-plane creation of platform accounts.
- Platform account sign-in.
- Platform session lookup.
- Project ownership through `projects.owner_account_id`.
- Free-account project cap through `FREE_PROJECT_LIMIT`, default `2`.

## API Shape

Create an account with the protected control plane:

```http
POST /v0/platform/accounts
X-LingBase-Control-Plane-Token: ...
Content-Type: application/json
```

```json
{
  "email": "founder@example.com",
  "password": "password123",
  "plan": "free"
}
```

Sign in:

```http
POST /v0/platform/signin
Content-Type: application/json
```

```json
{
  "email": "founder@example.com",
  "password": "password123"
}
```

Use the returned `accessToken` on console-owned project actions:

```http
X-Basevora-Platform-Token: bv_platform_...
```

Free accounts can create active projects until the configured free limit is reached. After that the API returns `402` with an upgrade-required message.

## Why Public Signup Is Not Open Yet

Public signup should wait until these exist:

- CAPTCHA or abuse gate.
- Email verification for platform accounts.
- Password reset for platform accounts.
- Usage ledger for AI relay/SMS/storage.
- Upgrade/payment path.
- Admin console for disabling abusive accounts.

## Next Steps

1. Add Dashboard login UI for platform accounts.
2. Add platform account email verification and password reset.
3. Add usage ledger for AI relay requests.
4. Add admin account controls and account disable.
5. Enable hosted relay requirement once free-tier enforcement and metering are both live.
