# Private Deployment Discovery Questionnaire

Purpose:

- Learn whether LingBase private deployment solves a real customer problem.
- Avoid pricing, SLA, compliance, or production promises before founder approval.
- Identify operational requirements for the Private Deployment Pilot package.

Target customer:

- Chinese SME or internal team that wants backend capability inside its own environment.
- Team that cares about data control, notification delivery, and handover.

## Qualification

1. What kind of product or internal system are you building?
2. Why do you want private deployment instead of a hosted SaaS backend?
3. Who owns infrastructure operations on your side?
4. Do you already run Docker-based services?
5. Is this for a prototype, internal production system, or customer-facing product?

## Data And Compliance

1. What data will the application store?
2. Are there data residency, customer contract, or internal audit requirements?
3. Does the system need tenant isolation across customers or departments?
4. Who can access production data?
5. What logs or audit records do you expect from Auth and admin actions?

## Runtime Environment

1. Where would LingBase run: office server, private cloud, Alibaba Cloud, Tencent Cloud, Huawei Cloud, or another host?
2. Can the environment run Docker Compose?
3. What Postgres version or managed database do you prefer?
4. Do you already operate Redis or S3-compatible object storage?
5. What backup and restore expectations do you have?

## Notification Delivery

1. How do you send email, SMS, or enterprise messages today?
2. Do you prefer LingBase to call your internal notification gateway through signed webhooks?
3. Do you need Aliyun, Tencent Cloud, private SMTP, WeCom, DingTalk, or another provider?
4. Who owns SMS signatures, sender domains, and provider credentials?
5. How should failed delivery be retried or escalated?

## Developer Workflow

1. Who will use the Dashboard?
2. Who will use the SDK?
3. Do developers need generated examples for Auth, Database, Storage, or AI schema prompts?
4. Do you need multiple projects, environments, or customer workspaces?
5. What handover docs would make the system maintainable for your team?

## Buying And Pilot Fit

1. What would make a private deployment pilot successful?
2. What must be proven before payment?
3. Who approves vendor selection?
4. Do you need an annual license, deployment service, support package, or custom integration?
5. What timeline would be realistic for a small pilot?

## Internal Notes

Do not promise:

- Final price.
- SLA.
- Compliance readiness.
- Public SaaS availability.
- Completed Docker E2E verification before it runs.

Capture:

- Environment constraints.
- Provider preferences.
- Must-have features.
- Handover requirements.
- Approval process and buying timeline.
