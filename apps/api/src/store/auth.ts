import type { Pool } from "pg";
import type {
  AuthSession, AuthSessionInfo, AuthUser, AuthAuditLog, AuthAuditAction,
  ProjectAuthConfig, RequestedPasswordReset, RequestPasswordResetInput,
  RequestedEmailVerification, RequestEmailVerificationInput,
  RequestedPhoneVerification, RequestPhoneVerificationInput,
  RefreshSessionInput, ConfirmPasswordResetInput,
  ConfirmEmailVerificationInput, ConfirmPhoneVerificationInput,
  SignInInput, SignOutInput, SignUpInput,
  UpdateProjectAuthConfigInput, UpdateAuthUserInput
} from "@lingbase/shared";
import { createOpaqueSecret } from "../api-keys.js";
import { hashPassword, verifyPassword } from "../passwords.js";
import { normalizeSmsPhoneNumber } from "../phone-number.js";
import { createAccessToken } from "../tokens.js";
import { defaultAuthConfig, normalizeAuthConfigUpdate } from "../auth-config.js";
import { createId } from "./helpers.js";

export class AuthStore {
  constructor(
    private readonly pool: Pool,
    private readonly jwtSecret: string,
    private readonly sessionTtlSeconds: number
  ) {}

  async getAuthConfig(projectId: string): Promise<ProjectAuthConfig> {
    const result = await this.pool.query(
      `select project_id, email_password_enabled, sign_up_enabled, session_ttl_seconds, max_active_sessions_per_user, updated_at from lingbase_control.project_auth_configs where project_id = $1`,
      [projectId]
    );
    if (!result.rows[0]) {
      await this.pool.query(
        `insert into lingbase_control.project_auth_configs (project_id) values ($1) on conflict do nothing`,
        [projectId]
      );
      return { ...defaultAuthConfig, projectId, updatedAt: new Date().toISOString() };
    }
    return {
      projectId: result.rows[0].project_id,
      emailPasswordEnabled: result.rows[0].email_password_enabled,
      signUpEnabled: result.rows[0].sign_up_enabled,
      sessionTtlSeconds: result.rows[0].session_ttl_seconds,
      maxActiveSessionsPerUser: result.rows[0].max_active_sessions_per_user,
      updatedAt: result.rows[0].updated_at.toISOString()
    };
  }

  async updateAuthConfig(projectId: string, input: UpdateProjectAuthConfigInput): Promise<ProjectAuthConfig> {
    const update = normalizeAuthConfigUpdate(input);
    const result = await this.pool.query(
      `update lingbase_control.project_auth_configs set email_password_enabled = coalesce($2, email_password_enabled), sign_up_enabled = coalesce($3, sign_up_enabled), session_ttl_seconds = coalesce($4, session_ttl_seconds), max_active_sessions_per_user = coalesce($5, max_active_sessions_per_user), updated_at = now() where project_id = $1 returning project_id, email_password_enabled, sign_up_enabled, session_ttl_seconds, max_active_sessions_per_user, updated_at`,
      [projectId, update.emailPasswordEnabled ?? null, update.signUpEnabled ?? null, update.sessionTtlSeconds ?? null, update.maxActiveSessionsPerUser ?? null]
    );
    const row = result.rows[0]!;
    return {
      projectId: row.project_id, emailPasswordEnabled: row.email_password_enabled,
      signUpEnabled: row.sign_up_enabled, sessionTtlSeconds: row.session_ttl_seconds,
      maxActiveSessionsPerUser: row.max_active_sessions_per_user, updatedAt: row.updated_at.toISOString()
    };
  }

  async createAuthAuditLog(input: {
    projectId: string; actorType: "system" | "api_key" | "auth_user";
    actorId?: string; userId?: string; action: AuthAuditAction; metadata?: Record<string, unknown>;
  }): Promise<AuthAuditLog> {
    const result = await this.pool.query(
      `insert into lingbase_control.auth_audit_logs (id, project_id, actor_type, actor_id, user_id, action, metadata) values ($1,$2,$3,$4,$5,$6,$7) returning id, project_id, actor_type, actor_id, user_id, action, metadata, created_at`,
      [createId("aa"), input.projectId, input.actorType, input.actorId ?? null, input.userId ?? null, input.action, JSON.stringify(input.metadata ?? {})]
    );
    const row = result.rows[0]!;
    return { id: row.id, projectId: row.project_id, actorType: row.actor_type, ...(row.actor_id ? { actorId: row.actor_id } : {}), ...(row.user_id ? { userId: row.user_id } : {}), action: row.action, metadata: row.metadata, createdAt: row.created_at.toISOString() };
  }

  async listAuthUsers(projectId: string): Promise<AuthUser[]> {
    const result = await this.pool.query(
      `select id, project_id, email, phone_number, status, created_at, last_sign_in_at, email_verified_at, phone_verified_at from lingbase_control.auth_users where project_id = $1 order by created_at desc`,
      [projectId]
    );
    return result.rows.map(mapAuthUser);
  }

  async signUp(projectId: string, input: SignUpInput): Promise<AuthSession> {
    const email = input.email.trim().toLowerCase();
    const userResult = await this.pool.query(
      `insert into lingbase_control.auth_users (id, project_id, email, password_hash) values ($1,$2,$3,$4) returning id, project_id, email, phone_number, status, created_at, last_sign_in_at, email_verified_at, phone_verified_at`,
      [createId("au"), projectId, email, hashPassword(input.password)]
    );
    return this.createSession(projectId, userResult.rows[0]!);
  }

  async signIn(projectId: string, input: SignInInput): Promise<AuthSession | undefined> {
    const email = input.email.trim().toLowerCase();
    const result = await this.pool.query(
      `select id, project_id, email, phone_number, status, created_at, last_sign_in_at, email_verified_at, phone_verified_at, password_hash from lingbase_control.auth_users where project_id = $1 and lower(email) = lower($2)`,
      [projectId, email]
    );
    const user = result.rows[0];
    if (!user || user.status !== "active" || !user.password_hash) return undefined;
    if (!verifyPassword(input.password, user.password_hash)) return undefined;
    await this.pool.query(`update lingbase_control.auth_users set last_sign_in_at = now() where id = $1`, [user.id]);
    return this.createSession(projectId, user);
  }

  async listAuthUserSessions(projectId: string, userId: string): Promise<AuthSessionInfo[]> {
    const result = await this.pool.query(
      `select id, created_at, expires_at, revoked_at from lingbase_control.auth_sessions where project_id = $1 and user_id = $2 and revoked_at is null order by created_at desc`,
      [projectId, userId]
    );
    return result.rows.map((row) => ({ id: row.id, projectId, userId, createdAt: row.created_at.toISOString(), expiresAt: row.expires_at.toISOString(), revokedAt: row.revoked_at ? row.revoked_at.toISOString() : null }));
  }

  async listAuthAuditLogs(projectId: string, limit = 50): Promise<AuthAuditLog[]> {
    const result = await this.pool.query(
      `select id, project_id, actor_type, actor_id, user_id, action, metadata, created_at from lingbase_control.auth_audit_logs where project_id = $1 order by created_at desc limit $2`,
      [projectId, limit]
    );
    return result.rows.map((row: { id: string; project_id: string; actor_type: string; actor_id: string | null; user_id: string | null; action: string; metadata: Record<string, unknown>; created_at: Date }) => ({
      id: row.id, projectId: row.project_id, actorType: row.actor_type as "system" | "api_key" | "auth_user",
      ...(row.actor_id ? { actorId: row.actor_id } : {}), ...(row.user_id ? { userId: row.user_id } : {}),
      action: row.action as AuthAuditAction, metadata: row.metadata, createdAt: row.created_at.toISOString()
    }));
  }

  private async createSession(projectId: string, user: { id: string; project_id: string; email: string; phone_number: string | null; status: string; created_at: Date; last_sign_in_at: Date | null; email_verified_at: Date | null; phone_verified_at: Date | null }): Promise<AuthSession> {
    const accessToken = createAccessToken({ sub: user.id, projectId, email: user.email, exp: Math.floor(Date.now() / 1000) + this.sessionTtlSeconds }, this.jwtSecret);
    const refreshToken = createOpaqueSecret("lb_refresh");
    const expiresAt = new Date(Date.now() + this.sessionTtlSeconds * 1000);
    await this.pool.query(
      `insert into lingbase_control.auth_sessions (id, project_id, user_id, refresh_token_hash, expires_at) values ($1,$2,$3,$4,$5)`,
      [createId("as"), projectId, user.id, refreshToken, expiresAt]
    );
    return {
      user: mapAuthUser(user),
      accessToken, refreshToken,
      expiresAt: expiresAt.toISOString()
    };
  }
}

function mapAuthUser(row: { id: string; project_id: string; email: string; phone_number: string | null; status: string; created_at: Date; last_sign_in_at: Date | null; email_verified_at: Date | null; phone_verified_at: Date | null }): AuthUser {
  return {
    id: row.id, projectId: row.project_id, email: row.email,
    ...(row.phone_number ? { phoneNumber: row.phone_number } : {}),
    status: row.status as AuthUser["status"], createdAt: row.created_at.toISOString(),
    ...(row.last_sign_in_at ? { lastSignInAt: row.last_sign_in_at.toISOString() } : {}),
    ...(row.email_verified_at ? { emailVerifiedAt: row.email_verified_at.toISOString() } : {}),
    ...(row.phone_verified_at ? { phoneVerifiedAt: row.phone_verified_at.toISOString() } : {})
  };
}
