import { useState, useCallback } from "react";
import type { NoticeTone } from "../types";



export interface UseNoticesReturn {
  notice: string;
  noticeTone: NoticeTone;
  busy: string;
  showNotice: (message: string, tone?: NoticeTone) => void;
  dismissNotice: () => void;
  runAction: (options: {
    busyMessage: string;
    successMessage: string;
    errorMessage: string;
    action: () => Promise<void>;
  }) => Promise<boolean>;
  setBusy: (message: string) => void;
  setNotice: (message: string) => void;
  setNoticeTone: (tone: NoticeTone) => void;
  clearBusy: () => void;
}

export function useNotices(): UseNoticesReturn {
  const [notice, setNoticeInner] = useState("");
  const [noticeTone, setNoticeToneInner] = useState<NoticeTone>("info");
  const [busy, setBusyInner] = useState("");

  const setNotice = useCallback((message: string) => {
    setNoticeInner(message);
  }, []);

  const setNoticeTone = useCallback((tone: NoticeTone) => {
    setNoticeToneInner(tone);
  }, []);

  const showNotice = useCallback((message: string, tone: NoticeTone = "info") => {
    setNoticeInner(message);
    setNoticeToneInner(tone);
  }, []);

  const dismissNotice = useCallback(() => {
    setNoticeInner("");
  }, []);

  const setBusy = useCallback((message: string) => {
    setBusyInner(message);
  }, []);

  const clearBusy = useCallback(() => {
    setBusyInner("");
  }, []);

  const runAction = useCallback(async (options: {
    busyMessage: string;
    successMessage: string;
    errorMessage: string;
    action: () => Promise<void>;
  }): Promise<boolean> => {
    setBusyInner(options.busyMessage);
    try {
      await options.action();
      setNoticeInner(options.successMessage);
      setNoticeToneInner("success");
      setBusyInner("");
      return true;
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      setNoticeInner(`${options.errorMessage} ${errorMessage}`);
      setNoticeToneInner("error");
      setBusyInner("");
      return false;
    }
  }, []);

  return {
    notice,
    noticeTone,
    busy,
    setNotice,
    setNoticeTone,
    showNotice,
    dismissNotice,
    runAction,
    setBusy,
    clearBusy
  };
}
