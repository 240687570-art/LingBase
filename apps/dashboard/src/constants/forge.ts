import type { ForgeStarter } from "../types";

export const forgeStarters: ForgeStarter[] = [
  {
    id: "member-portal",
    title: "会员客户门户",
    scene: "登录 / 数据 / 头像上传",
    outcome: "生成一个普通用户能登录、查看业务数据、上传资料的首屏。",
    defaultBrief: "做一个会员客户门户：用户登录后看到自己的订单、积分和资料上传入口，页面要适合微信生态里的中文业务。",
    files: ["src/pages/MemberPortal.tsx", "src/server/basevora.ts", "src/styles/member-portal.css"],
    capabilities: ["auth", "database", "storage"],
    capabilityLabels: ["用户登录", "业务数据", "文件上传"]
  },
  {
    id: "operations-console",
    title: "运营管理台",
    scene: "表格 / 搜索 / 状态筛选",
    outcome: "生成一个可读取 Basevora 数据表的运营页面，适合订单、工单、客户列表。",
    defaultBrief: "做一个运营管理台：读取核心业务表，支持搜索、状态筛选、空状态和刷新，先保证能交付给运营同事使用。",
    files: ["src/pages/OperationsConsole.tsx", "src/server/basevora.ts", "src/styles/operations-console.css"],
    capabilities: ["database"],
    capabilityLabels: ["业务数据表", "SDK 查询", "上线验收"]
  },
  {
    id: "ai-support",
    title: "AI 客服助手",
    scene: "聊天 / 服务端代理 / 用量提示",
    outcome: "生成一个前端不暴露模型密钥的 AI 对话页面。",
    defaultBrief: "做一个 AI 客服助手：用户输入问题，前端调用自己的服务端接口，服务端再通过 Basevora AI Relay 调模型，并显示安全提示和错误状态。",
    files: ["src/pages/AiSupport.tsx", "src/server/ai-support.ts", "src/styles/ai-support.css"],
    capabilities: ["ai"],
    capabilityLabels: ["AI 中转", "服务端代理", "用量记录"]
  },
  {
    id: "upload-center",
    title: "资料上传中心",
    scene: "签名上传 / 下载链接 / 文件状态",
    outcome: "生成一个资料、合同、头像上传页面。",
    defaultBrief: "做一个资料上传中心：用户选择文件后请求服务端签名上传链接，上传完成后拿下载链接回显，失败时给出可操作提示。",
    files: ["src/pages/UploadCenter.tsx", "src/server/storage.ts", "src/styles/upload-center.css"],
    capabilities: ["storage"],
    capabilityLabels: ["文件桶", "签名上传", "下载链接"]
  },
  {
    id: "paid-pilot",
    title: "商用交付页",
    scene: "套餐 / 付款链接 / 启动清单",
    outcome: "生成一个面向首批客户的商用交付购买和启动页面。",
    defaultBrief: "做一个商用交付页：展示商用套餐、生成付款链接、复制启动会清单，并把订单状态展示给内部交付同事。",
    files: ["src/pages/PaidPilot.tsx", "src/server/billing.ts", "src/styles/paid-pilot.css"],
    capabilities: ["billing"],
    capabilityLabels: ["收款", "订单状态", "客户交接"]
  }
];
