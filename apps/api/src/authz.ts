import type { FastifyReply, FastifyRequest } from "fastify";
import type { PlatformAccount } from "@lingbase/shared";
import type { LingBaseStore } from "./store.js";
import { attachApiKeyScopes } from "./rbac.js";

export function requireControlPlaneToken(
  request: FastifyRequest,
  reply: FastifyReply,
  expectedToken: string | undefined
): boolean {
  if (!expectedToken) {
    return true;
  }

  const providedToken = request.headers["x-lingbase-control-plane-token"];
  const token = Array.isArray(providedToken) ? providedToken[0] : providedToken;

  if (token === expectedToken) {
    return true;
  }

  reply.code(401).send({ error: "Control plane token is required." });
  return false;
}

export function hasControlPlaneToken(request: FastifyRequest, expectedToken: string | undefined): boolean {
  if (!expectedToken) {
    return true;
  }

  const providedToken = request.headers["x-lingbase-control-plane-token"];
  const token = Array.isArray(providedToken) ? providedToken[0] : providedToken;
  return token === expectedToken;
}

export function readBearerToken(request: FastifyRequest): string | undefined {
  const authorization = request.headers.authorization;

  if (!authorization) {
    return undefined;
  }

  const [scheme, token] = authorization.split(" ");

  if (scheme?.toLowerCase() !== "bearer" || !token) {
    return undefined;
  }

  return token;
}

export async function requireProjectApiKey(
  request: FastifyRequest<{ Params: { projectId: string } }>,
  reply: FastifyReply,
  store: LingBaseStore
): Promise<boolean> {
  const rawKey = readBearerToken(request);

  if (!rawKey) {
    reply.code(401).send({ error: "Project API key is required." });
    return false;
  }

  const verifiedKey = await store.verifyApiKey(request.params.projectId, rawKey);

  if (!verifiedKey) {
    reply.code(401).send({ error: "Invalid or revoked project API key." });
    return false;
  }

  attachApiKeyScopes(request, verifiedKey.scopes);

  request.log.info(
    {
      projectId: request.params.projectId,
      apiKeyId: verifiedKey.id,
      apiKeyPrefix: verifiedKey.prefix
    },
    "Project API key verified"
  );

  return true;
}

export async function readPlatformAccount(
  request: FastifyRequest,
  store: LingBaseStore
): Promise<PlatformAccount | undefined> {
  const providedToken = request.headers["x-basevora-platform-token"];
  const headerToken = Array.isArray(providedToken) ? providedToken[0] : providedToken;
  const rawToken = headerToken ?? readBearerToken(request);

  if (!rawToken) {
    return undefined;
  }

  return store.verifyPlatformSession(rawToken);
}

export async function requirePlatformAccount(
  request: FastifyRequest,
  reply: FastifyReply,
  store: LingBaseStore
): Promise<PlatformAccount | undefined> {
  const account = await readPlatformAccount(request, store);

  if (!account) {
    reply.code(401).send({ error: "Platform account session is required." });
    return undefined;
  }

  return account;
}
