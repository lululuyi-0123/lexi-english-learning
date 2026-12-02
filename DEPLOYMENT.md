# 部署与备份说明

## GitHub Pages 静态展示

`.github/workflows/pages.yml` 在 `main` 推送时运行 `npm ci` 和 `npm run build`，将 `dist/` 发布到 GitHub Pages。构建环境设置仓库子路径和静态展示标记，避免资源路径错误或无后端时显示无法使用的登录入口。此页面只是项目介绍；注册、资料导入、练习、学习记录等功能仍需要 Express、PostgreSQL、词典和持久文件存储。GitHub Pages 不提供这些服务。以后如果部署完整应用，使用独立的全栈部署，不要把 Pages 链接当作可用学习网站。

当前交付是本地开发版本，尚无经验证的公网网址。生产部署前准备 HTTPS、Node.js、PostgreSQL、私有对象存储与备份位置；如在中国大陆公开提供服务，先核实适用的备案和数据合规要求。不要把本地私人数据库上传到第三方云服务；初次上线使用空数据库与独立测试账户。

## 免费部署候选（尚未执行）

`render.yaml` 在 Render Free 上构建前后端并由 Express 同源提供页面和 API；生产环境设置 `DATABASE_URL`、`SESSION_SECRET`、`STORAGE_DRIVER=s3`、`S3_BUCKET`、`S3_REGION`、`S3_ENDPOINT`、`S3_ACCESS_KEY_ID`、`S3_SECRET_ACCESS_KEY`。云端 PostgreSQL 可选 Neon Free；文件桶需私有 S3 兼容服务。部署后执行 Prisma 迁移、初始化 ECDICT，再检查 `/api/health`。先在平台核对账户额度和付费开关，不授权自动升级。Render Free 会休眠、文件系统非持久；因此原始上传文件必须放对象存储，数据库不能用会过期的临时实例。免费服务的中国大陆可达性尚未实际验证。

代码推送后，Render 的 GitHub 连接可配置自动部署。若没有云平台账户或私有仓库访问授权，模板不能自动创建公网服务。上线后用两个临时账户完成注册、导入、练习、隔离、登出重登及重启测试，再公开访问链接。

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
