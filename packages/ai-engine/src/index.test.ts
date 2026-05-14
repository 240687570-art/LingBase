import assert from "node:assert/strict";
import test from "node:test";
import { buildSchemaPrompt } from "./index.js";

test("builds schema prompts with target and idea", () => {
  const prompt = buildSchemaPrompt({
    appIdea: "A booking app",
    target: "saas"
  });

  assert.match(prompt, /LingBase Schema Copilot/);
  assert.match(prompt, /Target application type: saas/);
  assert.match(prompt, /A booking app/);
});

