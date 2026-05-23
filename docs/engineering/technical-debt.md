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

Docker Compose includes the API service, Postgres, Redis, and MinIO, but Docker Desktop cannot start on this Windows host because virtualization is unavailable. Local end-to-end smoke has run through native PostgreSQL 16 and native MinIO instead of Docker Compose.

Plan:

Run Docker Compose end-to-end on a machine with working virtualization/Docker and record results.

### Auth is a V0 prototype

Status: Open

Impact:

Email/password signup, signin, access-token verification, refresh token rotation, signout, password reset token flow, email verification token flow, provider configuration, user status controls, disabled-user session revocation, max-active-session enforcement, audit logging, configurable in-memory or Redis-backed rate limiting, and swappable V0 auth notification providers exist, including local log, disabled delivery, signed webhook delivery, and bounded in-process webhook retries. Auth still needs production-grade policy controls, first-party email/SMS adapters, durable webhook outbox storage, and provider expansion.

Plan:

Add first-party email/SMS delivery providers, durable delivery outbox behavior, MFA/provider expansion, and stronger security review before treating Auth as production-ready.

### Storage upload flow is partial

Status: Open

Impact:

Storage bucket metadata, object metadata, MinIO bucket provisioning, signed upload URLs, upload confirmation with provider HEAD checks, project bucket ownership validation, project-isolated object keys, signed download URLs, not-found-only HEAD handling, and idempotent missing-object deletes exist. Local native-MinIO smoke has passed the signed upload, provider HEAD confirmation, and signed download path. Provider-level list reconciliation and broader provider error mapping are not finished yet.

Plan:

Add provider-level object list reconciliation, broader provider error mapping, and Docker-based end-to-end tests against MinIO.
