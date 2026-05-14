import type {
  AuthSession,
  AuthAuditAction,
  AuthAuditLog,
  AuthUser,
  CreatedProjectApiKey,
  CreateApiKeyInput,
  CreateAppTableInput,
  CreateProjectInput,
  CreateStorageBucketInput,
  CreateStorageObjectInput,
  LingBaseProject,
  ProjectApiKey,
  ProjectAuthConfig,
  RequestedPasswordReset,
  RequestPasswordResetInput,
  RequestedEmailVerification,
  RequestEmailVerificationInput,
  RefreshSessionInput,
  ConfirmPasswordResetInput,
  ConfirmEmailVerificationInput,
  SignInInput,
  SignOutInput,
  SignUpInput,
  StorageBucket,
  StorageObject,
  AppTable,
  UpdateProjectAuthConfigInput,
  UpdateAuthUserInput,
  VerifiedProjectApiKey
} from "@lingbase/shared";
import type { Pool } from "pg";
import {
  assertAppTableName,
  assertColumnName,
  assertColumnType,
  assertRowId,
  quoteIdentifier
} from "./database-guards.js";
import {
  createOpaqueSecret,
  createProjectApiKeySecret,
  getApiKeyPrefix,
  hashApiKey
} from "./api-keys.js";
import { hashPassword, verifyPassword } from "./passwords.js";
import { createAccessToken } from "./tokens.js";
import { defaultAuthConfig, normalizeAuthConfigUpdate } from "./auth-config.js";

interface ProjectRow {
  id: string;
  name: string;
  region: LingBaseProject["region"];
  status: LingBaseProject["status"];
  created_at: Date;
}

interface ApiKeyRow {
  id: string;
  project_id: string;
  name: string;
  key_prefix: string;
  created_at: Date;
  last_used_at: Date | null;
  revoked_at: Date | null;
}

interface AuthUserRow {
  id: string;
  project_id: string;
  email: string;
  status: AuthUser["status"];
  created_at: Date;
  last_sign_in_at: Date | null;
  email_verified_at: Date | null;
  password_hash?: string;
}

interface AuthSessionUserRow extends AuthUserRow {
  session_id: string;
}

interface PasswordResetTokenUserRow extends AuthUserRow {
  reset_id: string;
}

interface EmailVerificationTokenUserRow extends AuthUserRow {
  verification_id: string;
}

interface ProjectAuthConfigRow {
  project_id: string;
  email_password_enabled: boolean;
  sign_up_enabled: boolean;
  session_ttl_seconds: number;
  max_active_sessions_per_user: number;
  updated_at: Date;
}

interface AuthAuditLogRow {
  id: string;
  project_id: string;
  actor_type: AuthAuditLog["actorType"];
  actor_id: string | null;
  user_id: string | null;
  action: AuthAuditAction;
  metadata: Record<string, unknown>;
  created_at: Date;
}

interface StorageBucketRow {
  id: string;
  project_id: string;
  name: string;
  visibility: StorageBucket["visibility"];
  provider: StorageBucket["provider"];
  created_at: Date;
}

interface StorageObjectRow {
  id: string;
  project_id: string;
  bucket_id: string;
  bucket_name: string;
  path: string;
  size_bytes: string | number;
  content_type: string | null;
  public_url: string | null;
  created_at: Date;
}

function createId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replaceAll("-", "").slice(0, 16)}`;
}

function mapProject(row: ProjectRow): LingBaseProject {
  return {
    id: row.id,
    name: row.name,
    region: row.region,
    status: row.status,
    createdAt: row.created_at.toISOString()
  };
}

function mapApiKey(row: ApiKeyRow): ProjectApiKey {
  return {
    id: row.id,
    projectId: row.project_id,
    name: row.name,
    prefix: row.key_prefix,
    createdAt: row.created_at.toISOString(),
    ...(row.last_used_at ? { lastUsedAt: row.last_used_at.toISOString() } : {}),
    ...(row.revoked_at ? { revokedAt: row.revoked_at.toISOString() } : {})
  };
}

function mapAuthUser(row: AuthUserRow): AuthUser {
  return {
    id: row.id,
    projectId: row.project_id,
    email: row.email,
    status: row.status,
    createdAt: row.created_at.toISOString(),
    ...(row.last_sign_in_at ? { lastSignInAt: row.last_sign_in_at.toISOString() } : {}),
    ...(row.email_verified_at ? { emailVerifiedAt: row.email_verified_at.toISOString() } : {})
  };
}

function mapProjectAuthConfig(row: ProjectAuthConfigRow): ProjectAuthConfig {
  return {
    projectId: row.project_id,
    emailPasswordEnabled: row.email_password_enabled,
    signUpEnabled: row.sign_up_enabled,
    sessionTtlSeconds: row.session_ttl_seconds,
    maxActiveSessionsPerUser: row.max_active_sessions_per_user,
    updatedAt: row.updated_at.toISOString()
  };
}

function mapAuthAuditLog(row: AuthAuditLogRow): AuthAuditLog {
  return {
    id: row.id,
    projectId: row.project_id,
    actorType: row.actor_type,
    ...(row.actor_id ? { actorId: row.actor_id } : {}),
    ...(row.user_id ? { userId: row.user_id } : {}),
    action: row.action,
    metadata: row.metadata,
    createdAt: row.created_at.toISOString()
  };
}

function mapStorageBucket(row: StorageBucketRow): StorageBucket {
  return {
    id: row.id,
    projectId: row.project_id,
    name: row.name,
    visibility: row.visibility,
    provider: row.provider,
    createdAt: row.created_at.toISOString()
  };
}

function mapStorageObject(row: StorageObjectRow): StorageObject {
  return {
    id: row.id,
    projectId: row.project_id,
    bucketId: row.bucket_id,
    bucketName: row.bucket_name,
    path: row.path,
    size: Number(row.size_bytes),
    ...(row.content_type ? { contentType: row.content_type } : {}),
    ...(row.public_url ? { publicUrl: row.public_url } : {}),
    createdAt: row.created_at.toISOString()
  };
}

export class LingBaseStore {
  constructor(
    private readonly pool: Pool,
    private readonly apiKeyPepper: string,
    private readonly jwtSecret: string,
    private readonly sessionTtlSeconds: number
  ) {}

  async listProjects(): Promise<LingBaseProject[]> {
    const result = await this.pool.query<ProjectRow>(`
      select id, name, region, status, created_at
      from lingbase_control.projects
      order by created_at desc
    `);

    return result.rows.map(mapProject);
  }

  async createProject(input: CreateProjectInput): Promise<LingBaseProject> {
    const result = await this.pool.query<ProjectRow>(
      `
        insert into lingbase_control.projects (id, name, region, status)
        values ($1, $2, $3, 'active')
        returning id, name, region, status, created_at
      `,
      [createId("proj"), input.name.trim(), input.region ?? "local"]
    );

    return mapProject(result.rows[0]!);
  }

  async getProject(projectId: string): Promise<LingBaseProject | undefined> {
    const result = await this.pool.query<ProjectRow>(
      `
        select id, name, region, status, created_at
        from lingbase_control.projects
        where id = $1
      `,
      [projectId]
    );

    const row = result.rows[0];
    return row ? mapProject(row) : undefined;
  }

  async listApiKeys(projectId: string): Promise<ProjectApiKey[]> {
    const result = await this.pool.query<ApiKeyRow>(
      `
        select id, project_id, name, key_prefix, created_at
          , last_used_at, revoked_at
        from lingbase_control.project_api_keys
        where project_id = $1 and revoked_at is null
        order by created_at desc
      `,
      [projectId]
    );

    return result.rows.map(mapApiKey);
  }

  async createApiKey(
    projectId: string,
    input: CreateApiKeyInput
  ): Promise<CreatedProjectApiKey> {
    const rawKey = createProjectApiKeySecret();
    const prefix = getApiKeyPrefix(rawKey);
    const keyHash = hashApiKey(rawKey, this.apiKeyPepper);

    const result = await this.pool.query<ApiKeyRow>(
      `
        insert into lingbase_control.project_api_keys (id, project_id, name, key_hash, key_prefix)
        values ($1, $2, $3, $4, $5)
        returning id, project_id, name, key_prefix, created_at, last_used_at, revoked_at
      `,
      [createId("key"), projectId, input.name.trim(), keyHash, prefix]
    );

    return {
      ...mapApiKey(result.rows[0]!),
      rawKey
    };
  }

  async revokeApiKey(projectId: string, keyId: string): Promise<boolean> {
    const result = await this.pool.query(
      `
        update lingbase_control.project_api_keys
        set revoked_at = now()
        where project_id = $1 and id = $2 and revoked_at is null
      `,
      [projectId, keyId]
    );

    return (result.rowCount ?? 0) > 0;
  }

  async verifyApiKey(projectId: string, rawKey: string): Promise<VerifiedProjectApiKey | undefined> {
    const keyHash = hashApiKey(rawKey, this.apiKeyPepper);
    const result = await this.pool.query<ApiKeyRow>(
      `
        update lingbase_control.project_api_keys
        set last_used_at = now()
        where project_id = $1 and key_hash = $2 and revoked_at is null
        returning id, project_id, name, key_prefix, created_at, last_used_at, revoked_at
      `,
      [projectId, keyHash]
    );
    const row = result.rows[0];

    if (!row) {
      return undefined;
    }

    return {
      id: row.id,
      projectId: row.project_id,
      name: row.name,
      prefix: row.key_prefix
    };
  }

  async getAuthConfig(projectId: string): Promise<ProjectAuthConfig> {
    const result = await this.pool.query<ProjectAuthConfigRow>(
      `
        insert into lingbase_control.project_auth_configs (
          project_id,
          email_password_enabled,
          sign_up_enabled,
          session_ttl_seconds,
          max_active_sessions_per_user
        )
        values ($1, $2, $3, $4, $5)
        on conflict (project_id) do update
        set project_id = excluded.project_id
        returning
          project_id,
          email_password_enabled,
          sign_up_enabled,
          session_ttl_seconds,
          max_active_sessions_per_user,
          updated_at
      `,
      [
        projectId,
        defaultAuthConfig.emailPasswordEnabled,
        defaultAuthConfig.signUpEnabled,
        defaultAuthConfig.sessionTtlSeconds,
        defaultAuthConfig.maxActiveSessionsPerUser
      ]
    );

    return mapProjectAuthConfig(result.rows[0]!);
  }

  async updateAuthConfig(
    projectId: string,
    input: UpdateProjectAuthConfigInput
  ): Promise<ProjectAuthConfig> {
    const current = await this.getAuthConfig(projectId);
    const next = normalizeAuthConfigUpdate({
      emailPasswordEnabled: input.emailPasswordEnabled ?? current.emailPasswordEnabled,
      signUpEnabled: input.signUpEnabled ?? current.signUpEnabled,
      sessionTtlSeconds: input.sessionTtlSeconds ?? current.sessionTtlSeconds,
      maxActiveSessionsPerUser: input.maxActiveSessionsPerUser ?? current.maxActiveSessionsPerUser
    });
    const result = await this.pool.query<ProjectAuthConfigRow>(
      `
        update lingbase_control.project_auth_configs
        set
          email_password_enabled = $2,
          sign_up_enabled = $3,
          session_ttl_seconds = $4,
          max_active_sessions_per_user = $5,
          updated_at = now()
        where project_id = $1
        returning
          project_id,
          email_password_enabled,
          sign_up_enabled,
          session_ttl_seconds,
          max_active_sessions_per_user,
          updated_at
      `,
      [
        projectId,
        next.emailPasswordEnabled,
        next.signUpEnabled,
        next.sessionTtlSeconds,
        next.maxActiveSessionsPerUser
      ]
    );

    const config = mapProjectAuthConfig(result.rows[0]!);
    await this.createAuthAuditLog({
      projectId,
      actorType: "api_key",
      action: "auth.config.updated",
      metadata: {
        emailPasswordEnabled: config.emailPasswordEnabled,
        signUpEnabled: config.signUpEnabled,
        sessionTtlSeconds: config.sessionTtlSeconds,
        maxActiveSessionsPerUser: config.maxActiveSessionsPerUser
      }
    });

    return config;
  }

  async listAuthAuditLogs(projectId: string, limit = 50): Promise<AuthAuditLog[]> {
    const parsedLimit = Number.isFinite(limit) ? limit : 50;
    const safeLimit = Math.min(Math.max(Math.floor(parsedLimit), 1), 200);
    const result = await this.pool.query<AuthAuditLogRow>(
      `
        select id, project_id, actor_type, actor_id, user_id, action, metadata, created_at
        from lingbase_control.auth_audit_logs
        where project_id = $1
        order by created_at desc
        limit $2
      `,
      [projectId, safeLimit]
    );

    return result.rows.map(mapAuthAuditLog);
  }

  async createAuthAuditLog(input: {
    projectId: string;
    actorType: AuthAuditLog["actorType"];
    actorId?: string;
    userId?: string;
    action: AuthAuditAction;
    metadata?: Record<string, unknown>;
  }): Promise<AuthAuditLog> {
    const result = await this.pool.query<AuthAuditLogRow>(
      `
        insert into lingbase_control.auth_audit_logs (
          id,
          project_id,
          actor_type,
          actor_id,
          user_id,
          action,
          metadata
        )
        values ($1, $2, $3, $4, $5, $6, $7)
        returning id, project_id, actor_type, actor_id, user_id, action, metadata, created_at
      `,
      [
        createId("audit"),
        input.projectId,
        input.actorType,
        input.actorId ?? null,
        input.userId ?? null,
        input.action,
        input.metadata ?? {}
      ]
    );

    return mapAuthAuditLog(result.rows[0]!);
  }

  async listAuthUsers(projectId: string): Promise<AuthUser[]> {
    const result = await this.pool.query<AuthUserRow>(
      `
        select id, project_id, email, status, created_at, last_sign_in_at, email_verified_at
        from lingbase_control.auth_users
        where project_id = $1
        order by created_at desc
      `,
      [projectId]
    );

    return result.rows.map(mapAuthUser);
  }

  async getAuthUser(projectId: string, userId: string): Promise<AuthUser | undefined> {
    const result = await this.pool.query<AuthUserRow>(
      `
        select id, project_id, email, status, created_at, last_sign_in_at, email_verified_at
        from lingbase_control.auth_users
        where project_id = $1 and id = $2
      `,
      [projectId, userId]
    );

    const row = result.rows[0];
    return row ? mapAuthUser(row) : undefined;
  }

  async updateAuthUser(
    projectId: string,
    userId: string,
    input: UpdateAuthUserInput
  ): Promise<AuthUser | undefined> {
    const result = await this.pool.query<AuthUserRow>(
      `
        update lingbase_control.auth_users
        set status = $3
        where project_id = $1 and id = $2
        returning id, project_id, email, status, created_at, last_sign_in_at, email_verified_at
      `,
      [projectId, userId, input.status]
    );

    const row = result.rows[0];
    if (!row) {
      return undefined;
    }

    const user = mapAuthUser(row);
    const revokedSessionCount = user.status === "disabled"
      ? await this.revokeAuthUserSessions(projectId, user.id)
      : 0;
    await this.createAuthAuditLog({
      projectId,
      actorType: "api_key",
      userId,
      action: "auth.user.status_updated",
      metadata: {
        status: user.status,
        revokedSessionCount
      }
    });
    if (revokedSessionCount > 0) {
      await this.createAuthAuditLog({
        projectId,
        actorType: "api_key",
        userId,
        action: "auth.user.sessions_revoked",
        metadata: {
          revokedSessionCount
        }
      });
    }

    return user;
  }

  async signUp(projectId: string, input: SignUpInput): Promise<AuthSession> {
    const authConfig = await this.getAuthConfig(projectId);
    if (!authConfig.emailPasswordEnabled || !authConfig.signUpEnabled) {
      throw new Error("Email/password sign up is disabled for this project.");
    }

    const email = input.email.trim().toLowerCase();
    const passwordHash = hashPassword(input.password);

    const result = await this.pool.query<AuthUserRow>(
      `
        insert into lingbase_control.auth_users (id, project_id, email, password_hash, status)
        values ($1, $2, $3, $4, 'active')
        returning id, project_id, email, status, created_at, last_sign_in_at, email_verified_at
      `,
      [createId("user"), projectId, email, passwordHash]
    );

    const user = mapAuthUser(result.rows[0]!);
    await this.createAuthAuditLog({
      projectId,
      actorType: "auth_user",
      actorId: user.id,
      userId: user.id,
      action: "auth.user.signed_up",
      metadata: {
        email: user.email
      }
    });

    return this.createSession(user, authConfig);
  }

  async signIn(projectId: string, input: SignInInput): Promise<AuthSession | undefined> {
    const authConfig = await this.getAuthConfig(projectId);
    if (!authConfig.emailPasswordEnabled) {
      return undefined;
    }

    const email = input.email.trim().toLowerCase();
    const result = await this.pool.query<AuthUserRow>(
      `
        select id, project_id, email, status, password_hash, created_at, last_sign_in_at, email_verified_at
        from lingbase_control.auth_users
        where project_id = $1 and lower(email) = $2
      `,
      [projectId, email]
    );
    const row = result.rows[0];

    if (!row?.password_hash || row.status !== "active") {
      await this.createAuthAuditLog({
        projectId,
        actorType: "system",
        action: "auth.user.signin_failed",
        metadata: {
          email
        }
      });
      return undefined;
    }

    if (!verifyPassword(input.password, row.password_hash)) {
      await this.createAuthAuditLog({
        projectId,
        actorType: "system",
        userId: row.id,
        action: "auth.user.signin_failed",
        metadata: {
          email
        }
      });
      return undefined;
    }

    const updated = await this.pool.query<AuthUserRow>(
      `
        update lingbase_control.auth_users
        set last_sign_in_at = now()
        where id = $1
        returning id, project_id, email, status, created_at, last_sign_in_at, email_verified_at
      `,
      [row.id]
    );

    const user = mapAuthUser(updated.rows[0]!);
    await this.createAuthAuditLog({
      projectId,
      actorType: "auth_user",
      actorId: user.id,
      userId: user.id,
      action: "auth.user.signed_in",
      metadata: {
        email: user.email
      }
    });

    return this.createSession(user, authConfig);
  }

  async refreshSession(projectId: string, input: RefreshSessionInput): Promise<AuthSession | undefined> {
    const authConfig = await this.getAuthConfig(projectId);
    const refreshTokenHash = hashApiKey(input.refreshToken, this.apiKeyPepper);
    const result = await this.pool.query<AuthSessionUserRow>(
      `
        select
          s.id as session_id,
          u.id,
          u.project_id,
          u.email,
          u.status,
          u.created_at,
          u.last_sign_in_at,
          u.email_verified_at
        from lingbase_control.auth_sessions s
        join lingbase_control.auth_users u on u.id = s.user_id
        where s.project_id = $1
          and s.refresh_token_hash = $2
          and s.revoked_at is null
          and s.expires_at > now()
          and u.status = 'active'
      `,
      [projectId, refreshTokenHash]
    );
    const row = result.rows[0];

    if (!row) {
      await this.createAuthAuditLog({
        projectId,
        actorType: "system",
        action: "auth.session.refresh_failed"
      });
      return undefined;
    }

    await this.pool.query(
      `
        update lingbase_control.auth_sessions
        set revoked_at = now()
        where id = $1
      `,
      [row.session_id]
    );

    const user = mapAuthUser(row);
    await this.createAuthAuditLog({
      projectId,
      actorType: "auth_user",
      actorId: user.id,
      userId: user.id,
      action: "auth.session.refreshed"
    });

    return this.createSession(user, authConfig);
  }

  async signOut(projectId: string, input: SignOutInput): Promise<boolean> {
    const refreshTokenHash = hashApiKey(input.refreshToken, this.apiKeyPepper);
    const result = await this.pool.query(
      `
        update lingbase_control.auth_sessions
        set revoked_at = now()
        where project_id = $1 and refresh_token_hash = $2 and revoked_at is null
      `,
      [projectId, refreshTokenHash]
    );

    const signedOut = (result.rowCount ?? 0) > 0;
    if (signedOut) {
      await this.createAuthAuditLog({
        projectId,
        actorType: "auth_user",
        action: "auth.session.signed_out"
      });
    }

    return signedOut;
  }

  async requestPasswordReset(
    projectId: string,
    input: RequestPasswordResetInput
  ): Promise<RequestedPasswordReset> {
    const email = input.email.trim().toLowerCase();
    const userResult = await this.pool.query<AuthUserRow>(
      `
        select id, project_id, email, status, created_at, last_sign_in_at, email_verified_at
        from lingbase_control.auth_users
        where project_id = $1 and lower(email) = $2
      `,
      [projectId, email]
    );
    const userRow = userResult.rows[0];

    if (!userRow || userRow.status !== "active") {
      await this.createAuthAuditLog({
        projectId,
        actorType: "system",
        action: "auth.password_reset.failed",
        metadata: { email, reason: "user_not_found_or_disabled" }
      });
      return { ok: true };
    }

    const user = mapAuthUser(userRow);
    const resetToken = createOpaqueSecret("lb_reset");
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
    await this.pool.query(
      `
        insert into lingbase_control.auth_password_reset_tokens (
          id,
          project_id,
          user_id,
          token_hash,
          expires_at
        )
        values ($1, $2, $3, $4, $5)
      `,
      [
        createId("reset"),
        projectId,
        user.id,
        hashApiKey(resetToken, this.apiKeyPepper),
        expiresAt
      ]
    );
    await this.createAuthAuditLog({
      projectId,
      actorType: "auth_user",
      actorId: user.id,
      userId: user.id,
      action: "auth.password_reset.requested",
      metadata: { email: user.email }
    });

    return {
      ok: true,
      resetToken,
      expiresAt: expiresAt.toISOString()
    };
  }

  async confirmPasswordReset(
    projectId: string,
    input: ConfirmPasswordResetInput
  ): Promise<boolean> {
    const tokenHash = hashApiKey(input.resetToken, this.apiKeyPepper);
    const result = await this.pool.query<PasswordResetTokenUserRow>(
      `
        select
          t.id as reset_id,
          u.id,
          u.project_id,
          u.email,
          u.status,
          u.created_at,
          u.last_sign_in_at,
          u.email_verified_at
        from lingbase_control.auth_password_reset_tokens t
        join lingbase_control.auth_users u on u.id = t.user_id
        where t.project_id = $1
          and t.token_hash = $2
          and t.used_at is null
          and t.expires_at > now()
          and u.status = 'active'
      `,
      [projectId, tokenHash]
    );
    const row = result.rows[0];

    if (!row) {
      await this.createAuthAuditLog({
        projectId,
        actorType: "system",
        action: "auth.password_reset.failed",
        metadata: { reason: "invalid_or_expired_token" }
      });
      return false;
    }

    const user = mapAuthUser(row);
    await this.pool.query(
      `
        update lingbase_control.auth_users
        set password_hash = $3
        where project_id = $1 and id = $2
      `,
      [projectId, user.id, hashPassword(input.password)]
    );
    await this.pool.query(
      `
        update lingbase_control.auth_password_reset_tokens
        set used_at = now()
        where id = $1
      `,
      [row.reset_id]
    );
    const revokedSessionCount = await this.revokeAuthUserSessions(projectId, user.id);
    await this.createAuthAuditLog({
      projectId,
      actorType: "auth_user",
      actorId: user.id,
      userId: user.id,
      action: "auth.password_reset.confirmed",
      metadata: { revokedSessionCount }
    });

    return true;
  }

  async requestEmailVerification(
    projectId: string,
    input: RequestEmailVerificationInput
  ): Promise<RequestedEmailVerification> {
    const email = input.email.trim().toLowerCase();
    const userResult = await this.pool.query<AuthUserRow>(
      `
        select id, project_id, email, status, created_at, last_sign_in_at, email_verified_at
        from lingbase_control.auth_users
        where project_id = $1 and lower(email) = $2
      `,
      [projectId, email]
    );
    const userRow = userResult.rows[0];

    if (!userRow || userRow.status !== "active") {
      await this.createAuthAuditLog({
        projectId,
        actorType: "system",
        action: "auth.email_verification.failed",
        metadata: { email, reason: "user_not_found_or_disabled" }
      });
      return { ok: true };
    }

    const user = mapAuthUser(userRow);
    if (user.emailVerifiedAt) {
      return { ok: true };
    }

    const verificationToken = createOpaqueSecret("lb_verify");
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await this.pool.query(
      `
        insert into lingbase_control.auth_email_verification_tokens (
          id,
          project_id,
          user_id,
          token_hash,
          expires_at
        )
        values ($1, $2, $3, $4, $5)
      `,
      [
        createId("verify"),
        projectId,
        user.id,
        hashApiKey(verificationToken, this.apiKeyPepper),
        expiresAt
      ]
    );
    await this.createAuthAuditLog({
      projectId,
      actorType: "auth_user",
      actorId: user.id,
      userId: user.id,
      action: "auth.email_verification.requested",
      metadata: { email: user.email }
    });

    return {
      ok: true,
      verificationToken,
      expiresAt: expiresAt.toISOString()
    };
  }

  async confirmEmailVerification(
    projectId: string,
    input: ConfirmEmailVerificationInput
  ): Promise<boolean> {
    const tokenHash = hashApiKey(input.verificationToken, this.apiKeyPepper);
    const result = await this.pool.query<EmailVerificationTokenUserRow>(
      `
        select
          t.id as verification_id,
          u.id,
          u.project_id,
          u.email,
          u.status,
          u.created_at,
          u.last_sign_in_at,
          u.email_verified_at
        from lingbase_control.auth_email_verification_tokens t
        join lingbase_control.auth_users u on u.id = t.user_id
        where t.project_id = $1
          and t.token_hash = $2
          and t.used_at is null
          and t.expires_at > now()
          and u.status = 'active'
      `,
      [projectId, tokenHash]
    );
    const row = result.rows[0];

    if (!row) {
      await this.createAuthAuditLog({
        projectId,
        actorType: "system",
        action: "auth.email_verification.failed",
        metadata: { reason: "invalid_or_expired_token" }
      });
      return false;
    }

    const user = mapAuthUser(row);
    await this.pool.query(
      `
        update lingbase_control.auth_users
        set email_verified_at = coalesce(email_verified_at, now())
        where project_id = $1 and id = $2
      `,
      [projectId, user.id]
    );
    await this.pool.query(
      `
        update lingbase_control.auth_email_verification_tokens
        set used_at = now()
        where id = $1
      `,
      [row.verification_id]
    );
    await this.createAuthAuditLog({
      projectId,
      actorType: "auth_user",
      actorId: user.id,
      userId: user.id,
      action: "auth.email_verification.confirmed",
      metadata: { email: user.email }
    });

    return true;
  }

  async listStorageBuckets(projectId: string): Promise<StorageBucket[]> {
    const result = await this.pool.query<StorageBucketRow>(
      `
        select id, project_id, name, visibility, provider, created_at
        from lingbase_control.storage_buckets
        where project_id = $1
        order by created_at desc
      `,
      [projectId]
    );

    return result.rows.map(mapStorageBucket);
  }

  async getStorageBucket(
    projectId: string,
    bucketName: string
  ): Promise<StorageBucket | undefined> {
    const result = await this.pool.query<StorageBucketRow>(
      `
        select id, project_id, name, visibility, provider, created_at
        from lingbase_control.storage_buckets
        where project_id = $1 and name = $2
      `,
      [projectId, bucketName]
    );

    const row = result.rows[0];
    return row ? mapStorageBucket(row) : undefined;
  }

  async createStorageBucket(
    projectId: string,
    input: CreateStorageBucketInput
  ): Promise<StorageBucket> {
    const result = await this.pool.query<StorageBucketRow>(
      `
        insert into lingbase_control.storage_buckets
          (id, project_id, name, visibility, provider)
        values ($1, $2, $3, $4, 'minio')
        returning id, project_id, name, visibility, provider, created_at
      `,
      [createId("bucket"), projectId, input.name.trim(), input.visibility ?? "private"]
    );

    return mapStorageBucket(result.rows[0]!);
  }

  async deleteStorageBucket(projectId: string, bucketName: string): Promise<boolean> {
    const result = await this.pool.query(
      `
        delete from lingbase_control.storage_buckets
        where project_id = $1 and name = $2
      `,
      [projectId, bucketName]
    );

    return (result.rowCount ?? 0) > 0;
  }

  async listStorageObjects(projectId: string, bucketName: string): Promise<StorageObject[]> {
    const result = await this.pool.query<StorageObjectRow>(
      `
        select
          o.id,
          o.project_id,
          o.bucket_id,
          b.name as bucket_name,
          o.path,
          o.size_bytes,
          o.content_type,
          o.public_url,
          o.created_at
        from lingbase_control.storage_objects o
        join lingbase_control.storage_buckets b on b.id = o.bucket_id
        where o.project_id = $1 and b.name = $2
        order by o.created_at desc
      `,
      [projectId, bucketName]
    );

    return result.rows.map(mapStorageObject);
  }

  async createStorageObject(
    projectId: string,
    bucketName: string,
    input: CreateStorageObjectInput
  ): Promise<StorageObject | undefined> {
    const publicUrl = `/storage/${projectId}/${bucketName}/${input.path}`;
    const result = await this.pool.query<StorageObjectRow>(
      `
        insert into lingbase_control.storage_objects
          (id, project_id, bucket_id, path, size_bytes, content_type, public_url)
        select $1, b.project_id, b.id, $2, $3, $4, $5
        from lingbase_control.storage_buckets b
        where b.project_id = $6 and b.name = $7
        on conflict (bucket_id, path)
        do update set
          size_bytes = excluded.size_bytes,
          content_type = excluded.content_type,
          public_url = excluded.public_url
        returning
          id,
          project_id,
          bucket_id,
          $7::text as bucket_name,
          path,
          size_bytes,
          content_type,
          public_url,
          created_at
      `,
      [
        createId("obj"),
        input.path.trim(),
        input.size ?? 0,
        input.contentType ?? null,
        publicUrl,
        projectId,
        bucketName
      ]
    );

    const row = result.rows[0];
    return row ? mapStorageObject(row) : undefined;
  }

  async getStorageObject(
    projectId: string,
    bucketName: string,
    objectPath: string
  ): Promise<StorageObject | undefined> {
    const result = await this.pool.query<StorageObjectRow>(
      `
        select
          o.id,
          o.project_id,
          o.bucket_id,
          b.name as bucket_name,
          o.path,
          o.size_bytes,
          o.content_type,
          o.public_url,
          o.created_at
        from lingbase_control.storage_objects o
        join lingbase_control.storage_buckets b on b.id = o.bucket_id
        where o.project_id = $1 and b.name = $2 and o.path = $3
      `,
      [projectId, bucketName, objectPath]
    );

    const row = result.rows[0];
    return row ? mapStorageObject(row) : undefined;
  }

  async deleteStorageObject(
    projectId: string,
    bucketName: string,
    objectPath: string
  ): Promise<boolean> {
    const result = await this.pool.query(
      `
        delete from lingbase_control.storage_objects o
        using lingbase_control.storage_buckets b
        where o.bucket_id = b.id
          and o.project_id = $1
          and b.name = $2
          and o.path = $3
      `,
      [projectId, bucketName, objectPath]
    );

    return (result.rowCount ?? 0) > 0;
  }

  async listRows(input: {
    tableName: string;
    where?: Record<string, string | number | boolean>;
    limit?: number;
    offset?: number;
    orderBy?: string;
  }): Promise<unknown[]> {
    const tableName = quoteIdentifier(assertAppTableName(input.tableName));
    const values: Array<string | number | boolean> = [];
    const whereClauses = Object.entries(input.where ?? {}).map(([column, value]) => {
      values.push(value);
      return `${quoteIdentifier(assertColumnName(column))} = $${values.length}`;
    });
    const whereSql = whereClauses.length > 0 ? `where ${whereClauses.join(" and ")}` : "";
    const limit = Math.min(Math.max(input.limit ?? 50, 1), 200);
    const offset = Math.max(input.offset ?? 0, 0);
    const orderSql = input.orderBy ? `order by ${this.buildOrderBy(input.orderBy)}` : "";

    values.push(limit, offset);
    const result = await this.pool.query(
      `
        select *
        from ${tableName}
        ${whereSql}
        ${orderSql}
        limit $${values.length - 1}
        offset $${values.length}
      `,
      values
    );

    return result.rows;
  }

  async listAppTables(): Promise<AppTable[]> {
    const result = await this.pool.query<{
      table_name: string;
      column_name: string;
      data_type: string;
      is_nullable: "YES" | "NO";
    }>(
      `
        select table_name, column_name, data_type, is_nullable
        from information_schema.columns
        where table_schema = 'public'
          and table_name like 'app\\_%' escape '\\'
        order by table_name, ordinal_position
      `
    );
    const tables = new Map<string, AppTable>();

    for (const row of result.rows) {
      const table = tables.get(row.table_name) ?? {
        tableName: row.table_name,
        columns: []
      };
      table.columns.push({
        name: row.column_name,
        type: row.data_type,
        nullable: row.is_nullable === "YES"
      });
      tables.set(row.table_name, table);
    }

    return [...tables.values()];
  }

  async createAppTable(input: CreateAppTableInput): Promise<AppTable> {
    const tableName = assertAppTableName(input.tableName);
    const columns = input.columns.map((column) => ({
      name: assertColumnName(column.name),
      type: assertColumnType(column.type),
      nullable: column.nullable ?? true
    }));

    if (columns.length === 0) {
      throw new Error("At least one table column is required.");
    }

    const columnSql = columns
      .map(
        (column) =>
          `${quoteIdentifier(column.name)} ${column.type} ${column.nullable ? "" : "not null"}`.trim()
      )
      .join(", ");

    await this.pool.query(`
      create table if not exists ${quoteIdentifier(tableName)} (
        id uuid primary key default gen_random_uuid(),
        ${columnSql},
        created_at timestamptz not null default now()
      )
    `);

    return {
      tableName,
      columns: [
        { name: "id", type: "uuid", nullable: false },
        ...columns.map((column) => ({
          name: column.name,
          type: column.type,
          nullable: column.nullable
        })),
        { name: "created_at", type: "timestamptz", nullable: false }
      ]
    };
  }

  async insertRow(tableNameInput: string, valuesInput: Record<string, unknown>): Promise<unknown> {
    const tableName = quoteIdentifier(assertAppTableName(tableNameInput));
    const entries = Object.entries(valuesInput);

    if (entries.length === 0) {
      throw new Error("Row values are required.");
    }

    const columns = entries.map(([column]) => quoteIdentifier(assertColumnName(column)));
    const values = entries.map(([, value]) => value);
    const placeholders = values.map((_, index) => `$${index + 1}`);
    const result = await this.pool.query(
      `
        insert into ${tableName} (${columns.join(", ")})
        values (${placeholders.join(", ")})
        returning *
      `,
      values
    );

    return result.rows[0];
  }

  async updateRow(
    tableNameInput: string,
    rowIdInput: string,
    valuesInput: Record<string, unknown>
  ): Promise<unknown | undefined> {
    const tableName = quoteIdentifier(assertAppTableName(tableNameInput));
    const rowId = assertRowId(rowIdInput);
    const entries = Object.entries(valuesInput);

    if (entries.length === 0) {
      throw new Error("Row values are required.");
    }

    const values = entries.map(([, value]) => value);
    const setSql = entries
      .map(([column], index) => `${quoteIdentifier(assertColumnName(column))} = $${index + 1}`)
      .join(", ");
    values.push(rowId);
    const result = await this.pool.query(
      `
        update ${tableName}
        set ${setSql}
        where id = $${values.length}
        returning *
      `,
      values
    );

    return result.rows[0];
  }

  async deleteRow(tableNameInput: string, rowIdInput: string): Promise<boolean> {
    const tableName = quoteIdentifier(assertAppTableName(tableNameInput));
    const rowId = assertRowId(rowIdInput);
    const result = await this.pool.query(
      `
        delete from ${tableName}
        where id = $1
      `,
      [rowId]
    );

    return (result.rowCount ?? 0) > 0;
  }

  private buildOrderBy(orderBy: string): string {
    const [column, direction] = orderBy.split(".");
    const safeColumn = quoteIdentifier(assertColumnName(column ?? ""));
    const safeDirection = direction === "desc" ? "desc" : "asc";
    return `${safeColumn} ${safeDirection}`;
  }

  private async revokeAuthUserSessions(projectId: string, userId: string): Promise<number> {
    const result = await this.pool.query(
      `
        update lingbase_control.auth_sessions
        set revoked_at = now()
        where project_id = $1
          and user_id = $2
          and revoked_at is null
      `,
      [projectId, userId]
    );

    return result.rowCount ?? 0;
  }

  private async enforceMaxActiveSessions(user: AuthUser, maxActiveSessionsPerUser: number): Promise<number> {
    const result = await this.pool.query(
      `
        update lingbase_control.auth_sessions
        set revoked_at = now()
        where id in (
          select id
          from lingbase_control.auth_sessions
          where project_id = $1
            and user_id = $2
            and revoked_at is null
          order by created_at desc
          offset $3
        )
      `,
      [user.projectId, user.id, maxActiveSessionsPerUser]
    );

    return result.rowCount ?? 0;
  }

  private async createSession(
    user: AuthUser,
    authConfig: Pick<ProjectAuthConfig, "sessionTtlSeconds" | "maxActiveSessionsPerUser"> = {
      sessionTtlSeconds: this.sessionTtlSeconds,
      maxActiveSessionsPerUser: defaultAuthConfig.maxActiveSessionsPerUser
    }
  ): Promise<AuthSession> {
    const expiresAt = new Date(Date.now() + authConfig.sessionTtlSeconds * 1000);
    const refreshToken = createOpaqueSecret("lb_refresh");
    const refreshTokenHash = hashApiKey(refreshToken, this.apiKeyPepper);
    const accessToken = createAccessToken(
      {
        sub: user.id,
        projectId: user.projectId,
        email: user.email,
        exp: Math.floor(expiresAt.getTime() / 1000)
      },
      this.jwtSecret
    );

    await this.pool.query(
      `
        insert into lingbase_control.auth_sessions
          (id, project_id, user_id, refresh_token_hash, expires_at)
        values ($1, $2, $3, $4, $5)
      `,
      [createId("sess"), user.projectId, user.id, refreshTokenHash, expiresAt]
    );
    const revokedSessionCount = await this.enforceMaxActiveSessions(
      user,
      authConfig.maxActiveSessionsPerUser
    );
    if (revokedSessionCount > 0) {
      await this.createAuthAuditLog({
        projectId: user.projectId,
        actorType: "system",
        userId: user.id,
        action: "auth.user.sessions_revoked",
        metadata: {
          reason: "max_active_sessions_per_user",
          revokedSessionCount
        }
      });
    }

    return {
      user,
      accessToken,
      refreshToken,
      expiresAt: expiresAt.toISOString()
    };
  }
}
