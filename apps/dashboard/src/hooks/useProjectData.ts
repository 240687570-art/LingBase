import { useState, useCallback } from "react";
import type { LingBaseProject, ProjectApiKey, CreatedProjectApiKey } from "@lingbase/shared";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = ReturnType<typeof import("@lingbase/sdk-js").createClient>;
import type { NoticeTone } from "../constants/navigation";

export interface UseProjectDataReturn {
  projects: LingBaseProject[];
  selectedProjectId: string;
  projectName: string;
  apiKeyInput: string;
  apiKeys: ProjectApiKey[];
  newApiKey: CreatedProjectApiKey | null;
  keyStatus: string;
  hasRuntimeKey: boolean;
  setSelectedProjectId: (id: string) => void;
  setProjectName: (name: string) => void;
  setApiKeyInput: (key: string) => void;
  setNewApiKey: (key: CreatedProjectApiKey | null) => void;
  setKeyStatus: (status: string) => void;
  refreshProjects: () => Promise<void>;
  refreshProjectData: (projectId?: string) => Promise<LingBaseProject | undefined>;
  handleCreateProject: (event: React.FormEvent<HTMLFormElement>) => Promise<void>;
  handleCreateKey: (event: React.FormEvent<HTMLFormElement>) => Promise<void>;
  handleVerifyKey: () => Promise<void>;
}

export function useProjectData(
  publicClient: Client,
  authedClient: Client,
  runAction: (opts: {
    busyMessage: string;
    successMessage: string;
    errorMessage: string;
    action: () => Promise<void>;
  }) => Promise<boolean>,
  showNotice: (message: string, tone?: NoticeTone) => void
): UseProjectDataReturn {
  const [projects, setProjects] = useState<LingBaseProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [projectName, setProjectName] = useState("小程序会员系统");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [apiKeys, setApiKeys] = useState<ProjectApiKey[]>([]);
  const [newApiKey, setNewApiKey] = useState<CreatedProjectApiKey | null>(null);
  const [keyStatus, setKeyStatus] = useState("还没有验证 API 密钥。");

  const hasRuntimeKey = Boolean(apiKeyInput || newApiKey?.rawKey);

  const refreshProjects = useCallback(async () => {
    try {
      const nextProjects = await publicClient.listProjects();
      setProjects(nextProjects);
    } catch {
      setProjects([]);
    }
  }, [publicClient]);

  const refreshProjectData = useCallback(async (projectId?: string) => {
    const targetId = projectId || selectedProjectId;
    if (!targetId) return undefined;
    try {
      const nextKeys = await publicClient.listApiKeys(targetId);
      setApiKeys(nextKeys);
      return projects.find((p) => p.id === targetId);
    } catch {
      setApiKeys([]);
      return undefined;
    }
  }, [publicClient, selectedProjectId, projects]);

  const handleCreateProject = useCallback(async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await runAction({
      busyMessage: "正在创建项目...",
      successMessage: "项目已创建，默认 API 密钥可以复制。",
      errorMessage: "创建项目失败。",
      action: async () => {
        const project = await publicClient.createProject({ name: projectName, region: "local" });
        const key = await publicClient.createApiKey(project.id, { name: "Default server key" });
        setNewApiKey(key);
        setApiKeyInput(key.rawKey);
        setSelectedProjectId(project.id);
        setProjectName("");
        const nextProjects = await publicClient.listProjects();
        setProjects(nextProjects);
        setApiKeys(await publicClient.listApiKeys(project.id));
      }
    });
  }, [publicClient, projectName, runAction]);

  const handleCreateKey = useCallback(async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedProjectId) {
      showNotice("请先创建或选择一个项目。", "info");
      return;
    }
    await runAction({
      busyMessage: "正在创建 API 密钥...",
      successMessage: "API 密钥已创建，请立即复制原始密钥。",
      errorMessage: "API 密钥创建失败。",
      action: async () => {
        const key = await publicClient.createApiKey(selectedProjectId, { name: "Dashboard key" });
        setNewApiKey(key);
        setApiKeyInput(key.rawKey);
        setApiKeys(await publicClient.listApiKeys(selectedProjectId));
      }
    });
  }, [publicClient, selectedProjectId, runAction, showNotice]);

  const handleVerifyKey = useCallback(async () => {
    if (!selectedProjectId) {
      showNotice("请先创建或选择一个项目。", "info");
      return;
    }
    if (!hasRuntimeKey) {
      showNotice("请先粘贴或创建一个原始 API 密钥。", "info");
      return;
    }
    setKeyStatus("正在验证 API 密钥...");
    const verified = await runAction({
      busyMessage: "正在验证 API 密钥...",
      successMessage: "API 密钥已通过当前项目验证。",
      errorMessage: "API 密钥验证失败。",
      action: async () => {
        await authedClient.verifyProjectApiKey(selectedProjectId);
        setKeyStatus("API 密钥已通过当前项目验证。");
      }
    });
    if (!verified) {
      setKeyStatus("API 密钥验证失败。");
    }
  }, [selectedProjectId, hasRuntimeKey, authedClient, runAction, showNotice]);

  return {
    projects,
    selectedProjectId,
    projectName,
    apiKeyInput,
    apiKeys,
    newApiKey,
    keyStatus,
    hasRuntimeKey,
    setSelectedProjectId,
    setProjectName,
    setApiKeyInput,
    setNewApiKey,
    setKeyStatus,
    refreshProjects,
    refreshProjectData,
    handleCreateProject,
    handleCreateKey,
    handleVerifyKey
  };
}
