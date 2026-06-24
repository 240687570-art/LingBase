import { useState, useRef, useEffect } from "react";
import { ArrowUp, Loader2, CheckCircle2, XCircle, Play, RotateCcw, ChevronDown, ChevronRight } from "lucide-react";
import type { ForgeRun, ForgeSandboxRun, ForgeSandboxApplyResult, LingBaseProject, RuntimeStatusResponse } from "@lingbase/shared";

// Extend chat messages to include AI artifacts
interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
  // Artifacts attached to assistant messages
  plan?: { files: string[]; summary: string; risk: string };
  patches?: Array<{ path: string; diff: string; risk: string; summary: string }>;
  sandboxResult?: ForgeSandboxRun;
  isLoading?: boolean;
  isError?: boolean;
  timestamp: number;
}

interface ConversationalForgeProps {
  selectedProject?: LingBaseProject | null;
  hasRuntimeKey: boolean;
  canRunForgeRunner: boolean;
  aiRelayReady: boolean;
  latestRun: ForgeRun | null;
  latestSandboxRun: ForgeSandboxRun | null;
  latestApplyResult: ForgeSandboxApplyResult | null;
  busy: boolean;
  failureLog: string;
  setFailureLog: (v: string) => void;
  handleCreateForgeRun: (objective: string) => Promise<void>;
  handleRunForgeSandbox: () => void | Promise<void>;
  handleRunForgeSandboxRunner: () => void | Promise<void>;
  handleRepairForgeSandboxRun: () => void | Promise<void>;
  handleApplyForgeSandboxRun: () => void | Promise<void>;
  handleReplayForgeRunWithFailure: (entry?: any) => void | Promise<void>;
}

export function ConversationalForgePanel(props: ConversationalForgeProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    { role: "assistant", content: "告诉我你想做什么页面，我来帮你拆分需求、生成代码、验证结果。输入越具体，生成的方案越精准。", timestamp: Date.now() }
  ]);
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" }); }, [messages]);

  const handleSend = async () => {
    const text = draft.trim();
    if (!text || props.busy) return;
    setDraft("");
    const userMsg: ChatMessage = { role: "user", content: text, timestamp: Date.now() };
    const loadingMsg: ChatMessage = { role: "assistant", content: "正在分析需求并生成方案...", isLoading: true, timestamp: Date.now() };
    setMessages(prev => [...prev, userMsg, loadingMsg]);

    try {
      await props.handleCreateForgeRun(text);
      // Auto-run sandbox after generation
      if (props.canRunForgeRunner) await props.handleRunForgeSandboxRunner();
      else await props.handleRunForgeSandbox();
    } catch (e: any) {
      setMessages(prev => prev.filter(m => !m.isLoading).concat({ role: "system", content: "生成失败: " + (e.message || "未知错误"), isError: true, timestamp: Date.now() }));
      props.setFailureLog(e.message || String(e));
    }
  };

  // Sync latestRun and latestSandboxRun into chat messages
  useEffect(() => {
    if (!props.latestRun) return;
    const runId = props.latestRun.id;
    const existingIdx = messages.findIndex(m => m.plan && !m.sandboxResult);
    if (existingIdx >= 0) return; // already shown

    // Build artifacts from latestRun
    const patches = ((props.latestRun.taskPack as any)?.patches || []).map((p: any) => ({
      path: p.path || p.file || "",
      diff: p.diff || p.content || "",
      risk: p.risk || "low",
      summary: p.summary || p.description || ""
    }));
    const plan = {
      files: patches.map((p: any) => p.path),
      summary: props.latestRun.objective || "",
      risk: (props.latestRun.taskPack as any)?.risk || "medium"
    };

    // Replace loading message with actual result
    setMessages(prev => {
      const filtered = prev.filter(m => !m.isLoading);
      if (filtered.some(m => m.plan && !m.sandboxResult)) return filtered;
      return [...filtered, {
        role: "assistant",
        content: "方案已生成，以下是代码变更预览：",
        plan,
        patches,
        timestamp: Date.now()
      }];
    });
  }, [props.latestRun?.id]);

  // Sync sandbox results
  useEffect(() => {
    if (!props.latestSandboxRun) return;
    const runId = props.latestSandboxRun.id;
    if (messages.some(m => m.sandboxResult?.id === runId)) return;

    setMessages(prev => [...prev, {
      role: "assistant",
      content: props.latestSandboxRun?.status === "passed" ? "验证通过！所有检查均已通过。" : "验证发现问题，需要修复。",
      sandboxResult: props.latestSandboxRun!,
      timestamp: Date.now()
    }]);
  }, [props.latestSandboxRun?.id]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const handleRepair = async () => {
    const loadingMsg: ChatMessage = { role: "assistant", content: "正在分析失败原因并生成修复方案...", isLoading: true, timestamp: Date.now() };
    setMessages(prev => [...prev, loadingMsg]);
    try { await props.handleRepairForgeSandboxRun(); }
    catch (e: any) { setMessages(prev => prev.filter(m => !m.isLoading).concat({ role: "system", content: "修复失败: " + (e.message || ""), isError: true, timestamp: Date.now() })); }
  };

  const handleReplay = async () => {
    const loadingMsg: ChatMessage = { role: "assistant", content: "正在用新的上下文重新生成...", isLoading: true, timestamp: Date.now() };
    setMessages(prev => [...prev, loadingMsg]);
    try { await props.handleReplayForgeRunWithFailure(); }
    catch (e: any) { setMessages(prev => prev.filter(m => !m.isLoading).concat({ role: "system", content: "失败: " + (e.message || ""), isError: true, timestamp: Date.now() })); }
  };

  return (
    <section className="forge-conversation" style={{ display: "flex", flexDirection: "column", height: "calc(100vh - 200px)", maxWidth: 800, margin: "0 auto" }}>
      {/* Messages */}
      <div ref={scrollRef} style={{ flex: 1, overflowY: "auto", padding: "0 16px" }}>
        {messages.map((msg, i) => (
          <ChatBubble key={i} msg={msg} onRepair={handleRepair} onReplay={handleReplay} onApply={() => props.handleApplyForgeSandboxRun()} onSandbox={() => props.canRunForgeRunner ? props.handleRunForgeSandboxRunner() : props.handleRunForgeSandbox()} busy={props.busy} />
        ))}
      </div>

      {/* Input */}
      <div style={{ borderTop: "1px solid var(--border)", padding: "12px 16px", background: "var(--bg)" }}>
        {!props.aiRelayReady && <p style={{ fontSize: 12, color: "var(--muted)", margin: "0 0 8px 0", textAlign: "center" }}>AI 服务未配置，请联系管理员</p>}
        <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
          <textarea
            value={draft}
            onChange={e => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="描述你想要的功能，例如：做一个客户管理页面..."
            disabled={props.busy || !props.aiRelayReady}
            rows={2}
            style={{ flex: 1, resize: "none", borderRadius: 8, padding: "10px 12px", border: "1px solid var(--border)", background: "var(--bg-secondary)", color: "var(--text)", fontFamily: "inherit", fontSize: 14 }}
          />
          <button onClick={handleSend} disabled={props.busy || !draft.trim() || !props.aiRelayReady}
            style={{ width: 40, height: 40, borderRadius: 8, background: draft.trim() ? "var(--primary)" : "var(--border)", color: "#fff", border: "none", cursor: draft.trim() ? "pointer" : "default", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            {props.busy ? <Loader2 size={18} className="spin" /> : <ArrowUp size={18} />}
          </button>
        </div>
      </div>
      <style>{`@keyframes spin { from { transform:rotate(0deg) } to { transform:rotate(360deg) } } .spin { animation: spin 1s linear infinite } .chat-msg code { background:var(--bg-secondary);padding:1px 5px;border-radius:4px;font-size:12px } .chat-msg pre { background:var(--bg-secondary);padding:10px;border-radius:6px;overflow-x:auto;font-size:12px;max-height:200px }`}</style>
    </section>
  );
}

// Individual chat bubble
function ChatBubble({ msg, onRepair, onReplay, onApply, onSandbox, busy }: { msg: ChatMessage; onRepair: () => void; onReplay: () => void; onApply: () => void; onSandbox: () => void; busy: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const isUser = msg.role === "user";
  const isSystem = msg.role === "system";

  return (
    <div style={{ display: "flex", gap: 8, padding: "10px 0", justifyContent: isUser ? "flex-end" : "flex-start" }}>
      {!isUser && <div style={{ width: 28, height: 28, borderRadius: 6, background: isSystem ? "var(--danger)" : "#6366f1", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, flexShrink: 0, marginTop: 2 }}>{isSystem ? "!" : "AI"}</div>}
      <div className="chat-msg" style={{ maxWidth: "85%", padding: "10px 14px", borderRadius: 10, background: isUser ? "var(--primary)" : isSystem ? "var(--danger-bg, #fef2f2)" : "var(--bg-secondary)", color: isUser ? "#fff" : "var(--text)", fontSize: 14, lineHeight: 1.6, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
        {msg.isLoading ? <><Loader2 size={14} className="spin" /> {msg.content}</> : msg.content}

        {/* Plan card */}
        {msg.plan && (
          <div style={{ marginTop: 8, padding: "8px 10px", background: "var(--bg)", borderRadius: 6, fontSize: 13 }}>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>涉及文件 ({msg.plan.files.length})</div>
            {msg.plan.files.map((f, i) => <div key={i} style={{ color: "var(--muted)", fontFamily: "monospace", fontSize: 12 }}>{f}</div>)}
          </div>
        )}

        {/* Patch diffs */}
        {msg.patches && msg.patches.length > 0 && (
          <div style={{ marginTop: 8 }}>
            <button onClick={() => setExpanded(!expanded)} style={{ background: "none", border: "none", color: "var(--primary)", cursor: "pointer", fontSize: 13, display: "flex", alignItems: "center", gap: 4, padding: 0 }}>
              {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              查看 {msg.patches.length} 个文件变更
            </button>
            {expanded && msg.patches.map((p, i) => (
              <div key={i} style={{ marginTop: 6 }}>
                <div style={{ fontSize: 12, fontWeight: 600, fontFamily: "monospace", marginBottom: 2 }}>{p.path} <span style={{ color: p.risk === "high" ? "var(--danger)" : "var(--muted)", fontWeight: 400 }}>风险: {p.risk}</span></div>
                <pre style={{ fontSize: 11, maxHeight: 120, overflow: "auto" }}>{p.diff?.substring(0, 800)}{(p.diff?.length || 0) > 800 ? "..." : ""}</pre>
              </div>
            ))}
          </div>
        )}

        {/* Sandbox result */}
        {msg.sandboxResult && (
          <div style={{ marginTop: 8, padding: "8px 10px", background: msg.sandboxResult.status === "passed" ? "#ecfdf5" : "#fef2f2", borderRadius: 6, fontSize: 13 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 600 }}>
              {msg.sandboxResult.status === "passed" ? <CheckCircle2 size={14} color="#059669" /> : <XCircle size={14} color="#dc2626" />}
              {msg.sandboxResult.status === "passed" ? "验证通过" : "验证失败"}
            </div>
            <div style={{ marginTop: 4, color: "var(--muted)", fontSize: 12 }}>{msg.sandboxResult.summary}</div>
            <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
              {msg.sandboxResult.status === "passed" ? (
                <ActionBtn icon={<CheckCircle2 size={12} />} label="应用变更" onClick={onApply} busy={busy} variant="primary" />
              ) : (
                <>
                  <ActionBtn icon={<Play size={12} />} label="AI 修复" onClick={onRepair} busy={busy} variant="primary" />
                  <ActionBtn icon={<RotateCcw size={12} />} label="重新生成" onClick={onReplay} busy={busy} variant="secondary" />
                </>
              )}
              <ActionBtn icon={<Play size={12} />} label="重新验证" onClick={onSandbox} busy={busy} variant="secondary" />
            </div>
          </div>
        )}

        {msg.isError && (
          <div style={{ marginTop: 6, display: "flex", gap: 6 }}>
            <ActionBtn icon={<RotateCcw size={12} />} label="重试" onClick={onReplay} busy={busy} variant="secondary" />
          </div>
        )}
      </div>
      {isUser && <div style={{ width: 28, height: 28, borderRadius: 6, background: "var(--primary)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, flexShrink: 0, marginTop: 2 }}>U</div>}
    </div>
  );
}

function ActionBtn({ icon, label, onClick, busy, variant }: { icon: React.ReactNode; label: string; onClick: () => void; busy: boolean; variant: "primary" | "secondary" }) {
  return (
    <button onClick={onClick} disabled={busy}
      style={{
        display: "inline-flex", alignItems: "center", gap: 4, padding: "4px 10px", borderRadius: 6, fontSize: 12, fontWeight: 500, cursor: busy ? "default" : "pointer", border: "none",
        background: variant === "primary" ? "var(--primary)" : "var(--bg-secondary)",
        color: variant === "primary" ? "#fff" : "var(--text)",
        opacity: busy ? 0.6 : 1
      }}>
      {icon}{label}
    </button>
  );
}
