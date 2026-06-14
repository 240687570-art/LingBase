import type { Pool } from "pg";
import type { AppTable, CreateAppTableInput } from "@lingbase/shared";
import { assertAppTableName, assertColumnName, assertColumnType, assertRowId, quoteIdentifier } from "../database-guards.js";
import { createId } from "./helpers.js";

export class DatabaseStore {
  constructor(private readonly pool: Pool) {}

  async listAppTables(): Promise<AppTable[]> {
    const result = await this.pool.query(
      `select table_name, column_name, data_type, is_nullable from information_schema.columns where table_schema = 'public' and table_name like 'app_%' order by table_name, ordinal_position`
    );
    const tableMap = new Map<string, { tableName: string; columns: { name: string; type: string; nullable: boolean }[] }>();
    for (const row of result.rows as { table_name: string; column_name: string; data_type: string; is_nullable: string }[]) {
      if (!tableMap.has(row.table_name)) tableMap.set(row.table_name, { tableName: row.table_name, columns: [] });
      tableMap.get(row.table_name)!.columns.push({ name: row.column_name, type: row.data_type, nullable: row.is_nullable === "YES" });
    }
    return [...tableMap.values()];
  }

  async createAppTable(input: CreateAppTableInput): Promise<AppTable> {
    assertAppTableName(input.tableName);
    const columns = input.columns.map((col) => {
      assertColumnName(col.name); assertColumnType(col.type);
      return `${quoteIdentifier(col.name)} ${col.type}${col.nullable === false ? " NOT NULL" : ""}`;
    }).join(", ");
    await this.pool.query(`create table if not exists ${quoteIdentifier(input.tableName)} (id text primary key default gen_random_uuid()::text, ${columns})`);
    return { tableName: input.tableName, columns: input.columns.map((col) => ({ name: col.name, type: col.type, nullable: col.nullable ?? true })) };
  }

  async listRows(input: { projectId: string; tableName: string; where?: Record<string, string | number | boolean>; orderBy?: string; limit?: number; offset?: number }): Promise<unknown[]> {
    assertAppTableName(input.tableName);
    const conditions: string[] = ["1=1"];
    const values: unknown[] = [];
    let paramIdx = 1;
    for (const [key, value] of Object.entries(input.where ?? {})) {
      assertColumnName(key);
      conditions.push(`${quoteIdentifier(key)} = $${paramIdx++}`);
      values.push(value);
    }
    let sql = `select * from ${quoteIdentifier(input.tableName)} where ${conditions.join(" and ")}`;
    if (input.orderBy) { assertColumnName(input.orderBy.replace(/ desc$/i, "")); sql += ` order by ${quoteIdentifier(input.orderBy)}`; }
    if (input.limit) sql += ` limit $${paramIdx++}`; values.push(input.limit);
    if (input.offset) sql += ` offset $${paramIdx++}`; values.push(input.offset);
    const result = await this.pool.query(sql, values.filter(v => v !== undefined));
    return result.rows;
  }

  async insertRow(tableName: string, values: Record<string, unknown>): Promise<unknown> {
    assertAppTableName(tableName);
    const columns = Object.keys(values).map(assertColumnName);
    const placeholders = columns.map((_, i) => `$${i + 1}`);
    const result = await this.pool.query(
      `insert into ${quoteIdentifier(tableName)} (${columns.map(quoteIdentifier).join(", ")}) values (${placeholders.join(", ")}) returning *`,
      Object.values(values)
    );
    return result.rows[0];
  }

  async updateRow(tableName: string, rowId: string, values: Record<string, unknown>): Promise<unknown> {
    assertAppTableName(tableName); assertRowId(rowId);
    const columns = Object.keys(values).map(assertColumnName);
    const setClauses = columns.map((col, i) => `${quoteIdentifier(col)} = $${i + 1}`);
    const result = await this.pool.query(
      `update ${quoteIdentifier(tableName)} set ${setClauses.join(", ")} where id = $${columns.length + 1} returning *`,
      [...Object.values(values), rowId]
    );
    return result.rows[0] ?? null;
  }

  async deleteRow(tableName: string, rowId: string): Promise<boolean> {
    assertAppTableName(tableName); assertRowId(rowId);
    const result = await this.pool.query(`delete from ${quoteIdentifier(tableName)} where id = $1`, [rowId]);
    return (result.rowCount ?? 0) > 0;
  }
}
