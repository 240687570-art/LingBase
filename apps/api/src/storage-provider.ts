import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { ApiConfig } from "./config.js";

export interface SignedStorageUrl {
  url: string;
  expiresInSeconds: number;
}

export interface StorageObjectHead {
  size: number;
  contentType?: string;
  etag?: string;
  lastModified?: string;
}

export interface StorageProvider {
  ensureBucket(bucketName: string): Promise<void>;
  createUploadUrl(input: {
    bucketName: string;
    objectKey: string;
    contentType?: string;
    expiresInSeconds?: number;
  }): Promise<SignedStorageUrl>;
  createDownloadUrl(input: {
    bucketName: string;
    objectKey: string;
    expiresInSeconds?: number;
  }): Promise<SignedStorageUrl>;
  headObject(bucketName: string, objectKey: string): Promise<StorageObjectHead | undefined>;
  deleteObject(bucketName: string, objectKey: string): Promise<void>;
}

export class S3StorageProvider implements StorageProvider {
  private readonly client: S3Client;

  constructor(config: ApiConfig) {
    this.client = new S3Client({
      endpoint: config.s3Endpoint,
      region: config.s3Region,
      forcePathStyle: config.s3ForcePathStyle,
      credentials: {
        accessKeyId: config.s3AccessKey,
        secretAccessKey: config.s3SecretKey
      }
    });
  }

  async ensureBucket(bucketName: string): Promise<void> {
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: bucketName }));
    } catch {
      await this.client.send(new CreateBucketCommand({ Bucket: bucketName }));
    }
  }

  async createUploadUrl(input: {
    bucketName: string;
    objectKey: string;
    contentType?: string;
    expiresInSeconds?: number;
  }): Promise<SignedStorageUrl> {
    const expiresInSeconds = input.expiresInSeconds ?? 900;
    const command = new PutObjectCommand({
      Bucket: input.bucketName,
      Key: input.objectKey,
      ContentType: input.contentType
    });

    return {
      url: await getSignedUrl(this.client, command, { expiresIn: expiresInSeconds }),
      expiresInSeconds
    };
  }

  async createDownloadUrl(input: {
    bucketName: string;
    objectKey: string;
    expiresInSeconds?: number;
  }): Promise<SignedStorageUrl> {
    const expiresInSeconds = input.expiresInSeconds ?? 900;
    const command = new GetObjectCommand({
      Bucket: input.bucketName,
      Key: input.objectKey
    });

    return {
      url: await getSignedUrl(this.client, command, { expiresIn: expiresInSeconds }),
      expiresInSeconds
    };
  }

  async headObject(bucketName: string, objectKey: string): Promise<StorageObjectHead | undefined> {
    try {
      const result = await this.client.send(
        new HeadObjectCommand({
          Bucket: bucketName,
          Key: objectKey
        })
      );

      return {
        size: result.ContentLength ?? 0,
        ...(result.ContentType ? { contentType: result.ContentType } : {}),
        ...(result.ETag ? { etag: result.ETag } : {}),
        ...(result.LastModified ? { lastModified: result.LastModified.toISOString() } : {})
      };
    } catch {
      return undefined;
    }
  }

  async deleteObject(bucketName: string, objectKey: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: bucketName,
        Key: objectKey
      })
    );
  }
}
