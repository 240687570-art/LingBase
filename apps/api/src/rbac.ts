/**
 * RBAC helpers for API key scope checking.
 */
import type { FastifyReply, FastifyRequest } from "fastify";
import type { ApiKeyScope } from "@lingbase/shared";

/**
 * Scope hierarchy: admin implies all other scopes.
 * "read" and "write" are general-purpose; specific scopes (auth, storage, etc.)
 * grant access to their respective subsystems.
 */
const SCOPE_HIERARCHY: Record<ApiKeyScope, ApiKeyScope[]> = {
  admin: ["read", "write", "auth", "storage", "database", "ai", "admin"],
  write: ["read", "write"],
  read: ["read"],
  auth: ["read", "auth"],
  storage: ["read", "storage"],
  database: ["read", "database"],
  ai: ["read", "ai"]
};

export function scopeImplies(held: ApiKeyScope[], required: ApiKeyScope): boolean {
  if (held.includes("admin")) return true;
  // Check if any held scope implies the required scope
  return held.some((h) => {
    const implied = SCOPE_HIERARCHY[h] ?? [h];
    return implied.includes(required);
  });
}

export function hasScope(held: ApiKeyScope[], required: ApiKeyScope): boolean {
  if (held.includes("admin")) return true;
  // Check if any held scope implies the required scope
  return held.some((h) => {
    const implied = SCOPE_HIERARCHY[h] ?? [h];
    return implied.includes(required);
  });
}

/**
 * Attaches verified API key info to the request for downstream scope checks.
 */
export function attachApiKeyScopes(
  request: FastifyRequest,
  scopes: ApiKeyScope[]
): void {
  (request as any).apiKeyScopes = scopes;
}

export function getApiKeyScopes(request: FastifyRequest): ApiKeyScope[] {
  return (request as any).apiKeyScopes ?? ["read", "write"];
}

/**
 * Middleware factory: rejects requests that lack the required scope.
 */
export function requireScope(requiredScope: ApiKeyScope) {
  return async (
    request: FastifyRequest<{ Params: { projectId: string } }>,
    reply: FastifyReply
  ): Promise<boolean> => {
    const scopes = getApiKeyScopes(request);
    if (!hasScope(scopes, requiredScope)) {
      reply.code(403).send({
        error: `This API key does not have the '${requiredScope}' scope.`,
        required: requiredScope,
        held: scopes
      });
      return false;
    }
    return true;
  };
}
