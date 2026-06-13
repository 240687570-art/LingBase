import { buildSchemaPrompt } from "@lingbase/ai-engine";
import { randomUUID } from "node:crypto";
import type { FastifyBaseLogger, FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import nodemailer from "nodemailer";
import type {
  AiRelayUsageRecord,
  CreateForgeRunInput,
  ForgeRun,
  ForgeRunHistoryItem,
  ForgeSandboxApplyActor,
  ForgeSandboxApplyResult,
  ForgeSandboxRun,
  CreatePilotLeadInput,
  PilotLead,
  PilotLeadStatus,
  RequestedEmailVerification,
  RequestedPasswordReset
} from "@lingbase/shared";
import { buildAutomationStatus } from "./automation-status.js";
import { isAiRelayConfigured, relayChatCompletion } from "./ai-relay.js";
import { requireAuthUser } from "./auth-tokens.js";
import { createForgeAgentRun, createForgeAgentRunWithAi } from "./forge-agent.js";
import {
  collectForgeRepositoryContext,
  listForgeRepositoryTree,
  readForgeRepositoryFile
} from "./forge-repository-context.js";
import { applyForgeSandboxRunToRepository, createForgeSandboxRun, createForgeSandboxRunnerRun } from "./forge-sandbox.js";
import {
  hasControlPlaneToken,
  readPlatformAccount,
  requireControlPlaneToken,
  requirePlatformAccount,
  requireProjectApiKey
} from "./authz.js";
import type { ApiConfig } from "./config.js";
import type { AuthNotificationProvider } from "./notification-provider.js";
import { RedisSlidingWindowRateLimiter, SlidingWindowRateLimiter } from "./rate-limit.js";
import { buildRuntimeStatus } from "./runtime-status.js";
import type { SmsProvider } from "./sms-provider.js";
import { buildStorageObjectKey, normalizeExpiresInSeconds, normalizeStoragePath } from "./storage-paths.js";
import type { StorageProvider } from "./storage-provider.js";
import type { LingBaseStore } from "./store.js";
import {
  billingPackages,
  createAlipayPagePayUrl,
  createWechatNativeOrder,
  getBillingPackage,
  parseWechatPayNotification,
  verifyAlipayNotification
} from "./payment-provider.js";

function isUniqueConstraintError(error: unknown) {
  return Boolean(
    error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: unknown }).code === "23505"
  );
}

export async function registerRoutes(
  app: FastifyInstance,
  store: LingBaseStore,
  storageProvider: StorageProvider,
  config: ApiConfig,
  authNotifications: AuthNotificationProvider,
  redisClient?: ConstructorParameters<typeof RedisSlidingWindowRateLimiter>[0],
  smsProvider?: SmsProvider
): Promise<void> {
  const forgeRunHistory: ForgeRun[] = [];
  const forgeSandboxHistory: ForgeSandboxRun[] = [];
  const forgeSandboxApplyHistory: ForgeSandboxApplyResult[] = [];
  const authEmailLimiter =
    redisClient && config.redisUrl
      ? new RedisSlidingWindowRateLimiter(
          redisClient,
          "lingbase:rate-limit:auth-email",
          config.authEmailRateLimitMax,
          config.authEmailRateLimitWindowMs
      )
      : new SlidingWindowRateLimiter(config.authEmailRateLimitMax, config.authEmailRateLimitWindowMs);
  const platformSignupLimiter =
    redisClient && config.redisUrl
      ? new RedisSlidingWindowRateLimiter(
          redisClient,
          "lingbase:rate-limit:platform-signup",
          config.authEmailRateLimitMax,
          config.authEmailRateLimitWindowMs
        )
      : new SlidingWindowRateLimiter(config.authEmailRateLimitMax, config.authEmailRateLimitWindowMs);
  const authRefreshLimiter =
    redisClient && config.redisUrl
      ? new RedisSlidingWindowRateLimiter(
          redisClient,
          "lingbase:rate-limit:auth-refresh",
          config.authRefreshRateLimitMax,
          config.authRefreshRateLimitWindowMs
        )
      : new SlidingWindowRateLimiter(config.authRefreshRateLimitMax, config.authRefreshRateLimitWindowMs);
  const aiRelayLimiter =
    redisClient && config.redisUrl
      ? new RedisSlidingWindowRateLimiter(
          redisClient,
          "lingbase:rate-limit:ai-relay",
          config.aiRelayRateLimitMax,
          config.aiRelayRateLimitWindowMs
        )
      : new SlidingWindowRateLimiter(config.aiRelayRateLimitMax, config.aiRelayRateLimitWindowMs);
  const rateLimitKey = (projectId: string, ip: string, value: string) =>
    `${projectId}:${ip}:${value.trim().toLowerCase()}`;
  const stripTestToken = <T extends RequestedPasswordReset | RequestedEmailVerification>(data: T): T => {
    if (config.authReturnTestTokens) {
      return data;
    }

    const safeData: Record<string, unknown> = { ...data };
    delete safeData.resetToken;
    delete safeData.verificationToken;
    delete safeData.expiresAt;
    return safeData as T;
  };
  const stripTestCode = <T extends { verificationCode?: string; expiresAt?: string }>(data: T): T => {
    if (config.authReturnTestTokens) {
      return data;
    }

    const safeData: Record<string, unknown> = { ...data };
    delete safeData.verificationCode;
    delete safeData.expiresAt;
    return safeData as T;
  };

  app.get("/health", async () => ({
    ok: true,
    service: "lingbase-api",
    version: "0.1.0"
  }));

  app.get("/v0/runtime/status", async () => ({
    data: buildRuntimeStatus(config)
  }));

  app.get("/v0/automation/status", async () => ({
    data: buildAutomationStatus()
  }));

  function summarizeForgeRun(run: ForgeRun): ForgeRunHistoryItem {
    return {
      id: run.id,
      objective: run.objective,
      repositoryKind: run.repositoryKind,
      projectId: run.projectId,
      tableName: run.tableName,
      capabilities: run.capabilities,
      patchCount: run.patches.length,
      verificationCount: run.verification.length,
      repairStatus: run.phases.find((phase) => phase.id === "repair")?.status ?? "manual",
      createdAt: run.createdAt
    };
  }

  async function listPersistedForgeRunHistory(limit: number): Promise<ForgeRunHistoryItem[] | undefined> {
    try {
      return await store.listForgeRunHistory(limit);
    } catch (error) {
      app.log.warn({ err: error }, "Failed to read persisted Forge run history.");
      return undefined;
    }
  }

  async function getPersistedForgeRun(runId: string): Promise<ForgeRun | undefined> {
    try {
      return await store.getForgeRun(runId);
    } catch (error) {
      app.log.warn({ err: error, runId }, "Failed to read persisted Forge run.");
      return undefined;
    }
  }

  async function persistForgeRun(run: ForgeRun): Promise<void> {
    try {
      await store.createForgeRun(run);
    } catch (error) {
      app.log.warn({ err: error, runId: run.id }, "Failed to persist Forge run.");
    }
  }

  async function createForgeRun(input: CreateForgeRunInput): Promise<ForgeRun> {
    const repositoryContext = await collectForgeRepositoryContext({
      repositoryRoot: config.forgeRunnerRepositoryRoot,
      allowedPathPrefixes: config.forgeWritebackAllowedPathPrefixes,
      input
    });
    const enrichedInput = repositoryContext ? { ...input, repositoryContext } : input;

    if (enrichedInput.directPatch || !isAiRelayConfigured(config)) {
      return createForgeAgentRun(enrichedInput);
    }

    try {
      return await createForgeAgentRunWithAi(enrichedInput, {
        generateSuggestion: async (prompt) => {
          const upstream = await relayChatCompletion(config, {
            model: config.aiRelayModel,
            messages: [
              {
                role: "system",
                content: "You improve Basevora Forge coding task plans. Return strict JSON only."
              },
              { role: "user", content: prompt }
            ],
            temperature: 0.2,
            response_format: { type: "json_object" }
          });

          if (!upstream.ok) {
            app.log.warn(
              { status: upstream.status, bodyPreview: upstream.body.slice(0, 240) },
              "Forge AI suggestion upstream failed; using deterministic task pack."
            );
            return undefined;
          }

          return extractChatCompletionText(upstream.body);
        }
      });
    } catch (error) {
      app.log.warn({ err: error }, "Forge AI suggestion failed; using deterministic task pack.");
      return createForgeAgentRun(enrichedInput);
    }
  }

  async function findForgeRun(runId: string): Promise<ForgeRun | undefined> {
    const persistedRun = await getPersistedForgeRun(runId);
    if (persistedRun) {
      return persistedRun;
    }

    return forgeRunHistory.find((run) => run.id === runId);
  }

  async function persistForgeSandboxRun(sandboxRun: ForgeSandboxRun): Promise<void> {
    try {
      await store.createForgeSandboxRun(sandboxRun);
    } catch (error) {
      app.log.warn(
        { err: error, sandboxRunId: sandboxRun.id, runId: sandboxRun.forgeRunId },
        "Failed to persist Forge sandbox run."
      );
    }
  }

  async function listPersistedForgeSandboxRuns(runId: string, limit: number): Promise<ForgeSandboxRun[] | undefined> {
    try {
      return await store.listForgeSandboxRuns(runId, limit);
    } catch (error) {
      app.log.warn({ err: error, runId }, "Failed to read persisted Forge sandbox runs.");
      return undefined;
    }
  }

  async function findForgeSandboxRun(runId: string, sandboxRunId: string): Promise<ForgeSandboxRun | undefined> {
    const persistedRuns = await listPersistedForgeSandboxRuns(runId, 20);
    const persistedRun = persistedRuns?.find((sandboxRun) => sandboxRun.id === sandboxRunId);
    if (persistedRun) {
      return persistedRun;
    }

    return forgeSandboxHistory.find(
      (sandboxRun) => sandboxRun.forgeRunId === runId && sandboxRun.id === sandboxRunId
    );
  }

  async function persistForgeSandboxApplyRun(applyResult: ForgeSandboxApplyResult): Promise<void> {
    try {
      await store.createForgeSandboxApplyRun(applyResult);
    } catch (error) {
      app.log.warn(
        { err: error, applyRunId: applyResult.id, sandboxRunId: applyResult.sandboxRunId, runId: applyResult.forgeRunId },
        "Failed to persist Forge sandbox apply run."
      );
    }
  }

  async function listPersistedForgeSandboxApplyRuns(
    runId: string,
    sandboxRunId: string,
    limit: number
  ): Promise<ForgeSandboxApplyResult[] | undefined> {
    try {
      return await store.listForgeSandboxApplyRuns(runId, sandboxRunId, limit);
    } catch (error) {
      app.log.warn({ err: error, runId, sandboxRunId }, "Failed to read persisted Forge sandbox apply runs.");
      return undefined;
    }
  }

  function rememberForgeSandboxApplyRun(applyResult: ForgeSandboxApplyResult): void {
    forgeSandboxApplyHistory.unshift(applyResult);
    forgeSandboxApplyHistory.splice(50);
  }

  function listMemoryForgeSandboxApplyRuns(
    runId: string,
    sandboxRunId: string,
    limit: number
  ): ForgeSandboxApplyResult[] {
    return forgeSandboxApplyHistory
      .filter((applyRun) => applyRun.forgeRunId === runId && applyRun.sandboxRunId === sandboxRunId)
      .slice(0, limit);
  }

  function safeLimit(value: string | undefined, fallback: number, max: number): number {
    const requestedLimit = Number(value ?? fallback);
    return Number.isFinite(requestedLimit) ? Math.min(Math.max(Math.floor(requestedLimit), 1), max) : fallback;
  }

  async function readForgeOperator(
    request: FastifyRequest,
    reply: FastifyReply,
    action: string
  ): Promise<ForgeSandboxApplyActor | undefined> {
    if (hasControlPlaneToken(request, config.controlPlaneToken)) {
      return {
        type: "control-plane",
        id: "control-plane"
      };
    }

    const account = await readPlatformAccount(request, store);
    if (account?.role === "admin") {
      return {
        type: "platform-account",
        id: account.id,
        email: account.email
      };
    }

    reply.code(401).send({ error: `Admin access is required to ${action}.` });
    return undefined;
  }

  async function canRunForgeIsolatedRunner(request: FastifyRequest, reply: FastifyReply) {
    return Boolean(await readForgeOperator(request, reply, "run the Forge isolated runner"));
  }

  app.get<{ Querystring: { limit?: string } }>("/v0/codex/runs", async (request) => {
    const requestedLimit = Number(request.query.limit ?? 20);
    const limit = Number.isFinite(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 50) : 20;
    const persistedHistory = await listPersistedForgeRunHistory(limit);
    if (persistedHistory) {
      return { data: persistedHistory };
    }

    return { data: forgeRunHistory.slice(0, limit).map(summarizeForgeRun) };
  });

  app.get<{ Params: { runId: string } }>("/v0/codex/runs/:runId", async (request, reply) => {
    const run = await findForgeRun(request.params.runId);
    if (run) {
      return { data: run };
    }

    return reply.code(404).send({ error: "Forge run not found." });
  });

  app.get<{
    Params: { runId: string };
    Querystring: { limit?: string };
  }>("/v0/codex/runs/:runId/sandbox-runs", async (request, reply) => {
    const run = await findForgeRun(request.params.runId);
    if (!run) {
      return reply.code(404).send({ error: "Forge run not found." });
    }

    const requestedLimit = Number(request.query.limit ?? 10);
    const limit = Number.isFinite(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 20) : 10;
    const persistedRuns = await listPersistedForgeSandboxRuns(request.params.runId, limit);
    if (persistedRuns) {
      return { data: persistedRuns };
    }

    return {
      data: forgeSandboxHistory
        .filter((sandboxRun) => sandboxRun.forgeRunId === request.params.runId)
        .slice(0, limit)
    };
  });

  app.post<{ Params: { runId: string } }>("/v0/codex/runs/:runId/sandbox-runs", async (request, reply) => {
    const run = await findForgeRun(request.params.runId);
    if (!run) {
      return reply.code(404).send({ error: "Forge run not found." });
    }

    const sandboxRun = createForgeSandboxRun(run);
    forgeSandboxHistory.unshift(sandboxRun);
    forgeSandboxHistory.splice(50);
    await persistForgeSandboxRun(sandboxRun);
    return { data: sandboxRun };
  });

  app.post<{ Params: { runId: string } }>("/v0/codex/runs/:runId/sandbox-runs/runner", async (request, reply) => {
    if (!(await canRunForgeIsolatedRunner(request, reply))) {
      return;
    }

    if (!config.forgeRunnerEnabled) {
      return reply.code(503).send({ error: "Forge isolated runner is disabled." });
    }

    const run = await findForgeRun(request.params.runId);
    if (!run) {
      return reply.code(404).send({ error: "Forge run not found." });
    }

    const sandboxRun = await createForgeSandboxRunnerRun(run, {
      repositoryRoot: config.forgeRunnerRepositoryRoot,
      workspaceRoot: config.forgeRunnerWorkspaceRoot,
      maxCommandTimeoutSeconds: config.forgeRunnerMaxCommandTimeoutSeconds
    });
    forgeSandboxHistory.unshift(sandboxRun);
    forgeSandboxHistory.splice(50);
    await persistForgeSandboxRun(sandboxRun);
    return { data: sandboxRun };
  });

  app.get<{
    Params: { runId: string; sandboxRunId: string };
    Querystring: { limit?: string };
  }>("/v0/codex/runs/:runId/sandbox-runs/:sandboxRunId/apply-runs", async (request, reply) => {
    if (!(await readForgeOperator(request, reply, "read Forge repository writeback audit history"))) {
      return;
    }

    const run = await findForgeRun(request.params.runId);
    if (!run) {
      return reply.code(404).send({ error: "Forge run not found." });
    }

    const sandboxRun = await findForgeSandboxRun(request.params.runId, request.params.sandboxRunId);
    if (!sandboxRun) {
      return reply.code(404).send({ error: "Forge sandbox run not found." });
    }

    const limit = safeLimit(request.query.limit, 10, 20);
    const persistedRuns = await listPersistedForgeSandboxApplyRuns(request.params.runId, request.params.sandboxRunId, limit);
    if (persistedRuns) {
      return { data: persistedRuns };
    }

    return { data: listMemoryForgeSandboxApplyRuns(request.params.runId, request.params.sandboxRunId, limit) };
  });

  app.post<{ Params: { runId: string; sandboxRunId: string } }>(
    "/v0/codex/runs/:runId/sandbox-runs/:sandboxRunId/apply",
    async (request, reply) => {
      const actor = await readForgeOperator(request, reply, "write to the Forge target repository");
      if (!actor) {
        return;
      }

      if (!config.forgeRunnerEnabled) {
        return reply.code(503).send({ error: "Forge repository writeback is disabled." });
      }

      const run = await findForgeRun(request.params.runId);
      if (!run) {
        return reply.code(404).send({ error: "Forge run not found." });
      }

      const sandboxRun = await findForgeSandboxRun(request.params.runId, request.params.sandboxRunId);
      if (!sandboxRun) {
        return reply.code(404).send({ error: "Forge sandbox run not found." });
      }

      const result = await applyForgeSandboxRunToRepository(run, sandboxRun, {
        repositoryRoot: config.forgeRunnerRepositoryRoot,
        workspaceRoot: config.forgeRunnerWorkspaceRoot,
        allowedPathPrefixes: config.forgeWritebackAllowedPathPrefixes,
        requiredCommands: config.forgeWritebackRequiredCommands,
        requiredBranch: config.forgeWritebackRequiredBranch,
        actor
      });
      rememberForgeSandboxApplyRun(result);
      await persistForgeSandboxApplyRun(result);
      return { data: result };
    }
  );

  app.post<{ Body: CreateForgeRunInput }>("/v0/codex/runs", async (request, reply) => {
    try {
      const run = await createForgeRun(request.body ?? { objective: "" });
      forgeRunHistory.unshift(run);
      forgeRunHistory.splice(50);
      await persistForgeRun(run);
      return { data: run };
    } catch (error) {
      return reply.code(400).send({
        error: error instanceof Error ? error.message : "Forge run could not be created."
      });
    }
  });

  app.get<{ Querystring: { limit?: string } }>("/v0/forge/runs", async (request) => {
    const requestedLimit = Number(request.query.limit ?? 20);
    const limit = Number.isFinite(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 50) : 20;
    const persistedHistory = await listPersistedForgeRunHistory(limit);
    if (persistedHistory) {
      return { data: persistedHistory };
    }

    return { data: forgeRunHistory.slice(0, limit).map(summarizeForgeRun) };
  });

  app.get<{ Params: { runId: string } }>("/v0/forge/runs/:runId", async (request, reply) => {
    const run = await findForgeRun(request.params.runId);
    if (run) {
      return { data: run };
    }

    return reply.code(404).send({ error: "Forge run not found." });
  });

  app.get<{
    Params: { runId: string };
    Querystring: { limit?: string };
  }>("/v0/forge/runs/:runId/sandbox-runs", async (request, reply) => {
    const run = await findForgeRun(request.params.runId);
    if (!run) {
      return reply.code(404).send({ error: "Forge run not found." });
    }

    const requestedLimit = Number(request.query.limit ?? 10);
    const limit = Number.isFinite(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 20) : 10;
    const persistedRuns = await listPersistedForgeSandboxRuns(request.params.runId, limit);
    if (persistedRuns) {
      return { data: persistedRuns };
    }

    return {
      data: forgeSandboxHistory
        .filter((sandboxRun) => sandboxRun.forgeRunId === request.params.runId)
        .slice(0, limit)
    };
  });

  app.post<{ Params: { runId: string } }>("/v0/forge/runs/:runId/sandbox-runs", async (request, reply) => {
    const run = await findForgeRun(request.params.runId);
    if (!run) {
      return reply.code(404).send({ error: "Forge run not found." });
    }

    const sandboxRun = createForgeSandboxRun(run);
    forgeSandboxHistory.unshift(sandboxRun);
    forgeSandboxHistory.splice(50);
    await persistForgeSandboxRun(sandboxRun);
    return { data: sandboxRun };
  });

  app.post<{ Params: { runId: string } }>("/v0/forge/runs/:runId/sandbox-runs/runner", async (request, reply) => {
    if (!(await canRunForgeIsolatedRunner(request, reply))) {
      return;
    }

    if (!config.forgeRunnerEnabled) {
      return reply.code(503).send({ error: "Forge isolated runner is disabled." });
    }

    const run = await findForgeRun(request.params.runId);
    if (!run) {
      return reply.code(404).send({ error: "Forge run not found." });
    }

    const sandboxRun = await createForgeSandboxRunnerRun(run, {
      repositoryRoot: config.forgeRunnerRepositoryRoot,
      workspaceRoot: config.forgeRunnerWorkspaceRoot,
      maxCommandTimeoutSeconds: config.forgeRunnerMaxCommandTimeoutSeconds
    });
    forgeSandboxHistory.unshift(sandboxRun);
    forgeSandboxHistory.splice(50);
    await persistForgeSandboxRun(sandboxRun);
    return { data: sandboxRun };
  });

  app.get<{
    Params: { runId: string; sandboxRunId: string };
    Querystring: { limit?: string };
  }>("/v0/forge/runs/:runId/sandbox-runs/:sandboxRunId/apply-runs", async (request, reply) => {
    if (!(await readForgeOperator(request, reply, "read Forge repository writeback audit history"))) {
      return;
    }

    const run = await findForgeRun(request.params.runId);
    if (!run) {
      return reply.code(404).send({ error: "Forge run not found." });
    }

    const sandboxRun = await findForgeSandboxRun(request.params.runId, request.params.sandboxRunId);
    if (!sandboxRun) {
      return reply.code(404).send({ error: "Forge sandbox run not found." });
    }

    const limit = safeLimit(request.query.limit, 10, 20);
    const persistedRuns = await listPersistedForgeSandboxApplyRuns(request.params.runId, request.params.sandboxRunId, limit);
    if (persistedRuns) {
      return { data: persistedRuns };
    }

    return { data: listMemoryForgeSandboxApplyRuns(request.params.runId, request.params.sandboxRunId, limit) };
  });

  app.post<{ Params: { runId: string; sandboxRunId: string } }>(
    "/v0/forge/runs/:runId/sandbox-runs/:sandboxRunId/apply",
    async (request, reply) => {
      const actor = await readForgeOperator(request, reply, "write to the Forge target repository");
      if (!actor) {
        return;
      }

      if (!config.forgeRunnerEnabled) {
        return reply.code(503).send({ error: "Forge repository writeback is disabled." });
      }

      const run = await findForgeRun(request.params.runId);
      if (!run) {
        return reply.code(404).send({ error: "Forge run not found." });
      }

      const sandboxRun = await findForgeSandboxRun(request.params.runId, request.params.sandboxRunId);
      if (!sandboxRun) {
        return reply.code(404).send({ error: "Forge sandbox run not found." });
      }

      const result = await applyForgeSandboxRunToRepository(run, sandboxRun, {
        repositoryRoot: config.forgeRunnerRepositoryRoot,
        workspaceRoot: config.forgeRunnerWorkspaceRoot,
        allowedPathPrefixes: config.forgeWritebackAllowedPathPrefixes,
        requiredCommands: config.forgeWritebackRequiredCommands,
        requiredBranch: config.forgeWritebackRequiredBranch,
        actor
      });
      rememberForgeSandboxApplyRun(result);
      await persistForgeSandboxApplyRun(result);
      return { data: result };
    }
  );

  app.post<{ Body: CreateForgeRunInput }>("/v0/forge/runs", async (request, reply) => {
    try {
      const run = await createForgeRun(request.body ?? { objective: "" });
      forgeRunHistory.unshift(run);
      forgeRunHistory.splice(50);
      await persistForgeRun(run);
      return { data: run };
    } catch (error) {
      return reply.code(400).send({
        error: error instanceof Error ? error.message : "Forge run could not be created."
      });
    }
  });

  app.get<{ Querystring: { path?: string } }>("/v0/forge/repository/tree", async (request, reply) => {
    const account = await readPlatformAccount(request, store);
    if (!account) {
      return reply.code(401).send({ error: "Platform account sign-in is required to browse repository files." });
    }

    try {
      return {
        data: await listForgeRepositoryTree({
          repositoryRoot: config.forgeRunnerRepositoryRoot,
          allowedPathPrefixes: config.forgeWritebackAllowedPathPrefixes,
          path: request.query.path
        })
      };
    } catch (error) {
      return reply.code(400).send({
        error: error instanceof Error ? error.message : "Repository tree could not be read."
      });
    }
  });

  app.get<{ Querystring: { path?: string } }>("/v0/forge/repository/file", async (request, reply) => {
    const account = await readPlatformAccount(request, store);
    if (!account) {
      return reply.code(401).send({ error: "Platform account sign-in is required to read repository files." });
    }

    if (!request.query.path?.trim()) {
      return reply.code(400).send({ error: "Repository file path is required." });
    }

    try {
      return {
        data: await readForgeRepositoryFile({
          repositoryRoot: config.forgeRunnerRepositoryRoot,
          allowedPathPrefixes: config.forgeWritebackAllowedPathPrefixes,
          path: request.query.path
        })
      };
    } catch (error) {
      return reply.code(400).send({
        error: error instanceof Error ? error.message : "Repository file could not be read."
      });
    }
  });

  app.post<{
    Body: { phoneNumber?: string; templateParams?: string[]; sessionContext?: string };
  }>("/v0/notifications/sms/test", async (request, reply) => {
    if (!requireControlPlaneToken(request, reply, config.controlPlaneToken)) {
      return;
    }

    if (!smsProvider?.isConfigured()) {
      return reply.code(503).send({ error: "SMS provider is not configured." });
    }

    const phoneNumber = request.body.phoneNumber?.trim();
    if (!phoneNumber) {
      return reply.code(400).send({ error: "Phone number is required." });
    }

    const templateParams = Array.isArray(request.body.templateParams)
      ? request.body.templateParams.map((value) => String(value))
      : [];

    try {
      const result = await smsProvider.sendTemplate({
        phoneNumber,
        templateParams,
        sessionContext: request.body.sessionContext
      });

      if (!result.ok) {
        return reply.code(502).send({
          error: "SMS provider returned a non-success delivery status.",
          data: result
        });
      }

      return { data: result };
    } catch (error) {
      return reply.code(400).send({
        error: error instanceof Error ? error.message : "SMS delivery failed."
      });
    }
  });

  app.post<{
    Body: { email?: string; password?: string; role?: "user" | "admin"; plan?: "free" | "paid" | "private" | "enterprise" };
  }>("/v0/platform/accounts", async (request, reply) => {
    if (!requireControlPlaneToken(request, reply, config.controlPlaneToken)) {
      return;
    }

    const email = request.body.email?.trim();
    const password = request.body.password;
    if (!email || !password || password.length < 8) {
      return reply.code(400).send({ error: "Email and password with at least 8 characters are required." });
    }

    const account = await store.createPlatformAccount({
      email,
      password,
      role: request.body.role,
      plan: request.body.plan
    });
    return reply.code(201).send({ data: account });
  });

  app.post<{
    Body: { email?: string; password?: string };
  }>("/v0/platform/signup", async (request, reply) => {
    if (!config.publicSignupEnabled) {
      return reply.code(403).send({ error: "Public signup is not enabled." });
    }

    const email = request.body.email?.trim();
    const password = request.body.password;
    if (!email || !email.includes("@") || !password || password.length < 8) {
      return reply.code(400).send({ error: "Email and password with at least 8 characters are required." });
    }

    const signupLimit = await platformSignupLimiter.check(rateLimitKey("platform-signup", request.ip, email));
    if (!signupLimit.allowed) {
      return reply
        .code(429)
        .header("retry-after", Math.ceil((signupLimit.resetAt.getTime() - Date.now()) / 1000))
        .send({ error: "注册请求过于频繁，请稍后再试。" });
    }

    try {
      const account = await store.createPlatformAccount({
        email,
        password,
        role: "user",
        plan: "free"
      });
      return reply.code(201).send({ data: account });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        return reply.code(409).send({ error: "该邮箱已注册，请直接登录。" });
      }

      throw error;
    }
  });

  app.post<{
    Body: { email?: string; password?: string };
  }>("/v0/platform/signin", async (request, reply) => {
    const email = request.body.email?.trim();
    const password = request.body.password;
    if (!email || !password) {
      return reply.code(400).send({ error: "Email and password are required." });
    }

    const session = await store.signInPlatformAccount({ email, password });
    if (!session) {
      return reply.code(401).send({ error: "Invalid platform account credentials." });
    }

    return { data: session };
  });

  app.get("/v0/platform/me", async (request, reply) => {
    const account = await requirePlatformAccount(request, reply, store);
    if (!account) {
      return;
    }

    return { data: account };
  });

  app.get("/v0/billing/packages", async () => ({
    data: billingPackages
  }));

  app.post<{
    Body: Partial<CreatePilotLeadInput>;
  }>("/v0/public/pilot-leads", async (request, reply) => {
    if (!config.publicPilotLeadsEnabled) {
      return reply.code(404).send({ error: "Public lead intake is closed." });
    }

    const input = normalizePilotLeadInput(request.body);
    if (!input.ok) {
      return reply.code(400).send({ error: input.error });
    }

    const lead = await store.createPilotLead(input.data);
    await safeSendPilotLeadNotification(request.log, config, lead);
    return reply.code(201).send({ data: lead });
  });

  app.get<{
    Querystring: { limit?: string };
  }>("/v0/pilot-leads", async (request, reply) => {
    if (!requireControlPlaneToken(request, reply, config.controlPlaneToken)) {
      return;
    }

    return { data: await store.listPilotLeads(Number(request.query.limit ?? 50)) };
  });

  app.patch<{
    Params: { leadId: string };
    Body: { status?: PilotLeadStatus; score?: number; notes?: string };
  }>("/v0/pilot-leads/:leadId", async (request, reply) => {
    if (!requireControlPlaneToken(request, reply, config.controlPlaneToken)) {
      return;
    }

    if (request.body.status && !isPilotLeadStatus(request.body.status)) {
      return reply.code(400).send({ error: "Valid lead status is required." });
    }
    if (
      request.body.score !== undefined &&
      (!Number.isInteger(request.body.score) || request.body.score < 0 || request.body.score > 100)
    ) {
      return reply.code(400).send({ error: "Lead score must be an integer from 0 to 100." });
    }

    const lead = await store.updatePilotLead(request.params.leadId, {
      status: request.body.status,
      score: request.body.score,
      notes: trimOptional(request.body.notes, 1000)
    });

    if (!lead) {
      return reply.code(404).send({ error: "Pilot lead not found." });
    }

    return { data: lead };
  });

  app.get<{
    Querystring: { limit?: string };
  }>("/v0/billing/orders", async (request, reply) => {
    const account = await requirePlatformAccount(request, reply, store);
    if (!account) {
      return;
    }

    return { data: await store.listBillingOrders(account.id, Number(request.query.limit ?? 50)) };
  });

  app.post<{
    Body: { provider?: "wechat" | "alipay"; packageId?: string };
  }>("/v0/billing/checkout", async (request, reply) => {
    const account = await requirePlatformAccount(request, reply, store);
    if (!account) {
      return;
    }

    const provider = request.body.provider;
    if (provider !== "wechat" && provider !== "alipay") {
      return reply.code(400).send({ error: "Billing checkout provider must be wechat or alipay." });
    }

    const selectedPackage = getBillingPackage(request.body.packageId);
    if (!selectedPackage) {
      return reply.code(400).send({ error: "Unknown billing package." });
    }

    const outTradeNo = `bv_${Date.now()}_${randomUUID().replaceAll("-", "").slice(0, 10)}`;
    let order = await store.createBillingOrder({
      accountId: account.id,
      packageId: selectedPackage.id,
      provider,
      outTradeNo,
      amountCents: selectedPackage.amountCents
    });

    if (provider === "alipay") {
      let paymentUrl: string;
      try {
        paymentUrl = createAlipayPagePayUrl(config, {
          outTradeNo,
          subject: selectedPackage.name,
          amountCents: selectedPackage.amountCents
        });
      } catch (error) {
        return reply.code(503).send({
          error: error instanceof Error ? error.message : "Alipay checkout is not available."
        });
      }
      order = (await store.updateBillingOrderPayment({ orderId: order.id, paymentUrl })) ?? order;
      return {
        data: {
          order,
          payment: {
            provider,
            mode: "redirect",
            paymentUrl
          }
        }
      };
    }

    let codeUrl: string;
    try {
      const payment = await createWechatNativeOrder(config, {
        outTradeNo,
        description: selectedPackage.name,
        amountCents: selectedPackage.amountCents
      });
      codeUrl = payment.codeUrl;
    } catch (error) {
      return reply.code(503).send({
        error: error instanceof Error ? error.message : "WeChat Pay checkout is not available."
      });
    }
    order = (await store.updateBillingOrderPayment({ orderId: order.id, codeUrl })) ?? order;
    return {
      data: {
        order,
        payment: {
          provider,
          mode: "native_qr",
          codeUrl
        }
      }
    };
  });

  app.post<{
    Body: Record<string, string>;
  }>("/v0/billing/webhooks/alipay", async (request, reply) => {
    const params = request.body;
    if (!verifyAlipayNotification(config, params)) {
      return reply.code(400).send("failure");
    }

    if (params.trade_status === "TRADE_SUCCESS" || params.trade_status === "TRADE_FINISHED") {
      await store.markBillingOrderPaid({
        outTradeNo: params.out_trade_no ?? "",
        providerTradeNo: params.trade_no
      });
    }

    return reply.type("text/plain").send("success");
  });

  app.post<{
    Body: unknown;
  }>("/v0/billing/webhooks/wechat", async (request, reply) => {
    const rawBody = (request as FastifyRequest & { rawBody?: string }).rawBody ?? JSON.stringify(request.body ?? {});
    let notification: Awaited<ReturnType<typeof parseWechatPayNotification>>;
    try {
      notification = await parseWechatPayNotification(config, {
        bodyText: rawBody,
        headers: {
          timestamp: request.headers["wechatpay-timestamp"],
          nonce: request.headers["wechatpay-nonce"],
          signature: request.headers["wechatpay-signature"],
          serial: request.headers["wechatpay-serial"]
        }
      });
    } catch (error) {
      return reply.code(400).send({
        code: "FAIL",
        message: error instanceof Error ? error.message : "Invalid WeChat Pay notification."
      });
    }

    if (notification.tradeState === "SUCCESS") {
      await store.markBillingOrderPaid({
        outTradeNo: notification.outTradeNo,
        providerTradeNo: notification.transactionId
      });
    }

    return {
      code: "SUCCESS",
      message: "成功"
    };
  });

  app.get("/v0/projects", async (request, reply) => {
    if (hasControlPlaneToken(request, config.controlPlaneToken)) {
      return {
        data: await store.listProjects()
      };
    }

    const account = await requirePlatformAccount(request, reply, store);
    if (!account) {
      return;
    }

    return { data: await store.listProjects(account.id) };
  });

  app.post<{
    Body: { name?: string; region?: "local" | "cn-north" | "cn-east" };
  }>("/v0/projects", async (request, reply) => {
    const hasControlPlaneAccess = hasControlPlaneToken(request, config.controlPlaneToken);
    const account = hasControlPlaneAccess ? undefined : await requirePlatformAccount(request, reply, store);
    if (!hasControlPlaneAccess && !account) {
      return;
    }

    const name = request.body.name?.trim();

    if (!name) {
      return reply.code(400).send({ error: "Project name is required." });
    }

    if (account?.plan === "free") {
      const ownedProjectCount = await store.countOwnedProjects(account.id);
      if (ownedProjectCount >= config.freeProjectLimit) {
        return reply.code(402).send({
          error: `Free plan project limit reached. Upgrade is required after ${config.freeProjectLimit} active projects.`
        });
      }
    }

    const project = await store.createProject({ name, region: request.body.region }, account?.id);
    return reply.code(201).send({ data: project });
  });

  app.get<{
    Params: { projectId: string };
  }>("/v0/projects/:projectId/api-keys", async (request, reply) => {
    const project = await store.getProject(request.params.projectId);
    if (!project) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!hasControlPlaneToken(request, config.controlPlaneToken)) {
      const account = await requirePlatformAccount(request, reply, store);
      if (!account) {
        return;
      }
      if (project.ownerAccountId !== account.id) {
        return reply.code(403).send({ error: "Project does not belong to this platform account." });
      }
    }

    return { data: await store.listApiKeys(request.params.projectId) };
  });

  app.post<{
    Params: { projectId: string };
    Body: { name?: string };
  }>("/v0/projects/:projectId/api-keys", async (request, reply) => {
    const project = await store.getProject(request.params.projectId);
    if (!project) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!hasControlPlaneToken(request, config.controlPlaneToken)) {
      const account = await requirePlatformAccount(request, reply, store);
      if (!account) {
        return;
      }
      if (project.ownerAccountId !== account.id) {
        return reply.code(403).send({ error: "Project does not belong to this platform account." });
      }
    }

    const name = request.body.name?.trim();
    if (!name) {
      return reply.code(400).send({ error: "API key name is required." });
    }

    const key = await store.createApiKey(request.params.projectId, { name });
    return reply.code(201).send({ data: key });
  });

  app.delete<{
    Params: { projectId: string; keyId: string };
  }>("/v0/projects/:projectId/api-keys/:keyId", async (request, reply) => {
    const project = await store.getProject(request.params.projectId);
    if (!project) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!hasControlPlaneToken(request, config.controlPlaneToken)) {
      const account = await requirePlatformAccount(request, reply, store);
      if (!account) {
        return;
      }
      if (project.ownerAccountId !== account.id) {
        return reply.code(403).send({ error: "Project does not belong to this platform account." });
      }
    }

    const revoked = await store.revokeApiKey(request.params.projectId, request.params.keyId);

    if (!revoked) {
      return reply.code(404).send({ error: "API key not found or already revoked." });
    }

    return reply.code(204).send();
  });

  app.get<{
    Params: { projectId: string };
  }>("/v0/projects/:projectId/runtime/verify", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!(await requireProjectApiKey(request, reply, store))) {
      return;
    }

    return { data: { ok: true } };
  });

  app.post<{
    Params: { projectId: string };
    Body: Record<string, unknown>;
  }>("/v0/projects/:projectId/ai/chat/completions", async (request, reply) => {
    const project = await store.getProject(request.params.projectId);
    if (!project) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!(await requireProjectApiKey(request, reply, store))) {
      return;
    }

    if (!isAiRelayConfigured(config)) {
      return reply.code(503).send({ error: "AI relay is not configured." });
    }

    if (!isValidChatCompletionBody(request.body)) {
      return reply.code(400).send({ error: "AI relay request requires a non-empty messages array." });
    }

    if (request.body?.stream === true) {
      return reply.code(400).send({ error: "Streaming AI relay responses are not supported yet." });
    }

    const limit = await aiRelayLimiter.check(rateLimitKey(request.params.projectId, request.ip, "chat"));
    if (!limit.allowed) {
      return reply
        .code(429)
        .header("retry-after", Math.ceil((limit.resetAt.getTime() - Date.now()) / 1000))
        .send({ error: "Too many AI relay requests. Try again later." });
    }

    const payload = {
      model: config.aiRelayModel,
      ...request.body
    };
    const promptTokensEstimate = estimatePromptTokens(request.body);
    const freeQuota = await checkFreeAiRelayQuota(store, project.ownerAccountId, config.aiRelayFreeMonthlyTokenLimit, promptTokensEstimate);
    if (!freeQuota.allowed) {
      return reply.code(402).send({
        error: "Free AI relay monthly token quota reached. Upgrade is required to continue using hosted AI relay.",
        quota: {
          plan: "free",
          monthlyTokenLimit: freeQuota.limit,
          usedTokensEstimate: freeQuota.usedTokensEstimate,
          requestTokensEstimate: promptTokensEstimate,
          resetsAt: freeQuota.resetsAt.toISOString()
        }
      });
    }

    const startedAt = Date.now();
    const upstream = await relayChatCompletion(config, payload);
    const latencyMs = Date.now() - startedAt;
    const usage = extractUsageFromUpstreamBody(upstream.body, promptTokensEstimate);
    const model = typeof payload.model === "string" ? payload.model : undefined;

    await safeCreateAiRelayRequest(request.log, store, {
      projectId: request.params.projectId,
      provider: "tokenai",
      status: upstream.ok ? "success" : "upstream_error",
      upstreamStatus: upstream.status,
      promptTokensEstimate: usage.promptTokensEstimate,
      completionTokensEstimate: usage.completionTokensEstimate,
      totalTokensEstimate: usage.totalTokensEstimate,
      latencyMs,
      ...(project.ownerAccountId ? { accountId: project.ownerAccountId } : {}),
      ...(model ? { model } : {}),
      ...(upstream.ok ? {} : { errorCode: `upstream_${upstream.status}` })
    });

    if (!upstream.ok) {
      return reply.code(502).send({
        error: "AI relay upstream request failed.",
        upstreamStatus: upstream.status,
        upstreamBody: tryParseJson(upstream.body) ?? upstream.body
      });
    }

    return reply.header("content-type", upstream.contentType).code(upstream.status).send(upstream.body);
  });

  app.get<{
    Params: { projectId: string };
    Querystring: { limit?: string };
  }>("/v0/projects/:projectId/ai/usage", async (request, reply) => {
    const project = await store.getProject(request.params.projectId);
    if (!project) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!hasControlPlaneToken(request, config.controlPlaneToken)) {
      const account = await readPlatformAccount(request, store);
      if (account) {
        if (project.ownerAccountId !== account.id) {
          return reply.code(403).send({ error: "Project does not belong to this platform account." });
        }
      } else if (!(await requireProjectApiKey(request, reply, store))) {
        return;
      }
    }

    const limit = Number(request.query.limit ?? 50);
    const [summary, requests] = await Promise.all([
      store.getAiRelayUsageSummary(request.params.projectId),
      store.listAiRelayRequests(request.params.projectId, limit)
    ]);

    return { data: { summary, requests } };
  });

  app.get<{
    Params: { projectId: string };
  }>("/v0/projects/:projectId/auth/users", async (request, reply) => {
    if (!requireControlPlaneToken(request, reply, config.controlPlaneToken)) {
      return;
    }

    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    return { data: await store.listAuthUsers(request.params.projectId) };
  });

  app.patch<{
    Params: { projectId: string; userId: string };
    Body: { status?: "active" | "disabled" };
  }>("/v0/projects/:projectId/auth/users/:userId", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!(await requireProjectApiKey(request, reply, store))) {
      return;
    }

    if (request.body.status !== "active" && request.body.status !== "disabled") {
      return reply.code(400).send({ error: "Valid user status is required." });
    }

    const user = await store.updateAuthUser(request.params.projectId, request.params.userId, {
      status: request.body.status
    });

    if (!user) {
      return reply.code(404).send({ error: "Auth user not found." });
    }

    return { data: user };
  });

  app.get<{
    Params: { projectId: string };
    Querystring: { limit?: string };
  }>("/v0/projects/:projectId/auth/audit-logs", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!(await requireProjectApiKey(request, reply, store))) {
      return;
    }

    return {
      data: await store.listAuthAuditLogs(
        request.params.projectId,
        request.query.limit ? Number(request.query.limit) : undefined
      )
    };
  });

  app.get<{
    Params: { projectId: string };
  }>("/v0/projects/:projectId/auth/config", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!(await requireProjectApiKey(request, reply, store))) {
      return;
    }

    return { data: await store.getAuthConfig(request.params.projectId) };
  });

  app.patch<{
    Params: { projectId: string };
    Body: {
      emailPasswordEnabled?: boolean;
      signUpEnabled?: boolean;
      sessionTtlSeconds?: number;
      maxActiveSessionsPerUser?: number;
    };
  }>("/v0/projects/:projectId/auth/config", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!(await requireProjectApiKey(request, reply, store))) {
      return;
    }

    try {
      return {
        data: await store.updateAuthConfig(request.params.projectId, request.body)
      };
    } catch (error) {
      return reply.code(400).send({
        error: error instanceof Error ? error.message : "Invalid auth configuration."
      });
    }
  });

  app.post<{
    Params: { projectId: string };
    Body: { email?: string; password?: string };
  }>("/v0/projects/:projectId/auth/signup", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    const email = request.body.email?.trim();
    const password = request.body.password ?? "";

    if (!email || !email.includes("@")) {
      return reply.code(400).send({ error: "Valid email is required." });
    }

    if (password.length < 8) {
      return reply.code(400).send({ error: "Password must be at least 8 characters." });
    }

    const signupLimit = await authEmailLimiter.check(
      rateLimitKey(request.params.projectId, request.ip, email)
    );
    if (!signupLimit.allowed) {
      return reply
        .code(429)
        .header("retry-after", Math.ceil((signupLimit.resetAt.getTime() - Date.now()) / 1000))
        .send({ error: "Too many Auth attempts. Try again later." });
    }

    const authConfig = await store.getAuthConfig(request.params.projectId);
    if (!authConfig.emailPasswordEnabled || !authConfig.signUpEnabled) {
      return reply.code(403).send({ error: "Email/password sign up is disabled for this project." });
    }

    const session = await store.signUp(request.params.projectId, { email, password });
    return reply.code(201).send({ data: session });
  });

  app.post<{
    Params: { projectId: string };
    Body: { email?: string; password?: string };
  }>("/v0/projects/:projectId/auth/signin", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    const email = request.body.email?.trim();
    const password = request.body.password ?? "";

    if (!email || !password) {
      return reply.code(400).send({ error: "Email and password are required." });
    }

    const signinLimit = await authEmailLimiter.check(
      rateLimitKey(request.params.projectId, request.ip, email)
    );
    if (!signinLimit.allowed) {
      return reply
        .code(429)
        .header("retry-after", Math.ceil((signinLimit.resetAt.getTime() - Date.now()) / 1000))
        .send({ error: "Too many Auth attempts. Try again later." });
    }

    const authConfig = await store.getAuthConfig(request.params.projectId);
    if (!authConfig.emailPasswordEnabled) {
      return reply.code(403).send({ error: "Email/password sign in is disabled for this project." });
    }

    const session = await store.signIn(request.params.projectId, { email, password });

    if (!session) {
      return reply.code(401).send({ error: "Invalid email or password." });
    }

    return { data: session };
  });

  app.post<{
    Params: { projectId: string };
    Body: { phoneNumber?: string };
  }>("/v0/projects/:projectId/auth/phone-code/request", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    const phoneNumber = request.body.phoneNumber?.trim();
    if (!phoneNumber) {
      return reply.code(400).send({ error: "Phone number is required." });
    }

    if (!config.authReturnTestTokens && !smsProvider?.isConfigured()) {
      return reply.code(503).send({ error: "SMS provider is not configured." });
    }

    const limit = await authEmailLimiter.check(
      rateLimitKey(request.params.projectId, request.ip, `phone:${phoneNumber}`)
    );
    if (!limit.allowed) {
      return reply
        .code(429)
        .header("retry-after", Math.ceil((limit.resetAt.getTime() - Date.now()) / 1000))
        .send({ error: "Too many phone verification attempts. Try again later." });
    }

    try {
      const verification = await store.requestPhoneVerification(request.params.projectId, {
        phoneNumber
      });

      if (verification.verificationCode && smsProvider?.isConfigured()) {
        const smsResult = await smsProvider.sendTemplate({
          phoneNumber,
          templateParams: [verification.verificationCode],
          sessionContext: `auth-phone:${request.params.projectId}`
        });

        if (!smsResult.ok) {
          return reply.code(502).send({
            error: "SMS provider returned a non-success delivery status."
          });
        }
      }

      return { data: stripTestCode(verification) };
    } catch (error) {
      return reply.code(400).send({
        error: error instanceof Error ? error.message : "Phone verification request failed."
      });
    }
  });

  app.post<{
    Params: { projectId: string };
    Body: { phoneNumber?: string; code?: string };
  }>("/v0/projects/:projectId/auth/phone-code/confirm", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    const phoneNumber = request.body.phoneNumber?.trim();
    const code = request.body.code?.trim();
    if (!phoneNumber || !code) {
      return reply.code(400).send({ error: "Phone number and code are required." });
    }

    let session;
    try {
      session = await store.confirmPhoneVerification(request.params.projectId, {
        phoneNumber,
        code
      });
    } catch (error) {
      return reply.code(400).send({
        error: error instanceof Error ? error.message : "Phone verification confirm failed."
      });
    }

    if (!session) {
      return reply.code(401).send({ error: "Invalid or expired phone verification code." });
    }

    return { data: session };
  });

  app.get<{
    Params: { projectId: string };
  }>("/v0/projects/:projectId/auth/me", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    const user = await requireAuthUser(request, reply, store, config);

    if (!user) {
      return;
    }

    return { data: user };
  });

  app.post<{
    Params: { projectId: string };
    Body: { refreshToken?: string };
  }>("/v0/projects/:projectId/auth/refresh", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    const refreshToken = request.body.refreshToken?.trim();

    if (!refreshToken) {
      return reply.code(400).send({ error: "Refresh token is required." });
    }

    const refreshLimit = await authRefreshLimiter.check(
      rateLimitKey(request.params.projectId, request.ip, "refresh")
    );
    if (!refreshLimit.allowed) {
      return reply
        .code(429)
        .header("retry-after", Math.ceil((refreshLimit.resetAt.getTime() - Date.now()) / 1000))
        .send({ error: "Too many refresh attempts. Try again later." });
    }

    const session = await store.refreshSession(request.params.projectId, { refreshToken });

    if (!session) {
      return reply.code(401).send({ error: "Invalid or expired refresh token." });
    }

    return { data: session };
  });

  app.post<{
    Params: { projectId: string };
    Body: { refreshToken?: string };
  }>("/v0/projects/:projectId/auth/signout", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    const refreshToken = request.body.refreshToken?.trim();

    if (!refreshToken) {
      return reply.code(400).send({ error: "Refresh token is required." });
    }

    await store.signOut(request.params.projectId, { refreshToken });
    return reply.code(204).send();
  });

  app.get<{
    Params: { projectId: string; userId: string };
  }>("/v0/projects/:projectId/auth/users/:userId/sessions", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!(await requireProjectApiKey(request, reply, store))) {
      return;
    }

    const user = await store.getAuthUser(request.params.projectId, request.params.userId);
    if (!user) {
      return reply.code(404).send({ error: "Auth user not found." });
    }

    const sessions = await store.listAuthUserSessions(request.params.projectId, request.params.userId);
    return { data: sessions };
  });

  app.post<{
    Params: { projectId: string; userId: string };
  }>("/v0/projects/:projectId/auth/users/:userId/sessions/revoke", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!(await requireProjectApiKey(request, reply, store))) {
      return;
    }

    const user2 = await store.getAuthUser(request.params.projectId, request.params.userId);
    if (!user2) {
      return reply.code(404).send({ error: "Auth user not found." });
    }

    const revokedCount = await store.revokeAuthUserSessions(request.params.projectId, request.params.userId);
    await store.createAuthAuditLog({
      projectId: request.params.projectId,
      actorType: "api_key",
      userId: request.params.userId,
      action: "auth.user.sessions_admin_revoked",
      metadata: { revokedCount }
    });
    return { data: { revokedCount } };
  });

  app.post<{
    Params: { projectId: string };
    Body: { email?: string };
  }>("/v0/projects/:projectId/auth/password-reset/request", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    const email = request.body.email?.trim();
    if (!email || !email.includes("@")) {
      return reply.code(400).send({ error: "Valid email is required." });
    }

    const limit = await authEmailLimiter.check(
      rateLimitKey(request.params.projectId, request.ip, `reset:${email}`)
    );
    if (!limit.allowed) {
      return reply
        .code(429)
        .header("retry-after", Math.ceil((limit.resetAt.getTime() - Date.now()) / 1000))
        .send({ error: "Too many password reset attempts. Try again later." });
    }

    const reset = await store.requestPasswordReset(request.params.projectId, { email });
    if (reset.resetToken) {
      await authNotifications.sendPasswordReset({
        projectId: request.params.projectId,
        email,
        token: reset.resetToken,
        expiresAt: reset.expiresAt
      });
    }

    return { data: stripTestToken(reset) };
  });

  app.post<{
    Params: { projectId: string };
    Body: { resetToken?: string; password?: string };
  }>("/v0/projects/:projectId/auth/password-reset/confirm", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    const resetToken = request.body.resetToken?.trim();
    const password = request.body.password ?? "";
    if (!resetToken) {
      return reply.code(400).send({ error: "Reset token is required." });
    }
    if (password.length < 8) {
      return reply.code(400).send({ error: "Password must be at least 8 characters." });
    }

    const reset = await store.confirmPasswordReset(request.params.projectId, {
      resetToken,
      password
    });
    if (!reset) {
      return reply.code(401).send({ error: "Invalid or expired reset token." });
    }

    return { data: { ok: true } };
  });

  app.post<{
    Params: { projectId: string };
    Body: { email?: string };
  }>("/v0/projects/:projectId/auth/email-verification/request", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    const email = request.body.email?.trim();
    if (!email || !email.includes("@")) {
      return reply.code(400).send({ error: "Valid email is required." });
    }

    const limit = await authEmailLimiter.check(
      rateLimitKey(request.params.projectId, request.ip, `verify:${email}`)
    );
    if (!limit.allowed) {
      return reply
        .code(429)
        .header("retry-after", Math.ceil((limit.resetAt.getTime() - Date.now()) / 1000))
        .send({ error: "Too many email verification attempts. Try again later." });
    }

    const verification = await store.requestEmailVerification(request.params.projectId, { email });
    if (verification.verificationToken) {
      await authNotifications.sendEmailVerification({
        projectId: request.params.projectId,
        email,
        token: verification.verificationToken,
        expiresAt: verification.expiresAt
      });
    }

    return { data: stripTestToken(verification) };
  });

  app.post<{
    Params: { projectId: string };
    Body: { verificationToken?: string };
  }>("/v0/projects/:projectId/auth/email-verification/confirm", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    const verificationToken = request.body.verificationToken?.trim();
    if (!verificationToken) {
      return reply.code(400).send({ error: "Verification token is required." });
    }

    const verified = await store.confirmEmailVerification(request.params.projectId, {
      verificationToken
    });
    if (!verified) {
      return reply.code(401).send({ error: "Invalid or expired verification token." });
    }

    return { data: { ok: true } };
  });

  app.get<{
    Params: { projectId: string };
  }>("/v0/projects/:projectId/storage/buckets", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!(await requireProjectApiKey(request, reply, store))) {
      return;
    }

    return { data: await store.listStorageBuckets(request.params.projectId) };
  });

  app.post<{
    Params: { projectId: string };
    Body: { name?: string; visibility?: "public" | "private" };
  }>("/v0/projects/:projectId/storage/buckets", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!(await requireProjectApiKey(request, reply, store))) {
      return;
    }

    const name = request.body.name?.trim();

    if (!name) {
      return reply.code(400).send({ error: "Bucket name is required." });
    }

    if (config.s3EnsureBucket) {
      await storageProvider.ensureBucket(config.s3Bucket);
    }

    const bucket = await store.createStorageBucket(request.params.projectId, {
      name,
      visibility: request.body.visibility ?? "private"
    });
    return reply.code(201).send({ data: bucket });
  });

  app.delete<{
    Params: { projectId: string; bucketName: string };
  }>("/v0/projects/:projectId/storage/buckets/:bucketName", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!(await requireProjectApiKey(request, reply, store))) {
      return;
    }

    const deleted = await store.deleteStorageBucket(
      request.params.projectId,
      request.params.bucketName
    );

    if (!deleted) {
      return reply.code(404).send({ error: "Bucket not found." });
    }

    return reply.code(204).send();
  });

  app.get<{
    Params: { projectId: string; bucketName: string };
  }>("/v0/projects/:projectId/storage/buckets/:bucketName/objects", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!(await requireProjectApiKey(request, reply, store))) {
      return;
    }

    return {
      data: await store.listStorageObjects(request.params.projectId, request.params.bucketName)
    };
  });

  app.post<{
    Params: { projectId: string; bucketName: string };
    Body: { path?: string; size?: number; contentType?: string };
  }>("/v0/projects/:projectId/storage/buckets/:bucketName/objects", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!(await requireProjectApiKey(request, reply, store))) {
      return;
    }

    const path = request.body.path?.trim();

    if (!path) {
      return reply.code(400).send({ error: "Object path is required." });
    }

    const object = await store.createStorageObject(
      request.params.projectId,
      request.params.bucketName,
      {
        path,
        size: request.body.size ?? 0,
        contentType: request.body.contentType
      }
    );

    if (!object) {
      return reply.code(404).send({ error: "Bucket not found." });
    }

    return reply.code(201).send({ data: object });
  });

  app.post<{
    Params: { projectId: string };
    Body: {
      bucketName?: string;
      path?: string;
      contentType?: string;
      expiresInSeconds?: number;
    };
  }>("/v0/projects/:projectId/storage/sign-upload", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!(await requireProjectApiKey(request, reply, store))) {
      return;
    }

    const bucketName = request.body.bucketName?.trim();

    if (!bucketName || !request.body.path?.trim()) {
      return reply.code(400).send({ error: "Bucket name and object path are required." });
    }

    const bucket = await store.getStorageBucket(request.params.projectId, bucketName);

    if (!bucket) {
      return reply.code(404).send({ error: "Bucket not found." });
    }

    let path: string;
    try {
      path = normalizeStoragePath(request.body.path);
    } catch (error) {
      return reply.code(400).send({ error: error instanceof Error ? error.message : "Invalid path." });
    }

    const upload = await storageProvider.createUploadUrl({
      bucketName: config.s3Bucket,
      objectKey: buildStorageObjectKey({
        projectId: request.params.projectId,
        bucketName,
        path
      }),
      contentType: request.body.contentType,
      expiresInSeconds: normalizeExpiresInSeconds(request.body.expiresInSeconds)
    });

    return {
      data: {
        bucketName,
        path,
        method: "PUT",
        headers: request.body.contentType ? { "content-type": request.body.contentType } : {},
        ...upload
      }
    };
  });

  app.post<{
    Params: { projectId: string };
    Body: { bucketName?: string; path?: string; size?: number; contentType?: string };
  }>("/v0/projects/:projectId/storage/confirm-upload", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!(await requireProjectApiKey(request, reply, store))) {
      return;
    }

    const bucketName = request.body.bucketName?.trim();

    if (!bucketName || !request.body.path?.trim()) {
      return reply.code(400).send({ error: "Bucket name and object path are required." });
    }

    const bucket = await store.getStorageBucket(request.params.projectId, bucketName);

    if (!bucket) {
      return reply.code(404).send({ error: "Bucket not found." });
    }

    let path: string;
    try {
      path = normalizeStoragePath(request.body.path);
    } catch (error) {
      return reply.code(400).send({ error: error instanceof Error ? error.message : "Invalid path." });
    }

    const head = await storageProvider.headObject(
      config.s3Bucket,
      buildStorageObjectKey({
        projectId: request.params.projectId,
        bucketName,
        path
      })
    );

    if (!head) {
      return reply.code(404).send({ error: "Uploaded object was not found in storage provider." });
    }

    const object = await store.createStorageObject(request.params.projectId, bucketName, {
      path,
      size: head.size,
      contentType: head.contentType ?? request.body.contentType
    });

    if (!object) {
      return reply.code(404).send({ error: "Bucket not found." });
    }

    return { data: object };
  });

  app.post<{
    Params: { projectId: string };
    Body: { bucketName?: string; path?: string; expiresInSeconds?: number };
  }>("/v0/projects/:projectId/storage/sign-download", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!(await requireProjectApiKey(request, reply, store))) {
      return;
    }

    const bucketName = request.body.bucketName?.trim();

    if (!bucketName || !request.body.path?.trim()) {
      return reply.code(400).send({ error: "Bucket name and object path are required." });
    }

    let path: string;
    try {
      path = normalizeStoragePath(request.body.path);
    } catch (error) {
      return reply.code(400).send({ error: error instanceof Error ? error.message : "Invalid path." });
    }

    const object = await store.getStorageObject(request.params.projectId, bucketName, path);

    if (!object) {
      return reply.code(404).send({ error: "Object metadata not found." });
    }

    const download = await storageProvider.createDownloadUrl({
      bucketName: config.s3Bucket,
      objectKey: buildStorageObjectKey({
        projectId: request.params.projectId,
        bucketName,
        path
      }),
      expiresInSeconds: normalizeExpiresInSeconds(request.body.expiresInSeconds)
    });

    return {
      data: {
        bucketName,
        path,
        ...download
      }
    };
  });

  app.delete<{
    Params: { projectId: string; bucketName: string };
    Querystring: { path?: string };
  }>("/v0/projects/:projectId/storage/buckets/:bucketName/objects", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!(await requireProjectApiKey(request, reply, store))) {
      return;
    }

    const rawPath = request.query.path?.trim();

    if (!rawPath) {
      return reply.code(400).send({ error: "Object path query parameter is required." });
    }

    let path: string;
    try {
      path = normalizeStoragePath(rawPath);
    } catch (error) {
      return reply.code(400).send({ error: error instanceof Error ? error.message : "Invalid path." });
    }

    await storageProvider.deleteObject(
      config.s3Bucket,
      buildStorageObjectKey({
        projectId: request.params.projectId,
        bucketName: request.params.bucketName,
        path
      })
    );
    const deleted = await store.deleteStorageObject(
      request.params.projectId,
      request.params.bucketName,
      path
    );

    if (!deleted) {
      return reply.code(404).send({ error: "Object not found." });
    }

    return reply.code(204).send();
  });

  app.get<{
    Params: { projectId: string };
  }>("/v0/projects/:projectId/db/tables", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!(await requireProjectApiKey(request, reply, store))) {
      return;
    }

    return { data: await store.listAppTables() };
  });

  app.post<{
    Params: { projectId: string };
    Body: { tableName?: string; columns?: Array<{ name: string; type: string; nullable?: boolean }> };
  }>("/v0/projects/:projectId/db/tables", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!(await requireProjectApiKey(request, reply, store))) {
      return;
    }

    if (!request.body.tableName || !request.body.columns) {
      return reply.code(400).send({ error: "Table name and columns are required." });
    }

    try {
      const table = await store.createAppTable({
        tableName: request.body.tableName,
        columns: request.body.columns.map((column) => ({
          name: column.name,
          type: column.type as "text" | "integer" | "boolean" | "jsonb" | "timestamptz",
          nullable: column.nullable
        }))
      });

      return reply.code(201).send({ data: table });
    } catch (error) {
      return reply.code(400).send({
        error: error instanceof Error ? error.message : "Invalid table definition."
      });
    }
  });

  app.get<{
    Params: { projectId: string; tableName: string };
    Querystring: Record<string, string | undefined>;
  }>("/v0/projects/:projectId/db/tables/:tableName/rows", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!(await requireProjectApiKey(request, reply, store))) {
      return;
    }

    const where: Record<string, string> = {};

    for (const [key, value] of Object.entries(request.query)) {
      if (key.startsWith("where.") && value !== undefined) {
        where[key.slice("where.".length)] = value;
      }
    }

    const data = await store.listRows({
      tableName: request.params.tableName,
      where,
      orderBy: request.query.orderBy,
      limit: request.query.limit ? Number(request.query.limit) : undefined,
      offset: request.query.offset ? Number(request.query.offset) : undefined
    });

    return { data };
  });

  app.post<{
    Params: { projectId: string; tableName: string };
    Body: Record<string, unknown>;
  }>("/v0/projects/:projectId/db/tables/:tableName/rows", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!(await requireProjectApiKey(request, reply, store))) {
      return;
    }

    const data = await store.insertRow(request.params.tableName, request.body);
    return reply.code(201).send({ data });
  });

  app.patch<{
    Params: { projectId: string; tableName: string; rowId: string };
    Body: Record<string, unknown>;
  }>("/v0/projects/:projectId/db/tables/:tableName/rows/:rowId", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!(await requireProjectApiKey(request, reply, store))) {
      return;
    }

    const data = await store.updateRow(
      request.params.tableName,
      request.params.rowId,
      request.body
    );

    if (!data) {
      return reply.code(404).send({ error: "Row not found." });
    }

    return { data };
  });

  app.delete<{
    Params: { projectId: string; tableName: string; rowId: string };
  }>("/v0/projects/:projectId/db/tables/:tableName/rows/:rowId", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    if (!(await requireProjectApiKey(request, reply, store))) {
      return;
    }

    const deleted = await store.deleteRow(request.params.tableName, request.params.rowId);

    if (!deleted) {
      return reply.code(404).send({ error: "Row not found." });
    }

    return reply.code(204).send();
  });

  app.post<{
    Body: { appIdea?: string; target?: "web" | "mini-program" | "saas" | "internal-tool" };
  }>("/v0/ai/schema-prompt", async (request, reply) => {
    const appIdea = request.body.appIdea?.trim();

    if (!appIdea) {
      return reply.code(400).send({ error: "App idea is required." });
    }

    return {
      data: {
        prompt: buildSchemaPrompt({ appIdea, target: request.body.target })
      }
    };
  });

  // Register Teams routes
  const { registerTeamsRoutes } = await import("./teams.js");
  await registerTeamsRoutes(app, store);
}

function normalizePilotLeadInput(
  body: Partial<CreatePilotLeadInput>
): { ok: true; data: CreatePilotLeadInput } | { ok: false; error: string } {
  const contact = trimOptional(body.contact, 200);
  const projectType = trimOptional(body.projectType, 80);
  const currentStage = trimOptional(body.currentStage, 80);
  const mainPain = trimOptional(body.mainPain, 1200);

  if (!contact) {
    return { ok: false, error: "Contact is required." };
  }
  if (!projectType) {
    return { ok: false, error: "Project type is required." };
  }
  if (!currentStage) {
    return { ok: false, error: "Current stage is required." };
  }
  if (!mainPain) {
    return { ok: false, error: "Main pain is required." };
  }

  return {
    ok: true,
    data: {
      contact,
      projectType,
      currentStage,
      mainPain,
      ...(trimOptional(body.name, 80) ? { name: trimOptional(body.name, 80) } : {}),
      ...(trimOptional(body.company, 120) ? { company: trimOptional(body.company, 120) } : {}),
      ...(trimOptional(body.sourcePath, 200)
        ? { sourcePath: trimOptional(body.sourcePath, 200) }
        : {})
    }
  };
}

function trimOptional(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }

  return trimmed.slice(0, maxLength);
}

function isPilotLeadStatus(value: string): value is PilotLeadStatus {
  return ["new", "qualified", "contacted", "won", "lost"].includes(value);
}

async function safeSendPilotLeadNotification(
  log: FastifyBaseLogger,
  config: ApiConfig,
  lead: PilotLead
): Promise<void> {
  if (
    config.authDeliveryProvider !== "smtp" ||
    !config.authSmtpHost ||
    !config.authEmailFrom ||
    !config.pilotLeadNotifyEmail
  ) {
    log.info(
      { leadId: lead.id },
      "Pilot lead created. SMTP lead notification is not configured."
    );
    return;
  }

  try {
    const transporter = nodemailer.createTransport({
      host: config.authSmtpHost,
      port: config.authSmtpPort,
      secure: config.authSmtpSecure,
      auth:
        config.authSmtpUser && config.authSmtpPassword
          ? {
              user: config.authSmtpUser,
              pass: config.authSmtpPassword
            }
          : undefined
    });

    await transporter.sendMail({
      from: config.authEmailFrom,
      replyTo: config.authEmailReplyTo,
      to: config.pilotLeadNotifyEmail,
      subject: `Basevora new pilot lead: ${lead.company ?? lead.contact}`,
      text: [
        "New Basevora pilot lead",
        "",
        `Name: ${lead.name ?? "-"}`,
        `Company: ${lead.company ?? "-"}`,
        `Contact: ${lead.contact}`,
        `Project type: ${lead.projectType}`,
        `Current stage: ${lead.currentStage}`,
        `Main pain: ${lead.mainPain}`,
        `Source: ${lead.sourcePath ?? "-"}`,
        `Created at: ${lead.createdAt}`
      ].join("\n")
    });
  } catch (error) {
    log.warn({ err: error, leadId: lead.id }, "Failed to send pilot lead notification.");
  }
}

function isValidChatCompletionBody(body: Record<string, unknown>): boolean {
  const messages = body.messages;
  if (!Array.isArray(messages) || messages.length === 0) {
    return false;
  }

  return messages.every((message) => {
    if (!message || typeof message !== "object") {
      return false;
    }

    const candidate = message as { role?: unknown; content?: unknown };
    return typeof candidate.role === "string" && typeof candidate.content === "string";
  });
}

async function safeCreateAiRelayRequest(
  log: FastifyBaseLogger,
  store: LingBaseStore,
  input: {
    projectId: string;
    accountId?: string;
    provider: AiRelayUsageRecord["provider"];
    model?: string;
    status: AiRelayUsageRecord["status"];
    upstreamStatus?: number;
    promptTokensEstimate: number;
    completionTokensEstimate: number;
    totalTokensEstimate: number;
    latencyMs: number;
    errorCode?: string;
  }
): Promise<void> {
  try {
    await store.createAiRelayRequest(input);
  } catch (error) {
    log.warn(
      {
        err: error,
        projectId: input.projectId,
        provider: input.provider,
        status: input.status
      },
      "Failed to record AI relay usage"
    );
  }
}

async function checkFreeAiRelayQuota(
  store: LingBaseStore,
  accountId: string | undefined,
  monthlyTokenLimit: number,
  requestTokensEstimate: number
): Promise<
  | { allowed: true }
  | { allowed: false; limit: number; usedTokensEstimate: number; resetsAt: Date }
> {
  if (!accountId || monthlyTokenLimit <= 0) {
    return { allowed: true };
  }

  const account = await store.getPlatformAccount(accountId);
  if (!account || account.plan !== "free") {
    return { allowed: true };
  }

  const since = getCurrentMonthStart();
  const usedTokensEstimate = await store.getAiRelayAccountTokenUsage(accountId, since);
  if (usedTokensEstimate + requestTokensEstimate <= monthlyTokenLimit) {
    return { allowed: true };
  }

  return {
    allowed: false,
    limit: monthlyTokenLimit,
    usedTokensEstimate,
    resetsAt: getNextMonthStart()
  };
}

function getCurrentMonthStart(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0));
}

function getNextMonthStart(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 0, 0, 0, 0));
}

function estimatePromptTokens(body: Record<string, unknown>): number {
  const messages = Array.isArray(body.messages) ? body.messages : [];
  const text = messages
    .map((message) => {
      if (!message || typeof message !== "object") {
        return "";
      }
      const candidate = message as { role?: unknown; content?: unknown };
      return `${String(candidate.role ?? "")} ${stringifyContent(candidate.content)}`;
    })
    .join("\n");

  return estimateTextTokens(text);
}

function extractUsageFromUpstreamBody(
  body: string,
  fallbackPromptTokensEstimate: number
): {
  promptTokensEstimate: number;
  completionTokensEstimate: number;
  totalTokensEstimate: number;
} {
  const parsed = tryParseJson(body);

  if (parsed && typeof parsed === "object") {
    const usage = (parsed as { usage?: unknown }).usage;
    if (usage && typeof usage === "object") {
      const candidate = usage as {
        prompt_tokens?: unknown;
        completion_tokens?: unknown;
        total_tokens?: unknown;
      };
      const promptTokensEstimate = normalizeTokenCount(candidate.prompt_tokens, fallbackPromptTokensEstimate);
      const completionTokensEstimate = normalizeTokenCount(
        candidate.completion_tokens,
        estimateTextTokens(extractCompletionText(parsed))
      );
      const totalTokensEstimate = normalizeTokenCount(
        candidate.total_tokens,
        promptTokensEstimate + completionTokensEstimate
      );

      return {
        promptTokensEstimate,
        completionTokensEstimate,
        totalTokensEstimate
      };
    }
  }

  const completionTokensEstimate = estimateTextTokens(extractCompletionText(parsed));
  return {
    promptTokensEstimate: fallbackPromptTokensEstimate,
    completionTokensEstimate,
    totalTokensEstimate: fallbackPromptTokensEstimate + completionTokensEstimate
  };
}

function extractCompletionText(parsed: unknown): string {
  if (!parsed || typeof parsed !== "object") {
    return "";
  }

  const choices = (parsed as { choices?: unknown }).choices;
  if (!Array.isArray(choices)) {
    return "";
  }

  return choices
    .map((choice) => {
      if (!choice || typeof choice !== "object") {
        return "";
      }
      const candidate = choice as {
        text?: unknown;
        message?: { content?: unknown };
      };
      return stringifyContent(candidate.message?.content ?? candidate.text);
    })
    .join("\n");
}

function extractChatCompletionText(body: string): string | undefined {
  const parsed = tryParseJson(body);
  const text = extractCompletionText(parsed).trim();
  return text ? text : undefined;
}

function stringifyContent(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }

  if (value === undefined || value === null) {
    return "";
  }

  return JSON.stringify(value);
}

function estimateTextTokens(value: string): number {
  if (!value) {
    return 0;
  }

  return Math.max(1, Math.ceil(value.length / 4));
}

function normalizeTokenCount(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.floor(value) : fallback;
}

function tryParseJson(value: string): unknown | undefined {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return undefined;
  }
}
