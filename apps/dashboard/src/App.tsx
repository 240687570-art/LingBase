import { createClient } from "@lingbase/sdk-js";
import type {
  AuthSession,
  AuthAuditLog,
  AutomationStatusResponse,
  AuthUser,
  AppTable,
  CreatedProjectApiKey,
  LingBaseProject,
  ProjectApiKey,
  ProjectAuthConfig,
  RuntimeStatusResponse,
  StorageBucket,
  StorageObject
} from "@lingbase/shared";
import {
  Activity,
  Bot,
  Braces,
  CheckCircle2,
  Database,
  FolderPlus,
  KeyRound,
  Layers,
  ListChecks,
  PlayCircle,
  Shield,
  TerminalSquare,
  UploadCloud
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

const apiUrl = import.meta.env.VITE_LINGBASE_API_URL ?? "http://localhost:4300";

type Panel = "quickstart" | "keys" | "database" | "auth" | "storage" | "ai" | "control";
type NoticeTone = "info" | "error" | "success";

const navItems: Array<{ label: string; value: Panel; icon: typeof ListChecks }> = [
  { label: "Quickstart", value: "quickstart", icon: ListChecks },
  { label: "API Keys", value: "keys", icon: KeyRound },
  { label: "Database", value: "database", icon: Database },
  { label: "Auth", value: "auth", icon: Shield },
  { label: "Storage", value: "storage", icon: UploadCloud },
  { label: "AI Builder", value: "ai", icon: Bot },
  { label: "AI Control", value: "control", icon: Activity }
];

const aiStaff = [
  {
    role: "Engineering Lead",
    owner: "Codex",
    status: "active",
    focus: "Backend, SDK, Dashboard, verification, and commits"
  },
  {
    role: "Product Operator",
    owner: "AI Staff",
    status: "queued",
    focus: "China-market packaging, launch checklist, and customer workflow"
  },
  {
    role: "Reliability Operator",
    owner: "AI Staff",
    status: "queued",
    focus: "Runtime posture, delivery safety, smoke tests, and handover notes"
  },
  {
    role: "Growth Operator",
    owner: "AI Staff",
    status: "queued",
    focus: "Docs, content calendar, community tasks, and onboarding copy"
  }
];

const aiExecutionQueue = [
  {
    label: "Build runnable V0 backend loop",
    status: "done",
    detail: "Projects, API keys, Auth, Database, Storage, SDK, and Dashboard are in place."
  },
  {
    label: "Harden Auth delivery for China-market integration",
    status: "done",
    detail: "Signed webhook delivery supports customer notification gateways."
  },
  {
    label: "Add operator control surface",
    status: "running",
    detail: "Expose AI staff roles, execution queue, automation mode, and human decision gates."
  },
  {
    label: "Run Docker Compose end-to-end",
    status: "blocked",
    detail: "Waiting for Docker on this machine or a Docker-capable host."
  },
  {
    label: "Connect first real delivery provider",
    status: "blocked",
    detail: "Needs cloud account, sender approval, SMS signature, or email credentials."
  }
];

const aiDecisionGates = [
  "Cloud provider account and paid service choices",
  "Domain, ICP, email sender, and SMS signature approvals",
  "Production secrets, API keys, and customer data access",
  "Public pricing, launch promises, and legal/compliance wording"
];

export function App() {
  const publicClient = useMemo(() => createClient({ baseUrl: apiUrl }), []);
  const [activePanel, setActivePanel] = useState<Panel>("quickstart");
  const [projects, setProjects] = useState<LingBaseProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [projectName, setProjectName] = useState("Demo SaaS");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [apiKeys, setApiKeys] = useState<ProjectApiKey[]>([]);
  const [newApiKey, setNewApiKey] = useState<CreatedProjectApiKey | null>(null);
  const [keyStatus, setKeyStatus] = useState("No API key verified.");
  const [authUsers, setAuthUsers] = useState<AuthUser[]>([]);
  const [authAuditLogs, setAuthAuditLogs] = useState<AuthAuditLog[]>([]);
  const [authEmail, setAuthEmail] = useState("demo@lingbase.local");
  const [authPassword, setAuthPassword] = useState("lingbase123");
  const [authResetToken, setAuthResetToken] = useState("");
  const [authVerificationToken, setAuthVerificationToken] = useState("");
  const [authNewPassword, setAuthNewPassword] = useState("lingbase456");
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
  const [authConfig, setAuthConfig] = useState<ProjectAuthConfig | null>(null);
  const [authEmailPasswordEnabled, setAuthEmailPasswordEnabled] = useState(true);
  const [authSignUpEnabled, setAuthSignUpEnabled] = useState(true);
  const [authSessionTtlSeconds, setAuthSessionTtlSeconds] = useState(60 * 60 * 24 * 7);
  const [authMaxActiveSessionsPerUser, setAuthMaxActiveSessionsPerUser] = useState(5);
  const [tables, setTables] = useState<AppTable[]>([]);
  const [todoTitle, setTodoTitle] = useState("Ship LingBase V0");
  const [todoRows, setTodoRows] = useState<unknown[]>([]);
  const [buckets, setBuckets] = useState<StorageBucket[]>([]);
  const [objects, setObjects] = useState<StorageObject[]>([]);
  const [bucketName, setBucketName] = useState("avatars");
  const [objectPath, setObjectPath] = useState("users/u1/avatar.png");
  const [uploadUrl, setUploadUrl] = useState("");
  const [downloadUrl, setDownloadUrl] = useState("");
  const [appIdea, setAppIdea] = useState("A membership SaaS with users, plans, orders, and payments");
  const [schemaPrompt, setSchemaPrompt] = useState("");
  const [status, setStatus] = useState("Connecting to LingBase API...");
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatusResponse | null>(null);
  const [automationStatus, setAutomationStatus] = useState<AutomationStatusResponse | null>(null);
  const [notice, setNotice] = useState("");
  const [noticeTone, setNoticeTone] = useState<NoticeTone>("info");
  const [busy, setBusy] = useState("");

  const selectedProject = projects.find((project) => project.id === selectedProjectId);
  const hasProject = Boolean(selectedProjectId);
  const hasRuntimeKey = Boolean(apiKeyInput || newApiKey?.rawKey);
  const authedClient = useMemo(
    () => createClient({ baseUrl: apiUrl, apiKey: apiKeyInput || newApiKey?.rawKey }),
    [apiKeyInput, newApiKey]
  );

  function showNotice(message: string, tone: NoticeTone = "info") {
    setNotice(message);
    setNoticeTone(tone);
  }

  function getErrorMessage(error: unknown, fallback: string) {
    if (error instanceof Error && error.message) {
      return `${fallback} ${error.message}`;
    }

    return fallback;
  }

  async function runAction(options: {
    busyMessage: string;
    successMessage?: string;
    errorMessage: string;
    action: () => Promise<void>;
  }) {
    setBusy(options.busyMessage);
    setNotice("");

    try {
      await options.action();
      if (options.successMessage) {
        showNotice(options.successMessage, "success");
      }
      return true;
    } catch (error) {
      showNotice(getErrorMessage(error, options.errorMessage), "error");
      return false;
    } finally {
      setBusy("");
    }
  }

  async function refreshProjects() {
    try {
      const nextProjects = await publicClient.listProjects();
      setProjects(nextProjects);
      setSelectedProjectId((current) => current || nextProjects[0]?.id || "");
      setNotice("");
    } catch {
      showNotice("Database is unavailable. Start Postgres before using project data.", "error");
    }
  }

  async function refreshProjectData(projectId = selectedProjectId) {
    if (!projectId) {
      return;
    }

    try {
      const keys = await publicClient.listApiKeys(projectId);
      setApiKeys(keys);
    } catch {
      setApiKeys([]);
    }

    try {
      const users = await publicClient.listAuthUsers(projectId);
      setAuthUsers(users);
    } catch {
      setAuthUsers([]);
    }
  }

  async function refreshStorageData() {
    if (!selectedProjectId || !apiKeyInput && !newApiKey?.rawKey) {
      return;
    }

    try {
      const nextBuckets = await authedClient.listBuckets(selectedProjectId);
      setBuckets(nextBuckets);
      const activeBucketName = bucketName || nextBuckets[0]?.name;
      if (activeBucketName) {
        setObjects(await authedClient.listObjects(selectedProjectId, activeBucketName));
      }
    } catch {
      showNotice("Storage data needs a verified project API key.", "error");
    }
  }

  async function refreshDatabaseData() {
    if (!selectedProjectId || !apiKeyInput && !newApiKey?.rawKey) {
      return;
    }

    try {
      setTables(await authedClient.listTables(selectedProjectId));
      setTodoRows(await authedClient.from(selectedProjectId, "app_todos").select({ limit: 20 }));
    } catch {
      showNotice("Database panel needs a verified API key and an app_todos table.", "error");
    }
  }

  async function refreshAuthConfigData() {
    if (!selectedProjectId || !apiKeyInput && !newApiKey?.rawKey) {
      return;
    }

    try {
      const nextConfig = await authedClient.getAuthConfig(selectedProjectId);
      setAuthConfig(nextConfig);
      setAuthEmailPasswordEnabled(nextConfig.emailPasswordEnabled);
      setAuthSignUpEnabled(nextConfig.signUpEnabled);
      setAuthSessionTtlSeconds(nextConfig.sessionTtlSeconds);
      setAuthMaxActiveSessionsPerUser(nextConfig.maxActiveSessionsPerUser);
    } catch {
      showNotice("Auth config needs a verified project API key.", "error");
    }
  }

  async function refreshAuthAuditLogs() {
    if (!selectedProjectId || !apiKeyInput && !newApiKey?.rawKey) {
      return;
    }

    try {
      setAuthAuditLogs(await authedClient.listAuthAuditLogs(selectedProjectId, 20));
    } catch {
      showNotice("Auth audit logs need a verified project API key.", "error");
    }
  }

  useEffect(() => {
    publicClient
      .health()
      .then(async (health) => {
        setStatus(`${health.service} ${health.version} is online`);
        setRuntimeStatus(await publicClient.runtimeStatus());
        setAutomationStatus(await publicClient.automationStatus());
        await refreshProjects();
      })
      .catch(() => {
        setStatus("API is not running. Start it with npm run dev:api.");
      });
  }, [publicClient]);

  useEffect(() => {
    void refreshProjectData();
  }, [selectedProjectId]);

  async function handleCreateProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runAction({
      busyMessage: "Creating project...",
      successMessage: "Project created. Default API key is ready to copy.",
      errorMessage: "Project creation needs a running Postgres database.",
      action: async () => {
        const project = await publicClient.createProject({ name: projectName, region: "local" });
        const key = await publicClient.createApiKey(project.id, { name: "Default server key" });
        setNewApiKey(key);
        setApiKeyInput(key.rawKey);
        setSelectedProjectId(project.id);
        setProjectName("");
        await refreshProjects();
        await refreshProjectData(project.id);
      }
    });
  }

  async function handleCreateKey(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProjectId) {
      showNotice("Create or select a project first.", "info");
      return;
    }

    await runAction({
      busyMessage: "Creating API key...",
      successMessage: "API key created. Copy the raw key now.",
      errorMessage: "API key creation failed.",
      action: async () => {
        const key = await publicClient.createApiKey(selectedProjectId, { name: "Dashboard key" });
        setNewApiKey(key);
        setApiKeyInput(key.rawKey);
        await refreshProjectData();
      }
    });
  }

  async function handleVerifyKey() {
    if (!selectedProjectId) {
      showNotice("Create or select a project first.", "info");
      return;
    }

    if (!hasRuntimeKey) {
      showNotice("Paste or create a raw API key first.", "info");
      return;
    }

    setKeyStatus("Verifying API key...");
    const verified = await runAction({
      busyMessage: "Verifying API key...",
      successMessage: "API key verified for selected project.",
      errorMessage: "API key verification failed.",
      action: async () => {
        await authedClient.verifyProjectApiKey(selectedProjectId);
        setKeyStatus("API key verified for selected project.");
      }
    });
    if (!verified) {
      setKeyStatus("API key verification failed.");
    }
  }

  async function handleSignUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProjectId) {
      showNotice("Create or select a project first.", "info");
      return;
    }

    await runAction({
      busyMessage: "Creating auth user...",
      successMessage: "Auth user created and signed in.",
      errorMessage: "Sign up failed.",
      action: async () => {
        const session = await publicClient.signUp(selectedProjectId, {
          email: authEmail,
          password: authPassword
        });
        setAuthSession(session);
        await refreshProjectData();
        await refreshAuthAuditLogs();
      }
    });
  }

  async function handleSignIn() {
    if (!selectedProjectId) {
      showNotice("Create or select a project first.", "info");
      return;
    }

    await runAction({
      busyMessage: "Signing in...",
      successMessage: "Signed in. Session token is available.",
      errorMessage: "Sign in failed.",
      action: async () => {
        const session = await publicClient.signIn(selectedProjectId, {
          email: authEmail,
          password: authPassword
        });
        setAuthSession(session);
        await refreshAuthAuditLogs();
      }
    });
  }

  async function handleRefreshSession() {
    if (!selectedProjectId || !authSession) {
      showNotice("Sign in or sign up before refreshing a session.", "info");
      return;
    }
    await runAction({
      busyMessage: "Refreshing session...",
      successMessage: "Session refreshed.",
      errorMessage: "Session refresh failed.",
      action: async () => {
        setAuthSession(await publicClient.refreshSession(selectedProjectId, {
          refreshToken: authSession.refreshToken
        }));
        await refreshAuthAuditLogs();
      }
    });
  }

  async function handleRequestPasswordReset() {
    if (!selectedProjectId) {
      showNotice("Create or select a project first.", "info");
      return;
    }

    await runAction({
      busyMessage: "Requesting password reset...",
      successMessage: "Password reset token created.",
      errorMessage: "Password reset request failed.",
      action: async () => {
        const reset = await publicClient.requestPasswordReset(selectedProjectId, {
          email: authEmail
        });
        setAuthResetToken(reset.resetToken ?? "");
        if (!reset.resetToken) {
          showNotice("Password reset requested. Token return is disabled; check the configured delivery channel.", "info");
        }
        await refreshAuthAuditLogs();
      }
    });
  }

  async function handleConfirmPasswordReset() {
    if (!selectedProjectId) {
      showNotice("Create or select a project first.", "info");
      return;
    }
    if (!authResetToken) {
      showNotice("Request a password reset token first.", "info");
      return;
    }

    await runAction({
      busyMessage: "Confirming password reset...",
      successMessage: "Password reset confirmed. Sign in with the new password.",
      errorMessage: "Password reset confirm failed.",
      action: async () => {
        await publicClient.confirmPasswordReset(selectedProjectId, {
          resetToken: authResetToken,
          password: authNewPassword
        });
        setAuthPassword(authNewPassword);
        setAuthResetToken("");
        setAuthSession(null);
        await refreshAuthAuditLogs();
      }
    });
  }

  async function handleRequestEmailVerification() {
    if (!selectedProjectId) {
      showNotice("Create or select a project first.", "info");
      return;
    }

    await runAction({
      busyMessage: "Requesting email verification...",
      successMessage: "Email verification token created.",
      errorMessage: "Email verification request failed.",
      action: async () => {
        const verification = await publicClient.requestEmailVerification(selectedProjectId, {
          email: authEmail
        });
        setAuthVerificationToken(verification.verificationToken ?? "");
        if (!verification.verificationToken) {
          showNotice("Email verification requested. Token return is disabled; check the configured delivery channel.", "info");
        }
        await refreshAuthAuditLogs();
      }
    });
  }

  async function handleConfirmEmailVerification() {
    if (!selectedProjectId) {
      showNotice("Create or select a project first.", "info");
      return;
    }
    if (!authVerificationToken) {
      showNotice("Request an email verification token first.", "info");
      return;
    }

    await runAction({
      busyMessage: "Confirming email verification...",
      successMessage: "Email verified.",
      errorMessage: "Email verification confirm failed.",
      action: async () => {
        await publicClient.confirmEmailVerification(selectedProjectId, {
          verificationToken: authVerificationToken
        });
        setAuthVerificationToken("");
        await refreshProjectData(selectedProjectId);
        await refreshAuthAuditLogs();
      }
    });
  }

  async function handleSaveAuthConfig(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProjectId) {
      showNotice("Create or select a project first.", "info");
      return;
    }
    if (!hasRuntimeKey) {
      showNotice("Verify a project API key before saving Auth config.", "info");
      return;
    }

    await runAction({
      busyMessage: "Saving auth config...",
      successMessage: "Auth config saved.",
      errorMessage: "Auth config save failed.",
      action: async () => {
        const nextConfig = await authedClient.updateAuthConfig(selectedProjectId, {
          emailPasswordEnabled: authEmailPasswordEnabled,
          signUpEnabled: authSignUpEnabled,
          sessionTtlSeconds: authSessionTtlSeconds,
          maxActiveSessionsPerUser: authMaxActiveSessionsPerUser
        });
        setAuthConfig(nextConfig);
        await refreshAuthAuditLogs();
      }
    });
  }

  async function handleUpdateAuthUser(user: AuthUser) {
    if (!selectedProjectId) {
      showNotice("Create or select a project first.", "info");
      return;
    }
    if (!hasRuntimeKey) {
      showNotice("Verify a project API key before updating users.", "info");
      return;
    }

    const nextStatus = user.status === "active" ? "disabled" : "active";
    await runAction({
      busyMessage: "Updating auth user...",
      successMessage: `Auth user ${nextStatus}.`,
      errorMessage: "Auth user update failed.",
      action: async () => {
        await authedClient.updateAuthUser(selectedProjectId, user.id, {
          status: nextStatus
        });
        await refreshProjectData(selectedProjectId);
        await refreshAuthAuditLogs();
      }
    });
  }

  async function handleCreateTodosTable() {
    if (!selectedProjectId) {
      showNotice("Create or select a project first.", "info");
      return;
    }
    if (!hasRuntimeKey) {
      showNotice("Verify a project API key before using Database.", "info");
      return;
    }

    await runAction({
      busyMessage: "Creating app_todos table...",
      successMessage: "app_todos table is ready.",
      errorMessage: "Creating app_todos failed.",
      action: async () => {
        await authedClient.createTable(selectedProjectId, {
          tableName: "app_todos",
          columns: [
            { name: "title", type: "text", nullable: false },
            { name: "done", type: "boolean", nullable: false }
          ]
        });
        await refreshDatabaseData();
      }
    });
  }

  async function handleInsertTodo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProjectId) {
      showNotice("Create or select a project first.", "info");
      return;
    }
    if (!hasRuntimeKey) {
      showNotice("Verify a project API key before inserting rows.", "info");
      return;
    }

    await runAction({
      busyMessage: "Inserting row...",
      successMessage: "Todo row inserted.",
      errorMessage: "Insert failed.",
      action: async () => {
        await authedClient.from(selectedProjectId, "app_todos").insert({
          title: todoTitle,
          done: false
        });
        await refreshDatabaseData();
      }
    });
  }

  async function handleCreateBucket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProjectId) {
      showNotice("Create or select a project first.", "info");
      return;
    }
    if (!hasRuntimeKey) {
      showNotice("Verify a project API key before using Storage.", "info");
      return;
    }

    await runAction({
      busyMessage: "Creating bucket...",
      successMessage: "Bucket created.",
      errorMessage: "Bucket creation failed.",
      action: async () => {
        await authedClient.createBucket(selectedProjectId, { name: bucketName, visibility: "private" });
        await refreshStorageData();
      }
    });
  }

  async function handleCreateUploadUrl() {
    if (!selectedProjectId) {
      showNotice("Create or select a project first.", "info");
      return;
    }
    if (!hasRuntimeKey) {
      showNotice("Verify a project API key before creating upload URLs.", "info");
      return;
    }

    await runAction({
      busyMessage: "Creating upload URL...",
      successMessage: "Upload URL created.",
      errorMessage: "Upload URL creation failed.",
      action: async () => {
        const signed = await authedClient.createUploadUrl(selectedProjectId, {
          bucketName,
          path: objectPath,
          contentType: "image/png"
        });
        setUploadUrl(signed.url);
      }
    });
  }

  async function handleConfirmUpload() {
    if (!selectedProjectId) {
      showNotice("Create or select a project first.", "info");
      return;
    }
    if (!hasRuntimeKey) {
      showNotice("Verify a project API key before confirming uploads.", "info");
      return;
    }

    await runAction({
      busyMessage: "Confirming upload...",
      successMessage: "Upload confirmed.",
      errorMessage: "Confirm upload requires the object to exist in MinIO.",
      action: async () => {
        await authedClient.confirmUpload(selectedProjectId, {
          bucketName,
          path: objectPath,
          contentType: "image/png"
        });
        await refreshStorageData();
      }
    });
  }

  async function handleDownloadUrl() {
    if (!selectedProjectId) {
      showNotice("Create or select a project first.", "info");
      return;
    }
    if (!hasRuntimeKey) {
      showNotice("Verify a project API key before creating download URLs.", "info");
      return;
    }

    await runAction({
      busyMessage: "Creating download URL...",
      successMessage: "Download URL created.",
      errorMessage: "Download URL creation failed.",
      action: async () => {
        const signed = await authedClient.createDownloadUrl(selectedProjectId, {
          bucketName,
          path: objectPath
        });
        setDownloadUrl(signed.url);
      }
    });
  }

  async function handleGeneratePrompt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runAction({
      busyMessage: "Generating schema prompt...",
      successMessage: "Schema prompt generated.",
      errorMessage: "Schema prompt generation failed.",
      action: async () => {
        setSchemaPrompt(await publicClient.createSchemaPrompt({ appIdea, target: "saas" }));
      }
    });
  }

  async function copyText(value: string) {
    if (!value) {
      showNotice("Nothing to copy yet.", "info");
      return;
    }

    await navigator.clipboard.writeText(value);
    showNotice("Copied to clipboard.", "success");
  }

  const quickstartItems = [
    { label: "Project", done: Boolean(selectedProject), detail: selectedProject?.name || "Create a project." },
    { label: "API Key", done: Boolean(apiKeyInput || newApiKey), detail: keyStatus },
    { label: "Database", done: tables.some((table) => table.tableName === "app_todos"), detail: `${tables.length} app table(s).` },
    { label: "Auth", done: authUsers.length > 0, detail: `${authUsers.length} test user(s).` },
    { label: "Storage", done: buckets.length > 0, detail: `${buckets.length} bucket(s).` },
    { label: "AI Schema", done: Boolean(schemaPrompt), detail: "Generate a schema prompt." },
    { label: "Deploy", done: false, detail: "Docker integration test pending." }
  ];

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">LB</div>
          <div>
            <strong>LingBase</strong>
            <span>AI Backend Cloud</span>
          </div>
        </div>

        <nav className="nav">
          {navItems.map((item) => (
            <button
              type="button"
              key={item.value}
              className={activePanel === item.value ? "active" : ""}
              onClick={() => setActivePanel(item.value)}
            >
              <item.icon size={18} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div>
            <p>{status}</p>
            <h1>Developer Workspace</h1>
          </div>
          <select value={selectedProjectId} onChange={(event) => setSelectedProjectId(event.target.value)}>
            <option value="">No project</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>{project.name}</option>
            ))}
          </select>
        </header>

        {notice ? <p className={`notice ${noticeTone}`}>{notice}</p> : null}
        {busy ? <p className="muted">{busy}</p> : null}
        {runtimeStatus ? <RuntimeStatusStrip runtimeStatus={runtimeStatus} /> : null}

        <section className="quickstart">
          <div className="quickstart-copy">
            <p>Quickstart</p>
            <h2>10-minute backend loop</h2>
          </div>
          <div className="checklist">
            {quickstartItems.map((item, index) => (
              <article key={item.label} className={item.done ? "check-item done" : "check-item"}>
                <CheckCircle2 size={18} />
                <div>
                  <strong>{index + 1}. {item.label}</strong>
                  <span>{item.detail}</span>
                </div>
              </article>
            ))}
          </div>
        </section>

        {activePanel === "quickstart" ? (
          <section className="grid">
            <ProjectPanel
              projectName={projectName}
              setProjectName={setProjectName}
              handleCreateProject={handleCreateProject}
              projects={projects}
              newApiKey={newApiKey}
              copyText={copyText}
              disabled={Boolean(busy)}
            />
            <ApiKeyPanel
              apiKeyInput={apiKeyInput}
              setApiKeyInput={setApiKeyInput}
              apiKeys={apiKeys}
              keyStatus={keyStatus}
              handleCreateKey={handleCreateKey}
              handleVerifyKey={handleVerifyKey}
              copyText={copyText}
              hasProject={hasProject}
              disabled={Boolean(busy)}
            />
          </section>
        ) : null}

        {activePanel === "keys" ? (
          <ApiKeyPanel
            apiKeyInput={apiKeyInput}
            setApiKeyInput={setApiKeyInput}
            apiKeys={apiKeys}
            keyStatus={keyStatus}
            handleCreateKey={handleCreateKey}
            handleVerifyKey={handleVerifyKey}
            copyText={copyText}
            hasProject={hasProject}
            disabled={Boolean(busy)}
          />
        ) : null}

        {activePanel === "database" ? (
          <DatabasePanel
            tables={tables}
            todoTitle={todoTitle}
            setTodoTitle={setTodoTitle}
            todoRows={todoRows}
            handleCreateTodosTable={handleCreateTodosTable}
            handleInsertTodo={handleInsertTodo}
            refreshDatabaseData={() => void runAction({
              busyMessage: "Refreshing rows...",
              successMessage: "Database data refreshed.",
              errorMessage: "Database refresh failed.",
              action: refreshDatabaseData
            })}
            hasProject={hasProject}
            hasRuntimeKey={hasRuntimeKey}
            disabled={Boolean(busy)}
          />
        ) : null}

        {activePanel === "auth" ? (
          <AuthPanel
            email={authEmail}
            password={authPassword}
            resetToken={authResetToken}
            verificationToken={authVerificationToken}
            newPassword={authNewPassword}
            setEmail={setAuthEmail}
            setPassword={setAuthPassword}
            setResetToken={setAuthResetToken}
            setVerificationToken={setAuthVerificationToken}
            setNewPassword={setAuthNewPassword}
            authConfig={authConfig}
            auditLogs={authAuditLogs}
            emailPasswordEnabled={authEmailPasswordEnabled}
            signUpEnabled={authSignUpEnabled}
            sessionTtlSeconds={authSessionTtlSeconds}
            maxActiveSessionsPerUser={authMaxActiveSessionsPerUser}
            setEmailPasswordEnabled={setAuthEmailPasswordEnabled}
            setSignUpEnabled={setAuthSignUpEnabled}
            setSessionTtlSeconds={setAuthSessionTtlSeconds}
            setMaxActiveSessionsPerUser={setAuthMaxActiveSessionsPerUser}
            users={authUsers}
            session={authSession}
            handleSignUp={handleSignUp}
            handleSignIn={handleSignIn}
            handleRefreshSession={handleRefreshSession}
            handleRequestPasswordReset={handleRequestPasswordReset}
            handleConfirmPasswordReset={handleConfirmPasswordReset}
            handleRequestEmailVerification={handleRequestEmailVerification}
            handleConfirmEmailVerification={handleConfirmEmailVerification}
            handleSaveAuthConfig={handleSaveAuthConfig}
            handleUpdateAuthUser={handleUpdateAuthUser}
            refreshAuthAuditLogs={() => void runAction({
              busyMessage: "Loading auth audit logs...",
              successMessage: "Auth audit logs loaded.",
              errorMessage: "Auth audit logs load failed.",
              action: refreshAuthAuditLogs
            })}
            refreshAuthConfigData={() => void runAction({
              busyMessage: "Loading auth config...",
              successMessage: "Auth config loaded.",
              errorMessage: "Auth config load failed.",
              action: refreshAuthConfigData
            })}
            hasProject={hasProject}
            hasRuntimeKey={hasRuntimeKey}
            disabled={Boolean(busy)}
          />
        ) : null}

        {activePanel === "storage" ? (
          <StoragePanel
            bucketName={bucketName}
            objectPath={objectPath}
            setBucketName={setBucketName}
            setObjectPath={setObjectPath}
            buckets={buckets}
            objects={objects}
            uploadUrl={uploadUrl}
            downloadUrl={downloadUrl}
            copyText={copyText}
            handleCreateBucket={handleCreateBucket}
            handleCreateUploadUrl={handleCreateUploadUrl}
            handleConfirmUpload={handleConfirmUpload}
            handleDownloadUrl={handleDownloadUrl}
            hasProject={hasProject}
            hasRuntimeKey={hasRuntimeKey}
            disabled={Boolean(busy)}
          />
        ) : null}

        {activePanel === "ai" ? (
          <AiPanel
            appIdea={appIdea}
            setAppIdea={setAppIdea}
            schemaPrompt={schemaPrompt}
            handleGeneratePrompt={handleGeneratePrompt}
            disabled={Boolean(busy)}
          />
        ) : null}

        {activePanel === "control" ? (
          <AiControlPanel
            runtimeStatus={runtimeStatus}
            automationStatus={automationStatus}
            copyText={copyText}
            disabled={Boolean(busy)}
          />
        ) : null}

        <section className="developer-strip">
          <TerminalSquare size={20} />
          <code>npm run dev:api</code>
          <code>npm run dev:dashboard</code>
          <code>docker compose -f infra/docker/docker-compose.yml up -d</code>
        </section>
      </section>
    </main>
  );
}

function AiControlPanel(props: {
  runtimeStatus: RuntimeStatusResponse | null;
  automationStatus: AutomationStatusResponse | null;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  const automationCommand = props.automationStatus?.manualCommand ?? "continue-lingbase-work";
  const staff = props.automationStatus?.staff ?? aiStaff;
  const queue = props.automationStatus?.queue ?? aiExecutionQueue;
  const recentRuns = props.automationStatus?.recentRuns ?? [];
  const approvalRequests = props.automationStatus?.approvalRequests ?? [];
  const capabilities = props.automationStatus?.capabilities ?? [];
  const serviceChecks = props.automationStatus?.serviceChecks ?? [];
  const playbooks = props.automationStatus?.playbooks ?? [];
  const launchReadiness = props.automationStatus?.launchReadiness ?? [];
  const deploymentProfiles = props.automationStatus?.deploymentProfiles ?? [];
  const customerSegments = props.automationStatus?.customerSegments ?? [];
  const offerPackages = props.automationStatus?.offerPackages ?? [];
  const goToMarketActions = props.automationStatus?.goToMarketActions ?? [];
  const salesAssets = props.automationStatus?.salesAssets ?? [];
  const approvalGates = props.automationStatus?.approvalGates ?? aiDecisionGates;
  const activeWarnings = props.runtimeStatus?.warnings ?? [];

  return (
    <section className="control-console">
      <div className="panel control-hero">
        <div className="panel-heading">
          <div>
            <p>AI execution command center</p>
            <h2>Project Control</h2>
          </div>
          <PlayCircle size={22} />
        </div>
        <div className="control-metrics">
          <MetricTile
            label="Automation"
            value={props.automationStatus?.mode.toUpperCase() ?? "LOCAL"}
            detail={props.automationStatus?.cadence ?? "Fallback console data"}
          />
          <MetricTile
            label="Can Run"
            value={`${props.automationStatus?.health.availableCapabilities ?? capabilities.filter((capability) => capability.status === "available").length}`}
            detail="Autonomous capabilities available now"
          />
          <MetricTile
            label="Approvals"
            value={`${props.automationStatus?.health.approvalRequests ?? approvalRequests.length}`}
            detail="Founder decisions currently needed"
          />
          <MetricTile
            label="Blocked"
            value={`${props.automationStatus?.health.blockedItems ?? queue.filter((item) => item.status === "blocked").length}`}
            detail="Items waiting on environment or approval"
          />
          <MetricTile label="Warnings" value={`${activeWarnings.length}`} detail="Runtime production notes" />
        </div>
        <div className="control-command">
          <code>{automationCommand}</code>
          <button type="button" disabled={props.disabled} onClick={() => void props.copyText(automationCommand)}>
            Copy command
          </button>
        </div>
        {props.automationStatus ? (
          <div className="control-summary">
            <span>Last completed: {props.automationStatus.lastCompletedCommit}</span>
            <span>Next: {props.automationStatus.nextRecommendedAction}</span>
          </div>
        ) : null}
      </div>

      <section className="grid">
        <div className="panel">
          <div className="panel-heading">
            <div>
              <p>Team</p>
              <h2>AI Staff</h2>
            </div>
            <Bot size={20} />
          </div>
          <div className="stack">
            {staff.map((member) => (
              <article key={member.role} className="project-item">
                <div>
                  <strong>{member.role}</strong>
                  <span>{member.owner} - {member.focus}</span>
                </div>
                <em>{member.status}</em>
              </article>
            ))}
          </div>
        </div>

        <div className="panel">
          <div className="panel-heading">
            <div>
              <p>Execution</p>
              <h2>Task Queue</h2>
            </div>
            <ListChecks size={20} />
          </div>
          <div className="stack">
            {queue.map((item) => (
              <article key={item.label} className={`queue-item ${item.status}`}>
                <CheckCircle2 size={18} />
                <div>
                  <strong>{item.label}</strong>
                  <span>{item.detail}</span>
                </div>
                <em>{item.status}</em>
              </article>
            ))}
          </div>
        </div>
      </section>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Autonomy</p>
            <h2>Execution Capabilities</h2>
          </div>
          <Activity size={20} />
        </div>
        <div className="capability-grid">
          {capabilities.length === 0 ? <EmptyState text="Capability status will load after the API is available." /> : null}
          {capabilities.map((capability) => (
            <article key={capability.id} className={`capability-item ${capability.status}`}>
              <strong>{capability.label}</strong>
              <span>{capability.detail}</span>
              <em>{capability.status}</em>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Service checks</p>
            <h2>Operating Surface</h2>
          </div>
          <TerminalSquare size={20} />
        </div>
        <div className="service-grid">
          {serviceChecks.length === 0 ? <EmptyState text="Service checks will load after the API is available." /> : null}
          {serviceChecks.map((check) => (
            <article key={check.id} className={`service-check ${check.status}`}>
              <strong>{check.label}</strong>
              <span>{check.detail}</span>
              <small>{check.nextAction}</small>
              <em>{check.status}</em>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Operating playbooks</p>
            <h2>AI Workflows</h2>
          </div>
          <ListChecks size={20} />
        </div>
        <div className="playbook-grid">
          {playbooks.length === 0 ? <EmptyState text="Operating playbooks will load after the API is available." /> : null}
          {playbooks.map((playbook) => (
            <article key={playbook.id} className={`playbook-item ${playbook.status}`}>
              <div className="playbook-title">
                <div>
                  <strong>{playbook.title}</strong>
                  <span>{playbook.trigger}</span>
                </div>
                <em>{playbook.status}</em>
              </div>
              <small>{playbook.owner}</small>
              <ol>
                {playbook.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Launch readiness</p>
            <h2>China Market Checklist</h2>
          </div>
          <Shield size={20} />
        </div>
        <div className="launch-grid">
          {launchReadiness.length === 0 ? <EmptyState text="Launch readiness will load after the API is available." /> : null}
          {launchReadiness.map((item) => (
            <article key={item.id} className={`launch-item ${item.status}`}>
              <div>
                <strong>{item.area}</strong>
                <span>{item.detail}</span>
                <small>{item.nextAction}</small>
              </div>
              <div className="launch-meta">
                <em>{item.status}</em>
                <small>{item.owner}</small>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Deployment paths</p>
            <h2>Delivery Profiles</h2>
          </div>
          <TerminalSquare size={20} />
        </div>
        <div className="deployment-grid">
          {deploymentProfiles.length === 0 ? <EmptyState text="Deployment profiles will load after the API is available." /> : null}
          {deploymentProfiles.map((profile) => (
            <article key={profile.id} className={`deployment-item ${profile.status}`}>
              <div className="deployment-title">
                <div>
                  <strong>{profile.name}</strong>
                  <span>{profile.fit}</span>
                </div>
                <em>{profile.status}</em>
              </div>
              <ul>
                {profile.requirements.map((requirement) => (
                  <li key={requirement}>{requirement}</li>
                ))}
              </ul>
              <small>{profile.nextAction}</small>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Customer focus</p>
            <h2>China Segments</h2>
          </div>
          <Bot size={20} />
        </div>
        <div className="segment-grid">
          {customerSegments.length === 0 ? <EmptyState text="Customer segments will load after the API is available." /> : null}
          {customerSegments.map((segment) => (
            <article key={segment.id} className={`segment-item ${segment.status}`}>
              <div className="segment-title">
                <strong>{segment.name}</strong>
                <em>{segment.status}</em>
              </div>
              <span>{segment.pain}</span>
              <small>{segment.promise}</small>
              <p>{segment.nextAction}</p>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Commercial packaging</p>
            <h2>Offer Packages</h2>
          </div>
          <ListChecks size={20} />
        </div>
        <div className="offer-grid">
          {offerPackages.length === 0 ? <EmptyState text="Offer packages will load after the API is available." /> : null}
          {offerPackages.map((offer) => (
            <article key={offer.id} className={`offer-item ${offer.status}`}>
              <div className="offer-title">
                <div>
                  <strong>{offer.name}</strong>
                  <span>{offer.targetSegment}</span>
                </div>
                <em>{offer.status}</em>
              </div>
              <ul>
                {offer.deliverables.map((deliverable) => (
                  <li key={deliverable}>{deliverable}</li>
                ))}
              </ul>
              <small>{offer.pricingNote}</small>
              <p>{offer.nextAction}</p>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Growth operations</p>
            <h2>Go-to-market Actions</h2>
          </div>
          <Activity size={20} />
        </div>
        <div className="gtm-grid">
          {goToMarketActions.length === 0 ? <EmptyState text="Go-to-market actions will load after the API is available." /> : null}
          {goToMarketActions.map((action) => (
            <article key={action.id} className={`gtm-item ${action.status}`}>
              <div className="gtm-title">
                <div>
                  <strong>{action.channel}</strong>
                  <span>{action.owner}</span>
                </div>
                <em>{action.status}</em>
              </div>
              <small>{action.objective}</small>
              <p>{action.nextAction}</p>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Sales enablement</p>
            <h2>Draftable Assets</h2>
          </div>
          <ListChecks size={20} />
        </div>
        <div className="asset-grid">
          {salesAssets.length === 0 ? <EmptyState text="Sales assets will load after the API is available." /> : null}
          {salesAssets.map((asset) => (
            <article key={asset.id} className={`asset-item ${asset.status}`}>
              <div className="asset-title">
                <div>
                  <strong>{asset.title}</strong>
                  <span>{asset.linkedAction}</span>
                </div>
                <em>{asset.status}</em>
              </div>
              <small>{asset.format} - {asset.owner}</small>
              <p>{asset.nextAction}</p>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Run history</p>
            <h2>Recent Automation</h2>
          </div>
          <TerminalSquare size={20} />
        </div>
        <div className="stack">
          {recentRuns.length === 0 ? <EmptyState text="Run history will load after the API is available." /> : null}
          {recentRuns.map((run) => (
            <article key={run.id} className="run-item">
              <div>
                <strong>{run.summary}</strong>
                <span>{new Date(run.completedAt).toLocaleString()}</span>
              </div>
              <code>{run.commit}</code>
              <em>{run.verification}</em>
            </article>
          ))}
        </div>
      </div>

      <section className="grid">
        <div className="panel">
          <div className="panel-heading">
            <div>
              <p>Human gates</p>
              <h2>Founder Approval</h2>
            </div>
            <Shield size={20} />
          </div>
          <div className="stack">
            {approvalRequests.length > 0 ? (
              <>
                {approvalRequests.map((request) => (
                  <article key={request.id} className={`approval-request ${request.priority}`}>
                    <div>
                      <strong>{request.title}</strong>
                      <span>{request.reason}</span>
                      <small>{request.blockedAction}</small>
                    </div>
                    <em>{request.priority}</em>
                  </article>
                ))}
              </>
            ) : null}
            {approvalGates.map((gate) => (
              <article key={gate} className="project-item">
                <div>
                  <strong>{gate}</strong>
                  <span>AI staff will pause and request approval.</span>
                </div>
                <em>approval</em>
              </article>
            ))}
          </div>
        </div>

        <div className="panel">
          <div className="panel-heading">
            <div>
              <p>Runtime posture</p>
              <h2>Automation Safety</h2>
            </div>
            <Activity size={20} />
          </div>
          <div className="stack">
            {props.runtimeStatus ? (
              <>
                <article className="project-item">
                  <div>
                    <strong>Auth delivery</strong>
                    <span>{props.runtimeStatus.auth.deliveryProvider}</span>
                  </div>
                  <em>{props.runtimeStatus.auth.returnTestTokens ? "test tokens" : "locked"}</em>
                </article>
                <article className="project-item">
                  <div>
                    <strong>Rate limit</strong>
                    <span>{props.runtimeStatus.rateLimit.provider}</span>
                  </div>
                  <em>runtime</em>
                </article>
                {activeWarnings.length === 0 ? <EmptyState text="No runtime warnings reported." /> : null}
                {activeWarnings.map((warning) => (
                  <article key={warning} className="project-item">
                    <div>
                      <strong>Production note</strong>
                      <span>{warning}</span>
                    </div>
                    <em>watch</em>
                  </article>
                ))}
              </>
            ) : (
              <EmptyState text="Start the API to load live runtime safety status." />
            )}
          </div>
        </div>
      </section>
    </section>
  );
}

function MetricTile(props: { label: string; value: string; detail: string }) {
  return (
    <article className="metric-tile">
      <span>{props.label}</span>
      <strong>{props.value}</strong>
      <em>{props.detail}</em>
    </article>
  );
}

function RuntimeStatusStrip(props: { runtimeStatus: RuntimeStatusResponse }) {
  const authMode = props.runtimeStatus.auth.returnTestTokens ? "test tokens on" : "test tokens off";
  const warningCount = props.runtimeStatus.warnings.length;

  return (
    <section className={warningCount > 0 ? "runtime-strip warning" : "runtime-strip"}>
      <Shield size={18} />
      <span>Auth {authMode}</span>
      <span>Delivery {props.runtimeStatus.auth.deliveryProvider}</span>
      {props.runtimeStatus.auth.deliveryProvider === "webhook" ? (
        <span>Webhook {props.runtimeStatus.auth.deliveryWebhookConfigured ? "configured" : "missing"}</span>
      ) : null}
      {props.runtimeStatus.auth.deliveryProvider === "webhook" ? (
        <span>Retry {props.runtimeStatus.auth.deliveryWebhookMaxAttempts}x</span>
      ) : null}
      <span>
        Rate limit {props.runtimeStatus.rateLimit.provider} {props.runtimeStatus.rateLimit.authEmailMax}/
        {Math.round(props.runtimeStatus.rateLimit.authEmailWindowMs / 1000)}s
      </span>
      <strong>{warningCount > 0 ? `${warningCount} production note(s)` : "production-ready settings"}</strong>
    </section>
  );
}

function ProjectPanel(props: {
  projectName: string;
  setProjectName: (value: string) => void;
  handleCreateProject: (event: FormEvent<HTMLFormElement>) => void;
  projects: LingBaseProject[];
  newApiKey: CreatedProjectApiKey | null;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  return (
    <div className="panel">
      <div className="panel-heading">
        <div>
          <p>Project</p>
          <h2>Create Project</h2>
        </div>
        <FolderPlus size={20} />
      </div>
      <form onSubmit={props.handleCreateProject} className="form-row">
        <input
          value={props.projectName}
          onChange={(event) => props.setProjectName(event.target.value)}
          placeholder="Project name"
        />
        <button type="submit" disabled={props.disabled}>Create</button>
      </form>
      <div className="project-list">
        {props.newApiKey ? (
          <article className="secret-box">
            <div>
              <strong>New API key</strong>
              <span>Copy now. The raw key is shown only once.</span>
            </div>
            <code>{props.newApiKey.rawKey}</code>
            <button type="button" disabled={props.disabled} onClick={() => void props.copyText(props.newApiKey!.rawKey)}>Copy key</button>
          </article>
        ) : null}
        {props.projects.map((project) => (
          <article key={project.id} className="project-item">
            <div>
              <strong>{project.name}</strong>
              <span>{project.id}</span>
            </div>
            <button type="button" disabled={props.disabled} onClick={() => void props.copyText(project.id)}>Copy ID</button>
          </article>
        ))}
      </div>
    </div>
  );
}

function ApiKeyPanel(props: {
  apiKeyInput: string;
  setApiKeyInput: (value: string) => void;
  apiKeys: ProjectApiKey[];
  keyStatus: string;
  handleCreateKey: (event: FormEvent<HTMLFormElement>) => void;
  handleVerifyKey: () => void;
  copyText: (value: string) => Promise<void>;
  hasProject: boolean;
  disabled: boolean;
}) {
  return (
    <div className="panel">
      <div className="panel-heading">
        <div>
          <p>Runtime access</p>
          <h2>API Keys</h2>
        </div>
        <KeyRound size={20} />
      </div>
      <form onSubmit={props.handleCreateKey} className="form-row">
        <input value="Dashboard key" readOnly />
        <button type="submit" disabled={props.disabled || !props.hasProject}>Create</button>
      </form>
      <div className="stack">
        <input
          value={props.apiKeyInput}
          onChange={(event) => props.setApiKeyInput(event.target.value)}
          placeholder="Paste raw API key"
        />
        <button type="button" disabled={props.disabled} onClick={() => void props.copyText(props.apiKeyInput)}>Copy raw key</button>
        <button type="button" disabled={props.disabled || !props.hasProject || !props.apiKeyInput} onClick={props.handleVerifyKey}>Test key</button>
        <p className="muted">{props.keyStatus}</p>
        {!props.hasProject ? <EmptyState text="Create or select a project to manage API keys." /> : null}
        {props.hasProject && props.apiKeys.length === 0 ? <EmptyState text="No API keys yet." /> : null}
        {props.apiKeys.map((key) => (
          <article key={key.id} className="project-item">
            <div>
              <strong>{key.name}</strong>
              <span>{key.prefix}</span>
            </div>
            <em>{key.lastUsedAt ? "used" : "new"}</em>
          </article>
        ))}
      </div>
    </div>
  );
}

function AuthPanel(props: {
  email: string;
  password: string;
  resetToken: string;
  verificationToken: string;
  newPassword: string;
  setEmail: (value: string) => void;
  setPassword: (value: string) => void;
  setResetToken: (value: string) => void;
  setVerificationToken: (value: string) => void;
  setNewPassword: (value: string) => void;
  authConfig: ProjectAuthConfig | null;
  auditLogs: AuthAuditLog[];
  emailPasswordEnabled: boolean;
  signUpEnabled: boolean;
  sessionTtlSeconds: number;
  maxActiveSessionsPerUser: number;
  setEmailPasswordEnabled: (value: boolean) => void;
  setSignUpEnabled: (value: boolean) => void;
  setSessionTtlSeconds: (value: number) => void;
  setMaxActiveSessionsPerUser: (value: number) => void;
  users: AuthUser[];
  session: AuthSession | null;
  handleSignUp: (event: FormEvent<HTMLFormElement>) => void;
  handleSignIn: () => void;
  handleRefreshSession: () => void;
  handleRequestPasswordReset: () => void;
  handleConfirmPasswordReset: () => void;
  handleRequestEmailVerification: () => void;
  handleConfirmEmailVerification: () => void;
  handleSaveAuthConfig: (event: FormEvent<HTMLFormElement>) => void;
  handleUpdateAuthUser: (user: AuthUser) => void;
  refreshAuthAuditLogs: () => void;
  refreshAuthConfigData: () => void;
  hasProject: boolean;
  hasRuntimeKey: boolean;
  disabled: boolean;
}) {
  const authDisabled = props.disabled || !props.hasProject;
  const configDisabled = props.disabled || !props.hasProject || !props.hasRuntimeKey;

  return (
    <section className="grid">
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Auth playground</p>
            <h2>Test User</h2>
          </div>
          <Shield size={20} />
        </div>
        <form onSubmit={props.handleSignUp} className="stack">
          <input value={props.email} onChange={(event) => props.setEmail(event.target.value)} />
          <input value={props.password} onChange={(event) => props.setPassword(event.target.value)} />
          <div className="button-row">
            <button type="submit" disabled={authDisabled}>Sign up</button>
            <button type="button" disabled={authDisabled} onClick={props.handleSignIn}>Sign in</button>
            <button type="button" disabled={authDisabled || !props.session} onClick={props.handleRefreshSession}>Refresh</button>
          </div>
        </form>
        {!props.hasProject ? <EmptyState text="Create or select a project to test Auth." /> : null}
        {props.session ? <code className="inline-code">{props.session.accessToken.slice(0, 48)}...</code> : null}
      </div>
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Provider config</p>
            <h2>Email Password</h2>
          </div>
        </div>
        <form onSubmit={props.handleSaveAuthConfig} className="stack">
          <label className="toggle-row">
            <input
              type="checkbox"
              checked={props.emailPasswordEnabled}
              onChange={(event) => props.setEmailPasswordEnabled(event.target.checked)}
            />
            <span>Email/password enabled</span>
          </label>
          <label className="toggle-row">
            <input
              type="checkbox"
              checked={props.signUpEnabled}
              onChange={(event) => props.setSignUpEnabled(event.target.checked)}
            />
            <span>Sign up enabled</span>
          </label>
          <input
            type="number"
            min={300}
            max={60 * 60 * 24 * 30}
            value={props.sessionTtlSeconds}
            onChange={(event) => props.setSessionTtlSeconds(Number(event.target.value))}
          />
          <input
            type="number"
            min={1}
            max={20}
            value={props.maxActiveSessionsPerUser}
            onChange={(event) => props.setMaxActiveSessionsPerUser(Number(event.target.value))}
          />
          <div className="button-row">
            <button type="button" disabled={configDisabled} onClick={props.refreshAuthConfigData}>Load config</button>
            <button type="submit" disabled={configDisabled}>Save config</button>
          </div>
          <p className="muted">
            {props.authConfig ? `Updated ${new Date(props.authConfig.updatedAt).toLocaleString()}` : "Load config after verifying a project API key."}
          </p>
        </form>
      </div>
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Recovery</p>
            <h2>Password Reset</h2>
          </div>
        </div>
        <div className="stack">
          <input value={props.resetToken} onChange={(event) => props.setResetToken(event.target.value)} placeholder="Reset token" />
          <input value={props.newPassword} onChange={(event) => props.setNewPassword(event.target.value)} placeholder="New password" />
          <div className="button-row">
            <button type="button" disabled={authDisabled} onClick={props.handleRequestPasswordReset}>Request reset</button>
            <button type="button" disabled={authDisabled || !props.resetToken} onClick={props.handleConfirmPasswordReset}>Confirm reset</button>
          </div>
          <p className="muted">V0 returns reset tokens directly for local testing only.</p>
        </div>
      </div>
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Verification</p>
            <h2>Email Verify</h2>
          </div>
        </div>
        <div className="stack">
          <input value={props.verificationToken} onChange={(event) => props.setVerificationToken(event.target.value)} placeholder="Verification token" />
          <div className="button-row">
            <button type="button" disabled={authDisabled} onClick={props.handleRequestEmailVerification}>Request verify</button>
            <button type="button" disabled={authDisabled || !props.verificationToken} onClick={props.handleConfirmEmailVerification}>Confirm verify</button>
          </div>
          <p className="muted">V0 returns verification tokens directly for local testing only.</p>
        </div>
      </div>
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Users</p>
            <h2>{props.users.length} user(s)</h2>
          </div>
        </div>
        <div className="stack">
          {props.users.length === 0 ? <EmptyState text="No Auth users yet." /> : null}
          {props.users.map((user) => (
            <article key={user.id} className="project-item">
              <div>
                <strong>{user.email}</strong>
                <span>{user.emailVerifiedAt ? "verified" : "unverified"} · {user.id}</span>
              </div>
              <div className="item-actions">
                <em>{user.status}</em>
                <button
                  type="button"
                  disabled={configDisabled}
                  onClick={() => props.handleUpdateAuthUser(user)}
                >
                  {user.status === "active" ? "Disable" : "Enable"}
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Audit</p>
            <h2>{props.auditLogs.length} event(s)</h2>
          </div>
        </div>
        <div className="stack">
          <button type="button" disabled={configDisabled} onClick={props.refreshAuthAuditLogs}>Refresh audit logs</button>
          {props.auditLogs.length === 0 ? <EmptyState text="No audit events loaded yet." /> : null}
          {props.auditLogs.map((log) => (
            <article key={log.id} className="project-item">
              <div>
                <strong>{log.action}</strong>
                <span>{new Date(log.createdAt).toLocaleString()}</span>
              </div>
              <em>{log.actorType}</em>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function DatabasePanel(props: {
  tables: AppTable[];
  todoTitle: string;
  setTodoTitle: (value: string) => void;
  todoRows: unknown[];
  handleCreateTodosTable: () => void;
  handleInsertTodo: (event: FormEvent<HTMLFormElement>) => void;
  refreshDatabaseData: () => void;
  hasProject: boolean;
  hasRuntimeKey: boolean;
  disabled: boolean;
}) {
  const databaseDisabled = props.disabled || !props.hasProject || !props.hasRuntimeKey;

  return (
    <section className="grid">
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Database</p>
            <h2>app_todos</h2>
          </div>
          <Database size={20} />
        </div>
        <div className="stack">
          <button type="button" disabled={databaseDisabled} onClick={props.handleCreateTodosTable}>Create app_todos</button>
          <form onSubmit={props.handleInsertTodo} className="form-row">
            <input
              value={props.todoTitle}
              onChange={(event) => props.setTodoTitle(event.target.value)}
              placeholder="Todo title"
            />
            <button type="submit" disabled={databaseDisabled}>Insert</button>
          </form>
          <button type="button" disabled={databaseDisabled} onClick={props.refreshDatabaseData}>Refresh rows</button>
          {!props.hasProject ? <EmptyState text="Create or select a project to use Database." /> : null}
          {props.hasProject && !props.hasRuntimeKey ? <EmptyState text="Verify a project API key to use Database." /> : null}
        </div>
      </div>
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Tables & rows</p>
            <h2>{props.tables.length} table(s)</h2>
          </div>
        </div>
        <div className="stack">
          {props.tables.length === 0 ? <EmptyState text="No app tables loaded yet." /> : null}
          {props.tables.map((table) => (
            <article key={table.tableName} className="project-item">
              <div>
                <strong>{table.tableName}</strong>
                <span>{table.columns.length} column(s)</span>
              </div>
              <em>app</em>
            </article>
          ))}
          <pre className="prompt-output">{JSON.stringify(props.todoRows, null, 2)}</pre>
        </div>
      </div>
    </section>
  );
}

function StoragePanel(props: {
  bucketName: string;
  objectPath: string;
  setBucketName: (value: string) => void;
  setObjectPath: (value: string) => void;
  buckets: StorageBucket[];
  objects: StorageObject[];
  uploadUrl: string;
  downloadUrl: string;
  copyText: (value: string) => Promise<void>;
  handleCreateBucket: (event: FormEvent<HTMLFormElement>) => void;
  handleCreateUploadUrl: () => void;
  handleConfirmUpload: () => void;
  handleDownloadUrl: () => void;
  hasProject: boolean;
  hasRuntimeKey: boolean;
  disabled: boolean;
}) {
  const storageDisabled = props.disabled || !props.hasProject || !props.hasRuntimeKey;

  return (
    <section className="grid">
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Storage</p>
            <h2>Bucket & URL</h2>
          </div>
          <UploadCloud size={20} />
        </div>
        <form onSubmit={props.handleCreateBucket} className="stack">
          <input value={props.bucketName} onChange={(event) => props.setBucketName(event.target.value)} />
          <input value={props.objectPath} onChange={(event) => props.setObjectPath(event.target.value)} />
          <div className="button-row">
            <button type="submit" disabled={storageDisabled}>Create bucket</button>
            <button type="button" disabled={storageDisabled} onClick={props.handleCreateUploadUrl}>Upload URL</button>
            <button type="button" disabled={storageDisabled} onClick={props.handleConfirmUpload}>Confirm</button>
            <button type="button" disabled={storageDisabled} onClick={props.handleDownloadUrl}>Download URL</button>
          </div>
        </form>
        {!props.hasProject ? <EmptyState text="Create or select a project to use Storage." /> : null}
        {props.hasProject && !props.hasRuntimeKey ? <EmptyState text="Verify a project API key to use Storage." /> : null}
        {props.uploadUrl ? (
          <div className="stack">
            <pre className="prompt-output">curl -X PUT "{props.uploadUrl}" --upload-file ./avatar.png</pre>
            <button type="button" disabled={props.disabled} onClick={() => void props.copyText(props.uploadUrl)}>Copy upload URL</button>
          </div>
        ) : null}
        {props.downloadUrl ? (
          <div className="stack">
            <pre className="prompt-output">{props.downloadUrl}</pre>
            <button type="button" disabled={props.disabled} onClick={() => void props.copyText(props.downloadUrl)}>Copy download URL</button>
          </div>
        ) : null}
      </div>
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Objects</p>
            <h2>{props.objects.length} object(s)</h2>
          </div>
        </div>
        <div className="stack">
          {props.buckets.length === 0 ? <EmptyState text="No buckets loaded yet." /> : null}
          {props.buckets.map((bucket) => (
            <article key={bucket.id} className="project-item">
              <div>
                <strong>{bucket.name}</strong>
                <span>{bucket.id}</span>
              </div>
              <em>{bucket.visibility}</em>
            </article>
          ))}
          {props.objects.map((object) => (
            <article key={object.id} className="project-item">
              <div>
                <strong>{object.path}</strong>
                <span>{object.size} bytes</span>
              </div>
              <em>{object.contentType || "file"}</em>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function AiPanel(props: {
  appIdea: string;
  setAppIdea: (value: string) => void;
  schemaPrompt: string;
  handleGeneratePrompt: (event: FormEvent<HTMLFormElement>) => void;
  disabled: boolean;
}) {
  return (
    <div className="panel">
      <div className="panel-heading">
        <div>
          <p>AI builder</p>
          <h2>Schema Prompt</h2>
        </div>
        <Braces size={20} />
      </div>
      <form onSubmit={props.handleGeneratePrompt} className="ai-form">
        <textarea
          value={props.appIdea}
          onChange={(event) => props.setAppIdea(event.target.value)}
          placeholder="Describe the app you want to build"
        />
        <button type="submit" disabled={props.disabled}>Generate</button>
      </form>
      <pre className="prompt-output">{props.schemaPrompt || "Generated schema prompt will appear here."}</pre>
    </div>
  );
}

function EmptyState(props: { text: string }) {
  return <p className="empty-state">{props.text}</p>;
}
