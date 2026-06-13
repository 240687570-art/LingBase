import { useState, useCallback, useMemo } from "react";
import type { PlatformSession } from "@lingbase/shared";
import { platformSessionStorageKey } from "../constants";

export interface UsePlatformSessionReturn {
  platformSession: PlatformSession | null;
  isInternalOperator: boolean;
  setPlatformSession: (session: PlatformSession | null) => void;
  clearPlatformSession: () => void;
}

export function usePlatformSession(): UsePlatformSessionReturn {
  const [platformSession, setPlatformSessionState] = useState<PlatformSession | null>(() => {
    const stored = localStorage.getItem(platformSessionStorageKey);
    if (!stored) return null;
    try {
      return JSON.parse(stored) as PlatformSession;
    } catch {
      localStorage.removeItem(platformSessionStorageKey);
      return null;
    }
  });

  const setPlatformSession = useCallback((session: PlatformSession | null) => {
    if (session) {
      localStorage.setItem(platformSessionStorageKey, JSON.stringify(session));
    } else {
      localStorage.removeItem(platformSessionStorageKey);
    }
    setPlatformSessionState(session);
  }, []);

  const clearPlatformSession = useCallback(() => {
    localStorage.removeItem(platformSessionStorageKey);
    setPlatformSessionState(null);
  }, []);

  const isInternalOperator = useMemo(() => {
    return platformSession?.account?.role === "admin";
  }, [platformSession]);

  return {
    platformSession,
    isInternalOperator,
    setPlatformSession,
    clearPlatformSession
  };
}
