import cors from "@fastify/cors";
import Fastify from "fastify";
import { createClient } from "redis";
import { loadConfig } from "./config.js";
import { createDbPool, ensureControlPlaneSchema } from "./db.js";
import { createAuthNotificationProvider } from "./notification-provider.js";
import { registerRoutes } from "./routes.js";
import { S3StorageProvider } from "./storage-provider.js";
import { LingBaseStore } from "./store.js";

const config = loadConfig();
const app = Fastify({
  logger: true
});
const pool = createDbPool(config);
const store = new LingBaseStore(
  pool,
  config.apiKeyPepper,
  config.jwtSecret,
  config.sessionTtlSeconds
);
const storageProvider = new S3StorageProvider(config);
const authNotificationProvider = createAuthNotificationProvider(config, app.log);
const redisClient = config.redisUrl ? createClient({ url: config.redisUrl }) : undefined;

if (redisClient) {
  redisClient.on("error", (error) => {
    app.log.error({ error }, "Redis rate-limit client error.");
  });
  await redisClient.connect();
  app.log.info("Redis-backed Auth rate limiting enabled.");

  app.addHook("onClose", async () => {
    await redisClient.quit();
  });
}

await app.register(cors, {
  origin: true
});

app.setErrorHandler((error, _request, reply) => {
  app.log.error(error);
  const maybeCode = error instanceof Error && "code" in error ? error.code : undefined;

  if (typeof maybeCode === "string" && maybeCode.startsWith("ECONN")) {
    return reply.code(503).send({
      error: "Database is unavailable. Start Postgres or update DATABASE_URL."
    });
  }

  if (maybeCode === "23505") {
    return reply.code(409).send({ error: "Resource already exists." });
  }

  return reply.code(500).send({ error: "Internal server error." });
});

ensureControlPlaneSchema(pool).catch((error: unknown) => {
  app.log.warn({ error }, "Postgres schema setup skipped. Database-backed routes may fail.");
});

await registerRoutes(app, store, storageProvider, config, authNotificationProvider, redisClient);

try {
  await app.listen({
    port: config.port,
    host: config.host
  });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
