import { createContext, useContext } from "react";
import type { LingBaseClient } from "@lingbase/sdk-js";

export interface LingBaseContextValue {
  client: LingBaseClient;
  projectId: string | null;
  setProjectId: (projectId: string | null) => void;
}

export const LingBaseContext = createContext<LingBaseContextValue | undefined>(undefined);

/**
 * 获取 LingBase 上下文
 */
export function useLingBase(): LingBaseContextValue {
  const context = useContext(LingBaseContext);

  if (!context) {
    throw new Error("useLingBase must be used within a LingBaseProvider");
  }

  return context;
}
