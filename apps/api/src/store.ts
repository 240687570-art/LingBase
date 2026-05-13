import type {
  CreateApiKeyInput,
  CreateProjectInput,
  LingBaseProject,
  ProjectApiKey
} from "@lingbase/shared";

const projects = new Map<string, LingBaseProject>();
const apiKeys = new Map<string, ProjectApiKey[]>();

function createId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replaceAll("-", "").slice(0, 16)}`;
}

export function listProjects(): LingBaseProject[] {
  return [...projects.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function createProject(input: CreateProjectInput): LingBaseProject {
  const project: LingBaseProject = {
    id: createId("proj"),
    name: input.name.trim(),
    region: input.region ?? "local",
    status: "active",
    createdAt: new Date().toISOString()
  };

  projects.set(project.id, project);
  apiKeys.set(project.id, []);
  return project;
}

export function getProject(projectId: string): LingBaseProject | undefined {
  return projects.get(projectId);
}

export function listApiKeys(projectId: string): ProjectApiKey[] {
  return apiKeys.get(projectId) ?? [];
}

export function createApiKey(projectId: string, input: CreateApiKeyInput): ProjectApiKey {
  const key: ProjectApiKey = {
    id: createId("key"),
    projectId,
    name: input.name.trim(),
    prefix: `lb_${crypto.randomUUID().replaceAll("-", "").slice(0, 10)}`,
    createdAt: new Date().toISOString()
  };

  const existing = apiKeys.get(projectId) ?? [];
  apiKeys.set(projectId, [key, ...existing]);
  return key;
}

