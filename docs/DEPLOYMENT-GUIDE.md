# LingBase 生产环境部署指南

## 部署团队协作功能到阿里云ECS

### 📋 前置条件

1. **SSH密钥配置**
   ```bash
   # 确保已配置SSH密钥免密码登录
   ssh root@123.57.62.22
   ```

2. **rsync工具安装**（Windows用户）
   
   **选项A: 使用Git Bash（推荐）**
   - 安装Git for Windows: https://git-scm.com/downloads
   - 使用Git Bash运行部署脚本
   
   **选项B: 使用WSL**
   ```powershell
   wsl --install
   ```
   
   **选项C: 使用Cygwin**
   - 安装Cygwin并选择rsync包

3. **服务器环境确认**
   - 服务器IP: `123.57.62.22`
   - 部署路径: `/opt/lingbase`
   - Docker已安装并运行
   - PostgreSQL容器已存在

---

## 🚀 部署步骤

### 方法1: 使用PowerShell脚本（推荐Windows用户）

```powershell
# 在项目根目录运行
cd d:\代码\LingBase

# 运行PowerShell部署脚本
.\scripts\deploy-to-production.ps1
```

### 方法2: 使用Git Bash

```bash
# 在Git Bash中运行
cd /d/代码/LingBase

# 赋予执行权限
chmod +x scripts/deploy-to-production.sh

# 运行Bash部署脚本
./scripts/deploy-to-production.sh
```

### 方法3: 手动部署（备用方案）

如果自动脚本失败，可以按以下步骤手动部署：

#### 步骤1: 本地构建

```powershell
cd d:\代码\LingBase

# 构建API
npm run build --workspace @lingbase/api

# 构建Dashboard
npm run build --workspace @lingbase/dashboard
```

#### 步骤2: 上传代码

```powershell
# 使用scp上传（如果rsync不可用）
scp -r apps\* root@123.57.62.22:/opt/lingbase/apps/
scp -r packages\* root@123.57.62.22:/opt/lingbase/packages/
scp -r infra\* root@123.57.62.22:/opt/lingbase/infra/
```

#### 步骤3: SSH连接执行迁移

```bash
ssh root@123.57.62.22

# 在服务器上执行
cd /opt/lingbase

# 进入PostgreSQL容器
docker exec -it lingbase-postgres psql -U postgres -d lingbase

# 在psql中执行迁移
\i /workspace/lingbase/infra/postgres/migrations/005_team_management.sql

# 验证
SELECT count(*) FROM lingbase_control.team_members;
SELECT count(*) FROM lingbase_control.team_invitations;

# 退出psql
\q
```

#### 步骤4: 重建Docker容器

```bash
cd /opt/lingbase

# 停止现有服务
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml down

# 构建并启动新服务
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml up -d --build

# 查看日志
docker compose logs -f api
```

---

## ✅ 验证部署

### 1. 检查容器状态

```bash
ssh root@123.57.62.22 "docker ps"
```

应该看到以下容器都在运行：
- `lingbase-nginx`
- `lingbase-api`
- `lingbase-dashboard`
- `lingbase-postgres`
- `lingbase-redis`
- `lingbase-minio`

### 2. 测试API

```bash
curl http://123.57.62.22/api/health
curl http://123.57.62.22/api/v0/runtime/status
```

### 3. 访问Dashboard

在浏览器中打开：
```
https://123.57.62.22
```
或使用你的域名（如果已配置）

### 4. 测试团队协作功能

1. 登录Dashboard
2. 选择或创建一个项目
3. 点击左侧导航栏的"团队"按钮
4. 尝试邀请成员（输入邮箱，选择角色）
5. 查看成员列表

---

## 🔍 故障排查

### 问题1: rsync命令未找到

**解决方案**: 使用Git Bash或安装rsync

```powershell
# PowerShell中检查rsync
Get-Command rsync

# 如果没有，使用Git Bash
# 或使用scp手动上传
```

### 问题2: SSH连接失败

**解决方案**: 检查SSH密钥配置

```bash
# 测试SSH连接
ssh -v root@123.57.62.22

# 如果提示需要密码，配置SSH密钥
ssh-copy-id root@123.57.62.22
```

### 问题3: 数据库迁移失败

**解决方案**: 手动执行迁移

```bash
# SSH到服务器
ssh root@123.57.62.22

# 检查迁移文件是否存在
ls -la /opt/lingbase/infra/postgres/migrations/005_team_management.sql

# 手动执行
docker exec lingbase-postgres psql -U postgres -d lingbase -f /workspace/lingbase/infra/postgres/migrations/005_team_management.sql
```

### 问题4: Docker容器启动失败

**解决方案**: 查看日志

```bash
# SSH到服务器
ssh root@123.57.62.22

# 查看所有容器日志
docker compose -f /opt/lingbase/infra/production/docker-compose.yml logs

# 查看特定容器日志
docker logs lingbase-api
docker logs lingbase-postgres
```

### 问题5: API返回500错误

**解决方案**: 检查环境变量

```bash
ssh root@123.57.62.22

# 检查环境变量文件
cat /opt/lingbase/infra/production/.env.production

# 重新加载环境变量
cd /opt/lingbase
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml up -d --build
```

---

## 🔄 回滚方案

如果部署出现问题，可以快速回滚：

```bash
# SSH到服务器
ssh root@123.57.62.22

# 方法1: 重新构建（如果代码有问题）
cd /opt/lingbase
git reset --hard HEAD~1  # 回退到上一个版本
docker compose -f infra/production/docker-compose.yml up -d --build

# 方法2: 恢复上一个镜像
docker tag lingbase-api:latest lingbase-api:broken
docker tag lingbase-api:previous lingbase-api:latest
docker compose -f infra/production/docker-compose.yml up -d

# 方法3: 恢复数据库（如果需要）
# 查看备份
ls -la /opt/lingbase/backups/postgres/

# 恢复最近的备份
docker exec -i lingbase-postgres psql -U postgres -d lingbase < /opt/lingbase/backups/postgres/latest.dump
```

---

## 📝 部署清单

部署前检查：

- [ ] SSH密钥已配置，可以免密码登录
- [ ] rsync或scp工具可用
- [ ] 本地代码已提交到git
- [ ] 团队协作功能代码已完整（teams.ts, TeamsPanel.tsx等）
- [ ] 数据库迁移文件已创建（005_team_management.sql）
- [ ] 服务器Docker服务正常运行
- [ ] 服务器.env.production配置文件完整

部署后验证：

- [ ] 所有Docker容器正常运行
- [ ] API健康检查通过
- [ ] Dashboard可以访问
- [ ] 团队导航按钮可见
- [ ] 可以邀请成员
- [ ] 数据库表已创建

---

##  最佳实践

1. **部署时间选择**
   - 选择业务低峰期部署
   - 提前通知用户维护窗口

2. **备份策略**
   - 部署前备份数据库
   - 保留最近14天的备份

3. **监控部署**
   - 部署后观察日志30分钟
   - 检查错误率是否上升

4. **灰度发布**（可选）
   - 先在测试环境验证
   - 再部署到生产环境

---

## 📞 支持

如遇问题，请查看：

1. 项目文档: `docs/`
2. 部署配置: `infra/production/`
3. 日志文件: `/opt/lingbase/backups/health/health.log`
4. Docker日志: `docker logs <container-name>`

---

**祝部署顺利！** 🎉
