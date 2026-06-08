# First Batch User Launch Checklist

Purpose:

- Convert a `GO` commercial launch decision into a controlled first-user launch.
- Keep the first batch small enough for founder-led support and fast product learning.
- Capture evidence without storing production secrets, private keys, payment credentials, or customer-sensitive data.

Recommended batch:

- 5 invited users or teams.
- 1 founder or business owner on point.
- 1 technical owner watching API, database, Redis, storage, payment callbacks, SMS, auth delivery, and AI relay.
- 1 support owner handling user replies and incident notes.

## Entry Criteria

- [ ] `outputs/commercial-go-live-report.md` says `Decision: GO`.
- [ ] `outputs/commercial-readiness-report.md` says all 8 readiness checks passed.
- [ ] `outputs/commercial-approval-checklist.md` says approval readiness is `PASS`.
- [ ] Production public URL, TLS, payment path, support channel, refund policy, and legal copy are already approved.
- [ ] Rollback or pause owner is named before the first invite is sent.

## Invite Setup

- [ ] Create a first-batch invite list with user name, company, email or phone, expected use case, owner, and invite status.
- [ ] Mark each invite as one of: `queued`, `sent`, `registered`, `activated`, `blocked`, `paused`, `converted`, `churned`.
- [ ] Send no more than 5 invites in the first wave.
- [ ] Route all replies to one support inbox or group chat.
- [ ] Keep user-specific notes outside the repository if they include private customer data.

## Per-User Activation

For each invited user:

- [ ] User can open the production URL and complete signup.
- [ ] Email or SMS verification is delivered and confirmed.
- [ ] User creates or selects a project.
- [ ] API key verification succeeds.
- [ ] Dashboard onboarding checklist reaches the first useful state.
- [ ] User creates or reads at least one table row.
- [ ] User creates a storage bucket and completes upload/download if storage is in their use case.
- [ ] User completes one AI relay request if AI relay is in their use case.
- [ ] Billing checkout path is verified when the user is expected to pay or trial-convert.
- [ ] Support owner records the first friction point and the first successful outcome.

## Launch Desk

Run this during the first 2 hours after invites are sent:

- [ ] Watch API error rate and latency.
- [ ] Watch Postgres connection health and slow queries.
- [ ] Watch Redis connectivity and rate-limit behavior.
- [ ] Watch object storage upload/download errors.
- [ ] Watch auth delivery, SMS delivery, payment callback, and AI relay failures.
- [ ] Check support channel every 10 minutes.
- [ ] Record any incident with start time, affected user, affected feature, mitigation, and owner.

## Daily Review

For the first 3 launch days, record:

- Invites sent.
- Registrations completed.
- Projects created.
- API keys verified.
- First successful table operation.
- First successful storage operation.
- First successful AI relay operation.
- Checkout starts and paid conversions.
- Support tickets opened and resolved.
- Top 3 product friction points.
- Top 3 missing docs or onboarding copy issues.

## Pause Conditions

Pause new invites if any of these happen:

- Production signup is unavailable or verification delivery is unreliable.
- Payment checkout or callback creates incorrect order state.
- Storage upload/download fails for more than one first-batch user.
- AI relay returns repeated provider failures for first-batch use cases.
- API error rate, latency, or database health creates user-visible instability.
- Support owner cannot respond to active first-batch users in the promised window.

## Exit Criteria

The first batch is complete when:

- At least 3 of 5 invited users complete signup and create a project.
- At least 2 users reach their first successful useful action.
- No open P0 or P1 launch incidents remain.
- Pricing, support, and onboarding copy have been adjusted for the most common first-batch friction.
- Founder or business owner approves either the next invite wave or a pause for fixes.

## Evidence To Keep

- `outputs/commercial-go-live-report.md`
- `outputs/commercial-readiness-report.md`
- `outputs/commercial-approval-checklist.md`
- First-batch invite tracker in the approved private workspace.
- Support and incident notes in the approved private workspace.
- Non-secret product observations can be copied into future roadmap or release notes.
