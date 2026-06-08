# Basevora First Customer Intake

Status: current internal intake for controlled commercial testing.

## Goal

Turn known customer conversations into qualified founder-led commercial opportunities.

Do not optimize for volume yet. Optimize for signal:

- Real project.
- Real owner.
- Clear delivery pain.
- Can pay if the commercial value is clear.

## Qualification Score

Score each customer from 0 to 10.

| Field | Score |
| --- | ---: |
| Has a real AI app, mini app, SaaS, internal tool, or private deployment project | 0-2 |
| Has an owner who can join a 20-minute call | 0-2 |
| Has current pain in backend, auth, data, storage, AI relay, payment, or delivery handover | 0-2 |
| Has a near-term launch, demo, or customer delivery deadline | 0-2 |
| Can accept a paid 30-day commercial package if the scope is clear | 0-2 |

Decision:

- 8-10: invite to a 20-minute commercial discovery call.
- 5-7: keep warm, ask for project detail before scheduling.
- 0-4: do not sell now.

## Intake Fields

```text
Customer name:
Company/team:
Contact:
Source: known contact / referral / existing customer conversation / other
Project type: AI app / mini app / SaaS / internal tool / private deployment / other
Current stage: idea / demo / internal test / customer waiting / production
Main pain:
Deadline:
Decision owner:
Budget signal:
Qualification score:
Next action:
```

## First Reply Template

```text
可以，我先确认几个点，判断是否适合受控商用：

1. 你们现在做的是 AI 应用、小程序、SaaS，还是客户私有化项目？
2. 这个项目现在是 Demo、内测，还是已经有客户在等上线？
3. 目前最卡的是后端数据、登录认证、文件存储、AI 调用、支付，还是交付上线流程？
4. 如果商用验证跑通，你们希望 2 周内看到什么结果？
```

## 20-Minute Discovery Call Agenda

```text
0-3 分钟：确认项目和当前阶段
3-8 分钟：确认最卡的交付问题
8-13 分钟：映射 Basevora 能接住的能力
13-17 分钟：定义 30 天商用范围和成功指标
17-20 分钟：确认下一步：报价、付款链接、启动会
```

## Qualified Customer Message

```text
这个项目适合进入首批商用交付。

建议先按 30 天商用验证推进，范围不做大：只围绕你们当前最卡的交付链路，把项目、密钥、数据表、认证、文件、AI 中转、支付或上线交接其中最关键的部分跑通。

如果你确认范围，我们这边发商用报价和付款链接，然后约一次启动会。
```

## Not-Ready Reply

```text
我理解，目前看你们还不太适合直接进商用交付。

建议先把真实项目、负责人、上线时间和最卡的交付问题明确下来。等这些确定后，我们再判断 Basevora 是否能接住这一轮。
```

## Next Action Rules

- If score is 8 or higher: schedule a call within 48 hours.
- If score is 5 to 7: ask for screenshots, workflow, or current project notes.
- If the customer only compares free database hosting: do not push the package.
- If the customer asks for price first: send the 30-day commercial framing, then ask for project scope.
- If the customer wants a demo: use the Dashboard quickstart plus AI control console, then move to scope.
