import { useState, useEffect } from "react";
import type { RuntimeStatusResponse, AutomationStatusResponse } from "@lingbase/shared";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = ReturnType<typeof import("@lingbase/sdk-js").createClient>;

export interface UseRuntimeReturn {
  status: string;
  runtimeStatus: RuntimeStatusResponse | null;
  automationStatus: AutomationStatusResponse | null;
}

export function useRuntime(publicClient: Client): UseRuntimeReturn {
  const [status, setStatus] = useState("正在连接 Basevora 服务...");
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatusResponse | null>(null);
  const [automationStatus, setAutomationStatus] = useState<AutomationStatusResponse | null>(null);

  useEffect(() => {
    publicClient
      .health()
      .then(async () => {
        setStatus("Basevora 服务已连接");
        setRuntimeStatus(await publicClient.runtimeStatus());
      })
      .catch(() => {
        setStatus("Basevora 服务暂时不可达，请刷新页面或联系负责人。");
      });
  }, [publicClient]);

  return {
    status,
    runtimeStatus,
    automationStatus
  };
}
