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
- Public signup guard through `PUBLIC_SIGNUP_ENABLED`, default `false`.
- Runtime status exposure for public signup state, free project limit, and AI relay monthly token limit.
- Dashboard copy that explains free project quota and AI relay quota before users create projects.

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

Create a public free account only when `PUBLIC_SIGNUP_ENABLED=true`:

```http
POST /v0/platform/signup
Content-Type: application/json
```

```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

If `PUBLIC_SIGNUP_ENABLED=false`, the endpoint returns `403`.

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

## Public Signup Opening Gate

Public signup should remain off until these are ready:

- CAPTCHA or abuse gate.
- Password reset for platform accounts.
- Admin console for disabling abusive accounts.
- Daily review habit for new accounts, projects, API keys, AI usage, and payment link creation.

It can be opened for a small invite-only batch before CAPTCHA if traffic is controlled and logs are reviewed daily.

## Next Steps

1. Add CAPTCHA or invitation-code gate.
2. Add platform account password reset.
3. Add admin account controls and account disable.
4. Add visible account usage ledger for AI relay/SMS/storage.
5. Enable public signup for a small batch, then review abuse, cost, and support load.
