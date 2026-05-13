# LingBase Architecture

## Architecture Principles

- Keep V0 small enough to ship.
- Use Postgres as the core data layer.
- Make AI features useful, not decorative.
- Support private deployment from the beginning.
- Design provider integrations as adapters.
- Separate control plane from project data access.

## Main Planes

### Control Plane

The control plane manages the platform itself.

Responsibilities:

- Platform accounts
- Project creation
- Project metadata
- API keys
- Provider configuration
- Team membership
- Audit logs
- Billing later

### Data Plane

The data plane handles project runtime traffic.

Responsibilities:

- Project API requests
- Auth requests
- Storage requests
- Database access
- Rate limits
- Logs
- Permission checks

### AI Plane

The AI plane powers code and backend generation.

Responsibilities:

- Schema generation
- Permission generation
- SDK example generation
- SQL explanation
- Log diagnosis
- Template generation
- Model provider routing

### Deployment Plane

The deployment plane makes local and private deployment easy.

Responsibilities:

- Docker Compose
- Environment configuration
- Database migrations
- Storage setup
- Redis setup
- Reverse proxy
- Upgrade scripts later

## Proposed Stack

- Frontend: Next.js, React, TypeScript
- Backend: Node.js with Fastify or NestJS
- Database: PostgreSQL
- Cache and queue: Redis
- Storage: MinIO first, OSS/COS later
- SDK: TypeScript
- AI providers: OpenAI-compatible gateway
- Deployment: Docker Compose first, Kubernetes later

## Data Model Draft

Core platform tables:

- users
- organizations
- organization_members
- projects
- project_api_keys
- project_database_configs
- project_auth_configs
- project_storage_buckets
- audit_logs
- ai_provider_configs

Project-level runtime tables:

- auth_users
- auth_sessions
- storage_objects
- storage_buckets
- function_logs
- api_logs

## Security Notes

V0 must not treat security as an afterthought.

Required from the start:

- Hashed API keys.
- JWT signing key isolation.
- Project-level permission boundaries.
- Avoid logging secrets.
- Separate platform admin users from project app users.
- Migration discipline for schema changes.

Later hardening:

- Row-level security strategy.
- Per-project database isolation options.
- Secret manager.
- Audit trail.
- Rate limiting.
- Backup and restore.
- Security review checklist.

