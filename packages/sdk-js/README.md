# LingBase JavaScript SDK

Prototype usage:

```ts
import { createClient } from "@lingbase/sdk-js";

const lingbase = createClient({
  baseUrl: "http://localhost:4300"
});

const project = await lingbase.createProject({
  name: "Demo SaaS"
});
```

## Runtime Client

Most project runtime APIs need a raw project API key.

```ts
const server = createClient({
  baseUrl: "http://localhost:4300",
  apiKey: process.env.LINGBASE_PROJECT_API_KEY
});

await server.verifyProjectApiKey(project.id);
```

Read non-secret runtime posture checks:

```ts
const runtime = await lingbase.runtimeStatus();
console.log(runtime.warnings);
```

## API Keys

```ts
const key = await lingbase.createApiKey(project.id, {
  name: "Server key"
});

console.log(key.rawKey); // only returned once
```

## Auth

```ts
await server.updateAuthConfig(project.id, {
  emailPasswordEnabled: true,
  signUpEnabled: true,
  sessionTtlSeconds: 60 * 60 * 24 * 7,
  maxActiveSessionsPerUser: 5
});

const session = await lingbase.signUp(project.id, {
  email: "demo@lingbase.local",
  password: "lingbase123"
});

const currentUser = await lingbase.getAuthUser(project.id, session.accessToken);
const users = await lingbase.listAuthUsers(project.id);
const auditLogs = await server.listAuthAuditLogs(project.id);

const verification = await lingbase.requestEmailVerification(project.id, {
  email: "demo@lingbase.local"
});

if (verification.verificationToken) {
  await lingbase.confirmEmailVerification(project.id, {
    verificationToken: verification.verificationToken
  });
}

await server.updateAuthUser(project.id, currentUser.id, {
  status: "disabled"
});

const reset = await lingbase.requestPasswordReset(project.id, {
  email: "demo@lingbase.local"
});

if (reset.resetToken) {
  await lingbase.confirmPasswordReset(project.id, {
    resetToken: reset.resetToken,
    password: "lingbase456"
  });
}
```

## Database

Tables are limited to the `app_` prefix in V0.

```ts
await server.createTable(project.id, {
  tableName: "app_todos",
  columns: [
    { name: "title", type: "text", nullable: false },
    { name: "done", type: "boolean", nullable: false }
  ]
});

await server.from(project.id, "app_todos").insert({
  title: "Ship LingBase V0",
  done: false
});

const rows = await server.from(project.id, "app_todos").select({
  limit: 20,
  orderBy: "created_at.desc"
});
```

## Storage

```ts
await server.createBucket(project.id, {
  name: "avatars",
  visibility: "private"
});

const upload = await server.createUploadUrl(project.id, {
  bucketName: "avatars",
  path: "users/u1/avatar.png",
  contentType: "image/png"
});

await fetch(upload.url, {
  method: upload.method,
  headers: upload.headers,
  body: file
});

await server.confirmUpload(project.id, {
  bucketName: "avatars",
  path: "users/u1/avatar.png",
  contentType: "image/png"
});
```

## AI Schema Prompt

```ts
const prompt = await lingbase.createSchemaPrompt({
  appIdea: "A membership SaaS with users, plans, orders, and payments",
  target: "saas"
});
```
