const identifierPattern = /^[a-z][a-z0-9_]{0,62}$/;
const allowedColumnTypes = new Set(["text", "integer", "boolean", "jsonb", "timestamptz"]);

export function assertAppTableName(tableName: string): string {
  if (!identifierPattern.test(tableName) || !tableName.startsWith("app_")) {
    throw new Error("Table name must start with app_ and contain only lowercase letters, numbers, and underscores.");
  }

  return tableName;
}

export function assertColumnName(columnName: string): string {
  if (!identifierPattern.test(columnName)) {
    throw new Error("Column name contains invalid characters.");
  }

  return columnName;
}

export function quoteIdentifier(identifier: string): string {
  return `"${identifier.replaceAll('"', '""')}"`;
}

export function assertColumnType(type: string): string {
  if (!allowedColumnTypes.has(type)) {
    throw new Error("Column type is not allowed.");
  }

  return type;
}

export function assertRowId(rowId: string): string {
  if (!rowId.trim()) {
    throw new Error("Row id is required.");
  }

  return rowId;
}
