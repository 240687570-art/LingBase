# LingBase

LingBase is a China-focused AI-native backend cloud platform inspired by Supabase, CloudBase, Laf, and modern AI coding workflows.

The goal is to help developers and AI coding users create real application backends quickly: database, auth, storage, APIs, SDKs, deployment, and China-local integrations such as phone login, WeChat, payment, domestic object storage, and private deployment.

## Positioning

LingBase is not just a Supabase clone.

It is designed as:

- A backend cloud for Chinese developers.
- An AI-native backend builder for Cursor-like and Codex-like workflows.
- A private-deployable platform for small teams and enterprises.
- A bridge between database, auth, storage, APIs, code generation, and deployment.

## First Milestone

The first product milestone is a working V0 loop:

1. Create a project.
2. Generate an API key.
3. Create database tables.
4. Use the SDK to write and read data.
5. Manage users through Auth.
6. Upload files through Storage.
7. View data and logs in the dashboard.
8. Deploy locally with Docker Compose.

## Repository Layout

```txt
apps/
  dashboard/        Web dashboard
  api/              Control-plane API
  gateway/          Data API gateway
  docs/             Documentation site

packages/
  sdk-js/           JavaScript/TypeScript SDK
  shared/           Shared types and utilities
  ai-engine/        AI schema, code, and permission generation

services/
  auth/             Project-level auth service
  storage/          File storage service
  metadata/         Project metadata service

infra/
  docker/           Docker and local deployment assets
  postgres/         Postgres initialization and migrations
  minio/            MinIO storage setup
  redis/            Redis setup

docs/
  product/          Product planning
  architecture/     Technical architecture
  roadmap/          Roadmap and release planning
```

## Current Status

V0 engineering foundation stage.

Completed:

- Monorepo workspace.
- API prototype.
- Dashboard prototype.
- JS SDK prototype.
- Shared types.
- AI schema prompt helper.
- Local Docker dependencies for Postgres, Redis, and MinIO.

## Development

Install dependencies:

```bash
npm install
```

Run the API:

```bash
npm run dev:api
```

Run the dashboard:

```bash
npm run dev:dashboard
```

Local URLs:

- API: `http://localhost:4300`
- Dashboard: `http://localhost:4301`

Verify:

```bash
npm run typecheck
npm run build
```

## AI Organization

LingBase is operated as an AI-first product team.

The founder provides overall leadership. AI employees execute product planning, engineering, testing, maintenance, documentation, growth, and business preparation.

See:

- [AI_ORG.md](AI_ORG.md)
- [HANDOVER.md](HANDOVER.md)
- [中文接手总览](docs/management/plain-language-handover.md)
- [源码与交接材料备份指南](docs/operations/source-backup-guide.md)
- [JavaScript SDK guide](packages/sdk-js/README.md)
- [AI team plan](docs/product/ai-team-plan.md)
- [Weekly plan](docs/management/weekly-plan.md)
- [Decision log](docs/management/decision-log.md)
