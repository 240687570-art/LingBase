# Technical Debt Register

## Current Technical Debt

### In-memory API store

Status: Closed

Impact:

Projects and API keys are lost when the API restarts.

Plan:

Replace with Postgres-backed repositories.

Resolution:

API project and API key storage now uses Postgres through the `pg` client.

### API keys need runtime adoption across services

Status: Closed

Impact:

V0 now generates raw API keys once, stores hashes at rest, verifies keys, tracks last usage, supports revocation, and uses project API key verification across Database, Storage, and privileged Auth configuration/admin routes.

Resolution:

Keep expanding authorization checks as new runtime services are added.

### Dashboard is single-screen prototype

Status: Open

Impact:

The dashboard now has Quickstart, API Keys, Database, Auth, Storage, and AI Builder panels, but it is still a single-screen V0 workspace rather than a production-grade console with routing, deep links, table browser depth, and settings pages.

Plan:

Introduce production navigation, route-level pages, richer data browsers, logs, and settings once the V0 backend loop is stable.

### Docker Compose does not yet run API

Status: Partially Closed

Impact:

Docker Compose includes the API service, Postgres, Redis, and MinIO, but this machine does not have Docker installed, so end-to-end verification has not run locally.

Plan:

Run Docker Compose end-to-end on a machine with Docker and record results.

### Auth is a V0 prototype

Status: Open

Impact:

Email/password signup, signin, access-token verification, refresh token rotation, signout, password reset token flow, email verification token flow, provider configuration, user status controls, disabled-user session revocation, max-active-session enforcement, audit logging, configurable in-memory rate limiting, and swappable V0 auth notification providers exist, including local log, disabled delivery, signed webhook delivery, and bounded in-process webhook retries. Auth still needs production-grade policy controls, first-party email/SMS adapters, durable webhook outbox storage, Redis-backed distributed rate limits, and provider expansion.

Plan:

Add first-party email/SMS delivery providers, durable delivery outbox behavior, Redis-backed rate limits, MFA/provider expansion, and stronger security review before treating Auth as production-ready.

### Storage upload flow is partial

Status: Open

Impact:

Storage bucket metadata, object metadata, MinIO bucket provisioning, signed upload URLs, upload confirmation with provider HEAD checks, project bucket ownership validation, project-isolated object keys, and signed download URLs exist. Provider-level list reconciliation and richer error handling are not finished yet.

Plan:

Add provider-level object list reconciliation, provider error mapping, idempotent provider delete behavior, and full end-to-end tests against MinIO.
