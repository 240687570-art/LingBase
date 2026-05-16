import { buildSchemaPrompt } from "@lingbase/ai-engine";
import type { FastifyInstance } from "fastify";
import type { RequestedEmailVerification, RequestedPasswordReset } from "@lingbase/shared";
import { buildAutomationStatus } from "./automation-status.js";
import { requireAuthUser } from "./auth-tokens.js";
import { requireProjectApiKey } from "./authz.js";
import type { ApiConfig } from "./config.js";
import type { AuthNotificationProvider } from "./notification-provider.js";
import { RedisSlidingWindowRateLimiter, SlidingWindowRateLimiter } from "./rate-limit.js";
import { buildRuntimeStatus } from "./runtime-status.js";
import { buildStorageObjectKey, normalizeExpiresInSeconds, normalizeStoragePath } from "./storage-paths.js";
import type { StorageProvider } from "./storage-provider.js";
import type { LingBaseStore } from "./store.js";

export async function registerRoutes(
  app: FastifyInstance,
  store: LingBaseStore,
  storageProvider: StorageProvider,
  config: ApiConfig,
  authNotifications: AuthNotificationProvider,
  redisClient?: ConstructorParameters<typeof RedisSlidingWindowRateLimiter>[0]
): Promise<void> {
  const authEmailLimiter =
    redisClient && config.redisUrl
      ? new RedisSlidingWindowRateLimiter(
          redisClient,
          "lingbase:rate-limit:auth-email",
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

  app.get("/v0/projects", async () => ({
    data: await store.listProjects()
  }));

  app.post<{
    Body: { name?: string; region?: "local" | "cn-north" | "cn-east" };
  }>("/v0/projects", async (request, reply) => {
    const name = request.body.name?.trim();

    if (!name) {
      return reply.code(400).send({ error: "Project name is required." });
    }

    const project = await store.createProject({ name, region: request.body.region });
    return reply.code(201).send({ data: project });
  });

  app.get<{
    Params: { projectId: string };
  }>("/v0/projects/:projectId/api-keys", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
    }

    return { data: await store.listApiKeys(request.params.projectId) };
  });

  app.post<{
    Params: { projectId: string };
    Body: { name?: string };
  }>("/v0/projects/:projectId/api-keys", async (request, reply) => {
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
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
    if (!(await store.getProject(request.params.projectId))) {
      return reply.code(404).send({ error: "Project not found." });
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

  app.get<{
    Params: { projectId: string };
  }>("/v0/projects/:projectId/auth/users", async (request, reply) => {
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

    await storageProvider.ensureBucket(config.s3Bucket);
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

    const table = await store.createAppTable({
      tableName: request.body.tableName,
      columns: request.body.columns.map((column) => ({
        name: column.name,
        type: column.type as "text" | "integer" | "boolean" | "jsonb" | "timestamptz",
        nullable: column.nullable
      }))
    });

    return reply.code(201).send({ data: table });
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
}
