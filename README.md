# 知己 ZHIJI · 个人知识与成长空间

> **本地优先、多端协同的个人知识库、待办专注与周期复盘软件**  
> 将「知识沉淀 · 行动执行 · 深度复盘」收拢在同一个克制、安静的森林绿空间。

**GitHub 仓库**：https://github.com/Hcici2/Zhiji-Gemini-UI-V2

## 设计与跨工具交接

请从[产品与设计决策记录](docs/ZHIJI_PRODUCT_BRIEF.md)开始。这里维护当前首页方案、电脑和手机参考图、产品规划、工程进度与变更历史。更新设计决定时，直接编辑这份 Markdown，并在同一次提交中更新相关图片链接。

应用沿用原有绿色主题。查看[五个分区的双端对照与操作流程](docs/ZHIJI_PRODUCT_BRIEF.md#五区界面与跨页使用)、[电脑项目时间线](docs/design/implementation/desktop-unified-project.png)和[Android 计划空白日](docs/design/implementation/android-unified-plan.png)。[我的与成长数据](docs/ZHIJI_PRODUCT_BRIEF.md#我的与成长数据实装)和[每日复盘与足迹引用](docs/ZHIJI_PRODUCT_BRIEF.md#每日复盘与足迹引用)也已收录。

其他页面见[今天首页](docs/ZHIJI_PRODUCT_BRIEF.md#今天首页精简实装)、[项目资料夹与本地交接](docs/ZHIJI_PRODUCT_BRIEF.md#项目资料夹与本地交接)、[计划空白日与资料阅读](docs/ZHIJI_PRODUCT_BRIEF.md#计划空白日与资料阅读实装)、[知识库精简与资料预览](docs/ZHIJI_PRODUCT_BRIEF.md#知识库第三批实装)与[双端首批实装](docs/ZHIJI_PRODUCT_BRIEF.md#双端首批实装)。保留[知己 UI 设计规范 V1.1](docs/design/ui-system/README.md)、[组件双端评审](docs/design/ui-system/components/README.md)、[设计参数 JSON](docs/design/ui-system/tokens.json)与[历史对照](docs/ZHIJI_PRODUCT_BRIEF.md#双端评审图与复查)。

此前的[全局导航与跨页流程](docs/ZHIJI_PRODUCT_BRIEF.md#全局导航与跨页流程)、[首版取舍](docs/ZHIJI_PRODUCT_BRIEF.md#首版取舍)、[计划主页面](docs/ZHIJI_PRODUCT_BRIEF.md#计划主页面)、[一个月的摄影学习计划](docs/ZHIJI_PRODUCT_BRIEF.md#一个月的摄影学习计划)、[首页布局与收尾](docs/ZHIJI_PRODUCT_BRIEF.md#首页自定义与日终收尾)、[首页五种状态](docs/ZHIJI_PRODUCT_BRIEF.md#首页五种状态)、[项目接续与交接](docs/ZHIJI_PRODUCT_BRIEF.md#项目接续与交接)、[项目文件夹](docs/ZHIJI_PRODUCT_BRIEF.md#项目文件夹提案)和[知识库学习工作区](docs/ZHIJI_PRODUCT_BRIEF.md#知识库第二轮提案)仍可查阅。各轮设计中的扩展功能以实装范围为准。

在 Gemini、Codex 或其他工具里打开仓库时，选择 `feat/todo-time-tracking` 分支。也可以提供[纯文本方案](https://raw.githubusercontent.com/Hcici2/Zhiji-Gemini-UI-V2/refs/heads/feat/todo-time-tracking/docs/ZHIJI_PRODUCT_BRIEF.md)。下方功能说明与设计提案分开维护。

---

## 当前可用功能

- **今天与计划**　速记、当日安排、月历、周历和全年视图、待办与重复打卡、正倒计时、用时记录与补录。
- **知识库**　资料、项目和成果，支持文本、图片、PDF 和兼容音视频的阅读笔记。项目可以整理资料、写下一步、关联计划和回看用时。
- **快速收集**　支持 Android 分享文字、链接和文件。电脑可拖入文件或用 `Alt + J` 打开速记，收集箱可批量整理并关联项目。见[使用步骤](docs/PRODUCT_MANUAL.md#快速收集与整理)。
- **[录音与网页离线收藏](docs/PRODUCT_MANUAL.md#录音与网页离线收藏)**　通过速记或项目「记一笔」录音、试听并保存。可粘贴正文、提取允许访问的网页或导入 HTML / MHTML，正文可搜索，配图和录音原件按需传输。
- **复盘与成长**　选择足迹生成当日回顾，按月查看投入和进展，按年查找复盘记录。
- **互通与恢复**　个人记录按账号显式开启双向同步，资料与项目可合并互不冲突的修改，需要确认时可对照版本。支持按需传输原件、交换阅读进度，以及暂停后跨设备接收计时。加密备份先预览再合并，另行保留附件原件。见[使用手册](docs/PRODUCT_MANUAL.md)和[实测与待办](docs/ZHIJI_PRODUCT_BRIEF.md#双端互通与待办清单)。

## 工程现状

| 层级 | 当前代码 | 验证范围 |
| --- | --- | --- |
| 客户端 | Vue 3、TypeScript、Vite 6，记录保存在 localStorage，文件副本在 IndexedDB | 电脑 Chrome 与 Android 模拟器 |
| 原生壳 | Tauri 2 工程、Capacitor 9 Android 工程 | 调试 APK 通过，原生桌面与 iOS 待验 |
| 服务端 | Fastify、Node SQLite、WebSocket 与 HTTP 增量同步 | 同机回环服务，实体手机和生产服务待验 |

## 快速开始（前端开发与验证）

```bash
# 1. 安装依赖
npm install

# 2. 启动本地开发服务器
npm run dev

# 3. 运行核心算法自动化测试
npm run test:core

# 4. TypeScript 类型检查与生产构建
npm run build
```

---

## 完整文档索引

- 📐 **[系统架构与同步协议（docs/ARCHITECTURE.md）](./docs/ARCHITECTURE.md)** — 4 项核心技术选型、Monorepo 结构、数据库同步字段设计、电脑↔手机双向同步时序与 API 契约
- 📖 **[产品使用手册（docs/PRODUCT_MANUAL.md）](./docs/PRODUCT_MANUAL.md)** — 全部模块功能说明、冲突裁决指南、备份与快捷键一览
- 📱 **[手机端设计规范（docs/MOBILE_DESIGN.md）](./docs/MOBILE_DESIGN.md)** — iOS / Android 底部导航、系统剪藏、后台防冻结专注计时与离线策略
- 🚀 **[生产部署与上架指南（docs/DEPLOYMENT_AND_RELEASE.md）](./docs/DEPLOYMENT_AND_RELEASE.md)** — 云服务器一键上线、自动 HTTPS、定时备份恢复与 Win/Mac/Android/iOS 发版上架清单
- 📝 **[版本更新日志（CHANGELOG.md）](./CHANGELOG.md)** — 语义化版本迭代记录
- 📊 **[开发进度追踪（DEVELOPMENT_STATUS.md）](./DEVELOPMENT_STATUS.md)** — 当前开发阶段、已完成里程碑与下一步计划

---

## 本机联调与回归

使用带 node:sqlite 的 Node.js，本轮使用 Node 24。另开终端执行以下命令。在 Android 模拟器调试时可用 ADB 映射同步端口。不要将开发服务直接暴露在公网。

```sh
npm --prefix server install
npm --prefix server test
npm --prefix server run local
```

```sh
adb -s emulator-5554 reverse tcp:8787 tcp:8787
```

网页和模拟器均在「我的 → 账号与同步」使用 `http://127.0.0.1:8787`。真实手机不使用此地址，需单独配置可访问服务。测试时在能加载 Playwright 和 Chrome 的环境运行 `node scripts/verify-ui.cjs`、`node scripts/verify-sync.cjs` 和 `node scripts/verify-sync.cjs --continuity`。最后一项验证计时转交、分片上传下载和阅读位置。后两项需依次运行，使用独立浏览器、内存数据库和 18887 测试端口。

按需另跑 `node scripts/verify-sync.cjs --recovery` 测试草稿、回收站和重叠用时，以及 `node scripts/verify-sync.cjs --storage` 测试清理中断下载和重新下载。`node scripts/verify-sync.cjs --plan-recovery` 验证计划、打卡、用时和复盘恢复及长文草稿保护。`node scripts/verify-sync.cjs --project-cycle` 验证项目表单草稿、双端修改、归档、重开及误删恢复。这些脚本使用同一个测试端口，需逐个运行。见[恢复操作](docs/PRODUCT_MANUAL.md#草稿误删与重叠用时)。

用 `node scripts/verify-sync.cjs --capture` 检查双端速记草稿、文件拖放、重复内容复用、收集箱整理、关联项目及移回收集箱。该命令使用两个独立的 Chrome 会话。Android 系统分享需另外在模拟器或手机中从其他应用发起，见[双端记录](docs/ZHIJI_PRODUCT_BRIEF.md#按实际操作验证)。

用 `node scripts/verify-sync.cjs --voice-clip` 在两个 Chrome 会话中检查虚拟麦克风录音、项目关联、网页提取与离线阅读、MHTML 导入、存储失败重试及原件交换。网页样本来自本地测试，Android 授权弹窗需另验。

要检查附件与项目的相互恢复，安装 FFmpeg 并确保命令行能找到 `ffmpeg`，单独运行 `node scripts/verify-sync.cjs --materials`。脚本生成一份三页 PDF、WAV、WebM、PNG 和中文文本。它用两个独立浏览器环境验证断点续传、播放、阅读笔记和成果标记、误删恢复，再用全新的浏览器环境核对手动补回。详见[如何换设备](docs/PRODUCT_MANUAL.md#换设备继续用)。

双端分开编辑后再联网，用 `node scripts/verify-sync.cjs --field-merge` 验证项目记录、下一步冲突与附件引用。用 `node scripts/verify-sync.cjs --large-restart` 验证上传、下载在第三个分片中断后刷新和续传，核对落盘内容与清理。默认样本为 32 MiB 加 137 字节，用于覆盖不完整尾块。PowerShell 可在单次测试前设置 `$env:ZHIJI_TRANSFER_BYTES=268435456` 验证 256 MiB 上限。两个命令均使用本机临时服务和独立 Chrome 会话。模拟器强制停止验证另见[实测记录](docs/ZHIJI_PRODUCT_BRIEF.md#按实际操作验证)。

## 后续工作

见[按优先级核对的产品清单](docs/ZHIJI_PRODUCT_BRIEF.md#双端互通与待办清单)。旧版部署文档、原型和构建脚本不能作为客户端已上架或生产环境已验证的证明。
