import type { Pool } from "pg";
import type {
  CreatePlatformAccountInput,
  PlatformAccount,
  PlatformSession,
  PlatformSignInInput,
} from "@lingbase/shared";
import { createOpaqueSecret, hashApiKey } from "../api-keys.js";
import { hashPassword, verifyPassword } from "../passwords.js";
import { createId } from "./helpers.js";

function mapPlatformAccount(row: { id: string; email: string; role: string; status: string; plan: string; created_at: Date; last_sign_in_at: Date | null }): import("@lingbase/shared").PlatformAccount {
  return { id: row.id, email: row.email, role: row.role as "user" | "admin", status: row.status as "active" | "disabled", plan: row.plan as "free" | "paid" | "private" | "enterprise", createdAt: row.created_at.toISOString(), ...(row.last_sign_in_at ? { lastSignInAt: row.last_sign_in_at.toISOString() } : {}) };
}

export class PlatformStore {
  private readonly pool: Pool;
  private readonly apiKeyPepper: string;
  private readonly sessionTtlSeconds: number;

  constructor(pool: Pool, apiKeyPepper: string, sessionTtlSeconds: number) {
    this.pool = pool;
    this.apiKeyPepper = apiKeyPepper;
    this.sessionTtlSeconds = sessionTtlSeconds;
  }

  async createPlatformAccount(input: CreatePlatformAccountInput): Promise<PlatformAccount> {
    const email = input.email.trim().toLowerCase();
    const result = await this.pool.query(
      `insert into lingbase_control.platform_accounts (id, email, password_hash, role, plan, status) values ($1, $2, $3, $4, $5, 'active') returning id, email, role, status, plan, created_at, last_sign_in_at`,
      [createId("acct"), email, hashPassword(input.password), input.role ?? "user", input.plan ?? "free"]
    );
    return mapPlatformAccount(result.rows[0]!);
  }

  async signInPlatformAccount(input: PlatformSignInInput): Promise<PlatformSession | undefined> {
    const email = input.email.trim().toLowerCase();
    const accountResult = await this.pool.query(
      `select id, email, password_hash, role, status, plan, created_at, last_sign_in_at from lingbase_control.platform_accounts where lower(email) = lower($1)`,
      [email]
    );
    const accountRow = accountResult.rows[0];
    if (!accountRow || accountRow.status !== "active" || !accountRow.password_hash) return undefined;
    if (!verifyPassword(input.password, accountRow.password_hash)) return undefined;
    await this.pool.query(`update lingbase_control.platform_accounts set last_sign_in_at = now() where id = $1`, [accountRow.id]);
    const accessToken = createOpaqueSecret("bv_platform");
    const expiresAt = new Date(Date.now() + this.sessionTtlSeconds * 1000);
    await this.pool.query(`insert into lingbase_control.platform_sessions (id, account_id, token_hash, expires_at) values ($1, $2, $3, $4)`, [createId('psess'), accountRow.id, hashApiKey(accessToken, this.apiKeyPepper), expiresAt]);
    return { account: mapPlatformAccount({ ...accountRow, last_sign_in_at: new Date() }), accessToken, expiresAt: expiresAt.toISOString() };
  }

  async verifyPlatformSession(accessToken: string): Promise<PlatformAccount | undefined> {
    const tokenHash = hashApiKey(accessToken, this.apiKeyPepper);
    const result = await this.pool.query(
      `select s.id as session_id, s.expires_at, a.id, a.email, a.role, a.status, a.plan, a.created_at, a.last_sign_in_at from lingbase_control.platform_sessions s join lingbase_control.platform_accounts a on a.id = s.account_id where s.token_hash = $1 and s.revoked_at is null and s.expires_at > now() and a.status = 'active'`,
      [tokenHash]
    );
    const row = result.rows[0];
    return row ? mapPlatformAccount(row) : undefined;
  }

  async getPlatformAccount(accountId: string): Promise<PlatformAccount | undefined> {
    const result = await this.pool.query(
      `select id, email, role, status, plan, created_at, last_sign_in_at from lingbase_control.platform_accounts where id = $1`,
      [accountId]
    );
    const row = result.rows[0];
    return row ? mapPlatformAccount(row) : undefined;
  }

  async countOwnedProjects(ownerAccountId: string): Promise<number> {
    const result = await this.pool.query(
      `select count(*)::text as count from lingbase_control.projects where owner_account_id = $1 and status = 'active'`,
      [ownerAccountId]
    );
    return Number(result.rows[0]?.count ?? 0);
  }
}
