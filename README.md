# LEXI

## 在线完整网站

[打开 LEXI（Render）](https://lexi-english-learning.onrender.com/) · 前端、Express API、Neon PostgreSQL、英汉词典和私有对象存储已经部署。2026-12-03 使用独立测试账户在公网完成注册、PDF 导入与确认、中文默写、英文听写、练习进度恢复、AI 非模态分屏及退出重登。Render Free 空闲后会休眠，首次打开可能较慢。真实 AI 模型仍关闭，未配置付费 API。公网测试没有迁移本机私人资料。

## GitHub Pages 静态展示

仓库公开后，GitHub Actions 会在每次推送 `main` 时构建并发布 `https://lululuyi-0123.github.io/lexi-english-learning/`。Pages 构建设置 `GITHUB_PAGES_BASE=/lexi-english-learning/` 与 `VITE_STATIC_PREVIEW=true`，只展示项目介绍、功能范围和主题切换。**GitHub Pages 没有 Express、PostgreSQL 或文件存储**，因此线上展示页不提供注册、登录、资料导入、默写、听写或保存记录。完整应用继续按下方步骤在本地运行；前后端源代码和迁移文件仍保留在仓库。Pages 的实际发布状态请以 [TEST_REPORT.md](TEST_REPORT.md) 为准。

个人英语知识积累与训练平台。前端为 React、TypeScript、Vite、Tailwind CSS；后端为 Express、Prisma、PostgreSQL。本地开发使用私有本地文件存储，公网版本使用 Neon 私有对象存储。

练习中心现在完整显示通常长度的中文释义，提示后仍可继续输入；在练习区域按 `Enter` 可跳到下一题，已完成题目可用“上一题”回看。回看保留输入、提示与结果，不会重复提交答题记录；“再次练习”会创建新的尝试。自动回归：`node scripts/practice-regression.mjs`。截图和测试账户的临时数据保存在被 Git 忽略的 `.cache/practice-regression/`，脚本结束会清理测试账户。

生产环境由同一个 Express 服务提供构建后的前端与 `/api`。Render Free 服务连接 Neon Free PostgreSQL 和私有 S3 兼容对象存储；`main` 分支推送会触发自动部署。详情参见 [DEPLOYMENT.md](DEPLOYMENT.md)。

## 在本机启动

已为这台电脑配置独立的 PostgreSQL 16、`lexi` 数据库、专用数据库用户和项目根目录的 `.env`。无需 Docker 或管理员权限。在 PowerShell 中进入本项目目录，依次运行：

```powershell
.\scripts\start-local-db.ps1
npm run db:generate
npx prisma migrate deploy
node scripts/install-dictionary.mjs
npm run dev
```

访问 <http://localhost:5173>；API 地址为 <http://localhost:3001>。按 `Ctrl+C` 停止开发服务器；如需停止数据库，运行 `.\scripts\stop-local-db.ps1`。`npm run build` 进行前后端类型检查与构建，`npm test` 运行单元测试，`node scripts/e2e-api.mjs` 和 `node scripts/e2e-import.mjs` 运行真实数据库与 API 测试。

`install-dictionary.mjs` 从开源 [ECDICT](https://github.com/skywind3000/ECDICT) 获取英汉词典并写入 PostgreSQL。当前本机已有 770,238 条；其他电脑首次迁移后运行一次即可。下载文件保存在不纳入版本控制的 `.cache/dictionary/`，许可文本保存在 `third_party/ECDICT-LICENSE.txt`。词典未安装时导入仍会保留英文候选并标记“待补释义”，不会把它们丢弃。

其他电脑上先安装 Node.js 20+ 和 PostgreSQL 16+，复制 `.env.example` 为 `.env`，创建 PostgreSQL 数据库和账户，设置新的 `DATABASE_URL` 与长随机 `SESSION_SECRET`，再执行上述 Prisma 和启动命令。`scripts/setup-local-db.ps1` 是本机一次性初始化脚本：它要求已下载 EDB PostgreSQL 二进制文件到 `%LOCALAPPDATA%\LEXI\postgres\pgsql`，且 `.env` 和数据目录尚不存在；**不要在已有数据的机器上重跑**。普通开发只需 `start-local-db.ps1`。

本地数据库用户使用最小权限，不能创建 Prisma 的 shadow database。因此本机应用已有迁移时使用 `npx prisma migrate deploy`；开发新迁移需使用具备 `CREATEDB` 权限的开发账户或单独的 shadow database。已有迁移位于 `prisma/migrations/`。

## 使用流程

注册或登录 → 在知识库手工添加、粘贴文本或上传 PDF、DOCX、PPTX、XLSX、TXT、PNG、JPG → 检查导入预览 → 人工确认入库 → 中文默写、听写或已保存语法题 → 错题与到期复习 → 自定义测试和学习分析。

PDF 会逐页提取文字；有文字层的双栏编号词表按表格坐标保留英文和原有中文释义，文字层不可用的页面转入离线 OCR。图片使用本地 Tesseract OCR。普通文本、英文列表、短语列表、中英对照及文章可在没有 AI Key 时生成候选，并用本地词典补全缺失释义。导入页会显示页数、字符数、逐页解析、候选分类、词典匹配、待补释义及重复数量；可查看原始文本、编辑候选、勾选保存或重试。原文释义优先于词典，不会被覆盖。OCR 和词典结果都应在预览中检查，确认前不会入库。复杂语义和语法仍需可选 AI 增强。

用私人文件做回归时，可设置 `LEXI_PRIVATE_PDF` 为本地绝对路径，再运行 `node scripts/e2e-import.mjs`；`node scripts/capture-import-browser.mjs` 会通过真实网页上传并在 `.cache/import-diagnostics/` 保存截图、控制台与请求摘要。私有文件、原始解析文本和截图不要提交到公开仓库。

每日任务从实际知识、到期复习与错题生成。任务可跳过或顺延，跳过不算掌握。语法专项题可以在练习中心关联已有语法知识手工创建。测试可筛选类型、专题、来源、难度，并保存模板。

练习中心先配置模式与范围，再进入单题页面。范围可选多个导入来源、专题、标签、知识类型、收藏、错题、今日待复习及掌握程度；可设置顺序和题量。题量默认是当前范围的**全部可练习知识**，也可选 10、20、30、50、100 或自定义。配置页分别显示范围内知识、可练习知识和本次题量，并说明缺少中文释义等排除原因。同一知识关联多个来源时本次只出现一次。未完成会话的题序、进度、提示、跳过记录和输入草稿会保存，返回页面、刷新、重新登录或重启本地服务后可从“继续上次练习”恢复。练习中按 `Enter` 跳过并进入下一题，按 `Esc` 暂停；答对仍自动跳题，答错不会自动显示答案。首字母、字母数量、音标、词性和例句提示可直接点选。

右侧 AI 助手在桌面宽度超过 1120px 时作为非模态分屏显示，可拖动分隔线调整宽度；较窄窗口使用全屏面板。主页面和 AI 聊天独立滚动。在主页面主动选中文字并复制时，内容会作为可删除的引用加入 AI 输入区；复制本身不会发送消息或保存知识。AI 未配置时仍按“AI 与费用”一节安全降级。私人 PDF 的浏览器回归脚本为 `node scripts/e2e-practice-browser.mjs` 和 `node scripts/e2e-workspace-browser.mjs`，运行前设置 `LEXI_PRIVATE_PDF`；截图保存在不纳入版本控制的 `.cache/practice-diagnostics/` 与 `.cache/workspace-diagnostics/`。

## AI 与费用

默认 `AI_LIVE_ENABLED=false`，`AI_DAILY_REQUEST_LIMIT=0`，`AI_DAILY_TOKEN_LIMIT=0`，任何真实模型调用均被禁止。服务器环境变量可配置通义千问、DeepSeek、Gemini 或自定义 OpenAI 兼容接口；备用模型必须同时配置并将 `AI_FALLBACK_AUTHORIZED=true` 才可切换。每次尝试在数据库预留请求次数和保守 Token 上限，超额暂停。供应商的实时免费额度无法可靠查询，启用前还需在供应商控制台设置消费限制。当前没有真实 API Key，真实模型连接**尚未验证**。密钥只在服务器 `.env` 中保存，设置页只显示服务状态。

## 数据与部署

`.env`、`uploads/`、`.cache/` 和构建目录均在 `.gitignore`。原始文件经鉴权路由下载；`StorageAdapter` 包含本地和 S3 兼容实现，公网的 Neon 私有桶已用 PDF 上传和鉴权下载验证。OSS/COS 仍需单独联调。个人数据可以在设置页导出 JSON；数据库与原始文件的完整备份请按 [DEPLOYMENT.md](DEPLOYMENT.md) 操作。

功能与限制见 [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md)，待办见 [TASKS.md](TASKS.md)，实际测试记录见 [TEST_REPORT.md](TEST_REPORT.md)。
