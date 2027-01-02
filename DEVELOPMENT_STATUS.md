# 知己 ZHIJI · 开发进度记录（DEVELOPMENT_STATUS）

> **主仓库地址**：https://github.com/Hcici2/Zhiji-Gemini-UI-V2  
> **设计交接入口**　[产品与设计决策记录](docs/ZHIJI_PRODUCT_BRIEF.md) · [待办与计时交接记录](docs/TODO_REDESIGN_HANDOFF.md)
>
> **同步纪律**：每次有效调整经测试构建通过后，必须立即提交并推送到 GitHub。

---

## 快速录音与网页副本 · 2027-01-02

- 从普通速记或项目记录进入。录音支持暂停、继续、试听和重录。网页支持显式请求正文、粘贴与 HTML / MHTML 导入。通过原来的笔记、项目和附件流程保存。
- Chrome 与 Medium_Phone 通过临时账号核对录音播放、网页正文、原件传输、存储失败重试和重开阅读。桌面虚拟麦克风、Android 合成音轨与真实授权弹窗分开验证。使用 `node scripts/verify-sync.cjs --voice-clip` 重放两套 Chrome 会话。
- [操作与限制](docs/PRODUCT_MANUAL.md#录音与网页离线收藏) · [实测、截图与后续事项](docs/ZHIJI_PRODUCT_BRIEF.md#按实际操作验证)

## 快速收集与素材整理 · 2027-01-02

- 已接入 Android 系统分享，支持连续分享、取消、保留独立速记草稿和单条记录携带多份文件。Chrome 支持按拖入位置选择目标，普通速记可从首页、手机加号、电脑新建、Alt + J 或知识库新增打开。
- 「知识库 → 更多 → 收集箱」提供批量整理、归入项目和移回。沿用同一资料 ID，保存失败时回滚。标记已整理仍能在普通资料视图检索。
- [双端结果与剩余工作](docs/ZHIJI_PRODUCT_BRIEF.md#按实际操作验证)包括模拟器、独立发送应用和 Chrome 测试。分别运行 `npm run test:core`、`node scripts/verify-ui.cjs` 和 `node scripts/verify-sync.cjs --capture`。原生 Windows 窗口、实体 Android 及其他第三方来源的大文件分享待验。

## 离线修改和传输中断 · 2027-01-02

- 已确认版本增加本机字段摘要。项目各自记一笔、改不同字段、同一笔记各追加一个附件，可在恢复网络后合并。需要本人选择的版本在账号页展示两边的差异。
- Chrome 与 Medium_Phone 独立调试包已验证项目编辑、重启核对冲突、选择回传、附件双向引用，以及 256 MiB 下载中断强制停止后继续和落盘校验。见[实测记录与限制](docs/ZHIJI_PRODUCT_BRIEF.md#按实际操作验证)。
- `npm run test:core` 增加合并边界测试。浏览器回归分别运行 `node scripts/verify-sync.cjs --field-merge` 和 `node scripts/verify-sync.cjs --large-restart`，环境和文件大小设置见[本机联调](README.md#本机联调与回归)。

## 项目原件、引用与阅读恢复 · 2027-01-01

- 修复先移走附件、再移走笔记时，先恢复附件导致后续引用丢失的问题。支持从资料页直接找回回收站附件，批量移动写入失败时回滚。无引用清理会保护回收站笔记的文件。
- 知识库与项目列表显示上一次阅读页码或媒体进度。导入同内容文件时可沿用已有记录补回本机原件。详见[使用手册](docs/PRODUCT_MANUAL.md#换设备继续用)。
- [双端验证与剩余工作](docs/ZHIJI_PRODUCT_BRIEF.md#双端互通与待办清单)记录了可重跑的文件测试。新场景为 `node scripts/verify-sync.cjs --materials`，需本机 FFmpeg。界面四种宽度、计时转交、断点续传、存储清理、项目和笔记回归已通过。

## 项目中断、归档与恢复 · 2027-01-01

- [项目使用说明](docs/PRODUCT_MANUAL.md#项目从开始到结项)覆盖本机草稿、已收到的同字段修改、结项统计、重开及误删找回。
- 用 Chrome 和独立 Medium_Phone 调试包核对一边编辑另一边修改或删除、重启后继续、回收站恢复原件、重开保留结项回顾。脚本 `node scripts/verify-sync.cjs --project-cycle` 以两个浏览器复测，详见[双端记录](docs/ZHIJI_PRODUCT_BRIEF.md#双端互通与待办清单)。
- 附件跨端恢复的进度见上方记录。离线并发合并、成果版本快照、发行版升级与实体设备长时间运行仍待完成。

## 计划与用时回收、长篇复盘草稿 · 2027-01-01

- 在「我的 → 回收站」恢复计划时保留原打卡，单次用时可独立恢复。长篇复盘按原文保存本机草稿，可对照原文另存。详见[使用说明](docs/PRODUCT_MANUAL.md#草稿误删与重叠用时)。
- [本机联调](README.md#本机联调与回归)新增 `node scripts/verify-sync.cjs --plan-recovery`。双端场景和剩余工作写入[共享清单](docs/ZHIJI_PRODUCT_BRIEF.md#双端互通与待办清单)。

## 笔记草稿、误删恢复和用时核对 · 2027-01-01

- 本轮[双端测试和保留事项](docs/ZHIJI_PRODUCT_BRIEF.md#双端互通与待办清单)以 Chrome 和 Medium_Phone 测试包为准。项目表单的并发编辑，以及持续多天的实体设备测试仍待完成。
- 在[本机联调环境](README.md#本机联调与回归)依次运行 `node scripts/verify-sync.cjs --recovery` 和 `node scripts/verify-sync.cjs --storage`。新脚本使用临时账号、测试文件和内存数据库。

## 跨设备继续计时与阅读 · 2026-12-31

- [本轮实测](docs/ZHIJI_PRODUCT_BRIEF.md#双端互通与待办清单)覆盖 Chrome、Medium_Phone 独立包和本地同步服务。详见[换设备继续用](docs/PRODUCT_MANUAL.md#换设备继续用)。替换客户端前先升级服务端，旧服务缺少原件分片、进度和转交支持。
- 运行 `npm --prefix server test` 核对分片、并发接收与账号隔离。前端运行 `node scripts/verify-sync.cjs --continuity`。上限、外网和实体设备仍待验证。

## 真实服务互通与恢复 · 2026-12-31

- 见[当前能力和待办清单](docs/ZHIJI_PRODUCT_BRIEF.md#双端互通与待办清单)。已在 Chrome 与独立 Medium_Phone 包交换记录，并把 Android 导出的 465 条样例记录恢复到全新浏览器会话。旧版“全量恢复”和“上线就绪”的描述不作为当前验收依据。
- [本机联调](README.md#本机联调与回归)使用回环地址。回归脚本另起内存库，无需日用账号。手动验证加密导出时等待系统文件窗口返回应用和导出完成提示，避免提早读取空文件。

## 五个分区与跨页操作 · 2026-12-31

- [双端对照与验证步骤](docs/ZHIJI_PRODUCT_BRIEF.md#五区界面与跨页使用)覆盖速记、资料关联、安排计划、跨页结束计时、引用足迹和月报回看。
- 核心测试、生产构建和 Android 调试包构建通过。[浏览器回归脚本](scripts/verify-ui.cjs)覆盖 1320、769、390 和 320 像素。Medium_Phone 使用独立测试包验证完整流程，再覆盖安装日用包并检查五个页面。

## 我的与成长数据 · 2026-12-31

- [双端个人页、成长数据和设置](docs/ZHIJI_PRODUCT_BRIEF.md#我的与成长数据实装)。月报共用一套统计逻辑。年度复盘支持按年份、主题和标签查找历史。
- 核心测试覆盖闰日跨月、暂停、冲突、项目去重、合并失败回退与重试。浏览器检查 320、390、769、1320 像素，Android 使用 Medium_Phone 独立包测试样例。后续复测真实设备与既有资料升级。

## 每日复盘 · 2026-12-30

- [复盘页、截图和数据口径](docs/ZHIJI_PRODUCT_BRIEF.md#每日复盘与足迹引用)。日常书写、手选引用和历史检索分开。旧文章和完整编辑器继续可用。
- 核心测试、网页生产构建、Android 调试构建通过。Chrome 320、390、769、1320 像素和 Medium_Phone 模拟器验证空白日、足迹选择和撤销、草稿刷新恢复、放弃确认、保存、详情、历史搜索与筛选开关、长文入口。模拟器样例使用隔离包。
- 跨日分段、去重、保存失败回滚与引用副本由核心测试验证。没有在实体机或 Windows 独立安装包验证。未实现跨设备短复盘草稿同步。

## 今天首页 · 2026-12-30

- [新版首页、实测截图和范围](docs/ZHIJI_PRODUCT_BRIEF.md#今天首页精简实装)。电脑根据内容收起空栏，手机保留速记优先。首页与计划页共用空白资料判断，首页与阅读器共用本机文件进度。
- 核心测试、类型检查、网页生产构建和 Android 调试构建通过。Chrome 与 Medium_Phone 验证了速记与复盘、长清单、计划与自由计时、下一步、隐藏模块和恢复布局。实测从首页接续 PDF 和 MP4。
- 尚未验证实体手机、Windows 独立安装包和系统大字号。前端主包与 PDF 模块仍有构建体积提示。

## 项目资料夹与本地交接 · 2026-12-30

- [最新双端布局、操作路径和验证范围](docs/ZHIJI_PRODUCT_BRIEF.md#项目资料夹与本地交接)。沿用现有笔记、项目和原件引用。项目内支持单层资料夹，交接只按本层选择生成文本。
- `npm run test:core` 覆盖同一份资料在两个项目中的独立位置、撤销、成果标记、写入失败回滚、交接选取范围和冲突过滤。

## 计划与资料阅读 · 2026-12-30

- [查看最新截图和验证边界](docs/ZHIJI_PRODUCT_BRIEF.md#计划空白日与资料阅读实装)。已验证日历下的空白与有安排两种状态、日期菜单、新建草稿及阅读笔记。回归测试增加新建与编辑草稿隔离和旧页码标记兼容。

## 知识库第三批实装 · 2026-12-30

- 见[双端知识库实装、截图与限制](docs/ZHIJI_PRODUCT_BRIEF.md#知识库第三批实装)。原分类与标签保留可搜索。多选、排序及收集箱进入更多，手机统一单列。
- `npm run test:core` 增加文件校验、项目复用、标记回滚与恢复。Chrome 在 320、390、769、1320 px 复查页面宽度、导入、播放位置、PDF、搜索、项目成果与返回。独立 Android 测试包验证相同资料流程与系统文件选择器，未对实际工作区写入测试资料。

## 知识库与项目第二批实装 · 2026-12-30

- 实装子项目、过程时间线与类型筛选、计划接续、成果引用与浏览偏好。详见[实际界面和边界](docs/ZHIJI_PRODUCT_BRIEF.md#项目文件夹第二批实装)。
- 增加父子层级、附件与用时去重、存储失败回滚、重复安排和撤销的自动化检查。用隔离的「老街摄影计划」示例验证双端页面流程。

## 首页与五区导航首批实装 · 2026-12-30

- 电脑和手机进入正式开发。保留原应用视觉，按 E 重排首页和主导航，连接项目、计划、用时和日复盘。查看[实际截图与范围](docs/ZHIJI_PRODUCT_BRIEF.md#双端首批实装)。
- `npm run test:core` 增加项目、计时成果和存储不足时重试检查。验证生产构建、Chrome 宽窄布局和 Medium_Phone 的 Android 调试包。测试记录存放在独立环境。

## 五组公共组件评审 · 2026-12-29

按[五组公共组件](docs/design/ui-system/components/README.md)记录共 16 种 Chrome 内容宽度的检查结果，包含短屏模拟触控、宽屏鼠标操作、搜索返回和改名草稿保护。用可控时钟复核暂停后直接结束及继续后结束，未把暂停时间计入汇总。只更新评审资料，未改动正式客户端，原生端和真人试用仍待进行。

## 双端统一界面规范评审 · 2026-12-29

在 11 种 Chrome 内容宽度下检查[双端评审稿](docs/ZHIJI_PRODUCT_BRIEF.md#双端评审图与复查)，覆盖年月切换、自定义周期、跨页计时、暂停后直接结束、继续后结束、保存汇总与播放进度独立。归档[设计参数](docs/design/ui-system/tokens.json)及浅色、深色、窄屏截图。此次只更新设计文档和素材，未改动正式客户端，也未做原生端验收。

## 我的与三种使用情境评审 · 2026-12-29

在 8 种 Chrome 宽度下检查[个人页与三种情境](docs/ZHIJI_PRODUCT_BRIEF.md#我的与三种使用情境)，覆盖第一条速记、只建待办、成长入口、旧内容搜索、示例附件重新定位、回收站恢复以及暂停后直接结束或继续再结束。核对已保存用时只增加一次。使用临时示例数据，未实际迁移、导入或改动正式应用。

## 全局导航与跨页流程评审 · 2026-12-29

在 8 种 Chrome 宽度下走查[两天的摄影案例](docs/ZHIJI_PRODUCT_BRIEF.md#全局导航与跨页流程)，覆盖单独速记与待办、项目关联、跨页结束计时、原路返回、复盘保存、重复续办保护、搜索、改名与长标题。模拟时钟核对项目 18 分钟、全部计划 28 分钟。只检查独立原型，未改应用源码或运行 Android、Tauri 安装包。

## 计划主页面评审 · 2026-12-29

在 Chrome 的 8 种宽度下检查[计划主页面](docs/ZHIJI_PRODUCT_BRIEF.md#计划主页面)。覆盖月周切换、全年概览、标题新建、重复规则、编辑与重开、目标和项目、跨页结束计时、续办与撤回。模拟时钟验证暂停时间排除、倒计时到点、加时和历史用时汇总。本轮只更新文档和评审图片，未构建或安装应用。

## 摄影学习计划评审 · 2026-12-29

在 Chrome 320、360、390、706、736、960、1024、1320 px 宽度下检查[摄影学习项目原型](docs/ZHIJI_PRODUCT_BRIEF.md#一个月的摄影学习计划)。覆盖资料引用、调整目标、只保存时间或数量、暂停后结束、次日接续与撤回保护、自定义单位、成果与月末复盘。核对示例总时长 169 分钟增加至 192 分钟。跨午夜使用预置两个时间段。此次没有更改应用代码，未运行 Android 或桌面安装包。

## 首页布局与日终收尾评审 · 2026-12-29

使用独立原型验证[首页自定义与日终收尾](docs/ZHIJI_PRODUCT_BRIEF.md#首页自定义与日终收尾)。在 Chrome 320、360、390、706、736、960、1024、1320 px 宽度下检查排序、隐藏、取消、恢复默认、读书与速记、复盘后查看明天、重复保存及暂停时结束计时。只验证浏览器示例，未改应用代码或运行原生程序。跨天重复习惯、撤回、实际持久化和多端同步仍需单独验证。

## 首页五种状态评审 · 2026-12-29

在 320、360、390、706、736、960、1024、1320 px 宽的 Chrome 中检查[首页五种状态](docs/ZHIJI_PRODUCT_BRIEF.md#首页五种状态)独立设计稿。覆盖初次添加计划、速记、日期与布局切换、项目接续、打开资料后结束、暂停后继续、取消结算、两种保存方式、确认放弃和复盘。另在 390 与 1320 px 模拟时间推进，检查倒计时到点、加时和同一计划多次保存后回查进展。浏览器仅运行示例，未改应用代码，未运行 Android 或原生桌面包。

## 项目接续与交接评审 · 2026-12-29

在 320、360、390、736、960、1024、1320 px 宽的 Chrome 浏览器中检查[项目接续与交接](docs/ZHIJI_PRODUCT_BRIEF.md#项目接续与交接)独立设计稿。验证目录切换、四种视图、手选记录、当前项目范围、查看来源和撤回。对照检查同一个配色问题在不同子项目下的结果。问答由预设内容模拟，未接入 AI 或修改应用代码，本轮未安装或测试 Android 包。

## 项目文件夹评审 · 2026-12-29

更新了[项目文件夹提案](docs/ZHIJI_PRODUCT_BRIEF.md#项目文件夹提案)。独立设计稿在 320、360、390、736、960、1024、1320 px 浏览器宽度下检查新建、切换、过程筛选、资料引用、选为成果、复盘、下一步与计划完成。选取已有照片作为成果后示例图数量保持不变。项目数据和用时均为演示，未改应用代码或安装 Android 包。

## 知识库第二轮评审 · 2026-12-29

用户已确认[三项规划方向](docs/ZHIJI_PRODUCT_BRIEF.md#知识库追加的三项选择)。[本轮设计稿](docs/ZHIJI_PRODUCT_BRIEF.md#知识库第二轮提案)在 320、360、390、736、960、1024 和 1320 px 浏览器宽度下测试了读书、选句、时间点锁定、回看、灵感墙换视图、合并选材、复核来源、计时和两种保存选择。桌面额外验证拖动分隔条和键盘调宽。GitHub 保存文字和静态截图。未接入真实电子书、音视频、应用数据或 Android 模拟器。

## 知识库概念评审 · 2026-12-29

本次仅更新[共享方案和设计图](docs/ZHIJI_PRODUCT_BRIEF.md#知识库第一轮提案)。用独立交互稿在浏览器中检查 320、360、390、736、960、1024 和 1320 px 宽度，覆盖明暗两种主题、筛选、搜索定位、重复导入提示、笔记时间点锁定、转计划、暂停和结束、两种保存操作与回到出处。示例媒体使用静帧。测试范围不含 Android 模拟器、原生应用和真实媒体读写。

## 首页概念评审 · 2026-12-29

日历改版已合入 main。计时改版与首页设计文档位于 `feat/todo-time-tracking`。本轮已记录首页布局与主题选择，补充跨工具阅读入口。应用尚未切换新版首页。下文保留各阶段的历史记录。

## 1. 已完成里程碑

- [x] **Checkpoint 1（`ui-v2-checkpoint1`）**：核心算法修正、动态日期与 53 周热力图、森林绿浅深主题与四段式导航基线。
- [x] **Checkpoint 2（`ui-v2-checkpoint2-final`）**：完成全部 12 个业务视图、全站自研组件库（`ZhSelect` / `ZhDatePicker` / `ZhRichEditor` / `ZhMarkdownView`）、60 刻度精密计时器、三方冲突裁决面板、5/5 核心算法测试与 12/12 浏览器端到端全功能实测。
- [x] **GitHub 主仓库建立与软件文档体系落地**：
  - 已推送全部代码、分支与里程碑标签至 `Hcici2/Zhiji-Gemini-UI-V2`。
  - 已锁定 4 项全端架构决策并落盘 `docs/ARCHITECTURE.md`、`docs/PRODUCT_MANUAL.md`、`docs/MOBILE_DESIGN.md`、`CHANGELOG.md`、正式版 `README.md` 与 `GEMINI.md`。

---

## 2. 已完成阶段：Phase 1（前端底座收口 + 后端核心服务 + 前后端真实联调） ✅

### Phase 1 全部完成清单（5/5）
1. **前端软件化底座收口**：
   - [x] 新增统一自研确认弹窗 `ZhConfirmDialog.vue` 与 `useConfirmDialog.ts`，替换全站 8 个视图共 16 处原生 `window.confirm`（支持磨砂玻璃浮层、浅深主题、危险态默认聚焦取消、`Esc`/`Enter` 键盘操作与移动端 44px 触控热区）。
   - [x] 抽象前端 `StorageAdapter`（同步 `LocalStorageAdapter` + 大容量异步 `IndexedDBAdapter` + 持久化设备 ID）、离线变更队列 `syncQueue`（支持同实体多次离线编辑自动合并并保留 `baseVersion`）与真 WebCrypto `PBKDF2 + AES-256-GCM` 客户端加密备份引擎，核心测试扩充至 7/7 套件通过；同步修复 `App.vue` 中 `Esc` 与确认弹窗层级冲突。
2. **后端工程初始化（`server/`）**：
   - [x] 搭建 TypeScript + Fastify 5 + WebSocket + RateLimit + Zod 后端骨架（`server/`）、生产级 Prisma PostgreSQL Schema（`server/prisma/schema.prisma`）与 Docker Compose 编排（PostgreSQL 16 + Redis 7 + MinIO），`/api/v1/health` 与 `/api/v1/meta` 实测 `200 OK` 通过。
   - [x] 实现核心模块：`scrypt` 加盐密码哈希 + HMAC-SHA256 JWT / Refresh Token 轮换、设备授权与远程吊销、Node 24 原生 SQLite 事务存储（WAL 模式）、`/api/v1/sync/push` & `/api/v1/sync/pull` 增量同步与乐观锁冲突检测、WebSocket 实时唤醒与跨端专注状态广播，后端 7/7 集成测试全部通过。
3. **前后端真实联调、无感自动同步与附件去重存储**：
   - [x] 新增 `src/services/api/zhijiApiClient.ts`（自动 Token 刷新、WebSocket 指数退避重连、双向增量同步、云端附件上传），接入 `AccountSyncView.vue`、`AttachmentsView.vue` 与 `SettingsView.vue`（真 `AES-256-GCM` 加密备份）。
   - [x] 新增前端全实体无感自动同步引擎 `src/services/sync/autoSyncEngine.ts`（监听知识笔记/复盘/待办/专注记录/网站收藏 5 类资产，本地编辑后 2 秒防抖自动推送，收到 WebSocket 唤醒或断网重连自动增量拉取）。
   - [x] 新增后端附件真文件存储与 `SHA-256` 秒传去重接口（`POST /api/v1/attachments/upload` & `GET /api/v1/attachments/:id`），全栈 15/15 自动化测试全部通过。

---

## 3. 已完成阶段：Phase 2（Tauri 2.0 电脑端桌面软件） ✅
- [x] 初始化标准 Tauri 2.0 桌面端宿主（`src-tauri/`）：含单实例锁、系统托盘菜单、关闭隐藏到托盘保活专注计时器、全局快捷键 `Ctrl+Shift+Z`（macOS `Cmd+Shift+Z`）呼出速记、森林绿知己应用图标（`icon.png` / `icon.ico`）。
- [x] 新增前端原生桌面桥接层 `src/services/native/desktopBridge.ts`，自动同步关闭托盘偏好、响应全局快捷键并在专注倒计时到点时触发操作系统原生通知。
- [x] 新增 GitHub Actions 多平台自动化流水线 `.github/workflows/desktop-release.yml`（每次 Push 运行全栈 15 套自动化测试；打 `v*` 标签或手动触发自动云端编译 Windows `.exe` 与 macOS `.dmg` 桌面安装包）。

## 4. 已完成阶段：Phase 3（Capacitor 7 手机端 App 与 PWA 移动端体验） ✅
- [x] 开发移动端专属 `MobileBottomNav.vue`（底部 5 Tab 导航：首页 / 知识库 / 待办专注 / 复盘 / 我的 + 单手悬浮 `+` 速记抽屉 + 「我的」6 宫格功能聚合抽屉，适配 iOS Home Bar 安全区与 `44px+` 触控热区），清理 `AppSidebar.vue` 旧版重复底栏。
- [x] 新增移动端原生桥接 `src/services/native/mobileBridge.ts`（Capacitor 7 触觉震动反馈 Haptics、锁屏/后台防冻结专注倒计时本地通知 `LocalNotifications`、深浅状态栏主题联动），并接入 `App.vue`。
- [x] 新增 `capacitor.config.ts`（iOS / Android 原生打包配置）与 `public/manifest.webmanifest` + `public/icon-256.png`（PWA 主屏幕安装支持），通过 `390×844` 实机视口浏览器实测（0 报错、0 横向溢出）与全栈 15/15 自动化测试。
- [x] 已安装 Capacitor Android 核心与 3 大原生插件（`@capacitor/haptics`、`@capacitor/local-notifications`、`@capacitor/status-bar`），生成 `android/` 原生工程（已配置通知/震动权限与本地联调 `usesCleartextTraffic`）并已通过本机 Android Studio 与 `Medium_Phone`（Android 17）模拟器完成全量实机验证。
- [x] 完成移动端六大适配全面改造（仅作用于 `≤768px`，电脑端零影响）：筛选条件全面收进底部弹层（知识库 / 复盘 / 附件管理，外部只留搜索框 + 带角标筛选按钮 + 可一键点掉小标签）；移动端隐藏桌面端分栏/表格切换统一卡片展示；知识详情/复盘详情/写复盘全面落地液态玻璃底部大拇指操作栏与「更多」底部弹层（详情/编辑页自动让位隐藏 5 Tab 主底栏）；全站强制 `≥16px` 输入字号防放大、`≥44px` 触控热区、触屏端直接显隐原悬停菜单（`.saved-hover-acts`），并在 Android 17 模拟器实机截屏验收通过。
- [x] 完成手机端全站 14 页结构设计系统校准（仅作用于 `≤768px`）：严格收束至 `4/8/16/24px` 间距体系并落实「内小外大」（标签输入 `4px` < 组件内 `8px` < 卡片内边距/卡片间 `16px` < 板块间 `24px`）、尺寸档位（`16/24/32/40/48` + 独立 `44px` 触控安全线）、紧凑容器同心圆角、图片 `16:9` 固定比例防拉伸、软键盘弹起自动避让底栏（`visualViewport` 防遮挡）、390px 零横向滚动与克制扁平卡片层级，并在 Android 17 模拟器实机验屏通过。

## 5. 已完成阶段：Phase 4（生产部署、运维备份与全平台上架收官） ✅
- [x] 新增生产级多阶段构建容器镜像 `server/Dockerfile`、`docker/Dockerfile.web`、`docker/nginx.conf`（含 `/api/` 与 WebSocket 反向代理及安全头）与全栈一键上线编排 `docker/docker-compose.prod.yml`。
- [x] 新增 Windows/Linux 自动备份运维脚本 `scripts/backup-zhiji-db.ps1` 与 `scripts/backup-zhiji-db.sh`（自动保留近 14 份并输出 SHA-256 校验值）。
- [x] 新增正式运维与全平台上架指南 `docs/DEPLOYMENT_AND_RELEASE.md`，`.gitignore` 已防护签名密钥（`*.jks`/`*.keystore`）与备份目录。
- [x] **全四阶段（Phase 1 → Phase 4）圆满收官**，全栈 15/15 自动化测试、Web/桌面/Android 工程均验证通过并同步至 GitHub（标签 `v2.1.0-release-ready`）。
