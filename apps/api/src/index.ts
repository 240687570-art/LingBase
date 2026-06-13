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

// 注册 Swagger
await app.register(swagger, {
  openapi: {
    info: {
      title: "LingBase API",
      description: "LingBase 平台 API - 提供 AI 应用开发所需的核心能力",
      version: "0.1.0",
      contact: {
        name: "LingBase Support",
        email: "support@lingbase.com"
      }
    },
    servers: [
      {
        url: `http://localhost:${config.port}`,
        description: "本地开发环境"
      }
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "项目用户 JWT Token（从 /auth/login 获取）"
        },
        apiKeyAuth: {
          type: "apiKey",
          in: "header",
          name: "X-API-Key",
          description: "平台账户 API Key（用于管理操作）"
        }
      }
    },
    tags: [
      { name: "认证", description: "用户认证与会话管理" },
      { name: "数据库", description: "数据表 CRUD 操作" },
      { name: "存储", description: "文件上传与下载" },
      { name: "AI", description: "AI 引擎集成" },
      { name: "项目管理", description: "项目与团队协作" }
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
