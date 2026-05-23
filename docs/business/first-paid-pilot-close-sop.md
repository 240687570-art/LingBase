# Basevora First Paid Pilot Close SOP

## Objective

Close the first controlled paid pilot without pretending Basevora is fully open self-serve.

Position:

```text
首批付费试点，Founder-led，30 天，范围明确，按真实项目验证。
```

## Close Path

1. Lead replies to warmup poster.
2. Qualify using `first-pilot-lead-intake.md`.
3. If score is 8 or higher, schedule a 20-minute discovery call.
4. After the call, send a one-page pilot scope.
5. Generate an Alipay payment link from Dashboard `账单支付`.
6. Confirm payment manually in the order list.
7. Schedule kickoff.
8. Run weekly review.
9. At day 25, decide: expand, renew, convert to private deployment, or stop.

## One-Page Pilot Scope Template

```text
Basevora 30 天付费试点范围

客户：
项目：
负责人：
试点周期：
试点金额：

一、试点目标
- 

二、本轮范围
- 

三、不包含范围
- 

四、成功指标
- 

五、双方负责人
- 客户侧：
- Basevora：

六、付款和启动
- 付款方式：支付宝付款链接
- 启动条件：付款完成后安排启动会
- 启动会时间：
```

## Payment Message

```text
我这边先按我们确认的 30 天试点范围生成付款链接。

付款完成后，我们约一次 30 分钟启动会，把试点目标、账号、数据边界、交付节奏和第一周任务确认下来。

付款链接：
```

## Kickoff Checklist

```text
试点启动会清单

1. 确认试点目标和成功指标
2. 确认第一周要接入的项目
3. 确认账号、域名、短信、邮件、OSS、AI 中转或支付的配置边界
4. 确认不包含的能力
5. 确认每周复盘时间
6. 确认客户侧负责人和 Basevora 负责人
7. 确认风险和回滚方式
```

## Weekly Review Template

```text
Basevora 付费试点周复盘

本周目标：
已完成：
阻塞：
客户侧需要配合：
Basevora 下周动作：
是否影响试点成功指标：
```

## Close Criteria

Paid pilot is successful if at least 3 are true:

- Customer used Basevora in a real project flow.
- Customer created or managed a project, API key, table, auth flow, storage bucket, AI relay, or payment flow.
- Customer agrees the platform reduces delivery setup time.
- Customer has a next project or expansion scope.
- Customer is willing to renew, expand, or move to private deployment.

## Risks To Avoid

- Do not sell unlimited custom development inside the pilot.
- Do not promise WeChat Pay automatic callback before it is implemented.
- Do not open public signup for unknown users yet.
- Do not give production secrets to customer-side browser code.
- Do not accept vague pilots without a real project owner.
