import { describe, it, mock, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { LingBaseStore } from "./store.js";
import type { Pool } from "pg";

function createMockPool(): Pool {
  const queryMock = mock.fn(async () => ({ rows: [], rowCount: 0 }));
  return {
    query: queryMock,
    connect: mock.fn(),
    end: mock.fn(),
    on: mock.fn(),
    removeListener: mock.fn(),
    totalCount: 0,
    idleCount: 0,
    waitingCount: 0
  } as unknown as Pool;
}

function getQueryMock(pool: Pool) {
  return pool.query as unknown as ReturnType<typeof mock.fn>;
}

const authConfigRow = {
  project_id: "proj_001",
  email_password_enabled: true,
  sign_up_enabled: true,
  session_ttl_seconds: 604800,
  max_active_sessions_per_user: 5,
  updated_at: new Date("2025-01-01")
};

const auditLogRow = {
  id: "log_001",
  project_id: "proj_001",
  actor_type: "auth_user",
  actor_id: null,
  user_id: null,
  action: "auth.user.signed_up",
  metadata: {},
  created_at: new Date("2025-01-01")
};

describe("LingBaseStore", () => {
  let pool: Pool;
  let store: LingBaseStore;

  beforeEach(() => {
    pool = createMockPool();
    store = new LingBaseStore(pool, "test_pepper", "test_jwt_secret", 604800);
  });

  describe("Projects", () => {
    it("should create a project", async () => {
      const mockRow = {
        id: "proj_001",
        name: "Test Project",
        region: "local",
        status: "active",
        owner_account_id: null,
        created_at: new Date("2025-01-01")
      };
      getQueryMock(pool).mock.mockImplementation(async () => ({ rows: [mockRow], rowCount: 1 }));

      const project = await store.createProject({ name: "Test Project" });
      assert.equal(project.id, "proj_001");
      assert.equal(project.name, "Test Project");
      assert.equal(project.status, "active");
    });

    it("should return project list", async () => {
      const mockRows = [
        { id: "proj_001", name: "P1", region: "local", status: "active", owner_account_id: null, created_at: new Date() },
        { id: "proj_002", name: "P2", region: "local", status: "active", owner_account_id: null, created_at: new Date() }
      ];
      getQueryMock(pool).mock.mockImplementation(async () => ({ rows: mockRows, rowCount: 2 }));

      const projects = await store.listProjects();
      assert.equal(projects.length, 2);
      assert.equal(projects[0]?.name, "P1");
    });
  });

  describe("API Keys", () => {
    it("should create and return raw key only once", async () => {
      getQueryMock(pool).mock.mockImplementation(async () => ({
        rows: [{ id: "key_001", project_id: "proj_001", name: "My Key", key_prefix: "lb_", created_at: new Date(), last_used_at: null, revoked_at: null }],
        rowCount: 1
      }));

      const result = await store.createApiKey("proj_001", { name: "My Key" });
      assert.ok(result.rawKey);
      assert.ok(result.rawKey?.startsWith("lb_"));
      assert.equal(result.prefix, "lb_");
    });

    it("should revoke an API key", async () => {
      getQueryMock(pool).mock.mockImplementation(async () => ({ rows: [{ revoked: true }], rowCount: 1 }));

      const result = await store.revokeApiKey("proj_001", "key_001");
      assert.equal(result, true);
    });

    it("should verify a valid API key", async () => {
      let callCount = 0;
      getQueryMock(pool).mock.mockImplementation(async () => {
        callCount++;
        if (callCount === 1) {
          return { rows: [{ id: "key_001", project_id: "proj_001", name: "K", key_hash: "hash", key_prefix: "lb_", created_at: new Date(), last_used_at: null, revoked_at: null }], rowCount: 1 };
        }
        if (callCount === 2) {
          return { rows: [{ id: "key_001", project_id: "proj_001", name: "K", key_prefix: "lb_", created_at: new Date() }], rowCount: 1 };
        }
        return { rows: [], rowCount: 0 };
      });

      const result = await store.verifyApiKey("proj_001", "lb_test_key");
      assert.ok(result);
      assert.equal(result?.id, "key_001");
    });
  });

  describe("Auth", () => {
    it("should sign up a new user", async () => {
      const mockUserRow = {
        id: "user_001",
        project_id: "proj_001",
        email: "test@test.com",
        phone_number: null,
        status: "active",
        created_at: new Date(),
        last_sign_in_at: null,
        email_verified_at: null,
        phone_verified_at: null
      };

      let callCount = 0;
      getQueryMock(pool).mock.mockImplementation(async () => {
        callCount++;
        // 1. getAuthConfig
        if (callCount === 1) return { rows: [authConfigRow], rowCount: 1 };
        // 2. insert auth user
        if (callCount === 2) return { rows: [mockUserRow], rowCount: 1 };
        // 3. createAuthAuditLog (signed_up)
        if (callCount === 3) return { rows: [auditLogRow], rowCount: 1 };
        // 4. insert session
        if (callCount === 4) return { rows: [], rowCount: 0 };
        // 5. enforceMaxActiveSessions (UPDATE) - return 0 rowCount
        if (callCount === 5) return { rows: [], rowCount: 0 };
        // Any additional queries
        return { rows: [], rowCount: 0 };
      });

      const session = await store.signUp("proj_001", { email: "test@test.com", password: "password123" });
      assert.ok(session);
      assert.ok(session.accessToken);
      assert.equal(session.user.email, "test@test.com");
    });

    it("should return undefined on invalid sign in", async () => {
      let callCount = 0;
      getQueryMock(pool).mock.mockImplementation(async () => {
        callCount++;
        if (callCount === 1) return { rows: [authConfigRow], rowCount: 1 };
        if (callCount === 2) return { rows: [], rowCount: 0 };
        return { rows: [auditLogRow], rowCount: 1 };
      });

      const result = await store.signIn("proj_001", { email: "no@no.com", password: "wrong" });
      assert.equal(result, undefined);
    });
  });

  describe("Database", () => {
    it("should list app tables from PG catalog", async () => {
      getQueryMock(pool).mock.mockImplementation(async () => ({
        rows: [
          { table_name: "app_todos", column_name: "id", data_type: "text", is_nullable: "NO" },
          { table_name: "app_todos", column_name: "title", data_type: "text", is_nullable: "NO" },
          { table_name: "app_todos", column_name: "done", data_type: "boolean", is_nullable: "NO" }
        ],
        rowCount: 3
      }));

      const tables = await store.listAppTables();
      assert.equal(tables.length, 1);
      assert.equal(tables[0]?.tableName, "app_todos");
      assert.equal(tables[0]?.columns.length, 3);
    });
  });

  describe("Sessions", () => {
    it("should list active sessions for a user", async () => {
      const sessions = [
        { id: "sess_001", user_id: "user_001", created_at: new Date(), expires_at: new Date(Date.now() + 3600000), revoked_at: null },
        { id: "sess_002", user_id: "user_001", created_at: new Date(), expires_at: new Date(Date.now() + 7200000), revoked_at: null }
      ];
      getQueryMock(pool).mock.mockImplementation(async () => ({ rows: sessions, rowCount: 2 }));

      const result = await store.listActiveSessions("proj_001", "user_001");
      assert.equal(result.length, 2);
      assert.equal(result[0]?.userId, "user_001");
      assert.equal(result[0]?.isCurrent, false);
    });

    it("should mark current session in list", async () => {
      const sessions = [
        { id: "sess_001", user_id: "user_001", created_at: new Date(), expires_at: new Date(Date.now() + 3600000), revoked_at: null }
      ];
      getQueryMock(pool).mock.mockImplementation(async () => ({ rows: sessions, rowCount: 1 }));

      const result = await store.listActiveSessions("proj_001", "user_001", "sess_001");
      assert.equal(result[0]?.isCurrent, true);
    });

    it("should revoke a session by ID", async () => {
      const auditLogRow = {
        id: "log_001",
        project_id: "proj_001",
        actor_type: "auth_user",
        actor_id: null,
        user_id: "user_001",
        action: "auth.session.revoked",
        metadata: { sessionId: "sess_001" },
        created_at: new Date()
      };
      let callCount = 0;
      getQueryMock(pool).mock.mockImplementation(async () => {
        callCount++;
        if (callCount === 1) return { rows: [], rowCount: 1 }; // revoke query
        return { rows: [auditLogRow], rowCount: 1 }; // audit log insert
      });

      const result = await store.revokeSessionById("proj_001", "sess_001", "user_001");
      assert.equal(result, true);
    });

    it("should return false when session not found", async () => {
      getQueryMock(pool).mock.mockImplementation(async () => ({ rows: [], rowCount: 0 }));

      const result = await store.revokeSessionById("proj_001", "sess_missing", "user_001");
      assert.equal(result, false);
    });
  });

});
