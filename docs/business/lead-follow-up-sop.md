# Basevora Lead Follow-Up SOP

Purpose: turn every interested reply into a clear next step within 10 minutes, without over-promising product maturity.

## Lead Status

Use these statuses in the lead board or CRM:

- `not_contacted`: not yet invited.
- `invited`: message sent.
- `replied`: person replied but not qualified.
- `qualified`: real project, owner, and timeline confirmed.
- `call_scheduled`: 20-minute call booked.
- `scope_sent`: one-page scope sent.
- `payment_sent`: Alipay or agreed payment path sent.
- `kickoff_scheduled`: payment or written confirmation received.
- `active_delivery`: project is being onboarded.
- `won`: commercial order paid or converted.
- `lost`: not a fit, no budget, no project, or no reply after follow-up.

## 10-Minute First Reply Rule

When someone replies, answer within 10 minutes if possible.

First reply:

```text
收到。我先确认几个点，判断 Basevora 适不适合你这个项目：项目类型、现在阶段、最卡的环节、两周内目标、有没有明确负责人。
```

Then send the five questions from `docs/business/first-user-invite-message-pack.md`.

## Qualification Score

Score each lead from 0 to 10:

- Real project or customer: 0 to 2.
- Clear owner: 0 to 2.
- Needs Basevora core capability: 0 to 2.
- Two-week result expectation: 0 to 2.
- Willing to pay or become serious design partner: 0 to 2.

Decision:

- 8 to 10: schedule a call.
- 5 to 7: ask one clarifying question, then decide.
- 0 to 4: politely park the lead.

## 20-Minute Call Agenda

```text
0-3 min: confirm project and current blocker.
3-8 min: map required capabilities: project, API key, data, auth, storage, AI relay, email/SMS, payment.
8-13 min: define first-week scope.
13-17 min: define success criteria and what customer must provide.
17-20 min: decide next step: commercial scope, payment link, or park.
```

Do not demo every feature. Demo only the path that matches the customer project.

## After-Call Message

If qualified:

```text
我整理一下我们刚才确认的商用范围：目标是【目标】，第一周先接【范围】，成功标准是【标准】。客户侧需要提供【配合项】。

如果这个范围没问题，我下一步给你发一页商用验证确认和付款/开通方式。
```

If not qualified:

```text
这个阶段我先不建议直接进商用验证，因为现在还缺【项目/负责人/时间/验收标准】。等这些明确后再接 Basevora，会更快看到结果。
```

## Payment And Kickoff Path

1. Send `docs/business/first-customer-one-page-order.md` after scope is agreed.
2. Generate payment through the dashboard billing flow if using Alipay.
3. Confirm payment or written approval.
4. Schedule a 30-minute kickoff.
5. Follow `docs/business/customer-onboarding-sop.md`.

## Minimum Kickoff Inputs

Require these before kickoff:

- Customer company or project name.
- Project owner and contact method.
- First project name.
- Required capabilities for week one.
- Whether SMS, email, OSS, AI relay, and payment are needed.
- Data boundary and whether any real user data will be used.
- Acceptance criteria for the first week.

## Support Boundary To Repeat

Use this wording when needed:

```text
受控商用会有创始人协助，但不是无限定制开发。我们会帮你把约定范围跑通；新增业务功能、复杂私有化、合规审计和 24/7 SLA 需要单独评估。
```

## Daily Operating Rhythm

Morning:

- Check replies from yesterday.
- Update lead status.
- Send up to 10 targeted invites.

Afternoon:

- Hold qualification calls.
- Send one-page scope for qualified leads.
- Follow up payment or kickoff items.

Evening:

- Review conversion numbers.
- Record objections.
- Improve invite wording if the same objection appears 3 times.

## Common Objections

`Supabase is free`

```text
对，如果只是个人项目或通用数据库，Supabase 很合适。Basevora 主要解决国内 AI 产品交付里的组合问题：AI 中转、短信邮件、OSS、支付、上线清单和私有化交付流程放在一起。
```

`We can build this ourselves`

```text
可以自建。Basevora 的价值是减少每个项目重复搭基础设施和上线流程的时间，特别是软件团队需要连续交付多个 AI 项目时。
```

`Is it production ready?`

```text
当前已经采用受控开通，但真实客户交付不建议无边界使用。我们会按真实项目定义范围、验收标准和支持边界。
```

`Can we use our own model provider?`

```text
私有化或企业方案可以单独确认。普通项目默认走 Basevora 自己的 AI 中转站，便于额度、风控和成本控制。
```

## Weekly Review

Every Friday, update:

- Contacts invited.
- Reply rate.
- Qualified lead rate.
- Calls booked.
- Commercial scopes sent.
- Payments received.
- Top 3 objections.
- Product gaps discovered from real customers.
