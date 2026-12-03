# 部署与备份说明

## GitHub Pages 静态展示

`.github/workflows/pages.yml` 在 `main` 推送时运行 `npm ci` 和 `npm run build`，将 `dist/` 发布到 GitHub Pages。构建环境设置仓库子路径和静态展示标记，避免资源路径错误或无后端时显示无法使用的登录入口。此页面只是项目介绍；注册、资料导入、练习、学习记录等功能仍需要 Express、PostgreSQL、词典和持久文件存储。GitHub Pages 不提供这些服务。以后如果部署完整应用，使用独立的全栈部署，不要把 Pages 链接当作可用学习网站。

完整网站已在 [Render](https://lexi-english-learning.onrender.com/) 上线。它使用 Render 提供的 HTTPS 域名；如将来在中国大陆正式公开提供服务，应核实适用的备案和数据合规要求。本地私人数据库和资料没有迁移，云端从空数据库及独立测试账户开始。

## Render + Neon 免费部署

Render Web Service 使用 `main`、Node、Ohio、Free（$0/月）。构建命令：`npm ci --include=dev && npm run db:generate && npm run build`；启动命令：`npx prisma migrate deploy && node scripts/install-dictionary.mjs && npm start`；健康检查 `/api/health`。Express 同源提供前端与 API。Neon Free 项目提供 PostgreSQL 和私有 `lexi-uploads` 对象存储桶。生产环境使用 `DATABASE_URL`（Neon 直连 URL）、`SESSION_SECRET`、`STORAGE_DRIVER=s3`、`S3_BUCKET=lexi-uploads`、`S3_REGION=us-east-2`、`S3_ENDPOINT`、`S3_ACCESS_KEY_ID`、`S3_SECRET_ACCESS_KEY`、`S3_FORCE_PATH_STYLE=true`。真实值只保存在 Render 私有环境变量，不进 Git、前端或 `.env.example`。

首次部署已完成 Prisma 迁移、ECDICT 初始化，`/api/health` 返回 200。公网浏览器完成注册、合成 PDF 上传与解析、知识入库、默写与听写、退出重登和进度恢复；原始文件经鉴权路由从私有桶读回。Render Billing 部署前显示 Hobby、无银行卡、无待付费用；实例保持 Free，不授权自动升级。Render Free 空闲后会休眠，文件系统非持久，因此原始上传文件放 Neon 私有桶；数据库未采用 30 天到期的 Render Free PostgreSQL。尚未演练实例重启后的文件读取、数据库备份恢复或中国大陆不同网络可达性。

Render 的 Auto-Deploy 设置为 On Commit；向 GitHub `main` 推送会触发新部署。部署状态以 Render Dashboard 为准，部署完成后访问 `/api/health` 并抽查注册、资料导入和练习。当前公网 E2E 使用独立合成测试账户，第二账户隔离与服务重启后的持久性尚未在云端复核。切勿将本地私人数据库直接导入 Neon。

## 建议路径

1. 在阿里云或腾讯云创建网络隔离的托管 PostgreSQL，建立权限最小的 LEXI 账户，配置强密码与自动快照。
2. 在服务器设置环境变量：`DATABASE_URL`、`SESSION_SECRET`、`WEB_ORIGIN`、上传限制、可选的 AI 配置。不要把 `.env` 放入前端构建或 Git 仓库。
3. 部署代码并执行 `npm ci`、`npx prisma migrate deploy`、`npm run db:generate`、`npm run build`，以受进程管理的 `npm start` 运行 API；静态站点使用 `dist/`，通过 HTTPS 同源反向代理 `/api`。
4. 文件存储接口在 `server/storage.ts`。本地 `STORAGE_DRIVER=local` 已验证；`STORAGE_DRIVER=s3` 已实现私有 S3 兼容适配器，但尚未获得真实云桶凭据做集成验证。OSS/COS 若使用兼容接口，仍须测试私有权限、历史文件迁移和回滚。
5. 配置监控、限流、日志轮换、健康检查与数据库连接池；用第二个账户复核数据隔离和文件权限。

## AI 服务启用

默认关闭。配置供应商密钥和模型后，明确设置 `AI_LIVE_ENABLED=true`、正数 `AI_DAILY_REQUEST_LIMIT` 与 `AI_DAILY_TOKEN_LIMIT`。备用模型还需要 `AI_FALLBACK_PROVIDER` 和 `AI_FALLBACK_AUTHORIZED=true`。每个请求可能在重试/回退中多次计费，务必同时在供应商控制台设置消费上限；无法确认免费额度时继续保持关闭。

## 备份和恢复

开发机 PostgreSQL 工具位于 `%LOCALAPPDATA%\LEXI\postgres\pgsql\bin`。使用具备读取权限的账户执行 `pg_dump -Fc` 备份 `lexi` 数据库，并同时备份项目 `uploads/` 文件夹；两者属于同一恢复点。备份文件需加密并限制访问。恢复时先创建空数据库，使用 `pg_restore` 导入，再恢复对应 `uploads/`；重新设置 `.env` 并运行 `prisma migrate deploy`。设置页 JSON 导出仅是用户数据副本，不包含原始上传文件，不能替代完整备份。生产环境应定期执行并演练恢复。
