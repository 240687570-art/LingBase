import type { Pool } from "pg";
import type { VerifiedProjectApiKey } from "@lingbase/shared";
import { hashApiKey } from "../api-keys.js";

export class ApiKeyStore {
  constructor(private readonly pool: Pool, private readonly apiKeyPepper: string) {}

  async verifyApiKey(projectId: string, rawKey: string): Promise<VerifiedProjectApiKey | undefined> {
    const result = await this.pool.query(
      `select id, project_id, name, key_hash, key_prefix, scopes, created_at, last_used_at, revoked_at from lingbase_control.project_api_keys where project_id = $1 and revoked_at is null`,
      [projectId]
    );
    const targetHash = hashApiKey(rawKey, this.apiKeyPepper);
    const row = result.rows.find((r: { key_hash: string }) => r.key_hash === targetHash);
    if (!row) {
      return undefined;
    }
    await this.pool.query(`update lingbase_control.project_api_keys set last_used_at = now() where id = $1`, [row.id]);
    return { id: row.id, projectId: row.project_id, name: row.name, prefix: row.key_prefix, scopes: (row.scopes ?? ["read", "write"]) as import("@lingbase/shared").ApiKeyScope[] };
  }
}
