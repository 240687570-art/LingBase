# LingBase Product Spec

## Vision

Build an AI-native backend cloud for Chinese developers, independent makers, small teams, and private-deployment customers.

LingBase should let users create an application backend in minutes:

- Database
- Auth
- Storage
- Auto-generated APIs
- SDK
- Dashboard
- AI-generated schema and code
- Domestic integrations
- Private deployment

## Target Users

### AI Coding Users

Users who build apps with AI coding tools and need a backend without becoming backend engineers.

Pain points:

- Frontend can be generated quickly, but backend setup is slow.
- Database schema, auth, storage, and deployment are still confusing.
- Overseas tools may be hard to access from mainland China.

### Independent Developers And Small Teams

Users building SaaS, mini programs, internal tools, and commercial MVPs.

Pain points:

- Need fast launch speed.
- Need domestic network stability.
- Need phone login, WeChat, payment, object storage, and deployment templates.

### Enterprise Private Deployment Customers

Teams that need data to stay on their own infrastructure.

Pain points:

- Data security.
- Audit logs.
- SSO and permission control.
- Offline/private installation.
- Domestic cloud compatibility.

## V0 Scope

V0 should prove the product loop.

Required:

- Account login for platform users.
- Project creation.
- Project API key generation.
- Project metadata storage.
- Postgres connection.
- Basic table metadata view.
- Basic Auth service with email/password.
- Basic Storage service using MinIO.
- JavaScript/TypeScript SDK.
- Dashboard for projects, keys, users, storage, and logs.
- Docker Compose local deployment.
- AI schema generation prototype.
- AI SDK example generation prototype.

Excluded from V0:

- Full cloud IDE.
- Enterprise billing.
- Advanced multi-region deployment.
- Full marketplace.
- Complex visual app builder.
- Production-grade managed database hosting.

## V1 Scope

China-market capabilities:

- Phone number login.
- SMS provider adapters.
- WeChat mini program login.
- WeChat scan login.
- Alibaba OSS adapter.
- Tencent COS adapter.
- Payment templates for WeChat Pay and Alipay.
- Vue, Next.js, UniApp, and mini program starter templates.
- SQL editor.
- Data table browser.
- Permission rule editor.
- Private deployment guide.

## V2 Scope

AI-native capabilities:

- One-prompt backend generation.
- Schema Copilot.
- Permission Copilot.
- Log diagnosis Copilot.
- MCP server for AI coding tools.
- CLI.
- Backup and restore.
- Team collaboration.
- Audit logs.

## Success Metric For V0

A user can create a project, generate a schema, call the backend from the SDK, authenticate a user, upload a file, and inspect the result in the dashboard within 10 minutes.

