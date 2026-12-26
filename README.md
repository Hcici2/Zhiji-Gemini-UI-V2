# 知己 ZHIJI · UI V2.0 前端完整交付工程（Codex Handoff Ready）

基于 **Vue 3 + TypeScript + Vite 6 + 原生 CSS 变量（`--zh-*`）** 构建的个人知识管理与成长复盘一体化前端工程，已完成全部 12 个业务界面、全站视觉精修、自动化核心算法测试与多分辨率实测。

> **Codex 工程集成请先阅读**：[`CODEX_HANDOFF.md`](./CODEX_HANDOFF.md)（包含 `06-功能融合核对表` 逐项状态、Mock→Real 接通映射清单及新增设计创意）。

## 本地运行、测试与构建
```bash
npm install
npm run test:core   # 运行核心日期/闰年热力图/跨日分摊/字数/连续打卡单测
npm run build       # vue-tsc -b && vite build
npm run dev         # 启动本地预览
```
