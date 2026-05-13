export interface SchemaPromptInput {
  appIdea: string;
  target?: "web" | "mini-program" | "saas" | "internal-tool";
}

export function buildSchemaPrompt(input: SchemaPromptInput): string {
  const target = input.target ?? "web";

  return [
    "You are LingBase Schema Copilot.",
    `Target application type: ${target}.`,
    "Design a compact Postgres schema for the following product idea.",
    "Return tables, columns, indexes, relationships, and row-level permission notes.",
    "",
    `Product idea: ${input.appIdea}`
  ].join("\n");
}

