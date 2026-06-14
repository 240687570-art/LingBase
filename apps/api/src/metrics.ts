import { collectDefaultMetrics, Counter, Gauge, Histogram, Registry } from "prom-client";

export const registry = new Registry();

collectDefaultMetrics({
  register: registry,
  prefix: "lingbase_",
  labels: { service: "lingbase-api" }
});

// HTTP request metrics
export const httpRequestDuration = new Histogram({
  name: "lingbase_http_request_duration_seconds",
  help: "HTTP request duration in seconds",
  labelNames: ["method", "route", "status_code"],
  registers: [registry],
  buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10]
});

export const httpRequestTotal = new Counter({
  name: "lingbase_http_requests_total",
  help: "Total number of HTTP requests",
  labelNames: ["method", "route", "status_code"],
  registers: [registry]
});

// Auth metrics
export const authSignupTotal = new Counter({
  name: "lingbase_auth_signup_total",
  help: "Total auth signup attempts",
  labelNames: ["status"],
  registers: [registry]
});

export const authSigninTotal = new Counter({
  name: "lingbase_auth_signin_total",
  help: "Total auth signin attempts",
  labelNames: ["status"],
  registers: [registry]
});

// Database metrics
export const dbPoolSize = new Gauge({
  name: "lingbase_db_pool_size",
  help: "Current database pool size",
  registers: [registry]
});

export const dbQueryDuration = new Histogram({
  name: "lingbase_db_query_duration_seconds",
  help: "Database query duration in seconds",
  labelNames: ["operation"],
  registers: [registry],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1]
});

// Forge metrics
export const forgeRunTotal = new Counter({
  name: "lingbase_forge_runs_total",
  help: "Total Forge run count",
  labelNames: ["repository_kind"],
  registers: [registry]
});

export const forgeSandboxTotal = new Counter({
  name: "lingbase_forge_sandbox_total",
  help: "Total Forge sandbox run count",
  labelNames: ["mode", "status"],
  registers: [registry]
});

// Payment metrics
export const billingOrderTotal = new Counter({
  name: "lingbase_billing_orders_total",
  help: "Total billing orders",
  labelNames: ["provider", "status"],
  registers: [registry]
});

// Rate limit metrics
export const rateLimitHits = new Counter({
  name: "lingbase_rate_limit_hits_total",
  help: "Total rate limit hits",
  labelNames: ["limiter"],
  registers: [registry]
});

// Error metrics
export const unhandledErrors = new Counter({
  name: "lingbase_unhandled_errors_total",
  help: "Total unhandled errors",
  labelNames: ["type"],
  registers: [registry]
});

// Health gauge for service status
export const serviceHealth = new Gauge({
  name: "lingbase_service_health",
  help: "Service health status (1 = healthy, 0 = unhealthy)",
  labelNames: ["component"],
  registers: [registry]
});

// Business metrics
export const activeProjects = new Gauge({
  name: "lingbase_active_projects",
  help: "Current number of active projects",
  registers: [registry]
});

export const activeUsers = new Gauge({
  name: "lingbase_active_users",
  help: "Current number of active auth users across all projects",
  registers: [registry]
});
