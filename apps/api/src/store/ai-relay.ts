import type { Pool } from "pg";
import type { AiRelayUsageRecord, AiRelayUsageSummary } from "@lingbase/shared";
import { createId } from "./helpers.js";

export class AiRelayStore {
  constructor(private readonly pool: Pool) {}

  async createAiRelayRequest(input: {
    projectId: string; accountId?: string; provider: AiRelayUsageRecord["provider"];
    model?: string; status: AiRelayUsageRecord["status"]; upstreamStatus?: number;
    promptTokensEstimate: number; completionTokensEstimate: number;
    totalTokensEstimate: number; latencyMs: number; errorCode?: string;
  }): Promise<AiRelayUsageRecord> {
    const result = await this.pool.query(
      `insert into lingbase_control.ai_relay_requests (id, project_id, account_id, provider, model, status, upstream_status, prompt_tokens_estimate, completion_tokens_estimate, total_tokens_estimate, latency_ms, error_code) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning id, project_id, account_id, provider, model, status, upstream_status, prompt_tokens_estimate, completion_tokens_estimate, total_tokens_estimate, latency_ms, error_code, created_at`,
      [createId("ai"), input.projectId, input.accountId ?? null, input.provider, input.model ?? null, input.status, input.upstreamStatus ?? null, input.promptTokensEstimate, input.completionTokensEstimate, input.totalTokensEstimate, input.latencyMs, input.errorCode ?? null]
    );
    return mapAiRelayRow(result.rows[0]!);
  }

  async listAiRelayRequests(projectId: string, limit = 50): Promise<AiRelayUsageRecord[]> {
    const result = await this.pool.query(
      `select id, project_id, account_id, provider, model, status, upstream_status, prompt_tokens_estimate, completion_tokens_estimate, total_tokens_estimate, latency_ms, error_code, created_at from lingbase_control.ai_relay_requests where project_id = $1 order by created_at desc limit $2`,
      [projectId, limit]
    );
    return result.rows.map(mapAiRelayRow);
  }

  async getAiRelayUsageSummary(projectId: string): Promise<AiRelayUsageSummary> {
    const result = await this.pool.query(
      `select count(*)::text as request_count, count(*) filter (where status = 'success')::text as success_count, count(*) filter (where status = 'upstream_error')::text as upstream_error_count, coalesce(sum(prompt_tokens_estimate), 0)::text as prompt_tokens_estimate, coalesce(sum(completion_tokens_estimate), 0)::text as completion_tokens_estimate, coalesce(sum(total_tokens_estimate), 0)::text as total_tokens_estimate from lingbase_control.ai_relay_requests where project_id = $1`,
      [projectId]
    );
    const row = result.rows[0];
    return {
      projectId,
      requestCount: Number(row?.request_count ?? 0),
      successCount: Number(row?.success_count ?? 0),
      upstreamErrorCount: Number(row?.upstream_error_count ?? 0),
      promptTokensEstimate: Number(row?.prompt_tokens_estimate ?? 0),
      completionTokensEstimate: Number(row?.completion_tokens_estimate ?? 0),
      totalTokensEstimate: Number(row?.total_tokens_estimate ?? 0)
    };
  }

  async getAiRelayAccountTokenUsage(accountId: string, since: Date): Promise<number> {
    const result = await this.pool.query(
      `select coalesce(sum(total_tokens_estimate), 0)::text as total from lingbase_control.ai_relay_requests where account_id = $1 and created_at >= $2`,
      [accountId, since]
    );
    return Number(result.rows[0]?.total ?? 0);
  }
}

function mapAiRelayRow(row: {
  id: string; project_id: string; account_id: string | null; provider: AiRelayUsageRecord["provider"];
  model: string | null; status: AiRelayUsageRecord["status"]; upstream_status: number | null;
  prompt_tokens_estimate: number; completion_tokens_estimate: number;
  total_tokens_estimate: number; latency_ms: number; error_code: string | null; created_at: Date;
}): AiRelayUsageRecord {
  return {
    id: row.id, projectId: row.project_id, ...(row.account_id ? { accountId: row.account_id } : {}),
    provider: row.provider, ...(row.model ? { model: row.model } : {}), status: row.status,
    ...(row.upstream_status ? { upstreamStatus: row.upstream_status } : {}),
    promptTokensEstimate: row.prompt_tokens_estimate, completionTokensEstimate: row.completion_tokens_estimate,
    totalTokensEstimate: row.total_tokens_estimate, latencyMs: row.latency_ms,
    ...(row.error_code ? { errorCode: row.error_code } : {}), createdAt: row.created_at.toISOString()
  };
}
