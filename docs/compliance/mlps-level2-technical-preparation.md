# LingBase 等保二级技术准备文档

**文档版本**: v1.0  
**编制日期**: 2026-06-23  
**适用标准**: GB/T 22239-2019《信息安全技术 网络安全等级保护基本要求》  
**目标等级**: 第二级（等保二级）

---

## 一、概述

### 1.1 文档目的

本文档描述 LingBase 平台为满足等保二级要求所需的技术准备措施，涵盖安全物理环境、安全通信网络、安全区域边界、安全计算环境、安全管理中心等技术要求。

### 1.2 适用范围

- LingBase 控制面（Control Plane）API 服务
- LingBase 数据面（Data Plane）运行时服务
- LingBase AI 面（AI Plane）推理网关
- 管理 Dashboard
- 底层基础设施（PostgreSQL、Redis、MinIO/S3）

### 1.3 合规目标

| 类别 | 要求项数 | 当前满足 | 待完善 |
|------|---------|---------|--------|
| 安全通信网络 | 8 | 5 | 3 |
| 安全区域边界 | 9 | 6 | 3 |
| 安全计算环境 | 14 | 9 | 5 |
| 安全管理中心 | 5 | 2 | 3 |

---

## 二、安全通信网络

### 2.1 网络架构安全

#### 已实现

- **网络分段**: 控制面与数据面分离部署
- **防火墙策略**: Nginx 反向代理限制入站端口
- **TLS 加密**: 所有外部通信强制 HTTPS

#### 待完善措施

`yaml
# 网络分段策略
network_segments:
  - name: "public-dmz"
    description: "公开访问层 - Nginx 反向代理"
    allowed_ports: [80, 443]
    
  - name: "api-layer"
    description: "API 服务层 - 仅接受 DMZ 转发"
    allowed_ports: [4300]
    source_restriction: "dmz-only"
    
  - name: "data-layer"
    description: "数据层 - PostgreSQL/Redis/MinIO"
    allowed_ports: [5432, 6379, 9000]
    source_restriction: "api-layer-only"
    
  - name: "management"
    description: "管理面 - Dashboard 和运维"
    allowed_ports: [4301]
    source_restriction: "vpn-or-office-ip"
`

### 2.2 通信传输安全

#### 加密方案

| 通信路径 | 加密方式 | 协议版本 | 证书要求 |
|---------|---------|---------|---------|
| 客户端 → API | TLS 1.2+ | HTTPS | 受信任 CA 签发 |
| API → PostgreSQL | TLS + 证书验证 | scram-sha-256 | 内部 CA 或自签名 |
| API → Redis | TLS + AUTH | redis:// + TLS | 内部 CA |
| API → MinIO/S3 | TLS | HTTPS | 受信任 CA 或内部 CA |
| 内部服务间 | mTLS（推荐） | TLS 1.3 | 内部 CA 签发 |

#### 密钥管理策略

`
密钥轮换周期:
  - TLS 证书: 每年更换或 ACME 自动续期
  - JWT 签名密钥: 每 90 天轮换
  - API Key Pepper: 每 180 天轮换
  - 数据库密码: 每 90 天轮换
  - S3 密钥: 每 180 天轮换

密钥存储要求:
  - 生产密钥不得出现在代码仓库中
  - 使用环境变量或密钥管理服务（如 HashiCorp Vault）
  - 密钥文件权限: 0600（仅属主可读写）
`

### 2.3 网络带宽控制

`yaml
# QoS 策略
bandwidth_management:
  api_rate_limit:
    global: "1000 req/s"
    per_user: "100 req/s"
    per_api_key: "50 req/s"
    
  connection_limits:
    max_connections_per_ip: 100
    max_connections_per_user: 50
    idle_timeout: 300s
    
  bandwidth_allocation:
    api_traffic: "60%"
    storage_traffic: "30%"
    management_traffic: "10%"
`

---

## 三、安全区域边界

### 3.1 边界防护

#### 已实现

- **Nginx 反向代理**: 统一入口，隐藏内部服务
- **HTTP Basic Auth**: 管理接口保护（.htpasswd）
- **IP 白名单**: 可选的管理接口访问限制

#### 待完善措施

`
ginx
# /infra/production/nginx/security-hardening.conf

# 1. 请求体大小限制
client_max_body_size 50m;

# 2. 请求超时控制
client_body_timeout 30s;
client_header_timeout 15s;
send_timeout 30s;

# 3. 安全头
add_header X-Frame-Options "SAMEORIGIN" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-XSS-Protection "1; mode=block" always;
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;

# 4. 隐藏版本信息
server_tokens off;

# 5. 限制 HTTP 方法
if ( !~ ^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)$) {
    return 405;
}
`

### 3.2 入侵防范

#### 已实现

- **Redis 限流**: 基于 Redis 的分布式速率限制
- **密码哈希**: bcrypt/argon2 密码存储
- **Webhook 签名**: HMAC-SHA256 签名验证

#### 待完善措施

`yaml
# 入侵防范策略
intrusion_prevention:
  # SQL 注入防护
  sql_injection:
    parameterized_queries: true  # 已实现 - 所有数据库操作使用参数化查询
    input_validation: true
    waf_rules: "enable-sqli-rules"
    
  # XSS 防护
  xss_prevention:
    output_encoding: true
    csp_headers: true
    input_sanitization: true
    
  # CSRF 防护
  csrf_protection:
    token_validation: true
    same_site_cookies: "Strict"
    
  # 暴力破解防护
  brute_force:
    login_attempts_max: 5
    login_lockout_duration: 900s  # 15 分钟
    captcha_after_attempts: 3
`

### 3.3 恶意代码防范

`yaml
# 恶意代码防护
malware_prevention:
  file_upload:
    max_size: "50MB"
    allowed_types:
      - "image/*"
      - "application/pdf"
      - "text/*"
      - "application/zip"
    blocked_extensions:
      - ".exe"
      - ".bat"
      - ".cmd"
      - ".ps1"
      - ".sh"
      - ".php"
    virus_scan: "recommended-clamav"
    
  code_execution:
    sandbox_isolation: true  # Forge 沙箱已实现
    resource_limits:
      memory: "512MB"
      cpu_time: "30s"
      disk: "1GB"
    network_isolation: true
`

---

## 四、安全计算环境

### 4.1 身份鉴别

#### 已实现

- **Email/密码登录**: 支持 bcrypt 哈希
- **JWT Token**: 签名验证
- **API Key 认证**: 加盐哈希存储
- **会话管理**: Session 端点支持

#### 待完善措施

`yaml
# 身份鉴别增强
identity_enhancement:
  # 密码策略
  password_policy:
    min_length: 8
    require_uppercase: true
    require_lowercase: true
    require_digit: true
    require_special: false  # 可选
    max_age_days: 180
    history_count: 5  # 不得重复最近 5 次密码
    
  # 多因素认证 (MFA)
  mfa:
    supported_methods:
      - "totp"  # Google Authenticator 等
      - "sms"   # 短信验证码
    enforcement: "recommended"  # 推荐但非强制
    backup_codes: 10  # 备用恢复码数量
    
  # 登录安全
  login_security:
    failed_attempts_lockout: 5
    lockout_duration: 900s
    concurrent_session_limit: 3
    login_notification: false  # 可选邮件通知
`

### 4.2 访问控制

#### 已实现

- **RBAC 角色**: owner / admin / developer / viewer
- **API Key 作用域**: 细粒度权限控制
- **项目隔离**: 多租户数据隔离

#### 待完善措施

`yaml
# 访问控制增强
access_control:
  # 最小权限原则
  principle_of_least_privilege:
    default_role: "viewer"
    role_elevation_requires: "admin-approval"
    api_key_default_scope: "read-only"
    
  # 会话管理
  session_management:
    max_session_duration: 8h
    idle_timeout: 30m
    session_binding: "ip+user-agent"  # 可选
    force_logout_on_password_change: true
    
  # 敏感操作保护
  sensitive_operations:
    require_reauthentication:
      - "delete_project"
      - "transfer_ownership"
      - "rotate_api_keys"
      - "modify_billing"
    reauth_timeout: 300s  # 5 分钟内需重新认证
`

### 4.3 安全审计

#### 已实现

- **审计日志**: udit_logs 表记录关键操作
- **日志脱敏**: log-redaction.ts 自动脱敏敏感信息
- **操作追溯**: 完整的 API Key → 用户 → 操作链路

#### 审计日志规范

`yaml
# 审计日志要求
audit_logging:
  # 必须记录的事件
  required_events:
    - "user_login_success"
    - "user_login_failure"
    - "user_logout"
    - "password_change"
    - "api_key_created"
    - "api_key_revoked"
    - "api_key_used"
    - "project_created"
    - "project_deleted"
    - "permission_changed"
    - "data_export"
    - "admin_action"
    - "configuration_change"
    
  # 日志字段
  log_fields:
    - "timestamp"        # ISO 8601 格式
    - "event_type"       # 事件类型
    - "actor_id"         # 操作者 ID
    - "actor_ip"         # 操作者 IP
    - "actor_user_agent" # 客户端标识
    - "resource_type"    # 资源类型
    - "resource_id"      # 资源 ID
    - "action"           # 操作动作
    - "result"           # 成功/失败
    - "details"          # 详细信息（脱敏后）
    
  # 日志保护
  log_protection:
    retention_period: 180  # 天
    tamper_prevention: "append-only"
    backup_frequency: "daily"
    remote_syslog: "recommended"
    
  # 敏感字段脱敏
  redaction_rules:
    - field: "password"
      action: "remove"
    - field: "api_key"
      action: "mask"
      pattern: "prefix_4chars_****"
    - field: "email"
      action: "partial_mask"
    - field: "phone"
      action: "partial_mask"
    - field: "credit_card"
      action: "mask"
      pattern: "****_last4"
`

### 4.4 数据完整性

`yaml
# 数据完整性保护
data_integrity:
  # 传输完整性
  transport:
    tls_required: true
    checksum_verification: "for-large-uploads"
    
  # 存储完整性
  storage:
    postgresql_wal: true  # Write-Ahead Logging
    backup_verification: "checksum-after-backup"
    replication: "recommended-for-ha"
    
  # 数据校验
  validation:
    input_validation: true
    schema_validation: true
    referential_integrity: true  # 外键约束
`

### 4.5 数据保密性

`yaml
# 数据保密性措施
data_confidentiality:
  # 加密存储
  encryption_at_rest:
    postgresql:
      method: "pgcrypto 或 TDE"
      algorithm: "AES-256"
    minio_s3:
      method: "SSE-S3 或 SSE-KMS"
      algorithm: "AES-256"
    redis:
      method: "加密连接 + 内存加密"
      
  # 加密传输
  encryption_in_transit:
    all_external: "TLS 1.2+"
    internal_services: "TLS 1.2+ (推荐 mTLS)"
    
  # 敏感数据处理
  sensitive_data:
    pii_fields:
      - "email"
      - "phone_number"
      - "real_name"
      - "id_card_number"
    encryption_level: "AES-256-GCM"
    key_management: "separate-from-data"
`

---

## 五、安全管理中心

### 5.1 系统管理

`yaml
# 系统管理要求
system_management:
  # 管理员账户
  admin_accounts:
    dedicated_admin: true  # 管理员使用独立账户
    no_shared_accounts: true
    admin_authentication: "mfa-required"
    
  # 变更管理
  change_management:
    all_changes_logged: true
    rollback_capability: true
    change_approval: "for-production"
    maintenance_window: "defined"
    
  # 配置管理
  configuration_management:
    version_controlled: true  # 配置文件在 Git 中
    environment_separation: true  # dev/staging/production
    configuration_validation: "before-deploy"
`

### 5.2 审计管理

`yaml
# 审计管理
audit_management:
  # 审计日志管理
  log_management:
    centralized_logging: true
    log_analysis: "automated"
    alert_on_anomaly: true
    log_retention: 180  # 天
    
  # 安全事件管理
  security_incident:
    detection: "automated-monitoring"
    classification:
      - level: "critical"
        response_time: "15min"
        examples: ["data-breach", "unauthorized-access"]
      - level: "high"
        response_time: "1h"
        examples: ["brute-force", "privilege-escalation"]
      - level: "medium"
        response_time: "4h"
        examples: ["policy-violation", "config-change"]
      - level: "low"
        response_time: "24h"
        examples: ["failed-login", "expired-cert"]
    notification_channels:
      - "email"
      - "webhook"
      - "sms-for-critical"
`

### 5.3 安全管理平台

`yaml
# 安全管理平台
security_management_platform:
  # 监控工具栈
  monitoring_stack:
    metrics: "Prometheus + Grafana"
    logging: "Loki 或 ELK"
    tracing: "Jaeger 或 Zipkin (可选)"
    alerting: "Alertmanager"
    
  # 安全工具
  security_tools:
    vulnerability_scanner: "Trivy 或 Snyk"
    dependency_audit: "npm audit"
    secret_scanning: "gitleaks 或 trufflehog"
    container_scanning: "Trivy"
    
  # 合规检查
  compliance_checks:
    automated_scan: "weekly"
    manual_review: "quarterly"
    penetration_test: "annually"
`

---

## 六、实施路线图

### 第一阶段：基础安全加固（1-2 周）

- [x] 密码哈希（bcrypt）
- [x] JWT 签名验证
- [x] API Key 加盐哈希
- [x] 速率限制（Redis）
- [x] 日志脱敏
- [x] 审计日志框架
- [ ] Nginx 安全头配置
- [ ] 密码策略强制执行
- [ ] 登录失败锁定机制

### 第二阶段：监控与审计（2-3 周）

- [ ] Prometheus + Grafana 部署
- [ ] 集中日志收集
- [ ] 告警规则配置
- [ ] 审计日志完善（覆盖所有必须事件）
- [ ] 安全事件响应流程

### 第三阶段：数据保护（2-3 周）

- [ ] 静态数据加密（pgcrypto）
- [ ] 备份加密
- [ ] 密钥管理服务部署
- [ ] 数据脱敏工具
- [ ] 备份恢复验证

### 第四阶段：合规验证（1-2 周）

- [ ] 内部安全评估
- [ ] 渗透测试
- [ ] 等保测评机构对接
- [ ] 整改项修复
- [ ] 正式测评

---

## 七、技术实现参考

### 7.1 Nginx 安全配置模板

文件路径: infra/production/nginx/security-headers.conf

`
ginx
# 安全头配置
map   {
    https   "max-age=31536000; includeSubDomains; preload";
    default "";
}

# 在 server 块中添加
add_header Strict-Transport-Security  always;
add_header X-Frame-Options "SAMEORIGIN" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-XSS-Protection "1; mode=block" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
server_tokens off;
`

### 7.2 PostgreSQL 安全配置

`ini
# postgresql.conf 安全相关
ssl = on
ssl_cert_file = '/etc/ssl/certs/server.crt'
ssl_key_file = '/etc/ssl/private/server.key'
ssl_ca_file = '/etc/ssl/certs/ca.crt'

password_encryption = scram-sha-256

# 连接限制
max_connections = 200
superuser_reserved_connections = 3

# 日志审计
log_connections = on
log_disconnections = on
log_statement = 'ddl'
log_line_prefix = '%t [%p]: [%l-1] user=%u,db=%d,app=%a,client=%h '
`

`
# pg_hba.conf
# 仅允许 API 层连接
host    lingbase    api_user    10.0.1.0/24    scram-sha-256
host    lingbase    api_user    172.17.0.0/16  scram-sha-256

# 拒绝其他所有连接
host    all         all         0.0.0.0/0      reject
`

### 7.3 审计日志数据库表

`sql
-- 扩展审计日志表（如果尚未存在）
CREATE TABLE IF NOT EXISTS security_audit_logs (
    id BIGSERIAL PRIMARY KEY,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    event_type VARCHAR(64) NOT NULL,
    severity VARCHAR(16) NOT NULL DEFAULT 'info',
    actor_id VARCHAR(64),
    actor_email VARCHAR(255),
    actor_ip INET,
    actor_user_agent TEXT,
    project_id VARCHAR(64),
    resource_type VARCHAR(64),
    resource_id VARCHAR(64),
    action VARCHAR(32) NOT NULL,
    result VARCHAR(16) NOT NULL,
    details JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 索引优化查询
CREATE INDEX idx_security_audit_timestamp ON security_audit_logs(timestamp);
CREATE INDEX idx_security_audit_event_type ON security_audit_logs(event_type);
CREATE INDEX idx_security_audit_actor ON security_audit_logs(actor_id);
CREATE INDEX idx_security_audit_project ON security_audit_logs(project_id);
CREATE INDEX idx_security_audit_severity ON security_audit_logs(severity);

-- 自动分区（按月）- 便于归档和清理
-- 注意：需要 pg_partman 扩展或手动分区
`

---

## 八、等保二级测评要点

### 8.1 技术测评重点

| 测评项 | 检查内容 | 当前状态 | 建议 |
|--------|---------|---------|------|
| 身份鉴别 | 密码复杂度、MFA、登录锁定 | 部分满足 | 增加密码策略和 MFA |
| 访问控制 | 最小权限、会话管理 | 已实现 RBAC | 增加敏感操作二次认证 |
| 安全审计 | 日志完整性、不可篡改 | 框架已实现 | 完善日志字段和归档 |
| 入侵防范 | 速率限制、输入验证 | 已实现 | 增加 WAF 规则 |
| 数据完整性 | 传输加密、存储校验 | TLS 已实现 | 增加静态数据加密 |
| 数据保密性 | 敏感数据加密 | 传输加密 | 增加字段级加密 |
| 备份恢复 | 定期备份、恢复验证 | 脚本已实现 | 增加自动化验证 |

### 8.2 管理测评重点

| 测评项 | 所需文档 | 当前状态 |
|--------|---------|---------|
| 安全管理制度 | 安全策略文档 | 需创建 |
| 人员安全管理 | 岗位责任书、培训记录 | 需创建 |
| 系统建设管理 | 设计方案、测试报告 | 部分就绪 |
| 系统运维管理 | 运维规程、应急预案 | 部分就绪 |
| 应急响应 | 应急预案、演练记录 | 需创建 |

---

## 九、成本估算

| 项目 | 预估费用 | 说明 |
|------|---------|------|
| 等保测评费 | 5-8 万元 | 二级测评机构收费 |
| 整改费用 | 2-5 万元 | 安全设备/软件采购 |
| SSL 证书 | 0-2000 元/年 | Let's Encrypt 免费 |
| 密钥管理服务 | 0-500 元/月 | 自建或使用云服务 |
| 日志存储 | 200-1000 元/月 | 取决于日志量 |
| 年度复测 | 3-5 万元/年 | 每年复测 |

**总预算估算**: 首次 10-15 万元，后续每年 5-8 万元

---

## 十、附录

### A. 相关标准文件

- GB/T 22239-2019 信息安全技术 网络安全等级保护基本要求
- GB/T 28448-2019 信息安全技术 网络安全等级保护测评要求
- GB/T 25070-2019 信息安全技术 网络安全等级保护安全设计技术要求
- GB/T 31168-2014 信息安全技术 云计算服务安全能力要求

### B. 推荐测评机构

联系当地公安局网安部门获取推荐测评机构名单。

### C. 联系信息

- 技术负责人: [待填写]
- 安全负责人: [待填写]
- 测评机构联系人: [待填写]

---

**文档维护**: 本文档应随平台架构变化及时更新，至少每季度审查一次。
