import assert from "node:assert/strict";
import test from "node:test";
import { assertAppTableName, assertColumnName, assertRowId, quoteIdentifier } from "./database-guards.js";

test("allows app table names", () => {
  assert.equal(assertAppTableName("app_todos"), "app_todos");
});

test("rejects unsafe table names", () => {
  assert.throws(() => assertAppTableName("lingbase_control.projects"));
  assert.throws(() => assertAppTableName("todos"));
});

test("allows safe column names", () => {
  assert.equal(assertColumnName("created_at"), "created_at");
});

test("quotes identifiers", () => {
  assert.equal(quoteIdentifier("app_todos"), "\"app_todos\"");
});

test("rejects empty row ids", () => {
  assert.throws(() => assertRowId(""));
});

