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

### API keys need full lifecycle management

Status: Open

Impact:

V0 now generates raw API keys once and stores hashes at rest, but it still needs verification middleware, last-used tracking, revocation endpoints, and UI copy flows.

Plan:

Implement API key verification middleware, revocation, last-used tracking, and project runtime auth.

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

Email/password signup and signin exist, but token verification middleware, refresh tokens, signout, session revocation, provider configuration, and audit logging are not implemented yet.

Plan:

Add Auth middleware and session lifecycle endpoints before treating Auth as usable for real projects.
