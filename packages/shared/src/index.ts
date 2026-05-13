export type ProjectStatus = "active" | "paused";

export interface LingBaseProject {
  id: string;
  name: string;
  region: "local" | "cn-north" | "cn-east";
  status: ProjectStatus;
  createdAt: string;
}

export interface ProjectApiKey {
  id: string;
  projectId: string;
  name: string;
  prefix: string;
  createdAt: string;
}

export interface CreatedProjectApiKey extends ProjectApiKey {
  rawKey: string;
}

export interface CreateProjectInput {
  name: string;
  region?: LingBaseProject["region"];
}

export interface CreateApiKeyInput {
  name: string;
}

export interface HealthResponse {
  ok: boolean;
  service: string;
  version: string;
}
