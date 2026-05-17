# Template Row Preview Smoke Path

Purpose:

- Verify that a China app template can become real app tables with seed rows.
- Give operators a repeatable path from template creation to Database row preview.
- Keep the check local and non-secret so future AI staff or handover accounts can run it.

## Automated Check

Run:

```bash
npm run test:template-preview
```

Expected results:

- If the LingBase API is not running, the command prints a skipped message.
- If the API is running but Postgres is unavailable, the command prints a skipped message.
- If API and Postgres are available, the command creates a temporary project, creates a project API key, creates `app_members` and `app_member_orders`, inserts one demo member row, lists generated tables, and confirms `app_members` preview rows include the seeded member.

Each run writes the latest non-secret result to:

```text
docs/operations/smoke-check-results.json
```

AI Control reads this file so future operators can see whether the last run passed, skipped, or failed without rerunning the command first.
The file also keeps up to five recent history entries for this smoke check so operators can compare repeated local outcomes.

This check does not require cloud credentials, paid providers, public domains, or production secrets.

## Manual Dashboard Path

Use this when presenting the product at `http://localhost:4301/`.

1. Open `开始接入` and create or select a demo project.
2. Open `API 密钥`, create a project key, paste the raw key into the verification input, and verify it.
3. Open `AI 建表`.
4. Choose `小程序会员`, `私域电商`, `企业工单`, or `知识库助手`.
5. Click `创建模板表`.
6. Confirm the Dashboard switches to `数据表`.
7. Confirm the green guided callout names the template first table.
8. Confirm the first generated table is highlighted.
9. Click `预览` on another generated table.
10. Confirm the row preview heading changes to that table name and the row count is shown.

## Pass Criteria

- Template creation can be repeated without failing on existing tables.
- Generated tables are visible in the Database panel.
- At least one generated table has seed rows available in the preview area.
- The operator can switch preview tables without leaving the Database panel.
- SDK handoff copy in `AI 建表` points to the same first table shown in Database.

## Remediation

Use this path when the latest result is `skipped` or `failed`:

1. Confirm the API is running at `http://localhost:4300`.
2. Start Postgres through Docker Compose or provide a valid `DATABASE_URL`.
3. Run `npm run test:template-preview` again after Postgres is reachable.
4. If Docker is unavailable on this machine, keep the result marked `skipped`.
5. Use the manual Dashboard path only for UI walkthroughs until data-plane verification is available.

Escalate to the Reliability Operator when Postgres, Docker, or customer deployment credentials are required.

## Demo Talk Track

Say:

LingBase does not stop at generating a schema suggestion. It creates starter tables, inserts demo rows, guides the operator to the first useful table, and lets the customer inspect the actual backend data before any frontend code is written.

## Guardrails

- Do not expose raw API keys during recorded demos.
- Do not claim Docker E2E is complete until Docker verification runs.
- Do not promise hosted production readiness, ICP approval, SLA, billing, or compliance status from this smoke path.
- Treat skipped smoke output as an environment blocker, not a product pass.
