export function normalizeStoragePath(path: string): string {
  const normalized = path.trim().replaceAll("\\", "/").replace(/^\/+/, "");

  if (!normalized) {
    throw new Error("Object path is required.");
  }

  if (normalized.length > 1024) {
    throw new Error("Object path is too long.");
  }

  if (normalized.includes("..") || /[\u0000-\u001f]/u.test(normalized)) {
    throw new Error("Object path contains invalid segments.");
  }

  return normalized;
}

export function normalizeExpiresInSeconds(value: number | undefined): number {
  const fallback = value ?? 900;
  return Math.min(Math.max(fallback, 60), 3600);
}

export function buildStorageObjectKey(input: {
  projectId: string;
  bucketName: string;
  path: string;
}): string {
  return `projects/${input.projectId}/buckets/${input.bucketName}/${normalizeStoragePath(input.path)}`;
}

