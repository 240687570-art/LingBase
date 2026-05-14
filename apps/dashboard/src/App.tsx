import { createClient } from "@lingbase/sdk-js";
import type { CreatedProjectApiKey, LingBaseProject } from "@lingbase/shared";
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
  Shield,
  TerminalSquare,
  UploadCloud
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

const apiUrl = import.meta.env.VITE_LINGBASE_API_URL ?? "http://localhost:4300";

const navItems = [
  { label: "Quickstart", icon: ListChecks },
  { label: "Projects", icon: Layers },
  { label: "Database", icon: Database },
  { label: "Auth", icon: Shield },
  { label: "Storage", icon: UploadCloud },
  { label: "AI Builder", icon: Bot },
  { label: "Logs", icon: Activity }
];

const quickstartItems = [
  { label: "Create project", detail: "Provision project metadata in Postgres." },
  { label: "Copy API key", detail: "Raw key is shown once, then only prefix remains." },
  { label: "Generate schema", detail: "Use AI prompt output to design the first tables." },
  { label: "Enable Auth", detail: "Email/password signup, signin, refresh, and signout exist." },
  { label: "Prepare Storage", detail: "Bucket and object metadata APIs are ready for MinIO." },
  { label: "Inspect logs", detail: "Runtime logs are planned for the next V0 slice." }
];

export function App() {
  const client = useMemo(() => createClient({ baseUrl: apiUrl }), []);
  const [projects, setProjects] = useState<LingBaseProject[]>([]);
  const [projectName, setProjectName] = useState("Demo SaaS");
  const [appIdea, setAppIdea] = useState("A membership SaaS with users, plans, orders, and payments");
  const [schemaPrompt, setSchemaPrompt] = useState("");
  const [newApiKey, setNewApiKey] = useState<CreatedProjectApiKey | null>(null);
  const [status, setStatus] = useState("Connecting to LingBase API...");
  const [projectError, setProjectError] = useState("");

  async function refreshProjects() {
    try {
      const nextProjects = await client.listProjects();
      setProjects(nextProjects);
      setProjectError("");
    } catch {
      setProjectError("Database is unavailable. Start Postgres before using project data.");
    }
  }

  useEffect(() => {
    client
      .health()
      .then(async (health) => {
        setStatus(`${health.service} ${health.version} is online`);
        await refreshProjects();
      })
      .catch(() => {
        setStatus("API is not running. Start it with npm run dev:api.");
      });
  }, [client]);

  async function handleCreateProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projectName.trim()) {
      return;
    }

    try {
      const project = await client.createProject({
        name: projectName,
        region: "local"
      });
      const key = await client.createApiKey(project.id, { name: "Default server key" });
      setNewApiKey(key);
      setProjectName("");
      await refreshProjects();
    } catch {
      setProjectError("Project creation needs a running Postgres database.");
    }
  }

  async function handleGeneratePrompt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const response = await fetch(`${apiUrl}/v0/ai/schema-prompt`, {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        appIdea,
        target: "saas"
      })
    });

    const body = (await response.json()) as { data: { prompt: string } };
    setSchemaPrompt(body.data.prompt);
  }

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
            <button type="button" key={item.label} className={item.label === "Quickstart" ? "active" : ""}>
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
            <h1>Project Workspace</h1>
          </div>
          <button type="button" className="icon-button" title="API keys">
            <KeyRound size={18} />
          </button>
        </header>

        <section className="quickstart">
          <div className="quickstart-copy">
            <p>Quickstart</p>
            <h2>10-minute backend loop</h2>
          </div>
          <div className="checklist">
            {quickstartItems.map((item, index) => (
              <article key={item.label} className="check-item">
                <CheckCircle2 size={18} />
                <div>
                  <strong>{index + 1}. {item.label}</strong>
                  <span>{item.detail}</span>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="grid">
          <div className="panel">
            <div className="panel-heading">
              <div>
                <p>V0 loop</p>
                <h2>Create Project</h2>
              </div>
              <FolderPlus size={20} />
            </div>

            <form onSubmit={handleCreateProject} className="form-row">
              <input
                value={projectName}
                onChange={(event) => setProjectName(event.target.value)}
                placeholder="Project name"
              />
              <button type="submit">Create</button>
            </form>

            {projectError ? <p className="error-text">{projectError}</p> : null}

            <div className="project-list">
              {newApiKey ? (
                <article className="secret-box">
                  <div>
                    <strong>New API key</strong>
                    <span>Copy now. The raw key is shown only once.</span>
                  </div>
                  <code>{newApiKey.rawKey}</code>
                </article>
              ) : null}

              {projects.length === 0 ? (
                <p className="empty">No projects yet.</p>
              ) : (
                projects.map((project) => (
                  <article key={project.id} className="project-item">
                    <div>
                      <strong>{project.name}</strong>
                      <span>{project.id}</span>
                    </div>
                    <em>{project.region}</em>
                  </article>
                ))
              )}
            </div>
          </div>

          <div className="panel">
            <div className="panel-heading">
              <div>
                <p>AI builder</p>
                <h2>Schema Prompt</h2>
              </div>
              <Braces size={20} />
            </div>

            <form onSubmit={handleGeneratePrompt} className="ai-form">
              <textarea
                value={appIdea}
                onChange={(event) => setAppIdea(event.target.value)}
                placeholder="Describe the app you want to build"
              />
              <button type="submit">Generate</button>
            </form>

            <pre className="prompt-output">{schemaPrompt || "Generated schema prompt will appear here."}</pre>
          </div>
        </section>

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
