import { useCallback } from "react";
import { useLingBase } from "./context.js";

export interface UseDatabaseResult {
  // 表操作
  listTables: () => Promise<any[]>;
  createTable: (input: { tableName: string; columns: any[] }) => Promise<any>;

  // 数据查询
  from: (tableName: string) => {
    select: (options?: { where?: Record<string, any>; orderBy?: string; limit?: number; offset?: number }) => Promise<any[]>;
    insert: <T extends Record<string, unknown>>(values: T) => Promise<unknown>;
    update: <T extends Record<string, unknown>>(rowId: string, values: T) => Promise<unknown>;
    delete: (rowId: string) => Promise<void>;
  };

  // 状态
  isLoading: boolean;
  error: Error | null;
  clearError: () => void;
}

/**
 * 数据库 Hook
 * 提供数据库表的 CRUD 操作
 */
export function useDatabase(projectId?: string): UseDatabaseResult {
  const { client, projectId: contextProjectId } = useLingBase();

  const activeProjectId = projectId || contextProjectId;

  if (!activeProjectId) {
    throw new Error("Project ID is required. Either pass it to useDatabase() or set it in LingBaseProvider.");
  }

  const { from: createQueryBuilder } = client;

  const listTables = useCallback(async () => {
    return client.listTables(activeProjectId);
  }, [client, activeProjectId]);

  const createTable = useCallback(async (input: { tableName: string; columns: any[] }) => {
    return client.createTable(activeProjectId, input);
  }, [client, activeProjectId]);

  const from = useCallback((tableName: string) => {
    const queryBuilder = createQueryBuilder(activeProjectId, tableName);

    return {
      select: async (options?: any) => queryBuilder.select(options),
      insert: async (values: any) => queryBuilder.insert(values),
      update: async (rowId: string, values: any) => queryBuilder.update(rowId, values),
      delete: async (rowId: string) => queryBuilder.delete(rowId)
    };
  }, [createQueryBuilder, activeProjectId]);

  return {
    listTables,
    createTable,
    from,
    isLoading: false,
    error: null,
    clearError: () => { }
  };
}
