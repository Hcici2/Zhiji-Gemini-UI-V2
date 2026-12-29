# 知己 · 五组公共组件双端评审

2026-12-29 · [产品决定](../../../ZHIJI_PRODUCT_BRIEF.md) · [知己 UI 设计规范 V1.1](../README.md) · [设计参数](../tokens.json)

**本轮用同一件事检验五组控件。** 在虚构项目「街巷光影」中，安排「整理老街照片，选出三张代表作」，找出参考图，边看构图课边记笔记，最后核对投入的时间。示例今天为 2026 年 12 月 29 日，星期二。下方是浏览器交互稿的操作记录，具体布局与文案待评审。五个组名仅用于切换演示，应用导航仍按共享方案讨论。

| 电脑 · 编辑时对照参考图和计划预览 | 手机 · 先完成表单，再看参考资料 |
| --- | --- |
| ![电脑双栏编辑，左侧修改计划，右侧核对照片与提醒](desktop-base.png) | ![手机单列，保存按钮排在资料前](mobile-base.png) |

## 五组控件放回真实任务

| 场景 | 电脑 | 手机 | 复查重点 |
| --- | --- | --- | --- |
| 基础控件 | 左侧编辑，右侧预览同一计划 | 保存排在资料之前，长标题随内容增高 | 空标题提示留在字段旁。改名、开关提醒、切换视图后能区分草稿与已保存内容 |
| 日期时间 | 完整月历和重复周期并排 | 原位切换年、月、日，周期选项直接展开 | 点年月，再点年份，出现 4 列 × 3 行年份。选每周一、三、五时，周二的首次安排应落在 12 月 30 日周三 |
| 资料项目 | 左边选列表或网格，右边看详情 | 先浏览，点开看原件，再退回 | 能把知识库里已有的摘抄关联进来。查看详情后能回到搜索结果继续找 |
| 菜单反馈 | 行尾更多和右键都可用，侧边改名 | 更多操作沿当前条目展开，底部编辑 | 改名会更新知识库原件。移出项目只解除关联。二者操作前说明影响，失败时保留输入 |
| 计时笔记 | 资料与计时可同时看，切页后保留控制条 | 控件纵向排列，暂停后保留结束入口 | 计时用时、媒体位置与笔记时间点分别记录。结束后由用户选择是否同时完成计划 |

## 三段可复查的操作

1. **跨页结束计时。** 在「计时笔记」开始 25 分钟倒计时。运行 60 秒后暂停，切到「资料项目」，显示还剩 24 分钟，直接点「结束」即可结算。关闭结算后仍暂停。暂停合计 30 秒，再继续 20 秒，结束时有效用时为 **1 分 20 秒**。选择「仅保存记录」，与示例中另一条计划的 12 分钟合计 **13 分 20 秒**。再正计时 69 秒，暂停后直接结束并「保存并完成」，合计 **14 分 29 秒**。另测倒计时到点加时及放弃本段。
2. **失败后重试，再找原件。** 在「菜单反馈」把「蓝门与树影」改成「蓝门与树影 · 冬日」。按 Esc 后取消放弃，改名草稿仍在。点「模拟保存失败」再「重试」。从项目移出照片，在全局搜索输入「冬日」，仍能找到知识库原件。打开再返回，关键词保留。关闭搜索后可撤销移出。
3. **找回上课时的想法。** 从 08:16 模拟播放 5 秒，向前跳 15 秒，点「标记当前」，保存一条含「影子随时间」的笔记。通过搜索返回这条笔记，应定位到 **08:36**。跳转的 15 秒不计入计划投入。

## 双端截图索引

同一行对照相同阶段。图片截取完整内容区，电脑宽 1320、手机宽 390 CSS px。演示途中修改了提醒和照片名称，关联了第五份资料，后续画面沿用修改结果。

| 画面 | 浅色电脑 | 浅色手机 | 深色电脑 | 深色手机 |
| --- | --- | --- | --- | --- |
| 编辑计划与开关 | [电脑](desktop-base.png) | [手机](mobile-base.png) | [电脑](desktop-dark-base.png) | [手机](mobile-dark-base.png) |
| 日期时间与自定义周期 | [电脑](desktop-schedule.png) | [手机](mobile-schedule.png) | [电脑](desktop-dark-schedule.png) | [手机](mobile-dark-schedule.png) |
| 年份快选 | [电脑](desktop-years.png) | [手机](mobile-years.png) | [电脑](desktop-dark-years.png) | [手机](mobile-dark-years.png) |
| 项目列表与详情 | [电脑](desktop-library.png) | [手机](mobile-library.png) | [电脑](desktop-dark-library.png) | [手机](mobile-dark-library.png) |
| 网格与封面 | [电脑](desktop-tiles.png) | [手机](mobile-tiles.png) | [电脑](desktop-dark-tiles.png) | [手机](mobile-dark-tiles.png) |
| 更多操作 | [电脑](desktop-menu.png) | [手机](mobile-menu.png) | [电脑](desktop-dark-menu.png) | [手机](mobile-dark-menu.png) |
| 改名失败与重试 | [电脑](desktop-failure.png) | [手机](mobile-failure.png) | [电脑](desktop-dark-failure.png) | [手机](mobile-dark-failure.png) |
| 移出前确认 | [电脑](desktop-confirm.png) | [手机](mobile-confirm.png) | [电脑](desktop-dark-confirm.png) | [手机](mobile-dark-confirm.png) |
| 移出后搜索知识库原件 | [电脑](desktop-search.png) | [手机](mobile-search.png) | [电脑](desktop-dark-search.png) | [手机](mobile-dark-search.png) |
| 计时与课堂笔记 | [电脑](desktop-work.png) | [手机](mobile-work.png) | [电脑](desktop-dark-work.png) | [手机](mobile-dark-work.png) |
| 暂停后切换到项目 | [电脑](desktop-paused.png) | [手机](mobile-paused.png) | [电脑](desktop-dark-paused.png) | [手机](mobile-dark-paused.png) |
| 计时结算 | [电脑](desktop-result.png) | [手机](mobile-result.png) | [电脑](desktop-dark-result.png) | [手机](mobile-dark-result.png) |

| 补充状态 | 电脑 | 手机 |
| --- | --- | --- |
| 手动输入无效时间 | [查看](desktop-invalid.png) | [查看](mobile-invalid.png) |
| 未选星期 | [查看](desktop-weekerror.png) | [查看](mobile-weekerror.png) |
| 移出后撤销 | [查看](desktop-removed.png) | [查看](mobile-removed.png) |
| 关联已有资料 | [查看](desktop-attach.png) | [查看](mobile-attach.png) |
| 已保存用时 | [查看](desktop-logs.png) | [查看](mobile-logs.png) |
| 到点加时 | [查看](desktop-due.png) | [查看](mobile-due.png) |
| 长计划名换行 | — | [320 宽编辑和预览](narrow-long.png) |

## 复测范围与待验证项

- **浏览器交互稿。** Chrome 首轮覆盖 320、360、390、412、640、736、768、769、959、960、1024、1199、1200、1320 共 14 种内容宽度，主要场景切换明暗两种主题。追加 360 × 640、670 × 375 的模拟触控和 1440 × 680 的鼠标操作。包含方向键选日期、Ctrl+K 搜索、Esc 返回、无效时间 2415、空星期报错、切换端别保留草稿。检查中修正了标题行与弹层按钮溢出、重复置顶入口和长标题编辑框截断。
- **模拟边界。** 计时测试使用可控时钟。播放器静音模拟进度，保存失败由演示按钮触发。数据只用于评审，未写入知己，未发送通知。这里的截图和记录不代表客户端已经实现这些变化。
- **下一轮优先看操作成本。** 让初次使用者自己在暂停后结束计时、移出照片再找原件、安排下周的重复计划。记录能否独立完成、第一下点在哪里、哪一步需要解释。手机重点观察六周月历下的保存路径和单手误触，电脑重点观察资料切换时是否仍能一眼找到「结束」。
- **尚待实测。** Android 软键盘、手势区、真实前后台计时、读屏、大字体、电脑系统缩放、高对比和断网恢复等按[验收清单](../README.md#按任务验收)另验。
