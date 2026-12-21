# 知己 ZHIJI · UI V2.0 前端原型工程（Gemini 专用开发工作区）

## 1. 项目定位
本工程为 **知己 ZHIJI · UI V2.0** 的独立前端视觉与交互开发工作区（Vue 3 + TypeScript + Vite 6），用于在保持第一阶段确认的森林绿/牛油果绿视觉风格与一级导航架构基础上，完成第二阶段（UI-03 既有页面深化 + UI-04 六大新增核心业务界面）完整可交互原型。

## 2. 工作区边界与禁令
- **当前独立开发目录**：`E:\AIProjects\Zhiji-Gemini-UI-V2`
- **严格隔离要求**：
  - 禁止修改 Codex 真实业务集成工作区 `E:\AIProjects\ZhijiKnowledgeHub-UI-V2` 及原 GitHub 仓库/同步分支。
  - 禁止创建正式登录后端、正式同步协议、真实数据库连接、硬编码服务器地址或使用真实私人数据。
  - 所有需后端/跨端能力支撑的场景统一通过前端分离式合成数据服务（`src/services/`）提供诚实可体验的交互闭环，明确标注原型/待接入边界。

## 3. 第一阶段基线信息
- **基线来源**：`zhiji-ui-v2-checkpoint1.zip`（31 个文件）
- **SHA-256**：`614912f5928784c2d7b462c85812f60f647907271ac5e78c900b031217030161`
- **Git 基线标签**：`ui-v2-checkpoint1`（提交 `9ae3f8e`：`baseline: Zhiji UI V2 checkpoint 1`）
- **第二阶段开发分支**：`feature/ui-v2-checkpoint2`

## 4. 已确认导航结构（不再新增重复一级入口）
- **总览首页**（`home`）
- **知识管理**：我的知识库（`knowledge`，含收集箱/置顶/近7天/详情编辑）、网站与工具（`bookmarks`）、附件管理（`attachments`）
- **个人成长**：个人复盘（`reviews` / `detail`）、待办与专注（`focus`）、成长数据（`analytics`）
- **底部固定**：回收站（`trash`）、设置中心（`settings`）、个人账号（`account`）

## 5. 断点恢复流程
如遇会话或网络中断，新会话只需：
1. 进入 `E:\AIProjects\Zhiji-Gemini-UI-V2`
2. 执行 `git status` 与 `git log --oneline -n 10`
3. 阅读 `DEVELOPMENT_STATUS.md` 中的最后完成节点与下一步任务，从最新检查点继续增量推进。
