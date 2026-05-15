# Architecture Decisions

## ADR-0001: Monorepo

Status: Accepted

Decision:

Use a TypeScript monorepo with npm workspaces.

Reason:

LingBase needs API, Dashboard, SDK, shared types, and AI engine packages to evolve together during V0.

## ADR-0002: V0 API Framework

Status: Accepted

Decision:

Use Fastify for the V0 API service.

Reason:

Fastify is lightweight, fast, TypeScript-friendly, and suitable for a modular backend API.

## ADR-0003: Dashboard Framework

Status: Accepted

Decision:

Use Vite, React, and TypeScript for the V0 Dashboard.

Reason:

V0 needs a fast local dashboard shell. A full production app framework can be reconsidered after the product loop is validated.

## ADR-0004: Local Infrastructure

Status: Accepted

Decision:

Use Postgres, Redis, and MinIO through Docker Compose for local/private deployment.

Reason:

This matches the target backend cloud foundation while keeping local deployment simple.

## ADR-0005: Auth Notification Provider Boundary

Status: Accepted

Decision:

Password reset and email verification token generation stays in the Auth store, while token delivery goes through an `AuthNotificationProvider` boundary. V0 ships with `dev-log` for local development, `none` for non-delivery environments, and `webhook` for posting signed delivery events to a customer-controlled notification gateway.

Reason:

China-market deployments may need different delivery channels by customer segment, including Aliyun email, Tencent Cloud SMS, enterprise WeChat, or private customer SMTP. Keeping delivery behind a provider boundary lets LingBase add those channels without changing Auth token lifecycle logic, and webhook delivery gives early customers a practical integration path before first-party adapters are finished. Webhook events include an `eventId` so gateways can deduplicate repeated delivery attempts. V0 retries transient webhook failures in process; durable outbox storage is still required before production-grade delivery guarantees.
