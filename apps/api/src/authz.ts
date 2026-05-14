import type { FastifyReply, FastifyRequest } from "fastify";
import type { LingBaseStore } from "./store.js";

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

