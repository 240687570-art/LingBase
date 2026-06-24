# LingBase 安全升级用户通知模板

**创建日期**: 2026-06-23
**用途**: 密钥轮换后的用户通知

---

## 一、维护公告（提前 24 小时发布）

### 站内消息

```
系统维护公告

尊敬的用户：

我们计划于 [日期] [时间] 进行安全升级维护，预计影响时间约 5 分钟。

维护期间：
- 服务将短暂不可用
- 维护后需要重新登录
- API Key 将需要重新生成

建议您提前保存重要工作，错开维护时段。

感谢您的理解与支持。

LingBase 团队
```

### 邮件通知

```
主题: [重要] LingBase 系统维护公告 - [日期]

尊敬的用户，

我们将于 [日期] [时间] 进行安全升级维护。

维护时间: [开始时间] - [结束时间]（约 5 分钟）

维护影响:
- 服务短暂不可用
- 维护后需重新登录
- API Key 需重新生成

请提前保存工作，感谢配合。

LingBase 团队
https://basevora.tokenaicloud.com
```

---

## 二、维护完成通知（维护后立即发布）

### 站内消息

```
安全升级完成

尊敬的用户：

系统安全升级已完成。感谢您的耐心等待。

本次升级内容:
- 加强了密钥安全策略
- 提升了整体安全防护能力

您需要:
1. 重新登录账户
2. 在 Dashboard 中重新生成 API Key（如有使用）

如遇问题，请联系 support@basevora.tokenaicloud.com

LingBase 团队
```

### 邮件通知

```
主题: 安全升级完成 - 请重新登录

尊敬的用户，

LingBase 安全升级已完成。

本次升级提升了平台的密钥安全策略，为您提供更强的安全保护。

您需要执行以下操作:

1. 重新登录: 访问 https://basevora.tokenaicloud.com 并重新登录
2. 重新生成 API Key: 如果您使用了 API Key，请在 Dashboard 中重新生成

感谢您的理解与支持。

LingBase 团队
https://basevora.tokenaicloud.com
```

---

## 三、API Key 重新生成指南（发送给开发者用户）

```
主题: API Key 重新生成指南

尊敬的开发者，

由于安全升级，您的 API Key 已失效。请按以下步骤重新生成:

1. 登录 Dashboard: https://basevora.tokenaicloud.com
2. 进入项目 -> 设置 -> API Keys
3. 点击“创建新 API Key”
4. 复制新的 API Key 并更新您的应用配置

注意: 旧的 API Key 已无法使用，尽快完成更新。

如有问题，请参考文档: https://basevora.tokenaicloud.com/docs

LingBase 团队
```

---

## 四、维护页面更新（status.html）

```html
<!-- 维护前更新 -->
<div class="status-banner maintenance">
  <strong>系统维护中</strong>
  <p>我们正在进行安全升级，预计 5 分钟内完成。</p>
  <p>维护时间: [开始时间] - [结束时间]</p>
</div>

<!-- 维护后更新 -->
<div class="status-banner success">
  <strong>安全升级完成</strong>
  <p>系统已恢复正常运行。请重新登录使用。</p>
  <p>完成时间: [完成时间]</p>
</div>
```

---

## 五、发布时间线

| 时间 | 操作 | 渠道 |
|------|------|------|
| T-24h | 发布维护公告 | 站内消息 + 邮件 |
| T-1h | 再次提醒 | 站内消息 |
| T+0 | 执行密钥轮换 | - |
| T+5min | 发布完成通知 | 站内消息 + 邮件 |
| T+10min | 发送 API Key 重新生成指南 | 邮件（仅开发者用户） |

---

*所有通知内容请根据实际时间填写 [日期] 和 [时间] 占位符。*
