# LingBase Roadmap

## Phase 0: Setup

Duration: 1 week

Deliverables:

- Product spec
- Architecture draft
- Repository structure
- Development environment plan
- First database schema draft
- UI direction
- V0 issue list

## Phase 1: V0 Foundation

Duration: 2 weeks

Deliverables:

- Monorepo setup: Done
- Dashboard shell: Done
- API service shell: Done
- Postgres, Redis, MinIO, and API with Docker Compose: Built, pending Docker verification
- Platform login: Pending
- Project creation: Done
- API key generation: Done
- Project metadata model: Done

## Phase 2: Backend Loop

Duration: 2 weeks

Deliverables:

- Project database access
- Basic auto API: V0 app table CRUD done
- JavaScript SDK prototype: Done
- Auth email/password: Done
- Storage upload/download: Signed URL flow done, pending MinIO e2e verification
- Basic logs: Auth audit logs done

## Phase 3: AI Loop

Duration: 2 weeks

Deliverables:

- AI model gateway
- Schema generation
- SDK code generation
- CRUD example generation
- Starter templates
- Documentation draft

## Phase 4: Internal Alpha

Duration: 2 weeks

Deliverables:

- Data table browser
- User management page
- Storage bucket page
- Local deployment guide
- Demo app
- Bug fixes
- Internal alpha release

## First 8-Week Goal

Ship a private alpha where a developer can:

1. Deploy LingBase locally.
2. Create a project.
3. Generate a backend schema with AI.
4. Connect from a JS SDK.
5. Register/login a user.
6. Upload a file.
7. View data in the dashboard.
