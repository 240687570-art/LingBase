# May 22 Controlled Commercial Readiness

Date: 2026-05-22

Status: ready for controlled paid pilots, not ready for open self-serve public launch.

## What Can Be Sold Now

Basevora can be sold today as a founder-led paid pilot or private deployment starter for AI product teams that need a backend and delivery control plane.

Recommended commercial motion:

- 30-day paid pilot.
- One hosted or customer-owned pilot environment.
- One project with API keys, database tables, Auth email/SMS, OSS file storage, AI relay, backups, health checks, and handover notes.
- Business-hours support.
- Acceptance based on smoke tests, dashboard access, API key flow, data row flow, Auth flow, storage flow, AI relay flow, and backup evidence.

Recommended price anchor:

- Standard pilot: RMB 299 / 30 days.
- Founder-approved first-customer floor: keep RMB 299 / 30 days; reduce scope instead of discounting below cost.
- Continuation: RMB 19/month developer plan, RMB 299/30-day team pilot renewal, or RMB 999/30-day delivery support depending on usage and service level.
- Private deployment annual support/license: RMB 30,000+ / year.

## What Should Not Be Promised Yet

Do not sell Basevora as a fully open self-serve SaaS yet.

Do not promise:

- Public signup at scale.
- Self-serve online payment and automatic subscription upgrades.
- Formal 24/7 SLA.
- Cross-region disaster recovery.
- Legal compliance certification.
- Formal data processing audit.
- ICP completion for `basevora.com`.
- Unlimited AI relay usage.
- Automatic paid-plan enforcement beyond the current free guardrails.

## Production Capabilities Passed

- Public API health.
- HTTPS through `basevora.tokenaicloud.com`.
- Protected dashboard.
- Platform accounts and sessions.
- Free plan project cap.
- Project API key creation and revocation.
- Database table and row APIs.
- Auth email delivery through SMTP.
- Tencent Cloud SMS verification path.
- OSS-backed upload/download/delete path.
- TokenAI-backed AI relay.
- AI relay rate limit.
- AI relay usage ledger.
- Free-account monthly AI relay token cap.
- Redis-backed rate limiting.
- Postgres, Redis, MinIO, nginx, and API containers.
- Daily backup and 10-minute health check timers.

## Security Hardening Completed

- SSH password login is disabled.
- SSH root login is key-only.
- UFW is active.
- Public listening ports are limited to 22, 80, and 443.
- Postgres, Redis, MinIO, API, and Dashboard service ports are not directly exposed to the public internet.
- Unused BaoTa certificate renewal cron entry was disabled.
- System package updates were applied.
- Docker, containerd, Docker Compose plugin, cloud-init, snapd, libpq, distro-info-data, and Intel microcode packages were upgraded.
- No pending apt upgrades remain after hardening.
- No reboot was required by the OS after the update pass.

## Remaining Founder Inputs

- Confirm final customer-facing name and domain migration timing for `basevora.com`.
- Confirm final paid pilot price and discount floor.
- Fill payment collection details.
- Confirm invoice handling.
- Confirm lightweight order form wording.
- Confirm public launch wording.
- Confirm support channel and owner.
- Decide whether SSH should be restricted to a fixed office/home IP in Alibaba Cloud security group.

## Customer-Facing Positioning

Basevora is opening a controlled paid pilot for AI product teams that want to move from demo backend to real delivery. The pilot focuses on getting one production-like path working: project API keys, data tables, user Auth, SMS/email, file storage, AI relay, backups, health checks, and handover.

Basevora is not yet an open public SaaS. Early customers should enter through a scoped pilot with explicit price, support boundary, and acceptance checklist.
