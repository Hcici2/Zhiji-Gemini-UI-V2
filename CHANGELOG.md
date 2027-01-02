# 更新日志（Changelog）

本项目遵循语义化版本规范（Semantic Versioning），每次有效功能推进与修复均同步提交并推送至 GitHub。

---

## [Unreleased] - 全端软件化与多端同步阶段
### 离线修改和文件续传
- 项目和资料可自动合并互不冲突的修改，包括各自添加的记录和附件。「账号与同步」可对照两端的下一步、正文差异及附件。
- 传输中断后重开资料，可查看已保存的进度并继续上传或下载。已下载完但尚未保存的分片可再次校验后保存。

### 项目资料与原件恢复
- 笔记中可直接恢复移入回收站的附件。附件与笔记先后移走时，分别恢复可接回原有引用。
- 附件管理只列出能打开的笔记，回收站内仍需使用的文件不会被无引用清理选中。批量移动失败会回滚。
- 恢复时保留同一设备已保存的原件和封面状态。重新导入同内容文件时可为已有资料补回本机副本，沿用原 ID 与阅读进度。

### 项目草稿与结项回顾
- 新建项目、记一笔、下一步、子项目、改名、资料夹和结项回顾均可暂存在本机。收到同字段修改时可核对后再保存，项目被删除后仍可取回输入。
- 支持归档、重开、搜索历次回顾和选择回顾交接。归档时记录本层资料、计划、成果数量及已保存用时，保留原件与子项目。
- 项目可移入回收站并按原 ID 恢复。批量删除前核对原件是否已变，保存失败时恢复原列表。

### 计划与用时恢复、长篇复盘草稿
- 计划随打卡一起回收，用时可逐条恢复。保留原 ID、工作片段和成果，支持同账号已同步版本跨设备恢复。
- 新建长文和每篇已有复盘分别暂存。原文有变化时可对照并另存副本。保存失败保留编辑内容。
- 手机回收站去掉重复标题，计划详情隐藏和标题相同的备注。复盘模板按需展开，复盘列表按设备当地时间显示创建时刻。

### 草稿保护、误删恢复与用时核对
- 知识库按笔记分别保存本机草稿。原文变化时可对照和另存，移除原文后可从「更多」找回草稿。
- 已同步的记录可跨设备恢复。恢复保留原 ID，避免重复覆盖。
- 计划时间统计按工作片段核对重叠，排除暂停间隔，保留成果。
- 「我的」新增存储空间，统计本机文件并可手动清理未完成下载。

### 换设备继续计时和阅读
- 计时窗可暂停并转交。「今天」显示待接收或取回的计时。断网可重试，等待时间不计入成果用时。
- 开启个人同步后，阅读器支持手动上传或下载原件，单文件上限 256 MB。按 4 MB 分片续传并校验完整内容。
- PDF 页码和音视频进度随记录同步，已打开的阅读器提示接续。加密备份包含进度，原件仍应单独保存。

### 双端记录、离线冲突和备份恢复
- 个人空间显式启用双向同步。合并手动和自动路径，加入新版计划、打卡和附件信息，支持多批传输和离线冲突确认。删除模拟配对与同步成功提示。
- 新安装空白起步，已有内容保留。两端从其他页点击知识库回到资料，可以直接搜索。同步更新计划时，已打开的详情按 ID 接续。
- 加密备份支持按类型预览与合并。Android 导出通过系统文件选择器，偏好 JSON 不再携带访问口令。移除未实现的自动清理与模拟应用升级入口。
- [双端操作与未完成项](docs/ZHIJI_PRODUCT_BRIEF.md#双端互通与待办清单)记录验证范围和后续建议。

### 五个分区与跨页操作
- 统一今天、计划、知识库、复盘和我的标题与操作区。小屏日历可分行显示，统计无记录时收起空图表和排行。
- 知识库默认跳过旧空白笔记，有此类笔记时可从「更多」找回。全局搜索支持方向键选择、回车打开和 Esc 关闭。
- 复盘详情减少重复标题，按内容显示目录和当日计划。新增[从项目计时到月度回看的双端实测记录](docs/ZHIJI_PRODUCT_BRIEF.md#五区界面与跨页使用)。

### 我的、成长数据与设置
- [个人页](docs/ZHIJI_PRODUCT_BRIEF.md#我的与成长数据实装)按内容显示摘要。成长数据可按月查看已保存的计划用时、打卡、项目进展、新增资料和复盘，按年查看复盘足迹和筛选历史。
- 外观、个人资料、系统、备份、数据分组展示。恢复时校验知识库资料并去重，写入失败保留原列表。修复中等宽度窗口在二级页面看不到导航菜单的问题。

### 每日复盘与足迹引用
- [复盘页](docs/ZHIJI_PRODUCT_BRIEF.md#每日复盘与足迹引用)汇总打卡、计划用时、项目进展、资料和速记，支持手动选择引用。空白日收起足迹面板。
- 短复盘支持选填问题和明天想做的事，草稿按资料空间保存在本机，支持刷新恢复、确认放弃和保存失败重试。
- 历史复盘保留检索与原有视图，按需展开筛选。保留长文编辑器和周期模板。

### 今天首页
- [电脑与手机](docs/ZHIJI_PRODUCT_BRIEF.md#今天首页精简实装)收起空卡片、零统计和空栏。长清单优先展示未完成事项，展开后可查看全部。
- 「继续上次」显示资料进度与下一步，过滤空白草稿和当前计划清单里已有的下一步。首页可展开写一句复盘。
- 调整首页布局时保留速记和复盘输入。隐藏所有无内容模块后，仍可结束进行中的计时。

### 项目资料夹与本地交接
- [双端项目页](docs/ZHIJI_PRODUCT_BRIEF.md#项目资料夹与本地交接)精简空白状态。手机收起重复的最近进展，电脑并排显示时间线与下一步。
- 每个项目可创建单层资料夹。支持导入、移动、重命名和跨夹搜索。删除资料夹保留原件和成果标记。
- 手选本层记录，在本机预览和复制交接文本。子项目和附件内容不会自动带入。

### 计划与资料阅读
- [精简计划空白日和资料详情](docs/ZHIJI_PRODUCT_BRIEF.md#计划空白日与资料阅读实装)。日期菜单收纳足迹。新建笔记未保存时不再产生空白条目。
- 阅读笔记在电脑端并排显示，手机端按需展开。支持随记、按页码和时间点定位、PDF 放大。

### 知识库和项目文件夹
- [知识库首页](docs/ZHIJI_PRODUCT_BRIEF.md#知识库第三批实装)只显示资料、项目和成果三个入口。收起排序和多选，移除常驻分类与标签管理，保留旧数据和搜索。
- 支持导入本机副本、记录网址、重复提示、导出与补回文件。PDF 和音视频支持保存位置与标记。旧版预览不会再冒充原件。
- [项目文件夹](docs/ZHIJI_PRODUCT_BRIEF.md#项目文件夹第二批实装)支持下一级子项目、过程时间线、成果、关键词筛选和下一步。父项目可汇总子项目，资料和用时按 ID 去重。
- 知识库新增跨项目成果入口，手机采用单列，电脑保留卡片、列表与分栏预览。

### 双端首页与项目
- 按原应用风格重排[今天与五个主入口](docs/ZHIJI_PRODUCT_BRIEF.md#双端首批实装)。支持首页调整、周日期进入计划、速记关联资料、项目文件夹和一句话复盘。
- 计划计时可跨页结束，记录成果与下一步。支持从笔记创建计划、回到原文、安排后续待办，以及保存失败后重试。

### 设计讨论
- 按 V1.1 规范新增[五组公共组件双端评审](docs/design/ui-system/components/README.md)，归档 61 张截图与复查步骤，涵盖年份快选、改名重试、找回原件、跨页结束计时与课堂笔记。仅更新设计资料。
- 新增[双端统一界面规范](docs/ZHIJI_PRODUCT_BRIEF.md#双端统一界面规范)、[设计参数](docs/design/ui-system/tokens.json)与 41 张评审图，覆盖桌面多栏与手机单列、明暗主题、年月和周期选择、计时与播放及异常反馈。应用代码未变。
- 确认手机底栏第五项为「我的」。[我的与三种使用情境](docs/ZHIJI_PRODUCT_BRIEF.md#我的与三种使用情境)评审成长入口、第一次记录、轻度使用和升级后核对资料的路径。仅更新设计方案与图片。
- [全局导航与跨页流程](docs/ZHIJI_PRODUCT_BRIEF.md#全局导航与跨页流程)用两个示例日评审资料收集、可选项目、计时、成果、复盘与次日继续，补充旧入口去向与首版范围建议。仅更新文档及评审图片。
- [计划主页面](docs/ZHIJI_PRODUCT_BRIEF.md#计划主页面)新增双端对照和操作示例，覆盖日历、新建、管理、目标与项目、计时结算、明天继续和统计。仅更新方案与截图。
- 确认计划分工、可选数量进度与跨日接续方向。用[一个月的摄影学习计划](docs/ZHIJI_PRODUCT_BRIEF.md#一个月的摄影学习计划)评审资料、用时、续办、习惯打卡、成果和复盘。未修改应用功能。
- 记录首页可自定义、有限自动变化与 AI 按需使用的确认结论。新增[首页自定义与日终收尾](docs/ZHIJI_PRODUCT_BRIEF.md#首页自定义与日终收尾)双端评审，覆盖速记、读书、隐藏计划时保留计时，以及选择明天继续的事项。未修改应用功能。
- 补充[首页五种状态](docs/ZHIJI_PRODUCT_BRIEF.md#首页五种状态)的电脑与手机设计稿，验证从最近项目进入计划、计时结束后记录进展、下次继续和晚间复盘。未修改应用功能。
- 确认项目文件夹、子项目、多视图和可选 AI 的方向。新增[项目接续与交接](docs/ZHIJI_PRODUCT_BRIEF.md#项目接续与交接)双端设计稿，演示回看决定、手选记录、整理交接和核对来源。未修改应用功能。
- 记录成果集、复盘方式和可选项目空间的方向，加入[项目文件夹提案](docs/ZHIJI_PRODUCT_BRIEF.md#项目文件夹提案)和双端示例，演示如何保留一件事的想法、过程与成果。
- 保存用户确认的三项知识库方向和[第二轮交互提案](docs/ZHIJI_PRODUCT_BRIEF.md#知识库第二轮提案)，涵盖双端阅读器、视频学习、灵感墙与多份资料关联一条计划。未修改应用功能。
- 补充[知识库第一轮提案](docs/ZHIJI_PRODUCT_BRIEF.md#知识库第一轮提案)与双端操作截图，记录资料收集、时间点笔记、计划来源及现有任务数据的区别。应用功能未变。
- 增加[产品与设计决策记录](docs/ZHIJI_PRODUCT_BRIEF.md)与双端静态参考图。首页暂用 E 布局和原应用主题，Logo 延后。README、Gemini 与 Codex 共用同一份可编辑的方案。应用外观和功能未变。

### Added
- 确立全端软件化 4 项核心架构决策（TypeScript/Fastify/PostgreSQL + Tauri 2.0 + Capacitor 7 + Offline-First 同步 + 分层加密安全）。
- 新增正式软件文档体系：
  - `docs/ARCHITECTURE.md`（系统架构、数据库同步字段规范、Pull/Push 冲突协议与四阶段路线图）
  - `docs/PRODUCT_MANUAL.md`（面向用户的完整产品使用手册与快捷键指南）
  - `docs/MOBILE_DESIGN.md`（iOS / Android 手机端交互与原生能力设计规范）
  - `CHANGELOG.md`（语义化版本更新日志）
- 更新 `GEMINI.md` 与 `README.md`，确立每次修改验证通过后实时同步至 GitHub 的工程纪律。
- 新增全局自研确认弹窗 `ZhConfirmDialog` 并替换全站 16 处原生 `window.confirm`，修复 `App.vue` 全局 `Esc` 层级冲突。
- 新增 `StorageAdapter`（`LocalStorageAdapter` + `IndexedDBAdapter` + 持久化设备 ID）、离线优先变更队列 `syncQueue`（含同实体编辑自动合并）与真 WebCrypto（`PBKDF2-SHA256 + AES-256-GCM`）客户端加密备份引擎，核心自动化测试扩充至 7/7 套件。
- 新增 `server/` 后端服务骨架（Fastify 5 + TypeScript + WebSocket + RateLimit + Zod）、生产级 PostgreSQL Prisma Schema（`server/prisma/schema.prisma`）及 `docker/docker-compose.yml`（PostgreSQL 16 + Redis 7 + MinIO）。
- 实现后端核心业务闭环：用户注册登录（`scrypt` 加盐哈希 + JWT / Refresh Token 轮换）、设备列表与远程吊销、Node 24 原生 SQLite 事务存储、`/api/v1/sync/push` & `/api/v1/sync/pull` 增量同步与乐观锁冲突检测、WebSocket 实时唤醒与跨端专注状态广播，通过 7/7 自动化集成测试。
- 完成 Phase 1 前后端真实联调：新增 `zhijiApiClient.ts`，将 `AccountSyncView` 切接真实云端认证/设备管理/双向增量同步/WebSocket 实时状态，并将 `SettingsView` 升级为真 WebCrypto `AES-256-GCM` 加密备份导出与解密合并恢复（标签 `v2.1.0-phase1-sync`）。
- 新增全实体无感自动同步引擎 `autoSyncEngine.ts`（笔记/复盘/待办/专注/收藏 2 秒防抖自动 Push + WebSocket/断网恢复自动 Pull）与后端附件真文件 `SHA-256` 去重上传/受控下载接口（`/api/v1/attachments/upload` & `/:id`），全栈 15/15 自动化测试通过。
- 完成 Phase 2 电脑端桌面软件工程（Tauri 2.0）：新增 `src-tauri/` 宿主（单实例锁、系统托盘、关闭保活计时器、全局快捷键 `Ctrl+Shift+Z` 呼出速记、森林绿 `.png/.ico` 图标）、前端 `desktopBridge.ts` 专注到点原生系统通知，以及 `.github/workflows/desktop-release.yml`（CI 全栈测试 + 云端自动打包 Windows `.exe` 与 macOS `.dmg`）。
- 完成 Phase 3 手机端与 PWA 体验（标签 `v2.1.0-phase3-mobile`）：新增 `MobileBottomNav.vue`（底部 5 Tab + 单手 `+` 速记抽屉 + 「我的」6 宫格聚合抽屉）、`mobileBridge.ts`（Capacitor 7 Haptics 震动 / 后台本地定时通知 / 状态栏深浅联动）、`capacitor.config.ts` 与 `public/manifest.webmanifest`；通过 `390×844` 手机视口实测（0 报错、0 溢出）。
- 新增 Android 原生工程 `android/`（集成 Capacitor Android + Haptics / LocalNotifications / StatusBar 插件），补齐 `POST_NOTIFICATIONS` / `VIBRATE` 权限及 `npm run mobile:sync` 快捷命令。
- 新增移动端独立全屏 `MobileMineView.vue`（取代旧版向上弹出抽屉），完成 13 页移动端深度布局排查并一次性修复 6 处布局与交互问题；在 `Medium_Phone` Android 模拟器实机验收通过并实测 `6.84ms` 直连电脑端同步后端。
- 完成 Phase 4 生产部署与上架收官（标签 `v2.1.0-release-ready`）：新增 `server/Dockerfile`、`docker/Dockerfile.web`、`docker/nginx.conf`、`docker/docker-compose.prod.yml`、Windows/Linux 自动备份脚本及 `docs/DEPLOYMENT_AND_RELEASE.md`。
- 完成移动端六大交互与触控体系全面改造（仅 `≤768px` 生效，并在 Android 17 模拟器逐页真机截屏验证）：
  - 筛选条件收进底部弹层（`KnowledgeBaseView` / `ReviewLibrary` / `AttachmentsView`），外部仅保留搜索框、带数量角标的筛选按钮与可一键点掉的已选条件标签；
  - 移动端隐藏桌面端分栏/表格视图切换并统一卡片化呈现；
  - 详情页与编辑页（`KnowledgeDetailView` / `ReviewDetail` / `ReviewEditorModal`）落地悬浮液态玻璃底部大拇指操作栏与「更多」底部操作弹层，并在子页自动让位隐藏 5 Tab 主底栏；
  - 全局修复手指触控三大雷区：全站输入控件强制 `≥16px` 防聚焦放大、按钮/图标热区 `≥44px`、原悬停显隐操作（`.saved-hover-acts`）在触屏端直接可见，同步修复顶栏 `< 返回` 胶囊防换行与弹层关闭按钮圆角。
- 完成移动端全站 14 页结构设计变量校准（仅 `≤768px` 生效）：
  - 在 `mobile-swiftui.css` 定义 `--m-size-*`（`16/24/32/40/48` + `--m-touch: 44px`）、严格 `4/8/16/24px` 间距变量（落实内小外大：标签输入 `4px` < 组件内 `8px` < 卡片间 `16px` < 板块间 `24px`）与同心圆角变量；
  - 附件图片在手机端固定 `16:9` `aspect-ratio` + `object-fit` 防拉伸；去除悬浮球与卡片多余渐变发光；
  - 在 `App.vue` 接入 `visualViewport` + 输入聚焦软键盘避让机制（键盘弹起自动隐藏底栏并居中滚动输入项，防止遮挡）；
  - 全站工作区 `overflow-x: clip` 杜绝 390px 横向滚动，修复多行任务/行动项前缀图标首行垂直居中与多行来源链接左对齐。

---

## [2.0.0-alpha.1] - 2026-12-26 (UI V2.0 前端全功能基线)
### Added
- 完成 12 个核心业务视图：`DashboardHome`、`KnowledgeBaseView`、`KnowledgeDetailView`、`BookmarksView`、`AttachmentsView`、`ReviewLibrary`、`ReviewDetail`、`TasksFocusView`、`GrowthAnalytics`、`TrashView`、`AccountSyncView`、`SettingsView`。
- 自研全站统一视觉组件库：`ZhSelect`、`ZhDatePicker`、`ZhRichEditor`（所见即所得 + 干净撤销/回撤）、`ZhMarkdownView`、`ShortcutsHelpModal`、`CommandSearchModal`、`ReviewEditorModal`。
- 完成 60 刻度森林绿精密专注计时器（倒计时/正计时 + 呼吸光晕 + 重叠时间裁决）、53 周闰年动态成长热力图、三方冲突裁决面板、批量附件/标签管理与加密备份口令校验。
- 新增核心算法自动化校验脚本 `scripts/verify-core.mjs`（5/5 测试套件全部通过）。

### Verified
- 完成浏览器 12 项端到端全功能实测与 `1920×1080` ~ `390×844` 浅深双主题全视口验证：0 控制台报错、0 横向溢出。
- 首次正式发布至 GitHub 仓库 `https://github.com/Hcici2/Zhiji-Gemini-UI-V2`（标签 `ui-v2-checkpoint1`、`ui-v2-checkpoint2`、`ui-v2-checkpoint2-final`、`ui-v2-codex-handoff`）。
