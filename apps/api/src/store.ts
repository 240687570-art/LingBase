import type {
  AuthSession,
  AuthUser,
  CreatedProjectApiKey,
  CreateApiKeyInput,
  CreateProjectInput,
  LingBaseProject,
  ProjectApiKey,
  RefreshSessionInput,
  SignInInput,
  SignOutInput,
  SignUpInput,
  VerifiedProjectApiKey
} from "@lingbase/shared";
import type { Pool } from "pg";
import {
  createOpaqueSecret,
  createProjectApiKeySecret,
  getApiKeyPrefix,
  hashApiKey
} from "./api-keys.js";
import { hashPassword, verifyPassword } from "./passwords.js";
import { createAccessToken } from "./tokens.js";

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
  password_hash?: string;
}

interface AuthSessionUserRow extends AuthUserRow {
  session_id: string;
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
    ...(row.last_sign_in_at ? { lastSignInAt: row.last_sign_in_at.toISOString() } : {})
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

  async listAuthUsers(projectId: string): Promise<AuthUser[]> {
    const result = await this.pool.query<AuthUserRow>(
      `
        select id, project_id, email, status, created_at, last_sign_in_at
        from lingbase_control.auth_users
        where project_id = $1
        order by created_at desc
      `,
      [projectId]
    );

    return result.rows.map(mapAuthUser);
  }

  async signUp(projectId: string, input: SignUpInput): Promise<AuthSession> {
    const email = input.email.trim().toLowerCase();
    const passwordHash = hashPassword(input.password);

    const result = await this.pool.query<AuthUserRow>(
      `
        insert into lingbase_control.auth_users (id, project_id, email, password_hash, status)
        values ($1, $2, $3, $4, 'active')
        returning id, project_id, email, status, created_at, last_sign_in_at
      `,
      [createId("user"), projectId, email, passwordHash]
    );

    return this.createSession(mapAuthUser(result.rows[0]!));
  }

  async signIn(projectId: string, input: SignInInput): Promise<AuthSession | undefined> {
    const email = input.email.trim().toLowerCase();
    const result = await this.pool.query<AuthUserRow>(
      `
        select id, project_id, email, status, password_hash, created_at, last_sign_in_at
        from lingbase_control.auth_users
        where project_id = $1 and lower(email) = $2
      `,
      [projectId, email]
    );
    const row = result.rows[0];

    if (!row?.password_hash || row.status !== "active") {
      return undefined;
    }

    if (!verifyPassword(input.password, row.password_hash)) {
      return undefined;
    }

    const updated = await this.pool.query<AuthUserRow>(
      `
        update lingbase_control.auth_users
        set last_sign_in_at = now()
        where id = $1
        returning id, project_id, email, status, created_at, last_sign_in_at
      `,
      [row.id]
    );

    return this.createSession(mapAuthUser(updated.rows[0]!));
  }

  async refreshSession(projectId: string, input: RefreshSessionInput): Promise<AuthSession | undefined> {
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
          u.last_sign_in_at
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

    return this.createSession(mapAuthUser(row));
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

    return (result.rowCount ?? 0) > 0;
  }

  private async createSession(user: AuthUser): Promise<AuthSession> {
    const expiresAt = new Date(Date.now() + this.sessionTtlSeconds * 1000);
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

    return {
      user,
      accessToken,
      refreshToken,
      expiresAt: expiresAt.toISOString()
    };
  }
}
