import cors from "@fastify/cors";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import Fastify from "fastify";
import { PassThrough } from "node:stream";
import { createClient } from "redis";
import { loadConfig, validateProductionConfig } from "./config.js";
import { createDbPool, ensureControlPlaneSchema } from "./db.js";
import { createAuthNotificationProvider } from "./notification-provider.js";
import { registerRoutes } from "./routes.js";
import { createSmsProvider } from "./sms-provider.js";
import { registerHttpMetrics, registerMetricsRoutes } from "./observability.js";
import { S3StorageProvider } from "./storage-provider.js";
import { LingBaseStore } from "./store.js";

const config = loadConfig();
const productionConfigErrors = validateProductionConfig(config);
if (productionConfigErrors.length > 0) {
  throw new Error(`Unsafe LingBase production configuration:\n- ${productionConfigErrors.join("\n- ")}`);
}
const app = Fastify({
  logger: true,
  trustProxy: true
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

registerHttpMetrics(app);

app.addHook("preParsing", async (request, _reply, payload) => {
  const passthrough = new PassThrough();
  (passthrough as PassThrough & { receivedEncodedLength?: number }).receivedEncodedLength = (
    payload as typeof payload & { receivedEncodedLength?: number }
  ).receivedEncodedLength;
  const chunks: Buffer[] = [];
  payload.on("data", (chunk: Buffer | string) => {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  });
  payload.on("end", () => {
    (request as typeof request & { rawBody?: string }).rawBody = Buffer.concat(chunks).toString("utf8");
  });
  payload.pipe(passthrough);
  return passthrough;
});

// 娉ㄥ唽 Swagger
await app.register(swagger, {
  openapi: {
    info: {
      title: "LingBase API",
      description: "AI-native backend cloud for Chinese developers — Auth, Database, Storage, AI Relay, WeChat Pay & Alipay.",
      version: "0.1.0",
      contact: {
        name: "LingBase Support",
        email: "support@lingbase.com"
      }
    },
    servers: [
      {
        url: `http://localhost:${config.port}`,
        description: "Local development environment"
      }
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "Project user JWT token (obtain from POST /auth/login)"
        },
        apiKeyAuth: {
          type: "apiKey",
          in: "header",
          name: "X-API-Key",
          description: "Platform account API key (used for management operations)"
        }
      }
    },
    tags: [
      { name: "Auth", description: "User authentication and session management" },
      { name: "Database", description: "Table CRUD operations" },
      { name: "Storage", description: "File upload and download" },
      { name: "AI", description: "AI engine integration" },
      { name: "Project", description: "Project and team management" }
    ]
  }
});

await app.register(swaggerUi, {
  routePrefix: "/docs",
  uiConfig: {
    docExpansion: "list",
    defaultModelsExpandDepth: 1
  }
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


  // Forge Runner startup validation
  if (config.forgeRunnerEnabled) {
    const { existsSync } = await import("node:fs");
    const forgeIssues: string[] = [];
    if (!config.forgeRunnerRepositoryRoot || !existsSync(config.forgeRunnerRepositoryRoot)) {
      forgeIssues.push(`Forge Runner repository root does not exist: ${config.forgeRunnerRepositoryRoot ?? "(not set)"}`);
    }
    if (config.forgeRunnerWorkspaceRoot && !existsSync(config.forgeRunnerWorkspaceRoot)) {
      try { const { mkdirSync } = await import("node:fs"); mkdirSync(config.forgeRunnerWorkspaceRoot, { recursive: true }); }
      catch { forgeIssues.push(`Forge Runner workspace root cannot be created: ${config.forgeRunnerWorkspaceRoot}`); }
    }
    if (forgeIssues.length > 0) {
      app.log.warn({ forgeIssues }, "Forge Runner startup checks found issues.");
    } else {
      app.log.info("Forge Runner startup checks passed.");
    }
  }
  ensureControlPlaneSchema(pool).catch((error: unknown) => {
  app.log.warn({ error }, "Postgres schema setup skipped. Database-backed routes may fail.");
});

registerMetricsRoutes(app, pool, config);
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