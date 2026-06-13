import { useState, useCallback } from "react";
import type { Panel } from "../types";
import { firstRunGuideStorageKey } from "../constants";

export interface UseUiSettingsReturn {
  activePanel: Panel;
  firstRunGuideDismissed: boolean;
  setActivePanel: (panel: Panel) => void;
  dismissFirstRunGuide: () => void;
}

export function useUiSettings(): UseUiSettingsReturn {
  const [activePanel, setActivePanelState] = useState<Panel>("overview");
  const [firstRunGuideDismissed, setFirstRunGuideDismissedState] = useState(() => {
    return localStorage.getItem(firstRunGuideStorageKey) === "true";
  });

  const setActivePanel = useCallback((panel: Panel) => {
    setActivePanelState(panel);
  }, []);

  const dismissFirstRunGuide = useCallback(() => {
    localStorage.setItem(firstRunGuideStorageKey, "true");
    setFirstRunGuideDismissedState(true);
  }, []);

  return {
    activePanel,
    firstRunGuideDismissed,
    setActivePanel,
    dismissFirstRunGuide
  };
}
