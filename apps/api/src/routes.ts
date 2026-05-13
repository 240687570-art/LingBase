import { buildSchemaPrompt } from "@lingbase/ai-engine";
import type { FastifyInstance } from "fastify";
import {
  createApiKey,
  createProject,
  getProject,
  listApiKeys,
  listProjects
} from "./store.js";

export async function registerRoutes(app: FastifyInstance): Promise<void> {
  app.get("/health", async () => ({
    ok: true,
    service: "lingbase-api",
    version: "0.1.0"
  }));

  app.get("/v0/projects", async () => ({
    data: listProjects()
  }));

  app.post<{
    Body: { name?: string; region?: "local" | "cn-north" | "cn-east" };
  }>("/v0/projects", async (request, reply) => {
    const name = request.body.name?.trim();

    if (!name) {
      return reply.code(400).send({ error: "Project name is required." });
    }

    const project = createProject({ name, region: request.body.region });
    return reply.code(201).send({ data: project });
  });

  app.get<{
    Params: { projectId: string };
  }>("/v0/projects/:projectId/api-keys", async (request, reply) => {
    if (!getProject(request.params.projectId)) {
      return reply.code(404).send({ error: "Project not found." });
    }

    return { data: listApiKeys(request.params.projectId) };
  });

  app.post<{
    Params: { projectId: string };
    Body: { name?: string };
  }>("/v0/projects/:projectId/api-keys", async (request, reply) => {
    if (!getProject(request.params.projectId)) {
      return reply.code(404).send({ error: "Project not found." });
    }

    const name = request.body.name?.trim();
    if (!name) {
      return reply.code(400).send({ error: "API key name is required." });
    }

    const key = createApiKey(request.params.projectId, { name });
    return reply.code(201).send({ data: key });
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

