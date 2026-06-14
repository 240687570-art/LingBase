import type { Pool } from "pg";
import type {
  CodexRun, CodexRunHistoryItem, CodexSandboxRun, CodexSandboxApplyResult,
  ForgeRunPhaseStatus, CodexRunCapability, CodexRunRepositoryKind
} from "@lingbase/shared";

export class ForgeStore {
  constructor(private readonly pool: Pool) {}

  async createForgeRun(run: CodexRun): Promise<CodexRun> {
    const payload = run;
    const patchCount = payload.patches?.length ?? 0;
    const verificationCount = payload.verification?.length ?? 0;
    const repairStatus: ForgeRunPhaseStatus = payload.phases?.find((p: { id: string }) => p.id === "repair")?.status ?? "manual";
    await this.pool.query(
      `insert into lingbase_control.forge_runs (id, project_id, objective, repository_kind, table_name, capabilities, patch_count, verification_count, repair_status, run_payload) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [run.id ?? run.forgeRunId ?? run.codexRunId, payload.projectId ?? null, payload.objective, payload.repositoryKind, payload.tableName, JSON.stringify(payload.capabilities ?? []), patchCount, verificationCount, repairStatus, JSON.stringify(payload)]
    );
    return payload;
  }

  async listForgeRunHistory(limit = 20): Promise<CodexRunHistoryItem[]> {
    const result = await this.pool.query(
      `select id, project_id, objective, repository_kind, table_name, capabilities, patch_count, verification_count, repair_status, created_at from lingbase_control.forge_runs order by created_at desc limit $1`,
      [limit]
    );
    return result.rows.map(mapForgeRunHistory);
  }

  async getForgeRun(runId: string): Promise<CodexRun | undefined> {
    const result = await this.pool.query(
      `select run_payload, created_at from lingbase_control.forge_runs where id = $1`,
      [runId]
    );
    const row = result.rows[0];
    if (!row) return undefined;
    const payload = typeof row.run_payload === "string" ? JSON.parse(row.run_payload) : row.run_payload;
    return { ...payload, createdAt: payload.createdAt ?? row.created_at?.toISOString?.() ?? row.created_at };
  }

  async createForgeSandboxRun(sandboxRun: CodexSandboxRun): Promise<CodexSandboxRun> {
    await this.pool.query(
      `insert into lingbase_control.forge_sandbox_runs (id, forge_run_id, status, patch_status, command_status, run_payload) values ($1,$2,$3,$4,$5,$6)`,
      [sandboxRun.id, sandboxRun.forgeRunId ?? sandboxRun.codexRunId, sandboxRun.status, sandboxRun.patchStatus, sandboxRun.commandStatus, JSON.stringify(sandboxRun)]
    );
    return sandboxRun;
  }

  async listForgeSandboxRuns(forgeRunId: string, limit = 10): Promise<CodexSandboxRun[]> {
    const result = await this.pool.query(
      `select run_payload, created_at from lingbase_control.forge_sandbox_runs where forge_run_id = $1 order by created_at desc limit $2`,
      [forgeRunId, limit]
    );
    return result.rows.map((row: { run_payload: string | object; created_at: Date }) => {
      const payload = typeof row.run_payload === "string" ? JSON.parse(row.run_payload) : row.run_payload;
      return { ...payload, forgeRunId: payload.forgeRunId ?? payload.codexRunId, createdAt: payload.createdAt ?? row.created_at?.toISOString?.() ?? row.created_at };
    });
  }

  async createForgeSandboxApplyRun(applyResult: CodexSandboxApplyResult): Promise<CodexSandboxApplyResult> {
    await this.pool.query(
      `insert into lingbase_control.forge_sandbox_apply_runs (id, forge_run_id, sandbox_run_id, status, actor_type, actor_id, actor_email, run_payload) values ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [applyResult.id, applyResult.forgeRunId ?? applyResult.codexRunId, applyResult.sandboxRunId, applyResult.status, applyResult.actor?.type ?? null, applyResult.actor?.id ?? null, applyResult.actor?.email ?? null, JSON.stringify(applyResult)]
    );
    return applyResult;
  }

  async listForgeSandboxApplyRuns(forgeRunId: string, sandboxRunId: string, limit = 10): Promise<CodexSandboxApplyResult[]> {
    const result = await this.pool.query(
      `select run_payload, created_at from lingbase_control.forge_sandbox_apply_runs where forge_run_id = $1 and sandbox_run_id = $2 order by created_at desc limit $3`,
      [forgeRunId, sandboxRunId, limit]
    );
    return result.rows.map((row: { run_payload: string | object; created_at: Date }) => {
      const payload = typeof row.run_payload === "string" ? JSON.parse(row.run_payload) : row.run_payload;
      return { ...payload, forgeRunId: payload.forgeRunId ?? payload.codexRunId, createdAt: payload.createdAt ?? row.created_at?.toISOString?.() ?? row.created_at };
    });
  }
}

function mapForgeRunHistory(row: {
  id: string; project_id: string | null; objective: string; repository_kind: CodexRunRepositoryKind;
  table_name: string; capabilities: CodexRunCapability[]; patch_count: number;
  verification_count: number; repair_status: CodexRunPhaseStatus; created_at: Date;
}): CodexRunHistoryItem {
  return {
    id: row.id, objective: row.objective, repositoryKind: row.repository_kind,
    ...(row.project_id ? { projectId: row.project_id } : {}),
    tableName: row.table_name, capabilities: row.capabilities,
    patchCount: row.patch_count, verificationCount: row.verification_count,
    repairStatus: row.repair_status, createdAt: row.created_at.toISOString()
  };
}
