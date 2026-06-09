import { createClient } from "@lingbase/sdk-js";
import { TeamsPanel } from "./components/TeamsPanel";
import "./components/ui.css";
import "./styles-enhanced.css";
import "./styles-dashboard-enhanced.css";
import "./styles-auth-enhanced.css";
import "./styles-forge-enhanced.css";
import type {
  AiRelayUsageSummary,
  AuthSession,
  AuthAuditLog,
  AutomationStatusResponse,
  AuthUser,
  AppTable,
  BillingCheckout,
  BillingOrder,
  BillingPackage,
  BillingPaymentProvider,
  CreateForgeDirectPatchInput,
  ForgePatchRisk,
  ForgeRepositoryFileResponse,
  ForgeRepositoryTreeResponse,
  ForgeRun,
  ForgeRunCapability,
  ForgeSandboxApplyResult,
  ForgeSandboxRun,
  CreateAppTableInput,
  CreatedProjectApiKey,
  LingBaseProject,
  PilotLead,
  PilotLeadStatus,
  PlatformSession,
  ProjectApiKey,
  ProjectAuthConfig,
  RuntimeStatusResponse,
  StorageBucket,
  StorageObject
} from "@lingbase/shared";
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  Bot,
  Braces,
  CheckCircle2,
  Copy,
  CreditCard,
  Database,
  ExternalLink,
  FileCode2,
  FolderPlus,
  Inbox,
  KeyRound,
  Layers,
  ListChecks,
  MessageSquarePlus,
  PlayCircle,
  RefreshCcw,
  Settings,
  Shield,
  TerminalSquare,
  UploadCloud,
  Users
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

export function LaunchReadinessPanel(props: {
  checks: LaunchCheck[];
  runtimeStatus: RuntimeStatusResponse | null;
  setActivePanel: (panel: Panel) => void;
  copyText: (value: string) => Promise<void>;
  disabled: boolean;
}) {
  const summary = launchSummary(props.checks);
  const priorityCheck = pickLaunchPriorityCheck(props.checks);
  const approvalGates = buildLaunchApprovalGates(props.checks);
  const approval = launchApprovalSummary(approvalGates);
  const handoffText = props.runtimeStatus ? buildLaunchHandoffText(props.checks, props.runtimeStatus) : "";
  const currentEnvKeyCount = uniqueLaunchEnvKeys(props.checks).length;
  const productionEnvGroups = summarizeProductionEnvGroups(props.checks);
  const productionEnvTemplateText = buildProductionEnvTemplateText();
  const productionFinalCheckText = buildProductionFinalCheckText();
  const productionSecretRuleText = productionHandoffSecretRules.map((rule) => `- ${rule}`).join("\n");
  const productionEnvKeyCount = productionHandoffEnvGroups.reduce((total, group) => total + group.envKeys.length, 0);
  const productionSecretKeyCount = productionEnvGroups.reduce((total, group) => total + group.secretCount, 0);
  const exportText = [
    "Basevora 上线健康检查",
    `结论: ${launchStatusLabel[summary.status]}`,
    `阻塞: ${summary.blocked}，建议修复: ${summary.warning}，已就绪: ${summary.ready}`,
    "",
    ...props.checks.map(buildLaunchCheckCopy)
  ].join("\n\n");

  return (
    <div className={`panel launch-health-panel ${summary.status}`}>
      <div className="launch-health-header">
        <div>
          <p>Launch health</p>
          <h2>上线健康检查</h2>
          <span>
            {props.runtimeStatus
              ? "按真实运行配置分级，先清阻塞项，再处理建议项。"
              : "API 运行状态加载后会显示上线检查。"}
          </span>
        </div>
        <div className="launch-health-actions">
          <strong>{launchStatusLabel[summary.status]}</strong>
          <button type="button" disabled={props.disabled || props.checks.length === 0} onClick={() => void props.copyText(exportText)}>
            <Copy size={13} />
            复制检查摘要
          </button>
          <button type="button" disabled={props.disabled || !props.runtimeStatus} onClick={() => void props.copyText(handoffText)}>
            <Copy size={13} />
            复制交接包
          </button>
        </div>
      </div>

      {props.runtimeStatus ? (
        <>
          <div className="launch-health-counts">
            <article>
              <span>阻塞</span>
              <strong>{summary.blocked}</strong>
            </article>
            <article>
              <span>建议修复</span>
              <strong>{summary.warning}</strong>
            </article>
            <article>
              <span>已就绪</span>
              <strong>{summary.ready}</strong>
            </article>
          </div>

          <div className="launch-handoff-export">
            <div>
              <span>Production handoff</span>
              <strong>生产环境交接包</strong>
              <p>把当前健康状态、生产变量、验证命令和密钥边界整理成一份 Markdown，交给运维或客户部署负责人。</p>
            </div>
            <div className="launch-handoff-meta">
              <span>{currentEnvKeyCount} 个当前变量</span>
              <span>{productionEnvKeyCount} 个生产变量</span>
              <span>{productionHandoffCommands.length} 条验证命令</span>
            </div>
            <div className="launch-handoff-actions">
              <button type="button" disabled={props.disabled} onClick={() => void props.copyText(handoffText)}>
                <Copy size={13} />
                复制交接包
              </button>
              <button type="button" disabled={props.disabled} onClick={() => openLaunchHandoffDocument(handoffText)}>
                <FileCode2 size={13} />
                打开 Markdown
              </button>
            </div>
          </div>

          <div className={`launch-final-check-panel ${summary.status}`}>
            <div className="launch-final-check-header">
              <div>
                <span>Production final check</span>
                <strong>真实生产变量与一键终检</strong>
                <p>先复制占位模板，把真实值填到密钥管理或部署平台，再运行终检命令并回填审批证据。</p>
              </div>
              <div className="launch-final-check-stats">
                <span>{productionHandoffEnvGroups.length} 组负责人</span>
                <span>{productionEnvKeyCount} 个变量</span>
                <span>{productionSecretKeyCount} 个密钥项</span>
              </div>
              <div className="launch-final-check-actions">
                <button type="button" disabled={props.disabled} onClick={() => void props.copyText(productionEnvTemplateText)}>
                  <Copy size={13} />
                  复制变量模板
                </button>
                <button type="button" disabled={props.disabled} onClick={() => void props.copyText(productionFinalCheckText)}>
                  <TerminalSquare size={13} />
                  复制终检流程
                </button>
                <button type="button" disabled={props.disabled} onClick={() => void props.copyText(productionSecretRuleText)}>
                  <Shield size={13} />
                  复制密钥边界
                </button>
              </div>
            </div>

            <div className="launch-final-check-command">
              <span>最终 GO/NO-GO 命令</span>
              <code>npm run check:commercial-go-live -- --env-file=commercial-approval.env</code>
            </div>

            <div className="launch-final-check-groups">
              {productionEnvGroups.map((group) => (
                <article key={group.title} className="launch-final-check-group">
                  <div>
                    <span>{group.ownerRole}</span>
                    <strong>{group.title}</strong>
                    <p>{group.note}</p>
                  </div>
                  <div className="launch-final-check-group-side">
                    <small>{group.envKeys.length} 变量</small>
                    <small>{group.secretCount} 密钥</small>
                    <small>当前涉及 {group.currentCount}</small>
                    <code>{group.verifyCommand}</code>
                    <button type="button" disabled={props.disabled} onClick={() => void props.copyText(buildProductionEnvGroupCopy(group))}>
                      <Copy size={13} />
                      复制本组
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className={`launch-approval-panel ${approval.status}`}>
            <div className="launch-approval-header">
              <div>
                <span>Go-live approval</span>
                <strong>审批状态：{launchApprovalStatusLabel[approval.status]}</strong>
                <p>
                  {approval.status === "no-go"
                    ? "存在阻塞审批门禁，当前不能邀请真实用户。"
                    : approval.status === "review"
                      ? "运行配置未阻塞，但还需要负责人补证据并做最终确认。"
                      : "审批门禁已通过，可以进入最终发布确认。"}
                </p>
              </div>
              <div className="launch-approval-summary">
                <span>GO {approval.go}</span>
                <span>待审批 {approval.review}</span>
                <span>NO-GO {approval.noGo}</span>
              </div>
              <div className="launch-approval-actions">
                <button type="button" disabled={props.disabled} onClick={() => void props.copyText(handoffText)}>
                  <Copy size={13} />
                  复制审批包
                </button>
                <button type="button" disabled={props.disabled} onClick={() => void props.copyText("npm run check:commercial-go-live")}>
                  <Copy size={13} />
                  复制终检命令
                </button>
              </div>
            </div>

            <div className="launch-approval-gates">
              {approvalGates.map((gate) => (
                <article key={gate.id} className={`launch-approval-gate ${gate.status}`}>
                  <div>
                    <span>{gate.ownerRole}</span>
                    <strong>{gate.title}</strong>
                    <p>{gate.evidence}</p>
                  </div>
                  <div className="launch-approval-gate-side">
                    <em>{launchApprovalStatusLabel[gate.status]}</em>
                    <small>{gate.nextAction}</small>
                    <button
                      type="button"
                      disabled={props.disabled}
                      onClick={() => void props.copyText(buildLaunchApprovalGateCopy(gate, props.checks))}
                    >
                      <Copy size={13} />
                      复制证据项
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>

          {priorityCheck ? (
            <div className={`launch-health-priority ${priorityCheck.status}`}>
              <div>
                <span>{priorityCheck.status === "ready" ? "上线前保留验证" : "下一步优先处理"}</span>
                <strong>{priorityCheck.label}</strong>
                <p>{priorityCheck.nextAction}</p>
              </div>
              <div className="launch-health-priority-actions">
                {priorityCheck.envKeys?.length ? (
                  <div className="launch-check-env">
                    {priorityCheck.envKeys.slice(0, 4).map((key) => (
                      <code key={key}>{key}</code>
                    ))}
                    {priorityCheck.envKeys.length > 4 ? <code>+{priorityCheck.envKeys.length - 4}</code> : null}
                  </div>
                ) : null}
                <button type="button" disabled={props.disabled} onClick={() => void props.copyText(buildLaunchCheckCopy(priorityCheck))}>
                  <Copy size={13} />
                  复制修复项
                </button>
                {priorityCheck.actionPanel ? (
                  <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel(priorityCheck.actionPanel!)}>
                    <ArrowRight size={13} />
                    {priorityCheck.actionLabel ?? "打开处理页"}
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="launch-check-list">
            {props.checks.map((check) => (
              <article key={check.id} className={`launch-check ${check.status}`}>
                <div className="launch-check-main">
                  <span>{check.scope}</span>
                  <strong>{check.label}</strong>
                  <p>{check.summary}</p>
                  <small>{check.detail}</small>
                </div>
                <div className="launch-check-side">
                  <em>{launchCheckStatusLabel[check.status]}</em>
                  <span>{check.nextAction}</span>
                  {check.envKeys?.length ? (
                    <div className="launch-check-env">
                      {check.envKeys.slice(0, 4).map((key) => (
                        <code key={key}>{key}</code>
                      ))}
                      {check.envKeys.length > 4 ? <code>+{check.envKeys.length - 4}</code> : null}
                    </div>
                  ) : null}
                  {check.verifyCommand ? <code className="launch-check-command">{check.verifyCommand}</code> : null}
                  <div className="launch-check-actions">
                    <button type="button" disabled={props.disabled} onClick={() => void props.copyText(buildLaunchCheckCopy(check))}>
                      <Copy size={13} />
                      修复项
                    </button>
                    {check.verifyCommand ? (
                      <button type="button" disabled={props.disabled} onClick={() => void props.copyText(check.verifyCommand!)}>
                        <Copy size={13} />
                        命令
                      </button>
                    ) : null}
                    {check.actionPanel ? (
                      <button type="button" disabled={props.disabled} onClick={() => props.setActivePanel(check.actionPanel!)}>
                        <ArrowRight size={13} />
                        {check.actionLabel ?? "打开"}
                      </button>
                    ) : null}
                  </div>
                </div>
              </article>
            ))}
          </div>

          {props.runtimeStatus.warnings.length > 0 ? (
            <div className="runtime-warning-list">
              <strong>原始运行提醒</strong>
              {props.runtimeStatus.warnings.map((warning) => (
                <span key={warning}>{warning}</span>
              ))}
            </div>
          ) : null}
        </>
      ) : (
        <EmptyState text="启动 API 或刷新页面后加载上线健康检查。" />
      )}
    </div>
  );
}
