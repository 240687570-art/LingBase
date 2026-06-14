import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { registry, httpRequestDuration, httpRequestTotal } from "./metrics.js";
import type { Pool } from "pg";
import type { ApiConfig } from "./config.js";

export function registerMetricsRoutes(
  app: FastifyInstance,
  _pool: Pool,
  _config: ApiConfig
): void {
  // Prometheus metrics endpoint
  app.get("/metrics", async (_request, reply) => {
    reply.header("Content-Type", registry.contentType);
    return reply.send(await registry.metrics());
  });
}

export function registerHttpMetrics(app: FastifyInstance): void {
  app.addHook("onRequest", async (request) => {
    (request as FastifyRequest & { _metricsTimer?: number })._metricsTimer = Date.now();
  });

  app.addHook("onResponse", async (request, reply) => {
    const timer = (request as FastifyRequest & { _metricsTimer?: number })._metricsTimer;
    if (timer) {
      const duration = (Date.now() - timer) / 1000;
      const route = request.routeOptions.url ?? request.url.split("?")[0] ?? "unknown";
      const statusCode = String(reply.statusCode);
      httpRequestDuration.observe({ method: request.method, route, status_code: statusCode }, duration);
      httpRequestTotal.inc({ method: request.method, route, status_code: statusCode });
    }
  });
}
