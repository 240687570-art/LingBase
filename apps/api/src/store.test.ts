import { describe, it, expect, vi, beforeEach } from "vitest";
import { LingBaseStore } from "./store.js";
import type { Pool } from "pg";

function createMockPool(rows: unknown[] = []): Pool {
  return {
    query: vi.fn().mockResolvedValue({ rows, rowCount: rows.length }),
    connect: vi.fn(),
    end: vi.fn(),
    on: vi.fn(),
    removeListener: vi.fn(),
    totalCount: 0,
    idleCount: 0,
    waitingCount: 0
  } as unknown as Pool;
}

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
      (pool.query as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ rows: [mockRow], rowCount: 1 });

      const project = await store.createProject({ name: "Test Project" });
      expect(project.id).toBe("proj_001");
      expect(project.name).toBe("Test Project");
      expect(project.status).toBe("active");
    });

    it("should return project list", async () => {
      const mockRows = [
        { id: "proj_001", name: "P1", region: "local", status: "active", owner_account_id: null, created_at: new Date() },
        { id: "proj_002", name: "P2", region: "local", status: "active", owner_account_id: null, created_at: new Date() }
      ];
      (pool.query as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ rows: mockRows, rowCount: 2 });

      const projects = await store.listProjects();
      expect(projects).toHaveLength(2);
      expect(projects[0]?.name).toBe("P1");
    });
  });

  describe("API Keys", () => {
    it("should create and return raw key only once", async () => {
      (pool.query as ReturnType<typeof vi.fn>)
        .mockResolvedValueOnce({ rows: [{ id: "key_001", project_id: "proj_001", name: "My Key", key_prefix: "lb_", created_at: new Date(), last_used_at: null, revoked_at: null }], rowCount: 1 });

      const result = await store.createApiKey("proj_001", { name: "My Key" });
      expect(result.rawKey).toBeDefined();
      expect(result.rawKey?.startsWith("lb_")).toBe(true);
      expect(result.prefix).toBe("lb_");
    });

    it("should revoke an API key", async () => {
      (pool.query as ReturnType<typeof vi.fn>)
        .mockResolvedValueOnce({ rows: [{ revoked: true }], rowCount: 1 });

      const result = await store.revokeApiKey("proj_001", "key_001");
      expect(result).toBe(true);
    });

    it("should verify a valid API key", async () => {
      (pool.query as ReturnType<typeof vi.fn>)
        .mockResolvedValueOnce({ rows: [{ id: "key_001", project_id: "proj_001", name: "K", key_hash: "hash", key_prefix: "lb_", created_at: new Date(), last_used_at: null, revoked_at: null }], rowCount: 1 })
        .mockResolvedValueOnce({ rows: [{ id: "key_001", project_id: "proj_001", name: "K", key_prefix: "lb_", created_at: new Date() }], rowCount: 1 })
        .mockResolvedValueOnce({ rows: [], rowCount: 0 });

      const result = await store.verifyApiKey("proj_001", "lb_test_key");
      expect(result).toBeDefined();
      expect(result?.id).toBe("key_001");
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
        phone_verified_at: null,
        password_hash: "hash"
      };
      const mockSessionRow = {
        ...mockUserRow,
        session_id: "sess_001"
      };

      (pool.query as ReturnType<typeof vi.fn>)
        .mockResolvedValueOnce({ rows: [mockUserRow], rowCount: 1 })
        .mockResolvedValueOnce({ rows: [mockSessionRow], rowCount: 1 });

      const session = await store.signUp("proj_001", { email: "test@test.com", password: "password123" });
      expect(session).toBeDefined();
      expect(session?.accessToken).toBeDefined();
      expect(session?.user.email).toBe("test@test.com");
    });

    it("should return undefined on invalid sign in", async () => {
      (pool.query as ReturnType<typeof vi.fn>)
        .mockResolvedValueOnce({ rows: [], rowCount: 0 });

      const result = await store.signIn("proj_001", { email: "no@no.com", password: "wrong" });
      expect(result).toBeUndefined();
    });
  });

  describe("Database", () => {
    it("should list app tables from PG catalog", async () => {
      (pool.query as ReturnType<typeof vi.fn>)
        .mockResolvedValueOnce({
          rows: [
            { table_name: "app_todos", column_name: "id", data_type: "text", is_nullable: "NO" },
            { table_name: "app_todos", column_name: "title", data_type: "text", is_nullable: "NO" },
            { table_name: "app_todos", column_name: "done", data_type: "boolean", is_nullable: "NO" }
          ],
          rowCount: 3
        });

      const tables = await store.listAppTables();
      expect(tables).toHaveLength(1);
      expect(tables[0]?.tableName).toBe("app_todos");
      expect(tables[0]?.columns).toHaveLength(3);
    });
  });
});
