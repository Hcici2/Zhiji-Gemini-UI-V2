# 「待办」模块全面重做 · 跨窗口无缝续接开发说明（Handoff）

> **首页、知识库与整体设计**　请先看[产品与设计决策记录](ZHIJI_PRODUCT_BRIEF.md)。本文件记录待办和计时的实现，首页设计以产品记录为准。

> **关联仓库**：`https://github.com/Hcici2/Zhiji-Gemini-UI-V2`  
> **本地项目路径**：`E:\AIProjects\Zhiji-Gemini-UI-V2`  
> **Android 开发环境**　Android Studio 位于 `E:\AIProjects\Android Studio`。SDK 使用本机 `ANDROID_HOME` 或 `%LOCALAPPDATA%\Android\Sdk`，可用 AVD 包括 `Medium_Phone` 和 `Medium_Phone_API_37.0`。
>
> **当前开发分支** `feat/todo-time-tracking`。日历改版已通过 `7f95edb` 合并并推送至 `main`。下文前三节保留原改版需求与历史步骤，计时功能以第五节为准。

---

## 一、用户核心需求（严格执行）

1. **功能改名**：「待办专注 / 待办与专注」全面改名为 **「待办」**（手机端与电脑端同步修改）。
2. **彻底重做「待办」页面（`src/views/TasksFocusView.vue`）**：
   - **以前待办里面的功能全部不要了**（移除旧版番茄钟计时器面板、旧版多筛选待办列表、批量管理条、执行历史与冲突裁决面板）。
   - **改成用户提供的两张参考图的内容和样式**（参考其结构和交互，按后续要求统一使用知己绿色主题、卡片间距与导航风格）：
     - **图 1（主页面：日历 + 当日待办/打卡列表）**：
       - **顶栏**：左侧六边形日历偏好/设置图标、中间居中标题 **「待办」**、右侧「打卡统计趋势图标（柱状图+上升箭头）」与「全部事项管理图标（列表图标）」。
       - **日历栏（要求最全面的日历，不只是像参考图只显示一排）**：
         - 默认展开完整 **6 周（42 格）全月日历**，并支持一键在 **「完整月历 / 精简周历（参考图单排） / 全年 12 月总览」** 之间切换。
         - 每一格展示：**公历日期**（今日采用参考图标志性的高亮圆章 `今`）+ **农历日期 / 二十四节气 / 公历与农历节日**（节日与节气高亮）+ **当日待办/打卡完成状态指示点/进度**。
         - 星期表头 `一 二 三 四 五 六 日`（周末 `六`、`日` 主题色高亮，支持切换周一起始/周日起始），支持年月快速选择器与一键回到「今」。
       - **日历下方区域（严格遵守：日历这一栏下面只展示每天要的待办或打卡事项）**：
         - 可选轻量化未登录备份提示条（参考图样式：`! 登录后数据可以实时备份，更安全哦`，点击跳转 `account`，可关闭）。
         - **仅展示当前选中日期的待办/打卡卡片**：
           - 左侧：圆形彩色图标徽章（如闹钟 `⏰`、阅读 `📖`、喝水 `💧` 等）
           - 中间：加粗主标题（如 `早起`）+ 灰色副标题（如 `07:00提醒`）
           - 右侧：圆形勾选打卡按钮（未完成为浅灰圆环对勾，点击后变为实心高亮对勾 + 触觉反馈 `triggerHaptic('success')`）
       - **右下角悬浮 `+` 按钮**：醒目圆形大号 `+` 按钮，点击打开「新建待办/打卡」弹窗（移动端底部抽屉 / 电脑端居中弹窗）。
     - **图 2（管理子视图：进行中 / 未开始 / 已结束）**：
       - 点击主页面右上角列表图标切换进入。
       - **顶栏**：左侧返回箭头 `<`、中间三栏状态切换 **`进行中` | `未开始` | `已结束`**（选中项高亮 + 底部圆角下划线横条）、右侧 `+` 新建按钮。
       - **事项卡片列表**：
         - 左侧：实心柔和彩色圆形图标徽章
         - 中间：加粗主标题（如 `早起`）+ 灰色副标题（如 `长期目标` 或起止日期范围）
         - 右侧：大号加粗累计天数 **`0天` / `X天`** + 下方灰色小字 **`已打卡`**
       - 点击卡片可编辑事项（名称、类型「每日打卡/单日待办」、图标与配色、重复周期、长期目标/起止日期、提醒时间 `ZhTimePicker`、提前结束/重开、删除）。
3. **手机端与电脑端同步修改 & 实时双端预览**：
   - 网页端启动 Vite 实时预览（`npm run dev`），让用户实时可见。
   - 手机 APP 边开发边在 Android 模拟器（`Medium_Phone`）上同步构建安装与实时预览修改（`npm run mobile:sync` + Gradle assembleDebug / `adb install -r`）。

---

## 二、本分支已完成并验证保存的工作 ✅

1. **全面中国日历底层工具已就绪**：
   - 新增 [`src/utils/lunarCalendar.ts`](../src/utils/lunarCalendar.ts)：内置公历、原生天文农历（`Intl.DateTimeFormat('zh-CN-u-ca-chinese')`）、21 世纪二十四节气、公历/传统农历节日（含除夕自动判定）、干支生肖年、ISO 周次、完整 42 格月历网格与 7 日周历网格生成（支持周一/周日起始）。
2. **全新待办/打卡数据模型与 Store 持久化已就绪**：
   - [`src/types.ts`](../src/types.ts)：新增 `TodoHabitItem`、`TodoHabitKind`（`habit` / `todo`）、`TodoRepeatMode`、`TodoHabitStatus`（`active` 进行中 / `upcoming` 未开始 / `ended` 已结束）。
   - [`src/services/mock/demoSeedService.ts`](../src/services/mock/demoSeedService.ts)：新增演示种子数据 `todoHabits`（含参考图同款 `早起 · 07:00提醒 · 长期目标` 及多状态示例）。
   - [`src/store/useZhijiStore.ts`](../src/store/useZhijiStore.ts)：已完成 `todoHabits` 本地持久化、备份导出、清空/重置联动，并导出全套方法：
     - `getTodoHabitStatus(item, refDateStr)`
     - `isTodoHabitScheduledOnDate(item, dateStr)`
     - `getTodoHabitsForDate(dateStr)`
     - `addTodoHabit(input)` / `updateTodoHabit(id, patch)`
     - `toggleTodoHabitCheckIn(id, dateStr)`
     - `toggleTodoHabitEnded(id)` / `deleteTodoHabit(id)`
3. **全站导航与入口改名「待办」已完成**：
   - 已同步更新 [`AppSidebar.vue`](../src/components/AppSidebar.vue)、[`AppTopbar.vue`](../src/components/AppTopbar.vue)（移动端在 `focus` 页自动隐藏全局顶栏以避免双顶栏叠压）、[`MobileBottomNav.vue`](../src/components/MobileBottomNav.vue)（改名「待办」，并在 `focus` 页隐藏全局速记悬浮球以免与待办页专属 `+` 按钮重叠，速记添加待办已对接 `addTodoHabit`）、[`CommandSearchModal.vue`](../src/components/CommandSearchModal.vue)、[`PagePlaceholder.vue`](../src/components/PagePlaceholder.vue)、[`DashboardHome.vue`](../src/views/DashboardHome.vue)、[`MobileMineView.vue`](../src/views/MobileMineView.vue)。

---

## 三、前次交接清单（已实施）

1. **重写 `src/views/TasksFocusView.vue`**：
   - 直接基于 `store.todoHabits` 与 `src/utils/lunarCalendar.ts` 实现：
     1. 主视图（自定义顶栏 `⬡ 待办 📈 ☰` + 最全面日历【完整月历/精简周历/全年总览 + 农历节气节日 + 每日完成度圆点 + `今` 高亮圆章】+ 当日待办/打卡卡片列表 + 右下角大号 `+` 按钮）。
     2. 管理子视图（`<` + `进行中 / 未开始 / 已结束` 下划线 Tab + `+` + `X天 / 已打卡` 卡片列表）。
     3. 统计子视图（点击右上角趋势图图标查看完成率、连续打卡天数、近 7 天趋势与各事项排行）。
     4. 新建/编辑弹窗（手机端底部抽屉 + 电脑端居中弹窗，复用 `ZhDatePicker` 与 `ZhTimePicker` 及 `askConfirm`）。
   - 同时保证手机端（`<= 768px`）与电脑端（`> 768px`）排版精致统一，日历下方只展示每日待办/打卡事项。
2. **补充核心单测**：
   - 在 `scripts/verify-core.mjs` 中补充 `lunarCalendar.ts`（农历、节气、月历/周历网格）断言，确保 `npm run test:core` 与 `npm run build` 100% 零报错。
3. **启动双端实时预览并实机调优**：
   - 启动网页端开发服务器：`npm run dev`（`http://127.0.0.1:5173`）供用户实时预览。
   - 在 Windows 默认 SDK 路径下使用 PowerShell 执行 `& "$env:LOCALAPPDATA\Android\Sdk\emulator\emulator.exe" -avd Medium_Phone`，再执行 `npm run mobile:sync`，构建并安装 Debug APK 到模拟器打开预览截图核验。
4. **同步推送分支**：
   - 将成果提交并推送至 `feat/todo-calendar-redesign` 分支（待用户确认满意后再合并入 `main`）。

## 四、当前实现与验证

- [双端互通与待办清单](ZHIJI_PRODUCT_BRIEF.md#双端互通与待办清单)新增真实服务联测。新版计划与打卡由 `todo_habit` 传输，旧任务保留 `task`，已保存用时为 `focus_session`。客户端和服务端需一起更新。计时窗支持「转到其他设备」。原端暂停后，同账号在「今天」接收或取回，手动继续，按实际工作片段合计。收发凭据和计时状态一起落盘，接收端存妥才确认。服务端每个账号同时只接受一项转交，重试沿用同一 ID。见[操作说明](PRODUCT_MANUAL.md#换设备继续用)和[回归脚本](../scripts/verify-continuity.cjs)。不同 ID 的用时重叠见下方。

- [五区界面与跨页使用](ZHIJI_PRODUCT_BRIEF.md#五区界面与跨页使用)记录了小屏日历分行、空白统计和从项目页结束计时的验证。可用[界面回归脚本](../scripts/verify-ui.cjs)复测暂停、继续、收起和结束，检查保存后的计划、用时和复盘。

- [我的与成长数据](ZHIJI_PRODUCT_BRIEF.md#我的与成长数据实装)在个人页和月报共用 `monthlyGrowth`，按本地午夜拆分已保存的有效计时，排除待处理冲突。计划与自由计时分别列出，未结束的计时仍在计时栏。按计划 ID 汇总后可打开事项详情。

- [每日复盘与足迹引用](ZHIJI_PRODUCT_BRIEF.md#每日复盘与足迹引用)按同一计划合并完成和已保存用时，按本地午夜拆分。计时成果放在结束前最后一毫秒所属日。用户选中的足迹作为文字副本保留，复盘里的「明天想做」不会自动创建计划。

- [今天首页](ZHIJI_PRODUCT_BRIEF.md#今天首页精简实装)的计划预览只影响显示，完成比例和用时仍按全天计算。首页计时栏保留暂停、继续与结束，独立于计划模块的显隐。复盘的「计划用时」只统计已保存的关联计划用时，自由计时单独保存。

- [计划空白日与资料阅读实装](ZHIJI_PRODUCT_BRIEF.md#计划空白日与资料阅读实装)更新了日期下方的内容。无安排时隐藏进度、管理链接和足迹列表，保留新建。点日期可查看非空足迹、写复盘和进入项目。顶部仍可管理全部事项。

- 项目的下一步在用户明确选择「加入今天」或「安排明天」后，才通过 `scheduleProjectStep` 新建单日计划。用步骤 ID 防止重复创建。计划可回到来源项目。项目汇总按保存的用时记录 ID 去重，跳过待处理冲突。详见[项目第二批实装](ZHIJI_PRODUCT_BRIEF.md#项目文件夹第二批实装)。

- 入口改为「计划」。首页周日期直接打开所选日的日历和清单。月历和计划编辑器共用 `ZhMonthGrid.vue`，每页 12 个年份或月份。新建默认单日待办，可改为重复打卡。笔记中创建的新计划沿用同一份清单，保留既有任务的查看入口。

- `TasksFocusView.vue` 负责当日清单、管理页和偏好。日历、编辑抽屉、统计和图标位于 `src/components/Todo*.vue`。保留导航标识 `focus`，页面不再加载原计时与历史面板。
- 所有主控件沿用 `--zh-accent` 系列主题变量。手机单列并为底部按钮保留空间。桌面端在内容区宽度达 786px 时左侧显示日历，右侧显示当天清单、进度、计划用时和新建按钮。管理页在内容区宽度达 720px 时多项清单分两列。
- 打卡数据继续使用本地 `todoHabits`。提醒时间可编辑和展示，尚未接入系统定时通知。已结束的历史记录保留。重开自然到期的习惯会改为长期目标，重开过去的单日事项会安排到今天。
- `npm run test:core` 同时运行日历和隔离的 Store 测试。`npm run mobile:sync` 包含类型检查及生产构建，随后从项目根目录执行 `android\gradlew.bat -p android assembleDebug`。安装时使用 `adb install -r` 保留应用数据。
- 模拟器开发预览临时使用 ADB 反向端口映射。离线 APK 仍加载 Capacitor 内置资源。两种来源的 WebView 本地存储相互独立。

## 五、计划计时

- 2027-01-01 更新。[重叠核对](../src/utils/timeOverlaps.ts)按有效片段和稳定顺序计算。开始时间一致时按 ID 排序。待核对标记由每台设备推导，不参与同步。分别计入的决定或扣除后的工作片段随记录同步。若缺少暂停位置，禁止推算部分扣除。入口在「计划 → 数据统计 → 时间统计」。桌面和模拟器以两段跨年样例核对，7 分钟加 7 分钟扣除 4 分钟后为 10 分钟。详见[双端实测](ZHIJI_PRODUCT_BRIEF.md#双端互通与待办清单)。

- 2027-01-01 更新。计划和打卡共用一个回收项，每条已保存用时单独回收。恢复使用原 ID，保留有效工作片段、成果和下一步。项目引用仍存在时可重新匹配。删除计划保留历史用时，删除用时保留打卡。已同步版本可在另一台设备恢复，旧版直接删除的记录无法补回。见[手册](PRODUCT_MANUAL.md#草稿误删与重叠用时)。
- 2026-12-30 更新。首页和计划详情可以为普通待办临时计时。结算可填成果和下一步，草稿随当前计时保存，保存失败仍可重试。首页可把下一步安排到今天或明天，`followUpId` 关联后续事项。项目引用计划 ID 汇总用时，解除项目关联保留原件和历史。见[双端实装与验证](ZHIJI_PRODUCT_BRIEF.md#双端首批实装)。

- 事项详情右上角可编辑。新建和编辑时可以启用计时、选择默认模式、设置每日目标或开启保存时达标打卡。当天卡片支持直接打开计时。已结束的事项保留用时记录。
- `PlanTimer.vue` 与首页共用 `activeTimer`。同一时刻只保留一项计时。倒计时按目标时间截断，到点暂停，选择加时才继续。收起后使用手机底部计时条或桌面顶栏。结束时可以仅保存用时、同时完成当天计划或确认放弃。
- 桌面首页、顶栏与当前计划详情共用 `TimerActions.vue`。运行中和暂停时均可点「结束」，调用 `settleTimer()` 暂停并打开结算页，确认保存后才写入记录。桌面计时面板左侧为计时和操作，右侧在开始前选择计划和计时方式，开始后由 `TimerOverview.vue` 显示今日、近 7 天及最近三次记录。面板获得焦点时按空格切换暂停和继续，Esc 收起。
- 新记录通过 `todoId` 关联计划。`segments` 保存实际运行的时间段，按本地午夜拆分，暂停时间不参与统计。旧记录沿用原有按比例拆分方式。手动补录、修正按连续用时计算，避免与已有记录重叠。
- 时间统计默认只汇总计划，可选纳入其他专注。统计含运行中的有效秒数，计时日达标率只计算已有保存记录且设置了目标的计划日。复盘可按所选周期插入已保存的计划用时快照。成长数据展示本月计划用时。
- Android 通过 `PlanClockPlugin` 在通知中显示计时和操作入口。通知操作会打开应用并核对当前计时。没有精确闹钟权限时使用普通通知，系统可能推迟投递；恢复界面后仍按实际时间戳校准。网页、预览包和离线包各自保存本地计时状态。
