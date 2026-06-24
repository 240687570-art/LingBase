import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { Client, Pool } from "pg";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const PG_URL = process.env.INTEGRATION_TEST_DATABASE_URL ?? process.env.DATABASE_URL ?? "postgres://lingbase:lingbase@localhost:5432/lingbase_test";
const S3_ENDPOINT = process.env.INTEGRATION_TEST_S3_ENDPOINT ?? process.env.S3_ENDPOINT ?? "http://localhost:9000";
const S3_ACCESS_KEY = process.env.S3_ACCESS_KEY ?? "lingbase";
const S3_SECRET_KEY = process.env.S3_SECRET_KEY ?? "lingbase-secret";
const S3_REGION = process.env.S3_REGION ?? "local";

async function isPostgresAvailable(): Promise<boolean> {
  const client = new Client({ connectionString: PG_URL, connectionTimeoutMillis: 3000 });
  try {
    await client.connect();
    await client.end();
    return true;
  } catch {
    return false;
  }
}

async function isS3Available(): Promise<boolean> {
  try {
    const { S3Client, ListBucketsCommand } = await import("@aws-sdk/client-s3");
    const client = new S3Client({
      endpoint: S3_ENDPOINT,
      region: S3_REGION,
      forcePathStyle: true,
      credentials: {
        accessKeyId: S3_ACCESS_KEY,
        secretAccessKey: S3_SECRET_KEY
      }
    });
    await client.send(new ListBucketsCommand({}));
    await client.destroy();
    return true;
  } catch {
    return false;
  }
}

async function initSchema(pool: Pool): Promise<void> {
  const migrationFiles = [
    "infra/postgres/init.sql",
    "infra/postgres/migrations/001_core_tables.sql",
    "infra/postgres/migrations/002_billing_ai.sql",
    "infra/postgres/migrations/003_auth.sql",
    "infra/postgres/migrations/004_forge.sql",
    "infra/postgres/migrations/005_storage_verification.sql",
    "infra/postgres/migrations/005_team_management.sql",
    "infra/postgres/migrations/006_team.sql"
  ];

  for (const file of migrationFiles) {
    try {
      const sql = readFileSync(resolve(process.cwd(), "../..", file), "utf8");
      await pool.query(sql);
    } catch {
      // Migration file may not exist or table already exists
    }
  }
}

describe("Postgres Integration", () => {
  let pool: Pool;
  let pgAvailable = false;

  before(async () => {
    pgAvailable = await isPostgresAvailable();
    if (!pgAvailable) return;
    pool = new Pool({ connectionString: PG_URL });
    await initSchema(pool);
  });

  after(async () => {
    if (pool) await pool.end();
  });

  it("connects to Postgres", async () => {
    if (!pgAvailable) return;
    const result = await pool.query("select 1 as ok");
    assert.equal(result.rows[0].ok, 1);
  });

  it("creates and lists projects", async () => {
    if (!pgAvailable) return;
    const projectId = `integ_proj_${Date.now()}`;
    await pool.query(
      "insert into lingbase_control.projects (id, name, region, status) values ($1, $2, $3, $4)",
      [projectId, "Integration Test Project", "local", "active"]
    );

    const result = await pool.query(
      "select id, name, region, status from lingbase_control.projects where id = $1",
      [projectId]
    );

    assert.equal(result.rows.length, 1);
    assert.equal(result.rows[0].name, "Integration Test Project");
    assert.equal(result.rows[0].region, "local");

    await pool.query("delete from lingbase_control.projects where id = $1", [projectId]);
  });

  it("creates and revokes API keys", async () => {
    if (!pgAvailable) return;
    const projectId = `integ_proj_${Date.now()}`;
    const keyId = `key_${Date.now()}`;

    await pool.query(
      "insert into lingbase_control.projects (id, name) values ($1, $2)",
      [projectId, "API Key Test"]
    );

    await pool.query(
      "insert into lingbase_control.project_api_keys (id, project_id, name, key_hash, key_prefix) values ($1, $2, $3, $4, $5)",
      [keyId, projectId, "Test Key", "test_hash_value", "lb_secret_"]
    );

    const result = await pool.query(
      "select id, project_id, name, key_prefix, revoked_at from lingbase_control.project_api_keys where id = $1",
      [keyId]
    );
    assert.equal(result.rows.length, 1);
    assert.equal(result.rows[0].key_prefix, "lb_secret_");
    assert.equal(result.rows[0].revoked_at, null);

    // Revoke the key
    await pool.query(
      "update lingbase_control.project_api_keys set revoked_at = now() where id = $1",
      [keyId]
    );
    const revoked = await pool.query(
      "select revoked_at from lingbase_control.project_api_keys where id = $1",
      [keyId]
    );
    assert.ok(revoked.rows[0].revoked_at);

    await pool.query("delete from lingbase_control.projects where id = $1", [projectId]);
  });

  it("creates auth users and sessions with cascade delete", async () => {
    if (!pgAvailable) return;
    const projectId = `integ_proj_${Date.now()}`;
    const userId = `user_${Date.now()}`;
    const sessionId = `sess_${Date.now()}`;

    await pool.query(
      "insert into lingbase_control.projects (id, name) values ($1, $2)",
      [projectId, "Auth Test"]
    );

    await pool.query(
      `insert into lingbase_control.auth_users (id, project_id, email, password_hash, status)
       values ($1, $2, $3, $4, $5)`,
      [userId, projectId, "integ@example.com", "hashed_password", "active"]
    );

    const expiresAt = new Date(Date.now() + 604800 * 1000);
    await pool.query(
      `insert into lingbase_control.auth_sessions (id, project_id, user_id, refresh_token_hash, expires_at)
       values ($1, $2, $3, $4, $5)`,
      [sessionId, projectId, userId, "refresh_hash_integ", expiresAt]
    );

    // Verify session exists
    const sessionResult = await pool.query(
      "select id, user_id from lingbase_control.auth_sessions where id = $1",
      [sessionId]
    );
    assert.equal(sessionResult.rows.length, 1);

    // Delete project should cascade to users and sessions
    await pool.query("delete from lingbase_control.projects where id = $1", [projectId]);

    const orphanSession = await pool.query(
      "select id from lingbase_control.auth_sessions where id = $1",
      [sessionId]
    );
    assert.equal(orphanSession.rows.length, 0, "Session should be cascade deleted");
  });

  it("creates storage buckets and objects with unique constraints", async () => {
    if (!pgAvailable) return;
    const projectId = `integ_proj_${Date.now()}`;
    const bucketId = `bucket_${Date.now()}`;
    const objectId = `obj_${Date.now()}`;

    await pool.query(
      "insert into lingbase_control.projects (id, name) values ($1, $2)",
      [projectId, "Storage Test"]
    );

    await pool.query(
      `insert into lingbase_control.storage_buckets (id, project_id, name, visibility, provider)
       values ($1, $2, $3, $4, $5)`,
      [bucketId, projectId, "test-bucket", "private", "minio"]
    );

    await pool.query(
      `insert into lingbase_control.storage_objects (id, project_id, bucket_id, path, size_bytes, content_type)
       values ($1, $2, $3, $4, $5, $6)`,
      [objectId, projectId, bucketId, "test/file.txt", 1024, "text/plain"]
    );

    const objectResult = await pool.query(
      "select id, path, size_bytes, content_type from lingbase_control.storage_objects where id = $1",
      [objectId]
    );
    assert.equal(objectResult.rows.length, 1);
    assert.equal(objectResult.rows[0].size_bytes, "1024");

    // Unique constraint: same bucket + path should fail
    let duplicateError = false;
    try {
      await pool.query(
        `insert into lingbase_control.storage_objects (id, project_id, bucket_id, path, size_bytes)
         values ($1, $2, $3, $4, $5)`,
        [`obj_dup_${Date.now()}`, projectId, bucketId, "test/file.txt", 2048]
      );
    } catch {
      duplicateError = true;
    }
    assert.ok(duplicateError, "Should reject duplicate bucket+path");

    await pool.query("delete from lingbase_control.projects where id = $1", [projectId]);
  });

  it("upserts auth config correctly", async () => {
    if (!pgAvailable) return;
    const projectId = `integ_proj_${Date.now()}`;

    await pool.query(
      "insert into lingbase_control.projects (id, name) values ($1, $2)",
      [projectId, "AuthConfig Test"]
    );

    // First upsert - insert
    const first = await pool.query(
      `insert into lingbase_control.project_auth_configs (project_id, email_password_enabled, sign_up_enabled, session_ttl_seconds, max_active_sessions_per_user)
       values ($1, $2, $3, $4, $5)
       on conflict (project_id) do update set email_password_enabled = excluded.email_password_enabled
       returning project_id, email_password_enabled, sign_up_enabled, session_ttl_seconds`,
      [projectId, true, true, 3600, 5]
    );
    assert.equal(first.rows.length, 1);
    assert.equal(first.rows[0].email_password_enabled, true);

    // Second upsert - update
    const second = await pool.query(
      `insert into lingbase_control.project_auth_configs (project_id, email_password_enabled, sign_up_enabled, session_ttl_seconds, max_active_sessions_per_user)
       values ($1, $2, $3, $4, $5)
       on conflict (project_id) do update set sign_up_enabled = excluded.sign_up_enabled, session_ttl_seconds = excluded.session_ttl_seconds
       returning project_id, email_password_enabled, sign_up_enabled, session_ttl_seconds`,
      [projectId, true, false, 7200, 5]
    );
    assert.equal(second.rows[0].sign_up_enabled, false);
    assert.equal(second.rows[0].session_ttl_seconds, 7200);

    await pool.query("delete from lingbase_control.projects where id = $1", [projectId]);
  });
});

describe("MinIO/S3 Integration", () => {
  let s3Available = false;

  before(async () => {
    s3Available = await isS3Available();
  });

  it("connects to MinIO/S3", async () => {
    if (!s3Available) return;
    const { S3Client, ListBucketsCommand } = await import("@aws-sdk/client-s3");
    const client = new S3Client({
      endpoint: S3_ENDPOINT,
      region: S3_REGION,
      forcePathStyle: true,
      credentials: { accessKeyId: S3_ACCESS_KEY, secretAccessKey: S3_SECRET_KEY }
    });
    const result = await client.send(new ListBucketsCommand({}));
    assert.ok(result.Buckets !== undefined);
    await client.destroy();
  });

  it("ensures a bucket exists", async () => {
    if (!s3Available) return;
    const { S3StorageProvider } = await import("./storage-provider.js");
    const provider = new S3StorageProvider({
      s3Endpoint: S3_ENDPOINT,
      s3Region: S3_REGION,
      s3AccessKey: S3_ACCESS_KEY,
      s3SecretKey: S3_SECRET_KEY,
      s3ForcePathStyle: true
    } as any);

    const bucketName = `integ-test-${Date.now()}`;
    await provider.ensureBucket(bucketName);

    // Calling again should not throw (idempotent)
    await provider.ensureBucket(bucketName);
  });

  it("creates signed upload and download URLs", async () => {
    if (!s3Available) return;
    const { S3StorageProvider } = await import("./storage-provider.js");
    const provider = new S3StorageProvider({
      s3Endpoint: S3_ENDPOINT,
      s3Region: S3_REGION,
      s3AccessKey: S3_ACCESS_KEY,
      s3SecretKey: S3_SECRET_KEY,
      s3ForcePathStyle: true
    } as any);

    const bucketName = `integ-test-${Date.now()}`;
    await provider.ensureBucket(bucketName);

    const uploadUrl = await provider.createUploadUrl({
      bucketName,
      objectKey: "projects/test/uploads/file.txt",
      contentType: "text/plain",
      expiresInSeconds: 300
    });
    assert.ok(uploadUrl.url.startsWith("http"));
    assert.ok(uploadUrl.url.includes("file.txt"));
    assert.equal(uploadUrl.expiresInSeconds, 300);

    const downloadUrl = await provider.createDownloadUrl({
      bucketName,
      objectKey: "projects/test/uploads/file.txt",
      expiresInSeconds: 600
    });
    assert.ok(downloadUrl.url.startsWith("http"));
    assert.equal(downloadUrl.expiresInSeconds, 600);
  });

  it("returns undefined for non-existent object head", async () => {
    if (!s3Available) return;
    const { S3StorageProvider } = await import("./storage-provider.js");
    const provider = new S3StorageProvider({
      s3Endpoint: S3_ENDPOINT,
      s3Region: S3_REGION,
      s3AccessKey: S3_ACCESS_KEY,
      s3SecretKey: S3_SECRET_KEY,
      s3ForcePathStyle: true
    } as any);

    const bucketName = `integ-test-${Date.now()}`;
    await provider.ensureBucket(bucketName);

    const head = await provider.headObject(bucketName, "nonexistent.txt");
    assert.equal(head, undefined);
  });

  it("uploads and confirms an object via presigned URL", async () => {
    if (!s3Available) return;
    const { S3StorageProvider } = await import("./storage-provider.js");
    const { S3Client, PutObjectCommand } = await import("@aws-sdk/client-s3");
    const provider = new S3StorageProvider({
      s3Endpoint: S3_ENDPOINT,
      s3Region: S3_REGION,
      s3AccessKey: S3_ACCESS_KEY,
      s3SecretKey: S3_SECRET_KEY,
      s3ForcePathStyle: true
    } as any);

    const bucketName = `integ-test-${Date.now()}`;
    await provider.ensureBucket(bucketName);

    // Upload via direct client (simulating what a presigned URL upload does)
    const directClient = new S3Client({
      endpoint: S3_ENDPOINT,
      region: S3_REGION,
      forcePathStyle: true,
      credentials: { accessKeyId: S3_ACCESS_KEY, secretAccessKey: S3_SECRET_KEY }
    });

    await directClient.send(new PutObjectCommand({
      Bucket: bucketName,
      Key: "projects/test/hello.txt",
      Body: "Hello LingBase!",
      ContentType: "text/plain"
    }));

    // Verify via headObject
    const head = await provider.headObject(bucketName, "projects/test/hello.txt");
    assert.ok(head);
    assert.equal(head.size, 15);
    assert.equal(head.contentType, "text/plain");

    // Delete object
    await provider.deleteObject(bucketName, "projects/test/hello.txt");
    const afterDelete = await provider.headObject(bucketName, "projects/test/hello.txt");
    assert.equal(afterDelete, undefined);

    await directClient.destroy();
  });
});
