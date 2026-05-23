import cors from "@fastify/cors";
import Fastify from "fastify";
import { createClient } from "redis";
import { loadConfig, validateProductionConfig } from "./config.js";
import { createDbPool, ensureControlPlaneSchema } from "./db.js";
import { createAuthNotificationProvider } from "./notification-provider.js";
import { registerRoutes } from "./routes.js";
import { createSmsProvider } from "./sms-provider.js";
import { S3StorageProvider } from "./storage-provider.js";
import { LingBaseStore } from "./store.js";

const config = loadConfig();
const productionConfigErrors = validateProductionConfig(config);
if (productionConfigErrors.length > 0) {
  throw new Error(`Unsafe LingBase production configuration:\n- ${productionConfigErrors.join("\n- ")}`);
}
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
const smsProvider = createSmsProvider(config, app.log);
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

app.addContentTypeParser(
  "application/x-www-form-urlencoded",
  { parseAs: "string" },
  (_request, body, done) => {
    done(null, Object.fromEntries(new URLSearchParams(String(body))));
  }
);

app.setErrorHandler((error, _request, reply) => {
  const maybeCode = error instanceof Error && "code" in error ? error.code : undefined;
  const maybeMessage = error instanceof Error ? error.message : "Bad request.";
  const maybeStatusCode =
    error instanceof Error && "statusCode" in error && typeof error.statusCode === "number"
      ? error.statusCode
      : undefined;

  if (maybeStatusCode && maybeStatusCode >= 400 && maybeStatusCode < 500) {
    app.log.warn(error);
  } else {
    app.log.error(error);
  }

  if (typeof maybeCode === "string" && maybeCode.startsWith("ECONN")) {
    return reply.code(503).send({
      error: "Database is unavailable. Start Postgres or update DATABASE_URL."
    });
  }

  if (maybeCode === "23505") {
    return reply.code(409).send({ error: "Resource already exists." });
  }

  if (maybeStatusCode && maybeStatusCode >= 400 && maybeStatusCode < 500) {
    return reply.code(maybeStatusCode).send({ error: maybeMessage });
  }

  return reply.code(500).send({ error: "Internal server error." });
});

ensureControlPlaneSchema(pool).catch((error: unknown) => {
  app.log.warn({ error }, "Postgres schema setup skipped. Database-backed routes may fail.");
});

await registerRoutes(app, store, storageProvider, config, authNotificationProvider, redisClient, smsProvider);

try {
  await app.listen({
    port: config.port,
    host: config.host
  });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
