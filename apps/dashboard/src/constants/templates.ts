import type { CreateAppTableInput } from "@lingbase/shared";

export const chinaAppTemplates = [
  {
    title: "小程序会员",
    scene: "本地生活 / 门店",
    prompt: "给一家本地生活门店做微信小程序会员系统，需要用户、手机号、会员等级、套餐、订单、积分流水、优惠券、门店核销记录和员工操作日志。",
    demoFlow: ["录入会员手机号和等级", "创建门店消费订单", "生成积分增减流水", "发放优惠券并演示核销"],
    useCase: {
      buyerPain: "门店想做会员复购，但会员、订单、积分和优惠券常散在表格、收银系统和微信群里。",
      demoStory: "现场创建会员档案，录入一笔消费订单，自动看到积分变化，再用优惠券完成一次核销演示。",
      handoverNote: "适合作为小程序会员、门店 CRM、连锁门店私域系统的后端起步模板。"
    },
    sdkHandoff: {
      tableName: "app_members",
      queryGoal: "读取会员档案，作为小程序会员中心或门店 CRM 的首屏数据。",
      nextStep: "把会员列表接到登录后的会员中心，再继续查询订单、积分和优惠券。"
    },
    tables: [
      {
        tableName: "app_members",
        columns: [
          { name: "phone", type: "text", nullable: false },
          { name: "nickname", type: "text", nullable: true },
          { name: "level_code", type: "text", nullable: false },
          { name: "points_balance", type: "integer", nullable: false }
        ]
      },
      {
        tableName: "app_member_orders",
        columns: [
          { name: "member_id", type: "text", nullable: false },
          { name: "order_no", type: "text", nullable: false },
          { name: "amount_cents", type: "integer", nullable: false },
          { name: "status", type: "text", nullable: false }
        ]
      },
      {
        tableName: "app_member_points",
        columns: [
          { name: "member_id", type: "text", nullable: false },
          { name: "change_amount", type: "integer", nullable: false },
          { name: "reason", type: "text", nullable: false },
          { name: "metadata", type: "jsonb", nullable: true }
        ]
      },
      {
        tableName: "app_coupons",
        columns: [
          { name: "name", type: "text", nullable: false },
          { name: "discount_type", type: "text", nullable: false },
          { name: "discount_value", type: "integer", nullable: false },
          { name: "valid_until", type: "timestamptz", nullable: true }
        ]
      }
    ] satisfies CreateAppTableInput[]
  },
  {
    title: "私域电商",
    scene: "微信社群 / 视频号",
    prompt: "给私域电商团队做订单和客户管理系统，需要客户、商品、SKU、订单、支付状态、售后单、分销员、佣金结算和企微跟进记录。",
    demoFlow: ["沉淀微信客户来源", "上架商品和价格", "跟踪订单支付状态", "计算分销员佣金"],
    useCase: {
      buyerPain: "私域团队订单、客户来源和分销佣金经常靠手工对账，增长快时容易漏单和错算。",
      demoStory: "从微信客户来源开始，创建商品和订单，更新支付状态，并演示一笔分销佣金如何沉淀。",
      handoverNote: "适合视频号小店、社群团购、分销商城和轻量电商中台的早期项目。"
    },
    sdkHandoff: {
      tableName: "app_commerce_orders",
      queryGoal: "读取订单支付状态，作为私域电商运营台或订单看板的首屏数据。",
      nextStep: "先展示订单列表，再联动客户来源、商品和分销佣金结算。"
    },
    tables: [
      {
        tableName: "app_customers",
        columns: [
          { name: "wechat_union_id", type: "text", nullable: true },
          { name: "phone", type: "text", nullable: true },
          { name: "source_channel", type: "text", nullable: false },
          { name: "tags", type: "jsonb", nullable: true }
        ]
      },
      {
        tableName: "app_products",
        columns: [
          { name: "name", type: "text", nullable: false },
          { name: "sku", type: "text", nullable: false },
          { name: "price_cents", type: "integer", nullable: false },
          { name: "status", type: "text", nullable: false }
        ]
      },
      {
        tableName: "app_commerce_orders",
        columns: [
          { name: "customer_id", type: "text", nullable: false },
          { name: "order_no", type: "text", nullable: false },
          { name: "pay_status", type: "text", nullable: false },
          { name: "total_cents", type: "integer", nullable: false }
        ]
      },
      {
        tableName: "app_commissions",
        columns: [
          { name: "promoter_id", type: "text", nullable: false },
          { name: "order_id", type: "text", nullable: false },
          { name: "amount_cents", type: "integer", nullable: false },
          { name: "settled", type: "boolean", nullable: false }
        ]
      }
    ] satisfies CreateAppTableInput[]
  },
  {
    title: "企业工单",
    scene: "B 端交付 / 售后",
    prompt: "给企业客户做内部工单系统，需要客户公司、联系人、工单、优先级、处理人、状态流转、附件、评论、SLA 截止时间和满意度评价。",
    demoFlow: ["维护客户公司档案", "创建售后工单", "记录处理评论", "跟踪 SLA 截止和超时风险"],
    useCase: {
      buyerPain: "B 端交付和售后问题散在群聊里，客户进度、责任人和 SLA 很难被管理层看清。",
      demoStory: "先建立客户公司，再创建高优先级工单，记录处理评论，最后展示 SLA 截止和超时风险。",
      handoverNote: "适合软件实施、设备维保、客户成功和内部 IT 服务台的项目启动。"
    },
    sdkHandoff: {
      tableName: "app_tickets",
      queryGoal: "读取工单状态，作为售后服务台或客户成功看板的首屏数据。",
      nextStep: "先按状态展示工单，再继续接入评论、SLA 和客户公司档案。"
    },
    tables: [
      {
        tableName: "app_companies",
        columns: [
          { name: "name", type: "text", nullable: false },
          { name: "industry", type: "text", nullable: true },
          { name: "owner_name", type: "text", nullable: true },
          { name: "metadata", type: "jsonb", nullable: true }
        ]
      },
      {
        tableName: "app_tickets",
        columns: [
          { name: "company_id", type: "text", nullable: false },
          { name: "title", type: "text", nullable: false },
          { name: "priority", type: "text", nullable: false },
          { name: "status", type: "text", nullable: false }
        ]
      },
      {
        tableName: "app_ticket_comments",
        columns: [
          { name: "ticket_id", type: "text", nullable: false },
          { name: "author_name", type: "text", nullable: false },
          { name: "body", type: "text", nullable: false },
          { name: "internal", type: "boolean", nullable: false }
        ]
      },
      {
        tableName: "app_sla_events",
        columns: [
          { name: "ticket_id", type: "text", nullable: false },
          { name: "deadline_at", type: "timestamptz", nullable: false },
          { name: "resolved_at", type: "timestamptz", nullable: true },
          { name: "breached", type: "boolean", nullable: false }
        ]
      }
    ] satisfies CreateAppTableInput[]
  },
  {
    title: "知识库助手",
    scene: "AI 客服 / 企业知识",
    prompt: "给企业做 AI 知识库客服，需要知识文档、文档分段、向量索引记录、客户问题、机器人回答、人工接管、命中来源和反馈评分。",
    demoFlow: ["导入企业知识文档", "切分文档片段", "记录 AI 问答和命中来源", "把复杂问题转人工接管"],
    useCase: {
      buyerPain: "企业知识沉在文档和人工经验里，AI 客服很难追踪命中来源、反馈质量和人工接管。",
      demoStory: "导入一份知识文档，切成可检索片段，记录一次 AI 问答，再把复杂问题转给人工处理。",
      handoverNote: "适合 AI 客服、企业知识库、售后助手和内部问答系统的后端基础。"
    },
    sdkHandoff: {
      tableName: "app_ai_questions",
      queryGoal: "读取 AI 问答记录，作为客服质检、知识命中分析或人工接管台的首屏数据。",
      nextStep: "先展示问答和反馈评分，再联动知识文档、命中片段和人工接管记录。"
    },
    tables: [
      {
        tableName: "app_knowledge_docs",
        columns: [
          { name: "title", type: "text", nullable: false },
          { name: "source_url", type: "text", nullable: true },
          { name: "status", type: "text", nullable: false },
          { name: "metadata", type: "jsonb", nullable: true }
        ]
      },
      {
        tableName: "app_knowledge_chunks",
        columns: [
          { name: "doc_id", type: "text", nullable: false },
          { name: "chunk_index", type: "integer", nullable: false },
          { name: "content", type: "text", nullable: false },
          { name: "embedding_ref", type: "text", nullable: true }
        ]
      },
      {
        tableName: "app_ai_questions",
        columns: [
          { name: "customer_id", type: "text", nullable: true },
          { name: "question", type: "text", nullable: false },
          { name: "answer", type: "text", nullable: true },
          { name: "feedback_score", type: "integer", nullable: true }
        ]
      },
      {
        tableName: "app_handoffs",
        columns: [
          { name: "question_id", type: "text", nullable: false },
          { name: "assignee", type: "text", nullable: true },
          { name: "status", type: "text", nullable: false },
          { name: "reason", type: "text", nullable: true }
        ]
      }
    ] satisfies CreateAppTableInput[]
  }
];

export const chinaAppTemplateSeedRows: Record<string, Record<string, Record<string, unknown>[]>> = {
  "小程序会员": {
    app_members: [
      { phone: "13800000001", nickname: "门店会员A", level_code: "gold", points_balance: 1280 },
      { phone: "13800000002", nickname: "门店会员B", level_code: "silver", points_balance: 360 }
    ],
    app_member_orders: [
      { member_id: "demo-member-a", order_no: "WX202605160001", amount_cents: 19900, status: "paid" },
      { member_id: "demo-member-b", order_no: "WX202605160002", amount_cents: 6800, status: "pending" }
    ],
    app_member_points: [
      { member_id: "demo-member-a", change_amount: 100, reason: "门店消费", metadata: { channel: "wechat" } },
      { member_id: "demo-member-a", change_amount: -30, reason: "兑换优惠券", metadata: { coupon: "coffee" } }
    ],
    app_coupons: [
      { name: "新人到店券", discount_type: "amount", discount_value: 2000, valid_until: "2026-12-31T15:59:59.000Z" },
      { name: "会员八八折", discount_type: "percent", discount_value: 88, valid_until: "2026-12-31T15:59:59.000Z" }
    ]
  },
  "私域电商": {
    app_customers: [
      { wechat_union_id: "demo_union_001", phone: "13900000001", source_channel: "企微社群", tags: ["高复购", "母婴"] },
      { wechat_union_id: "demo_union_002", phone: "13900000002", source_channel: "视频号直播", tags: ["新客"] }
    ],
    app_products: [
      { name: "会员礼盒", sku: "BOX-VIP-001", price_cents: 12900, status: "on_sale" },
      { name: "复购装", sku: "PACK-REBUY-001", price_cents: 5900, status: "on_sale" }
    ],
    app_commerce_orders: [
      { customer_id: "demo-customer-a", order_no: "SY202605160001", pay_status: "paid", total_cents: 12900 },
      { customer_id: "demo-customer-b", order_no: "SY202605160002", pay_status: "refunding", total_cents: 5900 }
    ],
    app_commissions: [
      { promoter_id: "demo-promoter-a", order_id: "demo-order-a", amount_cents: 1290, settled: false },
      { promoter_id: "demo-promoter-b", order_id: "demo-order-b", amount_cents: 590, settled: true }
    ]
  },
  "企业工单": {
    app_companies: [
      { name: "华东制造客户", industry: "制造业", owner_name: "客户成功A", metadata: { region: "华东" } },
      { name: "连锁零售客户", industry: "零售", owner_name: "客户成功B", metadata: { stores: 36 } }
    ],
    app_tickets: [
      { company_id: "demo-company-a", title: "对接企业微信通知", priority: "high", status: "processing" },
      { company_id: "demo-company-b", title: "导出月度对账数据", priority: "medium", status: "open" }
    ],
    app_ticket_comments: [
      { ticket_id: "demo-ticket-a", author_name: "实施顾问", body: "已确认客户网关地址，等待联调。", internal: false },
      { ticket_id: "demo-ticket-b", author_name: "工程师", body: "需要确认字段口径。", internal: true }
    ],
    app_sla_events: [
      { ticket_id: "demo-ticket-a", deadline_at: "2026-05-18T09:00:00.000Z", resolved_at: null, breached: false },
      { ticket_id: "demo-ticket-b", deadline_at: "2026-05-20T09:00:00.000Z", resolved_at: null, breached: false }
    ]
  },
  "知识库助手": {
    app_knowledge_docs: [
      { title: "售后政策", source_url: "https://example.com/policy", status: "indexed", metadata: { owner: "客服部" } },
      { title: "产品安装指南", source_url: "https://example.com/install", status: "draft", metadata: { owner: "交付部" } }
    ],
    app_knowledge_chunks: [
      { doc_id: "demo-doc-a", chunk_index: 1, content: "7 天内可申请无理由售后。", embedding_ref: "vec_demo_001" },
      { doc_id: "demo-doc-b", chunk_index: 1, content: "安装前请确认设备编号和门店编码。", embedding_ref: "vec_demo_002" }
    ],
    app_ai_questions: [
      { customer_id: "demo-customer-a", question: "怎么申请售后？", answer: "请在订单页提交售后申请。", feedback_score: 5 },
      { customer_id: "demo-customer-b", question: "设备怎么安装？", answer: "请参考安装指南第一步。", feedback_score: 4 }
    ],
    app_handoffs: [
      { question_id: "demo-question-a", assignee: "人工客服A", status: "closed", reason: "客户要求人工确认" },
      { question_id: "demo-question-b", assignee: "实施顾问B", status: "open", reason: "涉及现场安装" }
    ]
  }
};
