# Technical Debt Register

## Current Technical Debt

### In-memory API store

Status: Open

Impact:

Projects and API keys are lost when the API restarts.

Plan:

Replace with Postgres-backed repositories.

### API keys are not secure yet

Status: Open

Impact:

V0 currently returns key prefixes for prototype flow only. Production behavior requires raw key display once, hashing at rest, and revocation.

Plan:

Implement key generation, hashing, prefix storage, and one-time display.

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

