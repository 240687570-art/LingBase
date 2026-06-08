import { useState, useCallback, useEffect, useRef } from "react";
import type { AuthSession, AuthUser, PlatformAccount, PlatformSession } from "@lingbase/shared";
import { useLingBase } from "./context.js";

export interface UseAuthResult {
  // 平台账户认证
  platformAccount: PlatformAccount | null;
  platformSession: PlatformSession | null;
  isPlatformAuthenticated: boolean;

  // 项目用户认证
  authUser: AuthUser | null;
  authSession: AuthSession | null;
  isAuthenticated: boolean;

  // 加载状态
  isLoading: boolean;
  error: Error | null;

  // 操作方法
  signUpPlatform: (input: { email: string; password: string; name?: string }) => Promise<void>;
  signInPlatform: (input: { email: string; password: string }) => Promise<void>;
  signOutPlatform: () => Promise<void>;

  signUp: (input: { email: string; password: string }) => Promise<void>;
  signIn: (input: { email: string; password: string }) => Promise<void>;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<void>;

  requestPasswordReset: (email: string) => Promise<void>;
  confirmPasswordReset: (resetToken: string, password: string) => Promise<void>;

  requestEmailVerification: (email: string) => Promise<void>;
  confirmEmailVerification: (verificationToken: string) => Promise<void>;

  clearError: () => void;
}

/**
 * 认证 Hook
 * 提供平台账户和项目用户的双重认证管理
 */
export function useAuth(projectId?: string): UseAuthResult {
  const { client, projectId: contextProjectId, setProjectId } = useLingBase();

  const activeProjectId = projectId || contextProjectId;

  const [platformAccount, setPlatformAccount] = useState<PlatformAccount | null>(null);
  const [platformSession, setPlatformSession] = useState<PlatformSession | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const refreshTokenRef = useRef<string | null>(null);

  // 加载平台账户信息
  const loadPlatformAccount = useCallback(async () => {
    // 这里我们假设平台认证信息会通过其他方式管理
    // 暂时设置为 null，实际使用时需要扩展
    setPlatformAccount(null);
    setPlatformSession(null);
  }, []);

  // 加载项目用户信息
  const loadAuthUser = useCallback(async () => {
    if (!activeProjectId || !authSession?.accessToken) {
      setAuthUser(null);
      return;
    }

    try {
      const user = await client.getAuthUser(activeProjectId, authSession.accessToken);
      setAuthUser(user);
    } catch (err) {
      setAuthUser(null);
    }
  }, [client, activeProjectId, authSession]);

  // 初始化加载
  useEffect(() => {
    setIsLoading(true);
    Promise.all([loadPlatformAccount(), loadAuthUser()])
      .finally(() => setIsLoading(false));
  }, [loadPlatformAccount, loadAuthUser]);

  // 自动刷新 Token
  useEffect(() => {
    if (!authSession?.refreshToken || !activeProjectId) return;

    refreshTokenRef.current = authSession.refreshToken;

    const interval = setInterval(async () => {
      if (!refreshTokenRef.current) return;

      try {
        const newSession = await client.refreshSession(activeProjectId, {
          refreshToken: refreshTokenRef.current
        });
        setAuthSession(newSession);
        refreshTokenRef.current = newSession.refreshToken;
      } catch (err) {
        // Token 过期，清除会话
        setAuthSession(null);
        setAuthUser(null);
        clearInterval(interval);
      }
    }, 30 * 60 * 1000); // 每30分钟刷新一次

    return () => clearInterval(interval);
  }, [client, activeProjectId, authSession]);

  // 平台账户注册
  const signUpPlatform = useCallback(async (input: { email: string; password: string; name?: string }) => {
    try {
      setIsLoading(true);
      setError(null);
      const account = await client.signUpPlatformAccount(input);
      setPlatformAccount(account);
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [client]);

  // 平台账户登录
  const signInPlatform = useCallback(async (input: { email: string; password: string }) => {
    try {
      setIsLoading(true);
      setError(null);
      const session = await client.signInPlatformAccount(input);
      setPlatformSession(session);
      setPlatformAccount(session.account);
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [client]);

  // 平台账户登出
  const signOutPlatform = useCallback(async () => {
    setPlatformAccount(null);
    setPlatformSession(null);
  }, []);

  // 项目用户注册
  const signUp = useCallback(async (input: { email: string; password: string }) => {
    if (!activeProjectId) {
      throw new Error("Project ID is required");
    }

    try {
      setIsLoading(true);
      setError(null);
      const session = await client.signUp(activeProjectId, input);
      setAuthSession(session);
      await loadAuthUser();
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [client, activeProjectId, loadAuthUser]);

  // 项目用户登录
  const signIn = useCallback(async (input: { email: string; password: string }) => {
    if (!activeProjectId) {
      throw new Error("Project ID is required");
    }

    try {
      setIsLoading(true);
      setError(null);
      const session = await client.signIn(activeProjectId, input);
      setAuthSession(session);
      refreshTokenRef.current = session.refreshToken;
      await loadAuthUser();
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [client, activeProjectId, loadAuthUser]);

  // 项目用户登出
  const signOut = useCallback(async () => {
    if (activeProjectId && authSession?.refreshToken) {
      try {
        await client.signOut(activeProjectId, { refreshToken: authSession.refreshToken });
      } catch (err) {
        console.error("Sign out failed:", err);
      }
    }
    setAuthSession(null);
    setAuthUser(null);
    refreshTokenRef.current = null;
  }, [client, activeProjectId, authSession]);

  // 刷新会话
  const refreshSession = useCallback(async () => {
    if (!activeProjectId || !authSession?.refreshToken) {
      throw new Error("No active session to refresh");
    }

    try {
      const newSession = await client.refreshSession(activeProjectId, {
        refreshToken: authSession.refreshToken
      });
      setAuthSession(newSession);
      refreshTokenRef.current = newSession.refreshToken;
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
      throw err;
    }
  }, [client, activeProjectId, authSession]);

  // 请求密码重置
  const requestPasswordReset = useCallback(async (email: string) => {
    if (!activeProjectId) {
      throw new Error("Project ID is required");
    }

    try {
      setIsLoading(true);
      setError(null);
      await client.requestPasswordReset(activeProjectId, { email });
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [client, activeProjectId]);

  // 确认密码重置
  const confirmPasswordReset = useCallback(async (resetToken: string, password: string) => {
    if (!activeProjectId) {
      throw new Error("Project ID is required");
    }

    try {
      setIsLoading(true);
      setError(null);
      await client.confirmPasswordReset(activeProjectId, { resetToken, password });
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [client, activeProjectId]);

  // 请求邮箱验证
  const requestEmailVerification = useCallback(async (email: string) => {
    if (!activeProjectId) {
      throw new Error("Project ID is required");
    }

    try {
      setIsLoading(true);
      setError(null);
      await client.requestEmailVerification(activeProjectId, { email });
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [client, activeProjectId]);

  // 确认邮箱验证
  const confirmEmailVerification = useCallback(async (verificationToken: string) => {
    if (!activeProjectId) {
      throw new Error("Project ID is required");
    }

    try {
      setIsLoading(true);
      setError(null);
      await client.confirmEmailVerification(activeProjectId, { verificationToken });
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [client, activeProjectId]);

  // 清除错误
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    // 平台账户
    platformAccount,
    platformSession,
    isPlatformAuthenticated: !!platformAccount,

    // 项目用户
    authUser,
    authSession,
    isAuthenticated: !!authUser,

    // 状态
    isLoading,
    error,

    // 操作方法
    signUpPlatform,
    signInPlatform,
    signOutPlatform,
    signUp,
    signIn,
    signOut,
    refreshSession,
    requestPasswordReset,
    confirmPasswordReset,
    requestEmailVerification,
    confirmEmailVerification,
    clearError
  };
}
