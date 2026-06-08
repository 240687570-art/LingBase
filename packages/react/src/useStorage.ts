import { useState, useCallback } from "react";
import { useLingBase } from "./context.js";

export interface UseStorageResult {
  // Bucket 操作
  listBuckets: () => Promise<any[]>;
  createBucket: (input: { name: string; isPublic?: boolean }) => Promise<any>;
  deleteBucket: (bucketName: string) => Promise<void>;

  // Object 操作
  listObjects: (bucketName: string) => Promise<any[]>;
  createUploadUrl: (input: { bucketName: string; path: string; contentType?: string }) => Promise<any>;
  createDownloadUrl: (input: { bucketName: string; path: string }) => Promise<any>;
  confirmUpload: (input: { bucketName: string; path: string; contentType?: string }) => Promise<any>;
  deleteObject: (bucketName: string, path: string) => Promise<void>;

  // 状态
  isLoading: boolean;
  error: Error | null;
  clearError: () => void;
}

/**
 * 存储 Hook
 * 提供文件存储的 Bucket 和 Object 操作
 */
export function useStorage(projectId?: string): UseStorageResult {
  const { client, projectId: contextProjectId } = useLingBase();

  const activeProjectId = projectId || contextProjectId;

  if (!activeProjectId) {
    throw new Error("Project ID is required. Either pass it to useStorage() or set it in LingBaseProvider.");
  }

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const listBuckets = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      return await client.listBuckets(activeProjectId);
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [client, activeProjectId]);

  const createBucket = useCallback(async (input: { name: string; isPublic?: boolean }) => {
    try {
      setIsLoading(true);
      setError(null);
      return await client.createBucket(activeProjectId, input);
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [client, activeProjectId]);

  const deleteBucket = useCallback(async (bucketName: string) => {
    try {
      setIsLoading(true);
      setError(null);
      await client.deleteBucket(activeProjectId, bucketName);
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [client, activeProjectId]);

  const listObjects = useCallback(async (bucketName: string) => {
    try {
      setIsLoading(true);
      setError(null);
      return await client.listObjects(activeProjectId, bucketName);
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [client, activeProjectId]);

  const createUploadUrl = useCallback(async (input: { bucketName: string; path: string; contentType?: string }) => {
    try {
      setIsLoading(true);
      setError(null);
      return await client.createUploadUrl(activeProjectId, input);
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [client, activeProjectId]);

  const createDownloadUrl = useCallback(async (input: { bucketName: string; path: string }) => {
    try {
      setIsLoading(true);
      setError(null);
      return await client.createDownloadUrl(activeProjectId, input);
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [client, activeProjectId]);

  const confirmUpload = useCallback(async (input: { bucketName: string; path: string; contentType?: string }) => {
    try {
      setIsLoading(true);
      setError(null);
      return await client.confirmUpload(activeProjectId, input);
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [client, activeProjectId]);

  const deleteObject = useCallback(async (bucketName: string, path: string) => {
    try {
      setIsLoading(true);
      setError(null);
      await client.deleteObject(activeProjectId, bucketName, path);
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [client, activeProjectId]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    listBuckets,
    createBucket,
    deleteBucket,
    listObjects,
    createUploadUrl,
    createDownloadUrl,
    confirmUpload,
    deleteObject,
    isLoading,
    error,
    clearError
  };
}
