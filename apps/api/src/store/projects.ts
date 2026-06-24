import type { Pool } from "pg";
import type {
  CreateApiKeyInput,
  CreateProjectInput,
  CreatedProjectApiKey,
  LingBaseProject,
  ProjectApiKey,
} from "@lingbase/shared";
import { createProjectApiKeySecret, getApiKeyPrefix } from "../api-keys.js";
import { createId } from "./helpers.js";

export class ProjectStore {
  constructor(private readonly pool: Pool, private readonly apiKeyPepper: string) {}

  async listProjects(ownerAccountId?: string): Promise<LingBaseProject[]> {
    if (ownerAccountId) {
      const result = await this.pool.query(
        `select id, name, region, status, owner_account_id, created_at from lingbase_control.projects where owner_account_id = $1 and status = 'active' order by created_at desc`,
        [ownerAccountId]
      );
      return result.rows.map(mapProjectRow);
    }
    const result = await this.pool.query(
      `select id, name, region, status, owner_account_id, created_at from lingbase_control.projects order by created_at desc`
    );
    return result.rows.map(mapProjectRow);
  }

  async createProject(input: CreateProjectInput, ownerAccountId?: string): Promise<LingBaseProject> {
    const result = await this.pool.query(
      `insert into lingbase_control.projects (id, name, region, owner_account_id) values ($1, $2, $3, $4) returning id, name, region, status, owner_account_id, created_at`,
      [createId("proj"), input.name, input.region ?? "local", ownerAccountId ?? null]
    );
    return mapProjectRow(result.rows[0]!);
  }

  async getProject(projectId: string): Promise<LingBaseProject | undefined> {
    const result = await this.pool.query(
      `select id, name, region, status, owner_account_id, created_at from lingbase_control.projects where id = $1`,
      [projectId]
    );
    const row = result.rows[0];
    return row ? mapProjectRow(row) : undefined;
  }

  async listApiKeys(projectId: string): Promise<ProjectApiKey[]> {
    const result = await this.pool.query(
      `select id, project_id, name, key_prefix, scopes, created_at, last_used_at, revoked_at from lingbase_control.project_api_keys where project_id = $1 and revoked_at is null order by created_at desc`,
      [projectId]
    );
    return result.rows.map(mapApiKeyRow);
  }

  async createApiKey(projectId: string, input: CreateApiKeyInput): Promise<CreatedProjectApiKey> {
    const { rawKey, prefix, hash } = createProjectApiKeySecret(this.apiKeyPepper);
    const result = await this.pool.query(
      `insert into lingbase_control.project_api_keys (id, project_id, name, key_hash, key_prefix, scopes) values ($1, $2, $3, $4, $5) returning id, project_id, name, key_prefix, scopes, created_at, last_used_at, revoked_at`,
      [createId("pk"), projectId, input.name, hash, prefix]
    );
    return { ...mapApiKeyRow(result.rows[0]!), rawKey };
  }

  async revokeApiKey(projectId: string, keyId: string): Promise<boolean> {
    const result = await this.pool.query(
      `update lingbase_control.project_api_keys set revoked_at = now() where id = $1 and project_id = $2 and revoked_at is null`,
      [keyId, projectId]
    );
    return (result.rowCount ?? 0) > 0;
  }
}

function mapProjectRow(row: { id: string; name: string; region: string; status: string; owner_account_id: string | null; created_at: Date }) {
  return {
    id: row.id,
    name: row.name,
    region: row.region as LingBaseProject["region"],
    status: row.status as LingBaseProject["status"],
    ...(row.owner_account_id ? { ownerAccountId: row.owner_account_id } : {}),
    createdAt: row.created_at.toISOString()
  };
}

function mapApiKeyRow(row: { id: string; project_id: string; name: string; key_prefix: string; scopes: string[] | null; created_at: Date; last_used_at: Date | null; revoked_at: Date | null }): ProjectApiKey {
  return {
    id: row.id,
    projectId: row.project_id,
    name: row.name,
    prefix: row.key_prefix,
    scopes: (row.scopes ?? ["read", "write"]) as import("@lingbase/shared").ApiKeyScope[],
    createdAt: row.created_at.toISOString(),
    ...(row.last_used_at ? { lastUsedAt: row.last_used_at.toISOString() } : {}),
    ...(row.revoked_at ? { revokedAt: row.revoked_at.toISOString() } : {})
  };
}
