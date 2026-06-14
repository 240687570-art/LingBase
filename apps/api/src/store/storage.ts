import type { Pool } from "pg";
import type { StorageBucket, StorageObject, CreateStorageBucketInput, CreateStorageObjectInput } from "@lingbase/shared";
import { createId } from "./helpers.js";

export class StorageStore {
  constructor(private readonly pool: Pool) {}

  async listStorageBuckets(projectId: string): Promise<StorageBucket[]> {
    const result = await this.pool.query(
      `select id, project_id, name, visibility, provider, created_at from lingbase_control.storage_buckets where project_id = $1 order by created_at desc`,
      [projectId]
    );
    return result.rows.map((row: { id: string; project_id: string; name: string; visibility: string; provider: string; created_at: Date }) => ({
      id: row.id, projectId: row.project_id, name: row.name,
      visibility: row.visibility as "public" | "private", provider: row.provider as "minio" | "oss" | "cos",
      createdAt: row.created_at.toISOString()
    }));
  }

  async createStorageBucket(projectId: string, input: CreateStorageBucketInput): Promise<StorageBucket> {
    const result = await this.pool.query(
      `insert into lingbase_control.storage_buckets (id, project_id, name, visibility, provider) values ($1,$2,$3,$4,$5) returning id, project_id, name, visibility, provider, created_at`,
      [createId("sb"), projectId, input.name, input.visibility ?? "private", "minio"]
    );
    const row = result.rows[0]!;
    return { id: row.id, projectId: row.project_id, name: row.name, visibility: row.visibility, provider: row.provider, createdAt: row.created_at.toISOString() };
  }

  async deleteStorageBucket(projectId: string, bucketName: string): Promise<boolean> {
    const result = await this.pool.query(
      `delete from lingbase_control.storage_buckets where project_id = $1 and name = $2`,
      [projectId, bucketName]
    );
    return (result.rowCount ?? 0) > 0;
  }

  async listStorageObjects(projectId: string, bucketName: string): Promise<StorageObject[]> {
    const result = await this.pool.query(
      `select o.id, o.project_id, o.bucket_id, b.name as bucket_name, o.path, o.size_bytes, o.content_type, o.public_url, o.created_at from lingbase_control.storage_objects o join lingbase_control.storage_buckets b on b.id = o.bucket_id where o.project_id = $1 and b.name = $2 order by o.created_at desc`,
      [projectId, bucketName]
    );
    return result.rows.map(mapStorageObject);
  }

  async createStorageObject(projectId: string, bucketName: string, input: CreateStorageObjectInput): Promise<StorageObject> {
    const bucketResult = await this.pool.query(
      `select id from lingbase_control.storage_buckets where project_id = $1 and name = $2`, [projectId, bucketName]
    );
    const bucket = bucketResult.rows[0];
    if (!bucket) throw new Error("Storage bucket not found");
    const result = await this.pool.query(
      `insert into lingbase_control.storage_objects (id, project_id, bucket_id, path, size_bytes, content_type) values ($1,$2,$3,$4,$5,$6) returning id, project_id, bucket_id, path, size_bytes, content_type, public_url, created_at`,
      [createId("so"), projectId, bucket.id, input.path, input.size ?? 0, input.contentType ?? null]
    );
    const row = result.rows[0]!;
    return { ...mapStorageObject(row), bucketName };
  }

  async deleteStorageObject(projectId: string, bucketName: string, objectId: string): Promise<boolean> {
    const result = await this.pool.query(
      `delete from lingbase_control.storage_objects o using lingbase_control.storage_buckets b where o.bucket_id = b.id and o.project_id = $1 and b.name = $2 and o.id = $3`,
      [projectId, bucketName, objectId]
    );
    return (result.rowCount ?? 0) > 0;
  }
}

function mapStorageObject(row: { id: string; project_id: string; bucket_id: string; bucket_name?: string; path: string; size_bytes: string | number; content_type: string | null; public_url: string | null; created_at: Date }): StorageObject {
  return {
    id: row.id, projectId: row.project_id, bucketId: row.bucket_id, bucketName: row.bucket_name ?? "",
    path: row.path, size: Number(row.size_bytes),
    ...(row.content_type ? { contentType: row.content_type } : {}),
    ...(row.public_url ? { publicUrl: row.public_url } : {}),
    createdAt: row.created_at.toISOString()
  };
}
