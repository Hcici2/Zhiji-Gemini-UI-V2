# 知己 ZHIJI · 开发进度记录（DEVELOPMENT_STATUS）

> **主仓库地址**：https://github.com/Hcici2/Zhiji-Gemini-UI-V2  
> **当前分支**：`main`（已与 `origin/main` 同步）  
> **同步纪律**：每次有效调整经测试构建通过后，必须立即提交并推送到 GitHub。

---

## 1. 已完成里程碑

- [x] **Checkpoint 1（`ui-v2-checkpoint1`）**：核心算法修正、动态日期与 53 周热力图、森林绿浅深主题与四段式导航基线。
- [x] **Checkpoint 2（`ui-v2-checkpoint2-final`）**：完成全部 12 个业务视图、全站自研组件库（`ZhSelect` / `ZhDatePicker` / `ZhRichEditor` / `ZhMarkdownView`）、60 刻度精密计时器、三方冲突裁决面板、5/5 核心算法测试与 12/12 浏览器端到端全功能实测。
- [x] **GitHub 主仓库建立与软件文档体系落地**：
  - 已推送全部代码、分支与里程碑标签至 `Hcici2/Zhiji-Gemini-UI-V2`。
  - 已锁定 4 项全端架构决策并落盘 `docs/ARCHITECTURE.md`、`docs/PRODUCT_MANUAL.md`、`docs/MOBILE_DESIGN.md`、`CHANGELOG.md`、正式版 `README.md` 与 `GEMINI.md`。

---

## 2. 当前所处阶段：Phase 1（前端底座收口 + 后端核心服务）

### Phase 1 进度清单
1. **前端软件化底座收口**：
   - [x] 新增统一自研确认弹窗 `ZhConfirmDialog.vue` 与 `useConfirmDialog.ts`，替换全站 8 个视图共 16 处原生 `window.confirm`（支持磨砂玻璃浮层、浅深主题、危险态默认聚焦取消、`Esc`/`Enter` 键盘操作与移动端 44px 触控热区）。
   - [x] 抽象前端 `StorageAdapter`（同步 `LocalStorageAdapter` + 大容量异步 `IndexedDBAdapter` + 持久化设备 ID）、离线变更队列 `syncQueue`（支持同实体多次离线编辑自动合并并保留 `baseVersion`）与真 WebCrypto `PBKDF2 + AES-256-GCM` 客户端加密备份引擎，核心测试扩充至 7/7 套件通过；同步修复 `App.vue` 中 `Esc` 与确认弹窗层级冲突。
2. **后端工程初始化（`server/`）**：
   - [x] 搭建 TypeScript + Fastify 5 + WebSocket + RateLimit + Zod 后端骨架（`server/`）、生产级 Prisma PostgreSQL Schema（`server/prisma/schema.prisma`）与 Docker Compose 编排（PostgreSQL 16 + Redis 7 + MinIO），`/api/v1/health` 与 `/api/v1/meta` 实测 `200 OK` 通过。
   - [x] 实现核心模块：`scrypt` 加盐密码哈希 + HMAC-SHA256 JWT / Refresh Token 轮换、设备授权与远程吊销、Node 24 原生 SQLite 事务存储（WAL 模式）、`/api/v1/sync/push` & `/api/v1/sync/pull` 增量同步与乐观锁冲突检测、WebSocket 实时唤醒与跨端专注状态广播，后端 7/7 集成测试全部通过。
3. **前后端真实联调**：
   - 将前端 4 大 Mock 域平滑切换为真实后端 API，验证双浏览器/多设备实时双向同步与冲突裁决。

---

## 3. 后续阶段预览
- **Phase 2**：Tauri 2.0 电脑端软件封装（Windows / macOS + 本地 SQLite + 系统托盘与全局快捷键）。
- **Phase 3**：Capacitor 7 手机端 App（iOS / Android 专属底部导航、系统剪藏、后台精准专注计时与电脑端实时互传）。
- **Phase 4**：自动化 CI/CD 打包签名、安全加固、备份恢复演练与正式发版上架。
