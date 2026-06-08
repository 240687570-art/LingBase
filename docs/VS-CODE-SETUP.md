# VS Code 开发环境配置指南

## 🚀 快速开始

### 1. 安装推荐插件

当你打开这个项目时，VS Code会自动提示安装推荐的插件。如果没有提示：

1. 按 `Ctrl+Shift+P` 打开命令面板
2. 输入 `Extensions: Show Recommended Extensions`
3. 点击每个插件旁边的 "Install" 按钮

或者手动安装以下插件：

#### 核心插件（必须安装）
- **ESLint** (`dbaeumer.vscode-eslint`) - 代码质量检查
- **Prettier** (`esbenp.prettier-vscode`) - 代码格式化
- **Tailwind CSS IntelliSense** (`bradlc.vscode-tailwindcss`) - Tailwind智能提示
- **Error Lens** (`usernamehw.errorlens`) - 错误实时显示
- **GitLens** (`eamodio.gitlens`) - Git增强工具

#### 辅助插件（推荐安装）
- **ES7+ React Snippets** (`dsznajder.es7-react-js-snippets`) - React代码片段
- **Auto Rename Tag** (`formulahendry.auto-rename-tag`) - 自动重命名配对标签
- **Path Intellisense** (`christian-kohler.path-intellisense`) - 路径自动补全
- **Import Cost** (`importcost.vscode-import-cost`) - 显示导入大小
- **TODO Highlight** (`wayou.vscode-todo-highlight`) - TODO高亮

#### 专业工具（按需安装）
- **PostgreSQL** (`ckolkman.vscode-postgres`) - 数据库管理
- **Docker** (`ms-azuretools.vscode-docker`) - Docker容器管理
- **REST Client** (`humao.rest-client`) - API测试

### 2. 插件配置

所有配置已在 `.vscode/settings.json` 中设置好，包括：

- ✅ 保存时自动格式化
- ✅ ESLint自动修复
- ✅ Tailwind CSS智能提示
- ✅ Error Lens实时错误显示
- ✅ Git自动fetch
- ✅ 自动保存（1秒延迟）

### 3. 快捷键指南

| 快捷键 | 功能 |
|--------|------|
| `Ctrl+Shift+P` | 打开命令面板 |
| `Ctrl+Shift+E` | 打开资源管理器 |
| `Ctrl+Shift+X` | 打开扩展面板 |
| `Ctrl+J` | 切换终端 |
| `Ctrl+`` | 新终端 |
| `Ctrl+Shift+V` | 预览Markdown |
| `Ctrl+K Ctrl+S` | 打开快捷键设置 |

### 4. 开发工作流

#### 代码编辑
1. 打开文件，Error Lens会立即显示错误和警告
2. 编写代码时，Tailwind会有智能提示
3. 保存时（`Ctrl+S`），Prettier和ESLint会自动格式化和修复

#### Git操作
1. 使用GitLens查看代码修改历史
2. 在源代码管理面板提交更改
3. 自动fetch远程更新

#### 数据库管理
1. 使用PostgreSQL插件连接本地/远程数据库
2. 直接运行SQL查询
3. 查看表结构

#### API测试
1. 创建 `.http` 文件
2. 编写HTTP请求
3. 点击 "Send Request" 测试API

### 5. 常见问题

#### Q: 插件没有自动安装？
A: 打开扩展面板（`Ctrl+Shift+X`），搜索推荐列表中的插件手动安装。

#### Q: 格式化不生效？
A: 确保已安装Prettier和ESLint插件，并检查 `.vscode/settings.json` 中的配置。

#### Q: Tailwind提示不工作？
A: 确保已安装Tailwind CSS IntelliSense插件，并重启VS Code。

#### Q: Error Lens显示太多错误？
A: 可以在设置中调整 `errorLens.enabledDiagnosticLevels`，只显示error或warning。

### 6. 性能优化

如果遇到性能问题：

1. 减少打开的文件数量
2. 关闭不需要的扩展
3. 使用 `files.exclude` 排除不必要的文件
4. 禁用不需要的功能（如minimap）

### 7. 团队协作

所有团队成员应该：

1. ✅ 使用相同的VS Code插件
2. ✅ 使用相同的代码格式化配置
3. ✅ 遵循ESLint规则
4. ✅ 使用Git进行版本控制

## 📝 配置文件说明

- `.vscode/extensions.json` - 推荐插件列表
- `.vscode/settings.json` - VS Code工作区设置
- `.prettierrc` - Prettier格式化规则
- `.editorconfig` - 编辑器基础配置
- `.eslintrc` - ESLint规则（如果存在）

## 🎯 下一步

安装完插件后，你可以：

1. 重新加载VS Code窗口（`Ctrl+Shift+P` → "Reload Window"）
2. 打开一个 `.tsx` 文件测试功能
3. 尝试保存文件看自动格式化是否生效
4. 开始编码吧！🚀

---

如有问题，请查看VS Code的官方文档或联系团队技术负责人。
