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

Status: Open

Impact:

V0 now generates raw API keys once, stores hashes at rest, verifies keys, tracks last usage, and supports revocation. Runtime Database/Auth/Storage routes still need to consistently use this authorization path.

Plan:

Use project API key verification across Database, Storage, and other project runtime APIs.

### Dashboard is single-screen prototype

Status: Open

Impact:

The dashboard does not yet have full Quickstart, API Keys, Database, Auth, Storage, Logs, and Settings pages.

Plan:

Introduce project layout and Quickstart-first navigation.

### Docker Compose does not yet run API

Status: Open

Impact:

Docker currently starts dependencies only.

Plan:

Add API service after Postgres-backed configuration is ready.

### Auth is a V0 prototype

Status: Open

Impact:

Email/password signup, signin, refresh token rotation, and signout exist, but access-token verification middleware, provider configuration, and audit logging are not implemented yet.

Plan:

Add Auth middleware and session lifecycle endpoints before treating Auth as usable for real projects.

### Storage upload flow is partial

Status: Open

Impact:

Storage bucket metadata, object metadata, MinIO bucket provisioning, signed upload URLs, upload confirmation with provider HEAD checks, project bucket ownership validation, project-isolated object keys, and signed download URLs exist. Provider-level list reconciliation and richer error handling are not finished yet.

Plan:

Add provider-level object list reconciliation, provider error mapping, idempotent provider delete behavior, and full end-to-end tests against MinIO.
