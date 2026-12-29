# 知己 ZHIJI · 全端软件工程开发规范（主研发工作区）

## 产品与设计接续

先读 [docs/ZHIJI_PRODUCT_BRIEF.md](docs/ZHIJI_PRODUCT_BRIEF.md) 顶部的当前方案和末尾的决策变更记录。文中包含无需看图即可读取的双端布局、原主题变量、未定事项与验证范围。旧交付材料和图稿提示词仅作背景。涉及待办与计时时，再读[待办与计时交接记录](docs/TODO_REDESIGN_HANDOFF.md)第四、五节。

## 1. 项目定位与当前阶段
本工程（`E:\AIProjects\Zhiji-Gemini-UI-V2`）为 **知己 ZHIJI（个人知识与成长空间）** 的正式全栈与多端软件主仓库，对应 GitHub 公开仓库：
- **GitHub 仓库**：`https://github.com/Hcici2/Zhiji-Gemini-UI-V2`
- **当前阶段**：前端 UI V2.0（Vue 3 + TypeScript + Vite 6）已完成全模块实测验收，正式进入 **全端软件化阶段（后端服务 + 电脑端 Tauri 2.0 + 手机端 Capacitor iOS/Android + 离线优先双向同步）**。

## 2. 已锁定的 4 项核心架构决策
1. **后端技术栈**：TypeScript + Fastify + Prisma ORM + PostgreSQL + Redis + S3/OSS 兼容对象存储（与前端共享 `packages/core` 类型与 Zod 校验）。
2. **多端打包路线**：pnpm Monorepo + 核心 Vue 3 UI 90%+ 复用 + **Tauri 2.0**（Windows/macOS 桌面端）+ **Capacitor 7**（iOS/Android 手机端）+ Web PWA。
3. **部署与同步架构**：**Offline-First**（端侧 SQLite 优先写入 + 增量 Cursor Pull/Push + WebSocket 实时唤醒 + 三方冲突裁决），后端提供 **Docker Compose** 一键部署（同时支持云服务器公网多端同步与个人私有化自托管）。
4. **隐私与加密方案**：全链路 TLS 1.3 + Argon2id 密码哈希 + 可吊销设备 Refresh Token + 客户端真 WebCrypto（PBKDF2 + AES-256-GCM）加密备份；数据模型预留 `encrypted_envelope` 以平滑支持二期“私密空间可选端到端加密（E2EE）”。

## 3. 工程边界与安全禁令
- **隔离旧目录**：不修改无关目录 `E:\AIProjects\ZhijiKnowledgeHub-UI-V2`。
- **绝不泄露密钥**：严禁将真实数据库密码、JWT Secret、OSS 密钥或用户真实私人数据提交到 Git；所有环境配置使用 `.env`（已加入 `.gitignore`）并提供 `.env.example`。
- **保持设计语言一致**。沿用现有主题变量与自定义组件。首页布局、配色决策与待验证状态以[产品方案](docs/ZHIJI_PRODUCT_BRIEF.md)为准。

## 4. 强制 GitHub 实时同步纪律（每次修改必须执行）
每次完成一个功能调整、缺陷修复或文档更新，必须按顺序执行：
1. **验证通过**：运行对应测试（`npm run test:core` / 后端单测 / 构建 `npm run build`），确保零报错。
2. **清晰提交**：使用语义化提交信息（`feat:` / `fix:` / `refactor:` / `docs:` / `chore:`）提交至本地分支。
3. **同步到 GitHub**。核对当前工作分支及远端分支，按用户指定范围推送。方案同步限于方案所在分支，合入 main 需用户另行确认。
4. **同步进度记录**：更新 `DEVELOPMENT_STATUS.md` 与 `CHANGELOG.md`。

## 5. 文档索引
- 架构设计与同步协议：[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- 产品使用手册：[docs/PRODUCT_MANUAL.md](./docs/PRODUCT_MANUAL.md)
- 手机端设计规范：[docs/MOBILE_DESIGN.md](./docs/MOBILE_DESIGN.md)
- 版本更新日志：[CHANGELOG.md](./CHANGELOG.md)
- 开发进度追踪：[DEVELOPMENT_STATUS.md](./DEVELOPMENT_STATUS.md)
