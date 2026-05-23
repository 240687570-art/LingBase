import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  type S3ClientConfig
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

export function isStorageNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }

  const namedError = error as {
    name?: string;
    Code?: string;
    code?: string;
    $metadata?: { httpStatusCode?: number };
  };
  return (
    namedError.$metadata?.httpStatusCode === 404 ||
    namedError.name === "NotFound" ||
    namedError.name === "NoSuchKey" ||
    namedError.Code === "NoSuchKey" ||
    namedError.code === "NoSuchKey"
  );
}

export class S3StorageProvider implements StorageProvider {
  private readonly client: S3Client;
  private readonly signedUrlClient: S3Client;

  constructor(config: ApiConfig) {
    this.client = this.createClient(config, {
      endpoint: config.s3Endpoint,
      forcePathStyle: config.s3ForcePathStyle
    });
    this.signedUrlClient = this.createClient(config, {
      endpoint: config.s3SignedUrlEndpoint ?? config.s3Endpoint,
      forcePathStyle: config.s3SignedUrlForcePathStyle
    });
  }

  private createClient(
    config: ApiConfig,
    input: Pick<S3ClientConfig, "endpoint" | "forcePathStyle">
  ): S3Client {
    return new S3Client({
      endpoint: input.endpoint,
      region: config.s3Region,
      forcePathStyle: input.forcePathStyle,
      requestChecksumCalculation: config.s3RequestChecksumCalculation,
      responseChecksumValidation: config.s3ResponseChecksumValidation,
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
      url: await getSignedUrl(this.signedUrlClient, command, { expiresIn: expiresInSeconds }),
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
      url: await getSignedUrl(this.signedUrlClient, command, { expiresIn: expiresInSeconds }),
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
    } catch (error) {
      if (isStorageNotFoundError(error)) {
        return undefined;
      }

      throw error;
    }
  }

  async deleteObject(bucketName: string, objectKey: string): Promise<void> {
    try {
      await this.client.send(
        new DeleteObjectCommand({
          Bucket: bucketName,
          Key: objectKey
        })
      );
    } catch (error) {
      if (!isStorageNotFoundError(error)) {
        throw error;
      }
    }
  }
}
