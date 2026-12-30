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

## 核心特性

- **总览首页**：动态月历联动当日复盘与笔记、一键速记进收集箱、今日待办与成长概览。
- **我的知识库**：支持全部 / 收集箱 / 已置顶 / 近 7 天 / 冲突多维切片；卡片 / 分栏 / 列表三种布局；自研所见即所得编辑器 `ZhRichEditor`（支持干净撤销/回撤、大纲目录、正文查找替换与任务/书签双向联动）。
- **个人复盘**：内置每日微复盘、GRAI 周度复盘、读书复盘与月度总结模板（支持自定义模板与 JSON 导入导出），复盘行动项一键闭环同步至待办清单。
- **待办与专注**：多维度待办筛选、60 刻度森林绿精密计时器（倒计时 / 正计时）、时间重叠检测与裁决。
- **成长数据**：真实动态计算的 53 周年度热力图与连续写作/任务达成统计。
- **网站与工具 & 附件管理**：高频网站收藏分类检索；附件关联状态追踪，严格区分「移除引用 / 移入回收站 / 永久删除」。
- **回收站 & 数据主权**：笔记/任务/附件支持批量恢复与二次确认彻底清除；支持加密备份口令校验与全量导出。
- **浅深双主题与无障碍**：森林绿浅色 / 深色双主题无缝切换、`Ctrl+K` 全局跨模块搜索、`?` 快捷键帮助面板。

---

## 全端软件架构（已锁定）

| 层级 | 技术选型 | 说明 |
|---|---|---|
| **前端核心** | Vue 3 + TypeScript + Vite 6 + 原生 `--zh-*` CSS Token | 零外部 UI 框架绑架，浅深双主题与全站自研组件库 |
| **电脑端软件** | Tauri 2.0（Windows / macOS） | 轻量化安装包（~10–15MB）、本地 SQLite + FTS5、系统托盘、全局快捷键 |
| **手机端 App** | Capacitor 7（iOS / Android） | 复用 90%+ 核心 UI，原生离线 SQLite、系统分享剪藏、后台精准计时通知、生物识别锁 |
| **后端与同步** | TypeScript + Fastify + Prisma + PostgreSQL + Redis + S3/OSS | Offline-First 增量 Cursor Pull/Push + WebSocket 实时唤醒 + 三方冲突裁决 |
| **部署方式** | Docker Compose | 一键部署至云服务器或个人私有化自托管 |

---

## 快速开始（前端开发与验证）

```bash
# 1. 安装依赖
npm install

# 2. 启动本地开发服务器
npm run dev

# 3. 运行核心算法自动化测试（5/5 套件）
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

## 研发路线图

- [x] **V2.0 前端全模块闭环与视觉打磨**（12 视图 + 自研组件库 + 12/12 浏览器 E2E 实测通过）
- [x] **Phase 1**：前端底座收口（`ZhConfirmDialog` / `StorageAdapter` / 真 `AES-256-GCM` 加密备份）+ 后端服务（Fastify + SQLite/PostgreSQL + 增量同步 + WebSocket + 附件秒传去重）
- [x] **Phase 2**：Tauri 2.0 电脑端软件（Windows `.exe` / macOS `.dmg` + 系统托盘 + 全局快捷键 + GitHub Actions 自动打包）
- [x] **Phase 3**：Capacitor 7 手机端 App（独立全屏「我的」+ 底部 5 Tab + Android 原生工程 + `Medium_Phone` 模拟器真机联调通过）
- [x] **Phase 4**：生产一键上线 Docker 编排、定时备份运维脚本与全平台上架发布指南（`v2.1.0-release-ready`）
