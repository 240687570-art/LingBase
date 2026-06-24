import type { ApiConfig } from "./config.js";

export interface AiRelayUpstreamResponse {
  ok: boolean;
  status: number;
  contentType: string;
  body: string;
}

export function isAiRelayConfigured(config: ApiConfig): boolean {
  return Boolean(config.aiRelayProvider !== "none" && config.aiRelayBaseUrl && config.aiRelayApiKey);
}

function authHeader(config: ApiConfig): Record<string, string> {
  if (config.aiRelayProvider === "qwen") {
    return { "Authorization": `Bearer ${config.aiRelayApiKey}`, "content-type": "application/json" };
  }
  return { "x-api-key": config.aiRelayApiKey!, "content-type": "application/json" };
}

export async function relayChatCompletion(
  config: ApiConfig,
  payload: unknown,
  fetchImpl: typeof fetch = fetch
): Promise<AiRelayUpstreamResponse> {
  if (!isAiRelayConfigured(config)) {
    throw new Error("AI relay is not configured.");
  }

  const endpoint = buildChatCompletionsEndpoint(config.aiRelayBaseUrl!);
  const response = await fetchImpl(endpoint, {
    method: "POST",
    headers: authHeader(config),
    body: JSON.stringify(payload)
  });

  return {
    ok: response.ok,
    status: response.status,
    contentType: response.headers.get("content-type") ?? "application/json",
    body: await response.text()
  };
}

function buildChatCompletionsEndpoint(baseUrl: string): string {
  const normalizedUrl = baseUrl.replace(/\/$/, "");
  if (normalizedUrl.endsWith("/api-proxy")) {
    return normalizedUrl;
  }

  return `${normalizedUrl}/chat/completions`;
}
