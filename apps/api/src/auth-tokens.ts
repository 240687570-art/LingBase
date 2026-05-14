import type { FastifyReply, FastifyRequest } from "fastify";
import { readBearerToken } from "./authz.js";
import type { ApiConfig } from "./config.js";
import type { LingBaseStore } from "./store.js";
import { verifyAccessToken } from "./tokens.js";

export async function requireAuthUser(
  request: FastifyRequest<{ Params: { projectId: string } }>,
  reply: FastifyReply,
  store: LingBaseStore,
  config: ApiConfig
) {
  const token = readBearerToken(request);

  if (!token) {
    reply.code(401).send({ error: "Access token is required." });
    return undefined;
  }

  const payload = verifyAccessToken(token, config.jwtSecret);

  if (!payload || payload.projectId !== request.params.projectId) {
    reply.code(401).send({ error: "Invalid or expired access token." });
    return undefined;
  }

  const user = await store.getAuthUser(request.params.projectId, payload.sub);

  if (!user || user.status !== "active") {
    reply.code(401).send({ error: "Auth user is not active." });
    return undefined;
  }

  return user;
}

