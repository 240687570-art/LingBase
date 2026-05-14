import { createClient } from "@lingbase/sdk-js";
import type {
  AuthSession,
  AuthUser,
  AppTable,
  CreatedProjectApiKey,
  LingBaseProject,
  ProjectApiKey,
  StorageBucket,
  StorageObject
} from "@lingbase/shared";
import {
  Bot,
  Braces,
  CheckCircle2,
  Database,
  FolderPlus,
  KeyRound,
  Layers,
  ListChecks,
  Shield,
  TerminalSquare,
  UploadCloud
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

const apiUrl = import.meta.env.VITE_LINGBASE_API_URL ?? "http://localhost:4300";

type Panel = "quickstart" | "keys" | "database" | "auth" | "storage" | "ai";

const navItems: Array<{ label: string; value: Panel; icon: typeof ListChecks }> = [
  { label: "Quickstart", value: "quickstart", icon: ListChecks },
  { label: "API Keys", value: "keys", icon: KeyRound },
  { label: "Database", value: "database", icon: Database },
  { label: "Auth", value: "auth", icon: Shield },
  { label: "Storage", value: "storage", icon: UploadCloud },
  { label: "AI Builder", value: "ai", icon: Bot }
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
  const [authEmail, setAuthEmail] = useState("demo@lingbase.local");
  const [authPassword, setAuthPassword] = useState("lingbase123");
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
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
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");

  const selectedProject = projects.find((project) => project.id === selectedProjectId);
  const authedClient = useMemo(
    () => createClient({ baseUrl: apiUrl, apiKey: apiKeyInput || newApiKey?.rawKey }),
    [apiKeyInput, newApiKey]
  );

  async function refreshProjects() {
    try {
      const nextProjects = await publicClient.listProjects();
      setProjects(nextProjects);
      setSelectedProjectId((current) => current || nextProjects[0]?.id || "");
      setNotice("");
    } catch {
      setNotice("Database is unavailable. Start Postgres before using project data.");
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
      setNotice("Storage data needs a verified project API key.");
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
      setNotice("Database panel needs a verified API key and an app_todos table.");
    }
  }

  useEffect(() => {
    publicClient
      .health()
      .then(async (health) => {
        setStatus(`${health.service} ${health.version} is online`);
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
    setBusy("Creating project...");

    try {
      const project = await publicClient.createProject({ name: projectName, region: "local" });
      const key = await publicClient.createApiKey(project.id, { name: "Default server key" });
      setNewApiKey(key);
      setApiKeyInput(key.rawKey);
      setSelectedProjectId(project.id);
      setProjectName("");
      await refreshProjects();
      await refreshProjectData(project.id);
    } catch {
      setNotice("Project creation needs a running Postgres database.");
    } finally {
      setBusy("");
    }
  }

  async function handleCreateKey(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProjectId) return;

    setBusy("Creating API key...");
    const key = await publicClient.createApiKey(selectedProjectId, { name: "Dashboard key" });
    setNewApiKey(key);
    setApiKeyInput(key.rawKey);
    await refreshProjectData();
    setBusy("");
  }

  async function handleVerifyKey() {
    if (!selectedProjectId) return;

    try {
      await authedClient.verifyProjectApiKey(selectedProjectId);
      setKeyStatus("API key verified for selected project.");
    } catch {
      setKeyStatus("API key verification failed.");
    }
  }

  async function handleSignUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProjectId) return;

    const session = await publicClient.signUp(selectedProjectId, {
      email: authEmail,
      password: authPassword
    });
    setAuthSession(session);
    await refreshProjectData();
  }

  async function handleSignIn() {
    if (!selectedProjectId) return;

    const session = await publicClient.signIn(selectedProjectId, {
      email: authEmail,
      password: authPassword
    });
    setAuthSession(session);
  }

  async function handleRefreshSession() {
    if (!selectedProjectId || !authSession) return;
    setAuthSession(await publicClient.refreshSession(selectedProjectId, {
      refreshToken: authSession.refreshToken
    }));
  }

  async function handleCreateTodosTable() {
    if (!selectedProjectId) return;

    await authedClient.createTable(selectedProjectId, {
      tableName: "app_todos",
      columns: [
        { name: "title", type: "text", nullable: false },
        { name: "done", type: "boolean", nullable: false }
      ]
    });
    await refreshDatabaseData();
  }

  async function handleInsertTodo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProjectId) return;

    await authedClient.from(selectedProjectId, "app_todos").insert({
      title: todoTitle,
      done: false
    });
    await refreshDatabaseData();
  }

  async function handleCreateBucket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProjectId) return;

    await authedClient.createBucket(selectedProjectId, { name: bucketName, visibility: "private" });
    await refreshStorageData();
  }

  async function handleCreateUploadUrl() {
    if (!selectedProjectId) return;

    const signed = await authedClient.createUploadUrl(selectedProjectId, {
      bucketName,
      path: objectPath,
      contentType: "image/png"
    });
    setUploadUrl(signed.url);
  }

  async function handleConfirmUpload() {
    if (!selectedProjectId) return;

    try {
      await authedClient.confirmUpload(selectedProjectId, {
        bucketName,
        path: objectPath,
        contentType: "image/png"
      });
      await refreshStorageData();
    } catch {
      setNotice("Confirm upload requires the object to exist in MinIO.");
    }
  }

  async function handleDownloadUrl() {
    if (!selectedProjectId) return;

    const signed = await authedClient.createDownloadUrl(selectedProjectId, {
      bucketName,
      path: objectPath
    });
    setDownloadUrl(signed.url);
  }

  async function handleGeneratePrompt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSchemaPrompt(await publicClient.createSchemaPrompt({ appIdea, target: "saas" }));
  }

  async function copyText(value: string) {
    await navigator.clipboard.writeText(value);
    setNotice("Copied to clipboard.");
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

        {notice ? <p className="error-text">{notice}</p> : null}
        {busy ? <p className="muted">{busy}</p> : null}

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
            />
            <ApiKeyPanel
              apiKeyInput={apiKeyInput}
              setApiKeyInput={setApiKeyInput}
              apiKeys={apiKeys}
              keyStatus={keyStatus}
              handleCreateKey={handleCreateKey}
              handleVerifyKey={handleVerifyKey}
              copyText={copyText}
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
            refreshDatabaseData={refreshDatabaseData}
          />
        ) : null}

        {activePanel === "auth" ? (
          <AuthPanel
            email={authEmail}
            password={authPassword}
            setEmail={setAuthEmail}
            setPassword={setAuthPassword}
            users={authUsers}
            session={authSession}
            handleSignUp={handleSignUp}
            handleSignIn={handleSignIn}
            handleRefreshSession={handleRefreshSession}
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
          />
        ) : null}

        {activePanel === "ai" ? (
          <AiPanel
            appIdea={appIdea}
            setAppIdea={setAppIdea}
            schemaPrompt={schemaPrompt}
            handleGeneratePrompt={handleGeneratePrompt}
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

function ProjectPanel(props: {
  projectName: string;
  setProjectName: (value: string) => void;
  handleCreateProject: (event: FormEvent<HTMLFormElement>) => void;
  projects: LingBaseProject[];
  newApiKey: CreatedProjectApiKey | null;
  copyText: (value: string) => Promise<void>;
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
        <button type="submit">Create</button>
      </form>
      <div className="project-list">
        {props.newApiKey ? (
          <article className="secret-box">
            <div>
              <strong>New API key</strong>
              <span>Copy now. The raw key is shown only once.</span>
            </div>
            <code>{props.newApiKey.rawKey}</code>
            <button type="button" onClick={() => void props.copyText(props.newApiKey!.rawKey)}>Copy key</button>
          </article>
        ) : null}
        {props.projects.map((project) => (
          <article key={project.id} className="project-item">
            <div>
              <strong>{project.name}</strong>
              <span>{project.id}</span>
            </div>
            <button type="button" onClick={() => void props.copyText(project.id)}>Copy ID</button>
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
        <button type="submit">Create</button>
      </form>
      <div className="stack">
        <input
          value={props.apiKeyInput}
          onChange={(event) => props.setApiKeyInput(event.target.value)}
          placeholder="Paste raw API key"
        />
        <button type="button" onClick={() => void props.copyText(props.apiKeyInput)}>Copy raw key</button>
        <button type="button" onClick={props.handleVerifyKey}>Test key</button>
        <p className="muted">{props.keyStatus}</p>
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
  setEmail: (value: string) => void;
  setPassword: (value: string) => void;
  users: AuthUser[];
  session: AuthSession | null;
  handleSignUp: (event: FormEvent<HTMLFormElement>) => void;
  handleSignIn: () => void;
  handleRefreshSession: () => void;
}) {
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
            <button type="submit">Sign up</button>
            <button type="button" onClick={props.handleSignIn}>Sign in</button>
            <button type="button" onClick={props.handleRefreshSession}>Refresh</button>
          </div>
        </form>
        {props.session ? <code className="inline-code">{props.session.accessToken.slice(0, 48)}...</code> : null}
      </div>
      <div className="panel">
        <div className="panel-heading">
          <div>
            <p>Users</p>
            <h2>{props.users.length} user(s)</h2>
          </div>
        </div>
        <div className="stack">
          {props.users.map((user) => (
            <article key={user.id} className="project-item">
              <div>
                <strong>{user.email}</strong>
                <span>{user.id}</span>
              </div>
              <em>{user.status}</em>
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
}) {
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
          <button type="button" onClick={props.handleCreateTodosTable}>Create app_todos</button>
          <form onSubmit={props.handleInsertTodo} className="form-row">
            <input
              value={props.todoTitle}
              onChange={(event) => props.setTodoTitle(event.target.value)}
              placeholder="Todo title"
            />
            <button type="submit">Insert</button>
          </form>
          <button type="button" onClick={props.refreshDatabaseData}>Refresh rows</button>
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
}) {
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
            <button type="submit">Create bucket</button>
            <button type="button" onClick={props.handleCreateUploadUrl}>Upload URL</button>
            <button type="button" onClick={props.handleConfirmUpload}>Confirm</button>
            <button type="button" onClick={props.handleDownloadUrl}>Download URL</button>
          </div>
        </form>
        {props.uploadUrl ? (
          <div className="stack">
            <pre className="prompt-output">curl -X PUT "{props.uploadUrl}" --upload-file ./avatar.png</pre>
            <button type="button" onClick={() => void props.copyText(props.uploadUrl)}>Copy upload URL</button>
          </div>
        ) : null}
        {props.downloadUrl ? (
          <div className="stack">
            <pre className="prompt-output">{props.downloadUrl}</pre>
            <button type="button" onClick={() => void props.copyText(props.downloadUrl)}>Copy download URL</button>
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
        <button type="submit">Generate</button>
      </form>
      <pre className="prompt-output">{props.schemaPrompt || "Generated schema prompt will appear here."}</pre>
    </div>
  );
}
