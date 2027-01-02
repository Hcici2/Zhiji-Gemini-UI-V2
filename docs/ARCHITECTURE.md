# 知己 ZHIJI · 系统架构与核心技术决策文档

> 本文保留早期目标架构。当前运行与待验范围以[产品记录](ZHIJI_PRODUCT_BRIEF.md#双端互通与待办清单)为准。前端记录使用 localStorage，附件原件使用 IndexedDB，服务端运行 Node SQLite。PostgreSQL、Redis、端侧 SQLite、分块迁移和生产部署属于后续方案。

当前分支的 `reading_progress` 记录以设备和文件身份区分，`sync/pull` 同时返回待接收计时摘要。独立接口 `POST /api/v1/timer-transfer` 负责提交、领取和确认。领取锁定接收设备，本机持久化完成后才清空服务端正文，重试复用转交 ID。见[计时接续](../src/services/sync/timerTransfer.ts)。

`soft_delete` 可携带已同步版本的回收项。发送前先比对本机资料与已确认摘要，忽略旧回收项和草稿。恢复按原 ID 发送 `upsert`。用户明确确认清理后才排队 `purge`，不通过本机缺少文件推断永久删除。清理并不擦除历史日志或云端原件。详见[回收项处理](../src/services/sync/trash.ts)。

计划与打卡共用 `todo_habit`，工作片段和成果保存在独立的 `focus_session`。回收计划、用时和复盘时先写回收副本，再从主数据移除。恢复时先写主数据，之后再清掉回收项。写入失败尝试回退。两个存储键不构成原子事务，突然断电可能留下同 ID 的两份记录，恢复前会拒绝覆盖。

笔记草稿保存在本机，按资料空间和笔记 ID 区分，保留编辑起点的字段摘要。长篇复盘沿用本机共用存储，编辑草稿按复盘 ID 分开，另有一份新建草稿。旧单键内容在新键成功写入后迁移。恢复时如原文缺失、版本改变或旧草稿缺少起点摘要，只允许另存副本。

[普通速记草稿](../src/store/captureDraft.ts)以 `zhiji-capture-v1:<workspace>` 保存文字和已有附件 ID。新选的 File 仅在内存中保留。[收集入口](../src/components/CaptureHub.vue)分发普通速记、桌面拖放和系统分享。拖放导入复用 MaterialImport，速记的多份新附件按内容复用原件，写入新文件后再提交一条笔记，提交失败时清理本次新增的副本。收集箱归属沿用 category，以「收集箱」与「已整理」区分。整理与关联项目一起持久化，写入失败回滚。

[录音](../src/components/VoiceRecorder.vue)在用户主动开始后申请麦克风，使用 MediaRecorder 和当前环境支持的音频格式。暂停时禁用音轨，结束、组件销毁和后台切换时释放采集资源。音频、配图和其他附件共用 captureFiles 的查重与回滚逻辑，项目记录类型与来源随同一条笔记提交。新工具打开期间，系统分享留在待确认队列。

[网页处理](../src/services/webClip.ts)在设备上执行。请求遵循浏览器跨域限制，省略凭据和来源页，不经账号服务器转发。仅将 HTML 放入未挂载的 template，从中提取文字和图片地址。MHTML 解析覆盖常见单文件网页的正文与内嵌图片，未实现通用邮件和多层归档解析。远程同源图片须额外点击，阅读时使用本机副本。保存前的预览只在当前组件内保留。

[Android 分享接收](../android/app/src/main/java/app/zhiji/mobile/ShareInboxPlugin.java)从 BridgeActivity 的冷启动及新 Intent 接收 SEND 与 SEND_MULTIPLE，使用内存队列等待逐条确认。只接受具备读取授权的 content URI，文件名与大小用于预览。点击保存后客户端通过 Capacitor 读取并核对大小，原始 URI 不写入知识库。未确认的分享不会自动上传。桌面壳关闭 Tauri 的原生拖放拦截，使 WebView 可接收浏览器文件事件。原生 Windows 窗口仍需构建验证。

项目表单由 [projectDrafts](../src/store/projectDrafts.ts) 单独暂存。存储键以 `zhiji-project-draft-v1:` 和资料空间开头，项目、表单、资料和资料夹 ID 共同区分草稿。速记只保存已有附件的 ID。草稿不参与同步和备份。编辑时比较当前字段与本机起始值，收到同字段更新须人工选择，删除原件时保留草稿。尚未收到的离线冲突按原有同步规则处理。

项目归档历史保存在 `ProjectData.closures`，随项目笔记同步和备份。仅最后一条可缺少重开时间。旧项目缺少历史时视为进行中。每条记录可带归档时的本层资料、关联计划、成果数和已保存用时，旧记录没有统计时不按今天的数据推算。重开只填写最后一次重开时间。归档不会修改计划、子项目或原件。

附件与笔记可分别回收。移走附件会从当前笔记暂时移除引用，附件的 `linkedNoteIds` 保留待恢复关系。若附件先恢复，笔记随后恢复时也会检查这份反向引用。[知识库状态](../src/store/useKnowledgeWorkspace.ts)区分可打开的活跃引用和回收站中保留的引用。批量移入回收站一次落盘，失败回滚。收到远端恢复时按附件 ID 和校验值沿用本机回收项的副本与封面状态。文件本身由各设备单独保存，未下载的设备仍需传输或补回。

重叠用时的待确认状态在各端[按片段推导](../src/utils/timeOverlaps.ts)，同步和备份只传原始记录及确认结果。

原件使用 [originals 路由](../server/src/routes/originals.ts)按账号查验访问范围，单份最多 256 MiB。GET 查询状态和分片，POST 上传。服务端与接收端都校验完整内容。已上传原件和未完成的分片独立于资料记录，删除资料不会自动回收这些文件。

---

## 1. 四大核心技术决策（早期规划）

| 决策维度 | 最终选型 | 选型理由 |
|---|---|---|
| **1. 后端技术栈** | **TypeScript + Fastify + Prisma ORM + PostgreSQL + Redis + S3/OSS 兼容存储** | 与现有 Vue 3 + TypeScript 前端同语言，前后端共享核心领域类型与 Zod 校验 Schema，零类型错位；Fastify 高吞吐低内存，PostgreSQL 原生支持事务、JSONB 与同步游标索引。 |
| **2. 多端打包路线** | **pnpm Monorepo + Vue 3 核心复用 + Tauri 2.0（桌面）+ Capacitor 7（手机）+ Web PWA** | 现有 12 个视图与自研组件库可复用 90%+；Tauri 2.0 桌面安装包仅 ~10–15MB 且原生集成 SQLite/托盘/快捷键；Capacitor 插件生态成熟，直接覆盖 iOS/Android 离线库、系统分享、本地通知与生物识别。 |
| **3. 部署与同步架构** | **Offline-First（端侧 SQLite + 增量 Cursor Pull/Push + WebSocket 实时唤醒）+ Docker Compose 部署** | 断网照常写作、勾选与计时，联网毫秒级增量同步；冲突绝不静默覆盖，直连前端已内置的三方裁决界面；Docker Compose 同时支持云服务器公网多端同步与个人私有化部署。 |
| **4. 隐私与加密方案** | **分层务实安全（TLS 1.3 + Argon2id + 设备级 Refresh Token + 客户端 AES-256-GCM 加密备份 + E2EE 预留）** | 兼顾“开箱即用的跨端全文检索与同步体验”与“本地加密归档不锁死”；数据表统一预留 `encrypted_envelope`，二期可无缝开启私密笔记本端到端加密。 |

---

## 2. 目标 Monorepo 目录规划

随着后端与多端宿主引入，仓库将平滑演进为如下结构（保留当前前端全部代码与 Git 历史）：

```text
Zhiji-Gemini-UI-V2/
├── apps/
│   ├── web/              # Vue 3 + Vite 主前端应用（桌面/手机共享核心页面）
│   ├── server/           # Fastify + Prisma 后端 API 与 WebSocket 同步服务
│   ├── desktop/          # Tauri 2.0 宿主（Windows / macOS 托盘、快捷键、SQLite）
│   └── mobile/           # Capacitor 7 宿主（iOS / Android 原生壳与插件桥接）
├── packages/
│   ├── core/             # 跨端共享：领域类型、Zod 校验、日期/热力图算法、同步协议、WebCrypto 加密
│   └── ui/               # 跨端共享：知己设计 Token、森林绿浅深主题、Zh* 自研组件库
├── docker/               # Docker Compose（PostgreSQL + Redis + MinIO + Server）
├── docs/                 # 正式软件文档（架构、产品手册、手机端设计、部署指南）
└── scripts/              # 自动化校验、发版与数据库迁移脚本
```

---

## 3. 核心数据模型与同步字段规范（PostgreSQL & 端侧 SQLite）

### 3.1 通用同步元字段
以下 8 张业务表——`notes`（知识笔记）、`reviews`（个人复盘）、`tasks`（待办任务）、`focus_sessions`（专注记录）、`bookmarks`（网站收藏）、`attachments`（附件元数据）、`review_templates`（复盘模板）、`saved_filters`（常用筛选）——**全部统一包含同步元字段**：

```sql
id                 UUID PRIMARY KEY,
user_id            UUID NOT NULL,
space_id           UUID NOT NULL,
version            BIGINT NOT NULL DEFAULT 1,   -- 乐观锁版本号
sync_seq           BIGINT NOT NULL DEFAULT 0,   -- 服务端单调递增游标
updated_at         TIMESTAMPTZ NOT NULL,
updated_by_device  UUID NOT NULL,
deleted_at         TIMESTAMPTZ NULL,            -- 软删除（进入回收站）
purged_at          TIMESTAMPTZ NULL,            -- 彻底清除墓碑（通知其他端清理）
content_hash       VARCHAR(64) NOT NULL,        -- SHA-256 摘要，防重复写入
encrypted_envelope TEXT NULL                    -- 预留：二期可选端到端加密载荷
```

### 3.2 账号、设备与同步流水表
- `users`：`id`, `email`, `password_hash` (Argon2id), `display_name`, `avatar_url`, `settings_json`, `created_at`
- `devices`：`id`, `user_id`, `device_name`, `platform` (`web`/`windows`/`macos`/`ios`/`android`), `refresh_token_hash`, `push_token`, `last_seen_at`, `revoked_at`
- `sync_changes`：`seq` (BIGSERIAL PK), `user_id`, `entity_type`, `entity_id`, `operation` (`upsert`/`soft_delete`/`purge`), `version`, `changed_at`, `source_device_id`
- `attachment_blobs`：`sha256` (PK，全局去重), `object_key`, `mime_type`, `size_bytes`, `created_at`

---

## 4. 电脑端 ↔ 手机端「本地优先」双向同步协议

当前[同步引擎](../src/services/sync/autoSyncEngine.ts)按服务与用户绑定本机个人空间。显式启用后先拉取全部未消费页，比较已确认的版本号、内容摘要和本机记录，按批推送，再拉取并核对结果。推送和拉取每批最多 200 条。无法安全合并时保留本机和服务器快照等待选择。旧版无账号归属的队列与游标不复用。下方时序与附件策略只作历史设计对照。

[字段合并](../src/services/sync/fieldMerge.ts)仅用于资料、项目和附件引用。按已确认的服务端记录建立字段摘要，旧索引只在整条摘要吻合时补齐。对比共同版本、本机和远端，取仅一端修改的字段。合并项目成员时，扣除新增成员及对应元数据后，两端都须与原列表及元数据一致。附件引用和反向引用要求原列表为前缀。归档、重开、删除对编辑、未知字段差异、未裁决冲突不自动合并。新基线指向收到的远端版本，合并结果按该版本提交，只有服务确认后才推进基线。

[原件传输](../src/services/sync/originals.ts)用服务端已收长度恢复上传。下载只扫描当前服务、账号和文件校验值对应的 IndexedDB 键，按连续且长度正确的分片显示进度。下载完成后校验整份内容，完成本机副本写入后清理分片。状态展示不会自动发起原件传输。

### 4.1 同步时序图
```mermaid
sequenceDiagram
  participant ClientA as 电脑端 / 手机端 A
  participant LocalDB as 本地 SQLite + Oplog
  participant Server as 知己同步服务 (Fastify + PG)
  participant WS as WebSocket 推送通道
  participant ClientB as 另一端设备 B

  ClientA->>LocalDB: 1. 立即写入本地库 + 记录 pending_ops (0ms 响应)
  ClientA->>Server: 2. POST /api/v1/sync/push (ops[], base_version)
  alt base_version == 服务端 version
    Server->>Server: 3. 事务落库 + version+1 + 分配 sync_seq
    Server-->>ClientA: 4. 返回 accepted[] 与新 sync_seq
    Server->>WS: 5. 推送 { type: "sync_wake", seq }
    WS->>ClientB: 6. 唤醒设备 B
    ClientB->>Server: 7. GET /api/v1/sync/pull?since=last_seq
    Server-->>ClientB: 8. 返回增量变更包
    ClientB->>ClientB: 9. 合并到本地 SQLite 并无感刷新 UI
  else base_version != 服务端 version（发生并发冲突）
    Server-->>ClientA: 4b. 返回 conflicts[]（含远端最新快照）
    ClientA->>ClientA: 5b. 标记冲突并弹出三方裁决（保留本机/采纳远端/合并）
  end
```

### 4.2 附件大文件同步策略
1. **元数据先行**：笔记正文与附件元数据随主同步流即时到达各端。
2. **秒传去重**：上传前客户端计算文件 `SHA-256`，若服务端已存在相同哈希则跳过上传直接绑定引用。
3. **直传对象存储**：客户端请求 `/api/v1/attachments/presign-upload` 获取短效预签名 URL，直接上传至 S3/OSS/MinIO，不经过业务服务器中转带宽。
4. **移动端按需下载**：手机端先展示缩略图与文件名，点击查看原图/PDF 时再按需下载并缓存至本地应用目录。

---

## 5. REST API 与 WebSocket 契约总览

| 模块 | 核心接口 | 说明 |
|---|---|---|
| **认证与设备** | `POST /api/v1/auth/register` · `/login` · `/refresh` · `/logout`<br>`GET /api/v1/devices` · `DELETE /api/v1/devices/:id` | 注册登录、刷新令牌、查看已授权设备并远程吊销 |
| **增量同步** | `POST /api/v1/sync/push` · `GET /api/v1/sync/pull?since=&limit=`<br>`WS /api/v1/sync/ws` | 批量推送本地变更、游标增量拉取、多端实时唤醒 |
| **附件存储** | `POST /api/v1/attachments/presign-upload`<br>`GET /api/v1/attachments/:id/download-url` | 哈希校验秒传、预签名直传与受控下载 |
| **备份与导出** | `POST /api/v1/export/archive` · 客户端本地 WebCrypto 加解密 | 一键导出 Markdown + JSON 全量归档，防止平台锁死 |
| **健康与版本** | `GET /api/v1/health` · `GET /api/v1/releases/latest` | 服务探活、桌面端与手机端版本更新检查 |

---

## 6. 安全与隐私基线
1. **密码安全**：严格使用 `Argon2id`（加随机盐）存储密码，登录接口内置 Redis 滑动窗口限流防撞库。
2. **令牌机制**：`Access Token`（15 分钟）+ 绑定 `device_id` 的 `Refresh Token`（30 天，轮换机制防重放）；撤销设备即刻失效。
3. **本地加密备份**：客户端直接使用浏览器/系统原生 `WebCrypto API`（`PBKDF2-SHA256` 派生密钥 + `AES-256-GCM` 认证加密）生成 `.zhiji-backup` 文件，口令绝不上传服务器。
4. **数据主权**：任何用户随时可一键导出全量标准 Markdown 笔记与 JSON 元数据，或一键注销账号并物理清除云端数据。

---

## 7. 四阶段实施路线
- **Phase 1（前端底座收口 + 后端核心服务）**：统一 `ZhConfirmDialog`、抽象 `StorageAdapter`、搭建 `apps/server`（Fastify + Prisma + PostgreSQL + Redis + Docker Compose）、跑通真实账号/设备/增量同步与 Web 端双窗口实时同步。
- **Phase 2（电脑端桌面软件）**：引入 `Tauri 2.0`（`apps/desktop`），接入本地 SQLite + FTS5 全文搜索、系统托盘、全局速记快捷键与自动更新，产出 Windows `.exe` 与 macOS `.dmg`。
- **Phase 3（手机端 App 与双端互传）**：引入 `Capacitor 7`（`apps/mobile`），落地手机端专属底部导航与手势、系统分享剪藏、后台精准专注计时与本地通知、生物识别锁，跑通电脑↔手机实时与离线双向同步。
- **Phase 4（公测加固与正式发版）**：CI/CD 自动构建签名包、崩溃监控、数据库自动备份与恢复演练、应用商店上架与官网分发。
