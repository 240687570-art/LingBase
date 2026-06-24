import { useState, useEffect, useCallback } from "react";
import type { AiRelayUsageSummary } from "@lingbase/shared";

interface AiQuotaAlertPanelProps {
  projectId: string;
  apiKey: string | null;
  monthlyTokenLimit?: number;
}

const DEFAULT_MONTHLY_LIMIT = 1_000_000;

export function AiQuotaAlertPanel({
  projectId,
  apiKey,
  monthlyTokenLimit = DEFAULT_MONTHLY_LIMIT
}: AiQuotaAlertPanelProps) {
  const [summary, setSummary] = useState<AiRelayUsageSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchUsage = useCallback(async () => {
    if (!apiKey) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/v0/projects/${projectId}/ai-relay/usage`, {
        headers: { Authorization: `Bearer ${apiKey}` }
      });
      if (!response.ok) throw new Error("Failed to fetch usage");
      const result = await response.json();
      setSummary(result.data?.summary ?? result.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, [projectId, apiKey]);

  useEffect(() => {
    fetchUsage();
  }, [fetchUsage]);

  if (!apiKey) {
    return <div className="p-4 text-gray-500">API key required.</div>;
  }

  const usedTokens = summary?.totalTokensEstimate ?? 0;
  const usagePercent = Math.min((usedTokens / monthlyTokenLimit) * 100, 100);
  const remaining = Math.max(monthlyTokenLimit - usedTokens, 0);

  const alertLevel =
    usagePercent >= 90 ? "critical" :
    usagePercent >= 75 ? "warning" :
    usagePercent >= 50 ? "info" : "ok";

  const alertColors = {
    critical: "bg-red-100 border-red-300 text-red-800",
    warning: "bg-yellow-100 border-yellow-300 text-yellow-800",
    info: "bg-blue-100 border-blue-300 text-blue-800",
    ok: "bg-green-100 border-green-300 text-green-800"
  };

  const barColors = {
    critical: "bg-red-500",
    warning: "bg-yellow-500",
    info: "bg-blue-500",
    ok: "bg-green-500"
  };

  return (
    <div className="p-4 space-y-4">
      <h2 className="text-lg font-semibold">AI Relay Usage</h2>

      {error && (
        <div className="p-3 text-sm text-red-700 bg-red-100 rounded">{error}</div>
      )}

      {loading && !summary ? (
        <div className="text-gray-500">Loading usage data...</div>
      ) : (
        <>
          <div className={`p-4 border rounded ${alertColors[alertLevel]}`}>
            <div className="flex items-center justify-between mb-2">
              <span className="font-medium">
                {alertLevel === "critical" && "Critical: Quota nearly exhausted!"}
                {alertLevel === "warning" && "Warning: Approaching quota limit"}
                {alertLevel === "info" && "Moderate usage"}
                {alertLevel === "ok" && "Usage within limits"}
              </span>
              <span className="text-sm font-mono">{usagePercent.toFixed(1)}%</span>
            </div>
            <div className="w-full h-3 bg-white/50 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${barColors[alertLevel]}`}
                style={{ width: `${usagePercent}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="p-3 border rounded">
              <div className="text-sm text-gray-500">Used this month</div>
              <div className="text-xl font-mono">{formatTokens(usedTokens)}</div>
            </div>
            <div className="p-3 border rounded">
              <div className="text-sm text-gray-500">Remaining</div>
              <div className="text-xl font-mono">{formatTokens(remaining)}</div>
            </div>
            <div className="p-3 border rounded">
              <div className="text-sm text-gray-500">Total requests</div>
              <div className="text-xl font-mono">{summary?.requestCount ?? 0}</div>
            </div>
            <div className="p-3 border rounded">
              <div className="text-sm text-gray-500">Monthly limit</div>
              <div className="text-xl font-mono">{formatTokens(monthlyTokenLimit)}</div>
            </div>
          </div>

          {alertLevel === "critical" && (
            <div className="p-3 text-sm bg-red-50 border border-red-200 rounded">
              <strong>Action required:</strong> Your AI relay quota is nearly exhausted.
              Consider upgrading your plan or reducing usage to avoid service interruption.
            </div>
          )}

          <button
            onClick={fetchUsage}
            disabled={loading}
            className="px-3 py-1 text-sm border rounded hover:bg-gray-50 disabled:opacity-50"
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </>
      )}
    </div>
  );
}

function formatTokens(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return String(value);
}
