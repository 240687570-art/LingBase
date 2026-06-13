import type { Panel } from "../types";
import {
  Activity,
  BookOpen,
  Bot,
  CreditCard,
  Database,
  FileCode2,
  Inbox,
  KeyRound,
  Layers,
  ListChecks,
  Settings,
  Shield,
  TerminalSquare,
  UploadCloud,
  Users
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface NavItem {
  label: string;
  value: Panel;
  icon: LucideIcon;
  audience?: "internal";
}

export const navItems: NavItem[] = [
  { label: "工作台", value: "overview", icon: Layers },
  { label: "新手教程", value: "guide", icon: BookOpen },
  { label: "接入代码", value: "apiDocs", icon: FileCode2 },
  { label: "AI 写页面", value: "forge", icon: TerminalSquare },
  { label: "上线向导", value: "quickstart", icon: ListChecks },
  { label: "项目密钥", value: "keys", icon: KeyRound },
  { label: "业务数据", value: "database", icon: Database },
  { label: "用户登录", value: "auth", icon: Shield },
  { label: "文件上传", value: "storage", icon: UploadCloud },
  { label: "数据模板", value: "ai", icon: Bot },
  { label: "收款", value: "billing", icon: CreditCard },
  { label: "团队", value: "teams", icon: Users },
  { label: "客户跟进", value: "leads", icon: Inbox, audience: "internal" },
  { label: "运营控制台", value: "control", icon: Activity, audience: "internal" },
  { label: "设置", value: "settings", icon: Settings }
];

export type NoticeTone = "info" | "success" | "error" | "warning";

export interface UserGoalCard {
  title: string;
  outcome: string;
  plainStep: string;
  panel: Panel;
  action: string;
  icon: LucideIcon;
}

export const userGoalCards: UserGoalCard[] = [
  {
    title: "让用户能注册登录",
    outcome: "适合会员系统、小程序、客户门户。",
    plainStep: "先创建项目和密钥，再测试邮件、短信或密码登录。",
    panel: "authGoal",
    action: "做登录",
    icon: Shield
  },
  {
    title: "保存业务数据",
    outcome: "适合会员、订单、工单、知识库。",
    plainStep: "用中文业务模板生成表和示例数据，再交给前端调用。",
    panel: "dataGoal",
    action: "建数据",
    icon: Database
  },
  {
    title: "上传图片和附件",
    outcome: "适合头像、合同、资料和工单附件。",
    plainStep: "创建文件空间，生成上传链接，再确认文件可下载。",
    panel: "storageGoal",
    action: "测文件",
    icon: UploadCloud
  },
  {
    title: "接入 AI 对话",
    outcome: "适合客服、助手、内容生成和知识问答。",
    plainStep: "复制服务端示例，让前端不接触模型密钥。",
    panel: "aiGoal",
    action: "接 AI",
    icon: Bot
  },
  {
    title: "让 AI 写业务页面",
    outcome: "适合首屏、管理台、上传页和 AI 助手。",
    plainStep: "先选页面类型，系统生成方案、代码骨架和验收清单。",
    panel: "forge",
    action: "让 AI 写",
    icon: TerminalSquare
  },
  {
    title: "开始商用收款",
    outcome: "适合商用验证、项目定金和续费。",
    plainStep: "确认套餐和支付通道，再生成付款链接。",
    panel: "billingGoal",
    action: "去收款",
    icon: CreditCard
  }
];
