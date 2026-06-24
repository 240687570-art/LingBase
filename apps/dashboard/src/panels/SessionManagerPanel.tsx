import { useState, useEffect, useCallback } from "react";
import type { ActiveSessionSummary } from "@lingbase/shared";

interface SessionManagerPanelProps {
  projectId: string;
  accessToken: string | null;
  onRevokeSession?: () => void;
}

export function SessionManagerPanel({ projectId, accessToken, onRevokeSession }: SessionManagerPanelProps) {
  const [sessions, setSessions] = useState<ActiveSessionSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const fetchSessions = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/v0/projects/${projectId}/auth/sessions`, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (!response.ok) throw new Error("Failed to fetch sessions");
      const result = await response.json();
      setSessions(result.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, [projectId, accessToken]);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const handleRevoke = async (sessionId: string) => {
    if (!accessToken) return;
    setRevokingId(sessionId);
    try {
      const response = await fetch(`/v0/projects/${projectId}/auth/sessions/${sessionId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (!response.ok) throw new Error("Failed to revoke session");
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      onRevokeSession?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to revoke session");
    } finally {
      setRevokingId(null);
    }
  };

  const handleRevokeAll = async () => {
    if (!accessToken || !confirm("Are you sure you want to sign out from all devices?")) return;
    setLoading(true);
    try {
      const response = await fetch(`/v0/projects/${projectId}/auth/sessions/revoke-all`, {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (!response.ok) throw new Error("Failed to revoke all sessions");
      setSessions([]);
      onRevokeSession?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to revoke all sessions");
    } finally {
      setLoading(false);
    }
  };

  if (!accessToken) {
    return <div className="p-4 text-gray-500">Please sign in to manage sessions.</div>;
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Active Sessions</h2>
        {sessions.length > 1 && (
          <button
            onClick={handleRevokeAll}
            disabled={loading}
            className="px-3 py-1 text-sm text-red-600 border border-red-300 rounded hover:bg-red-50 disabled:opacity-50"
          >
            Sign out all devices
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 text-sm text-red-700 bg-red-100 rounded">{error}</div>
      )}

      {loading && sessions.length === 0 ? (
        <div className="text-gray-500">Loading sessions...</div>
      ) : sessions.length === 0 ? (
        <div className="text-gray-500">No active sessions.</div>
      ) : (
        <ul className="space-y-2">
          {sessions.map((session) => (
            <li
              key={session.id}
              className="flex items-center justify-between p-3 border rounded"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm">{session.id.slice(0, 12)}...</span>
                  {session.isCurrent && (
                    <span className="px-2 py-0.5 text-xs bg-green-100 text-green-700 rounded">
                      Current
                    </span>
                  )}
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  Created: {new Date(session.createdAt).toLocaleString()}
                  <br />
                  Expires: {new Date(session.expiresAt).toLocaleString()}
                </div>
              </div>
              {!session.isCurrent && (
                <button
                  onClick={() => handleRevoke(session.id)}
                  disabled={revokingId === session.id}
                  className="px-3 py-1 text-sm text-gray-600 border rounded hover:bg-gray-50 disabled:opacity-50"
                >
                  {revokingId === session.id ? "Revoking..." : "Revoke"}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
