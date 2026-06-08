import type { ReactNode } from "react";
import { useState, useMemo } from "react";
import type { LingBaseClient } from "@lingbase/sdk-js";
import { LingBaseContext } from "./context.js";

// 简化版本，直接接收 client 实例
export interface LingBaseProviderProps {
  children: ReactNode;
  client: LingBaseClient;
  projectId?: string;
}

/**
 * LingBase Provider 组件
 * 为整个应用提供 LingBase 客户端和上下文
 */
export function LingBaseProvider({
  children,
  client,
  projectId: initialProjectId
}: LingBaseProviderProps) {
  const [projectId, setProjectId] = useState<string | null>(initialProjectId || null);

  const value = useMemo(() => ({
    client,
    projectId,
    setProjectId
  }), [client, projectId]);

  return (
    <LingBaseContext.Provider value={value}>
      {children}
    </LingBaseContext.Provider>
  );
}
