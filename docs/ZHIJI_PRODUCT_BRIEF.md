# 知己 · 产品与设计决策记录

更新于 2027-01-02。用于跨对话交接。这里的「3.0」是讨论代号，正式版本号、发布日期和对外文案尚未确定。

## 当前方案 · 2027-01-02

**已进入正式开发。用户要求只沿用知己原有的视觉风格，整体布局按之前讨论的方案重做。** 采用第二轮 E 的首页分工，沿用原应用浅深绿主题、圆角、柔和阴影和选中样式。取消旧首页的精选复盘、整月日历和悬浮底栏。精选内容归复盘页，完整日历归计划页。酒红稿只参考布局，换色和 Logo 延后。见[双端首批实装](#双端首批实装)。

**双端主导航已改为「今天、计划、知识库、复盘、我的」。** 用户选定第五项「我的」。手机五项贴底，电脑用侧栏，成长数据从「我的」进入，电脑另有快捷入口。早期第五项为「成长」的图片仅供历史对照。

**当前采用[知己 UI 设计规范 V1.1](design/ui-system/README.md)作为设计与验收依据。** 优先考虑人能否看清、找到、完成和恢复操作。保留[首版取舍](#首版取舍)与[我的与三种使用情境](#我的与三种使用情境)。[双端旧稿](#双端评审图与复查)用于对照，具体参数可随试用调整，尚未在应用中全面实施。

保留[五组公共组件的双端对照](design/ui-system/components/README.md)及历史原型，用于核对任务步骤和异常恢复。评审图的视觉样式、间距和示例数据不要求照搬。下面各轮方案中未在实装范围列明的扩展能力仍按各轮提案跟进。

**本轮完成[快速收集与整理](PRODUCT_MANUAL.md#快速收集与整理)。** Android 接收其他应用分享的文字、网址和文件，确认后保存。电脑按拖入位置决定收集、关联项目或附到笔记。首页、电脑菜单、手机加号和知识库新增共用普通速记草稿。收集箱内可多选整理、归入项目、移回。资料列表继续保持原有布局，分类和标签无需预先填写。

**数据可靠性。** [两端离线修改](PRODUCT_MANUAL.md#两端离线修改同一份内容)后，能确定互不覆盖的资料和项目改动可合并。需要本人选择的版本会保留到确认。中断传输重开资料后可看见续传进度。笔记、长篇复盘和项目表单按原件与用途分别暂存。项目可多次归档、重开和[回看结项记录](PRODUCT_MANUAL.md#项目从开始到结项)。可跨设备恢复已同步的计划、打卡和用时，时间统计可核对重叠片段。资料页可以直接恢复被移入回收站的附件，知识库和项目列表显示文件类型及上次阅读或播放位置。「我的 → 存储空间」可以核对实际落盘的文件并清理未完成下载。[使用手册](PRODUCT_MANUAL.md#草稿误删与重叠用时)记录入口与限制。

**[双端互通与待办清单](#双端互通与待办清单)。** 电脑与 Android 已支持手动传输原件、接续阅读和暂停后转交计时。[操作步骤](PRODUCT_MANUAL.md#换设备继续用)说明入口与限制。新用户空白起步，开启同步前确认范围。备份先预览再合并。早期章节保留当时的能力边界，以本节最新实测为准。

**[五个分区的双端复查](#五区界面与跨页使用)。** 统一一级页标题和工具区，简化计划统计、知识库与搜索的空白状态。已用一个摄影项目实测从速记、安排、计时到复盘和回看的流程。

**[我的与成长数据已更新](#我的与成长数据实装)。** 个人页展示当前资料空间与本月摘要，空白时隐藏数量和图表。点开成长数据可按月份追溯投入和进展，按年份回看复盘。设置分组，备份入口说明现有恢复范围。

**[复盘已更新](#每日复盘与足迹引用)。** 用户同意让应用先整理当天已发生的事情，自己再补充感受、问题和明天想做的事。电脑并排写作和回看，手机先写再看。没有足迹时只留书写区。只有主动选中的足迹才写入文章。

**[今天首页已精简](#今天首页精简实装)。** 沿用原绿系。没有内容时收起统计与空卡片。计划多时优先展示未完成事项。电脑按内容使用一栏或两栏，手机先速记再看计划。保留两端各自的布局偏好。

**项目页已更新。** 见[项目资料夹与本地交接](#项目资料夹与本地交接)。项目只填名称即可开始。资料可分夹整理，子项目单独跟踪过程。交接手选当前层的资料与记录，核对后可复制。未接入 AI 或自动发送。

**已完成[计划空白日与资料阅读实装](#计划空白日与资料阅读实装)。** 无计划时隐藏统计与重复入口。电脑阅读时可在旁边记录，手机按需展开笔记。新建笔记在首次保存后才进入知识库。

**计划页的方向已确认。** [计划主页面](#计划主页面)以日历与当日事项为主，整合全部事项、目标、关联项目和统计。普通待办只写标题即可保存。上轮局部侧栏用于展示模块内部功能，本轮检验如何保留全局导航。

**计划的分工已确认。** [一个月的摄影学习计划](#一个月的摄影学习计划)记录了待办、习惯、目标和项目的关系，以及可选数量、单日续办、周期重复与长期积累。两轮使用独立示例，日期与用时分别核算。

**首页的三项原则已确认。** 提供可直接使用的默认布局，允许调序和隐藏。自动变化限于当前计时和近期内容，主要入口保持稳定。AI 按需调用，首页不常驻对话框。见[首页自定义与日终收尾](#首页自定义与日终收尾)。本机按屏幕宽度分别保存布局偏好。

**知识库已精简。** 手机按计划页的操作习惯重排，电脑同步精简。首页只保留资料、项目和成果三个常用入口，收集时无需先建分类或标签。详见[知识库第三批实装](#知识库第三批实装)。

**第二批已进入知识库和项目文件夹。** 目前支持项目和下一级子项目、按类型查找过程记录、选定成果、设置下一步和加入日历。见[项目文件夹第二批实装](#项目文件夹第二批实装)。历史提案见[三项选择与优先级](#项目文件夹追加选择)及[项目接续与交接](#项目接续与交接)。页面延续原应用的圆角、绿系与轻阴影。

## 双端互通与待办清单

### 当前能互通什么

用户要求实际记录和双端互通。现用[同一同步引擎](../src/services/sync/autoSyncEngine.ts)处理自动和手动同步。在「我的 → 账号与同步」连接同一服务和账号，分别确认启用。见[操作步骤](PRODUCT_MANUAL.md#3-让电脑和手机互通)。首次使用从空白开始，旧库和手动演示入口保留。自动同步排除内置演示 ID，演示条目上修改的内容请另存为新记录或导出备份。

| 内容 | 当前范围 |
| --- | --- |
| 知识库和项目 | 个人空间的资料、项目及其结项历史、引用、标记、收藏、附件信息以及 PDF 页码、音视频播放位置随账号同步。按设备保存位置，新打开时取最近一次，阅读中提示接续。最近打开时间和项目草稿留在本机。旧版独立知识库仅本机使用 |
| 附件原件 | 在阅读器确认上传，另一端点下载。每份最多 256 MB，以 4 MB 分片，重开资料时显示已完成分片的进度，点击继续传输，整份校验通过后才用作本机副本。已有完整校验信息时，可导入相同内容补回本机原件。旧版缺少校验信息的记录仍需重新导入 |
| 计划与复盘 | 新版计划、打卡、历史任务、已保存用时和复盘可交换。保留旧版本机共用的计划、用时和复盘结构。旧知识库直接发起的资料关联计划不上传。计时窗可暂停并转交，同账号在「今天」接收或取回，手动继续，等待期间不计入用时。同一时刻只允许一段待接收计时 |
| 离线与冲突 | 首次重新比对，不沿用缺少账号标识的旧队列。按页拉取、分批推送。断网可先保存在本机，恢复后重试。资料和项目有共同版本时可合并独立字段、各自追加的项目记录和附件引用。遇到同字段不同改动、归档与编辑、删除与编辑或无法还原共同版本时，保留本机和远端快照，手选整版。编辑笔记或长篇复盘时，原文变化后可对照新版并另存副本，未提交的草稿只保存在本机 |
| 回收站 | 新版删除已同步且与同步版本一致的资料后，可在同账号的其他设备恢复原 ID。恢复和清理也同步。旧回收项、未同步的修改、内置示例和草稿均不借此上传。计划与打卡一起恢复，用时单独回收，保留工作片段和成果。旧版直接删除的记录无法追溯补回 |
| 重叠计时 | 已保存记录按工作片段核对。待确认的记录暂不汇总，确认后可只算未重叠部分或分别计入，保留成果。旧记录缺少暂停位置时不计算精确差额 |
| 本机文件 | 「我的 → 存储空间」按当前资料空间统计原件、封面和其他本机副本，列出最大的五份在用文件。可清理当前账号未完成的下载。系统可用容量、服务器存储和文字记录不在该数值中 |
| [备份与恢复](../src/services/backupRecords.ts) | 加密导出当前知识库、项目、收藏、附件信息、阅读进度和本机计划、历史任务、用时、复盘。导入先预览，按 ID 只增加缺失项。兼容旧字段子集。附件清单不能恢复原件，偏好、账号信息、草稿和活动计时不随恢复迁移 |

### 按实际操作验证

- 2027-01-02 使用临时 Android 发送应用和 Medium_Phone 独立调试包。冷启动接收[带标题的链接](design/implementation/android-share-link.png)，核对查询参数及刷新不重复。首页有未写完的草稿时连续分享两次，取消第一条、保存第二条，原输入仍在，底栏可继续使用。一次[分享两份文件](design/implementation/android-share-files.png)，再单独分享其中一个。读取本机两份副本核对中文内容，重复文件只占一份。失效的文件授权没有生成空记录。
- Chrome 使用真实磁盘路径发起[文件拖放](design/implementation/desktop-disk-drag.png)，在阅读器读回中文。用临时会话模拟知识库写入失败，核对临时副本清理、草稿保留以及重试只保存一次。另测[选择与确认](design/implementation/desktop-drop-review.png)、取消、查重、首页草稿、快捷键、项目和笔记详情页的不同接收位置。
- 手机[多选收集箱资料](design/implementation/android-inbox-select.png)，同时归到电脑建立的「河岸观察 · 一月采集」。从手机移回一份，再从电脑标记另一份[已整理](design/implementation/desktop-inbox-organized.png)。重载后双方项目内仍是相同的三个原件 ID，附件的反向引用也一致。电脑 Chrome 和 Android 模拟器使用临时账号及内存服务。自动回归 `node scripts/verify-sync.cjs --capture` 在两个 Chrome 会话重放，[脚本](../scripts/verify-capture.cjs)不包含原生分享发送器。系统分享仍需从其他应用实测。
- 普通速记的文字和已有附件 ID 按资料空间暂存本机。新选文件与未确认的系统分享只在当前会话内保留。保存的资料和整理结果走已有同步流程，原件需另行手动传输。仅在收集箱内展示整理状态，无需先建标签或分类。

- 2027-01-02 使用桌面 Chrome、Medium_Phone 独立调试包、测试账号和本地内存服务验证「老街声音档案」。电脑断网后改下一步、写进展，手机关闭同步后记决定。手机先开启同步，再恢复电脑网络。两端重新加载，[项目时间线](design/implementation/desktop-project-merged.png)保留两条记录、各自类型及下一步。随后分别改同一个下一步，重开后在[手机对照两版](design/implementation/android-project-versions.png)，选择本机，电脑收到所选版本。
- 同一笔记原有关联 1 个文件。电脑离线追加示意图，手机关联录音索引，恢复后检查两端的 3 个引用和反向链接，重新加载再查一次。[项目与附件回归](../scripts/verify-field-merge.cjs)用 `node scripts/verify-sync.cjs --field-merge`。同字段、移除和新增并发、归档与编辑等保护条件见[核心测试](../scripts/verify-field-merge.mjs)。
- 分别用 32 MiB 加 137 字节及 256 MiB 的合成文件测试续传。临时服务在上传和下载的第三个分片各返回一次 503。电脑刷新后[继续上传](design/implementation/desktop-resume-upload.png)，手机强制停止独立应用再重启后[继续下载](design/implementation/android-resume-download.png)。首个重试均从 8 MiB 开始。上限样本单向各 65 次分片请求，包含 1 次失败，落盘重读核对全部 64 块，临时分片已清空。[续传回归](../scripts/verify-large-restart.cjs)用 `node scripts/verify-sync.cjs --large-restart` 在两个 Chrome 会话重载页面，强制停止应用由模拟器另测。该测试覆盖分片间中断，不覆盖断电、存储耗尽或物理设备。

- 2027-01-01 在「春汛观察 · 河岸一号点」[同一项目](design/implementation/desktop-field-materials.png)中导入本地生成的 PDF、WAV、WebM、PNG 和中文文本。使用独立测试账号与内存服务，Chrome 两个独立环境先后读写。第二次请求中断后，WAV 从 4 MiB 处续传。录音从 12 秒接续至 26 秒，视频从 2 秒接续至 5 秒。PDF 从第 2 页翻到第 3 页，[电脑收到阅读笔记](design/implementation/desktop-field-note.png)与成果标记。
- 两端分别验证从资料页恢复 PDF，以及按附件、笔记、项目的顺序删除再逐一恢复。对照两端存储中的 5 份文件与最初导入的校验值，并核对原 ID、引用、封面、页码、播放位置、阅读笔记、成果和记录数。第三个全新浏览器环境只收文件信息，再导入同一 PDF 选择「补回并使用」，未新增副本。核心测试另查四种回收与恢复顺序、无引用清理排除在回收站中仍被引用的文件、存储写入失败回滚。见[附件场景回归](../scripts/verify-materials.cjs)。
- 在 Medium_Phone 独立调试包复测。首次联调视频传输超时。冷启动模拟器后由临时服务在 WAV 第二段返回一次 503，观察请求偏移为 0、4194304、4194304。实际静音播放音视频并拖动，核对[项目资料列表](design/implementation/android-field-list.png)的进度，手机添加笔记和成果，电脑读回。从[资料页恢复附件](design/implementation/android-field-recover.png)，再从[回收站](design/implementation/android-field-bin.png)分别找回图片、原笔记与项目，重载后[PDF 回到第 3 页](design/implementation/android-field-reader.png)。两端各 5 份文件的 SHA-256 均与导入值一致。测试使用生成的样本和本机回环服务，未验证实体手机、音质、长时后台传输或公网性能。


- 2027-01-01 用 Chrome 和 Medium_Phone 的独立调试包、临时账号与本机内存服务记录「河岸声音地图 · 春季走访」。电脑重载后恢复新项目名称，再次重载后同时取回「记一笔」的决定和未提交的资料夹名称。手机编辑下一步时电脑先保存，手机重载后仍能[核对两份文字](design/implementation/android-project-step-conflict.png)，点「保留我的输入」再次确认保存。随后[电脑归档](design/implementation/desktop-project-closed.png)，手机重开，电脑仍保留历史。
- 手机写第二条记录时电脑删除项目，手机仍能从[本机草稿](design/implementation/android-project-draft-after-delete.png)看到未提交文字。从回收站恢复原 ID，继续填写并保存后，[电脑看到两条记录](design/implementation/desktop-project-reopened.png)，未重复创建。双浏览器另测一端在写下一步时另一端归档。本机暂停提交，重开后可从草稿继续。两次结项分别保留 1 份和 2 份资料的统计。回归入口为 [项目场景](../scripts/verify-project-cycle.cjs) 和 `node scripts/verify-sync.cjs --project-cycle`。
- 给模拟器上的独立测试包覆盖安装带统计的版本，沿用本机记录[再次归档](design/implementation/android-project-archive.png)，核对[两次结项回顾](design/implementation/android-project-closed.png)。第二次有 2 份资料，第一次的旧记录没有统计字段，保留原文及重开时间。核心测试另查备份预览保留两次结项历史、排除未提交草稿、拒收负用时。


- 2027-01-01 用 Chrome 与 Medium_Phone 的独立调试包、临时账号和本机内存服务，创建「沿河声音地图」项目，把下一步加入今天。电脑实际计时、暂停、继续，记录成果并完成。模拟器删除这次用时，电脑[从回收站恢复](design/implementation/desktop-session-recycle.png)。再从电脑删除计划，在模拟器重新载入后恢复计划。核对两端原 ID、项目关联、1 天打卡、两段有效用时合计 2 秒和成果，没有重复计入。[计划详情](design/implementation/android-plan-recovered.png)隐藏与标题相同的备注。[手机回收站](design/implementation/android-plan-recycle.png)为覆盖安装后离线复测的本机回收项。
- 同一流程在模拟器同时保留[新建和已有复盘草稿](design/implementation/android-review-drafts.png)。编辑过程中电脑修改原文，手机对照并另存后两端均有两篇。电脑删除原文时手机未提交的第二次修改仍可[接着写](design/implementation/android-review-continue.png)，恢复相同原文后可继续编辑，未提交文字未传入另一端。双浏览器另测确认框打开时收到新版，旧确认不会删除新版，详情页不会回退到无关文章。 复盘模板默认收起。列表把长文的 UTC 创建时刻换算为设备本地时间，保留原归档日。
- [计划和长文回归](../scripts/verify-plan-recovery.cjs)使用 `node scripts/verify-sync.cjs --plan-recovery`。核心测试覆盖双存储区写入失败、恢复重试、旧草稿迁移和新建与编辑草稿隔离。模拟器检查同一调试签名下的覆盖安装，未验证外部发行版本升级。

- 2027-01-01 通过 Chrome 与独立 Medium_Phone 包编辑「城市声音采集清单」。电脑同时暂存两篇笔记，手机保存新版后电脑[对照并另存](design/implementation/desktop-draft-change.png)。电脑删除原笔记时[模拟器保留本机草稿](design/implementation/android-draft-removed.png)，重载后从[回收站恢复](design/implementation/android-trash-restore.png)。核对相同 ID、无重复、未提交文字未上传。反向测试手机删除另一条，电脑确认清理后手机回收站同步更新。
- 加载两条跨年样例，第一条 23:54 至次日 00:03，中间暂停 2 分钟，另一条 23:57 至 00:04。各计 7 分钟，实际重叠 4 分钟。[模拟器核对](design/implementation/android-overlap-check.png)后两端共计 10 分钟。核心测试另核对三条相交、暂停空档、独立计入及完全重叠。此处使用构造的时间片段，仍需连续多日真机观察。
- [恢复回归](../scripts/verify-recovery.cjs)使用 `node scripts/verify-sync.cjs --recovery`。[文件占用回归](../scripts/verify-storage.cjs)使用 `node scripts/verify-sync.cjs --storage`，Chrome 和 Medium_Phone 实测[电脑端 5 MiB 文件](design/implementation/desktop-storage.png)在模拟器下载第二片时中断，清理[模拟器上的 4 MiB 分片](design/implementation/android-storage.png)后占用回到零，重新下载后为 5 MiB。

- [电脑转交](design/implementation/desktop-timer-send.png)「整理河岸采访录音」，模拟服务端已接收但回复丢失。电脑刷新后重试，在 [Medium_Phone 接收](design/implementation/android-timer-receive.png)、继续并保存。首轮两端各有相同 ID 的一条记录，4 秒有效工作、7 秒等待。另测模拟器发起正计时，电脑继续、结束并保存，手机收到同一条记录。原设备取回后结算也仅保存一次。服务测试验证同时领取仅一台成功，重复确认不重建计时。
- 生成 4,992,044 字节静音 WAV 和三页测试 PDF。电脑手动上传，模拟器按需下载。验证音频从第 15 秒接续，手机定位第 29 秒，重载后保留。PDF 第 2 页接到手机再翻到第 3 页，[电脑提示接续](design/implementation/desktop-pdf-continue.png)，不主动跳页。另用 16 秒 H.264 测试视频，电脑第 5 秒接到手机，手机第 12 秒传回电脑，重载手机再核对。双浏览器、电脑与模拟器均在上传和下载第二片时模拟断网，重试从 4,194,304 字节继续。用 `node scripts/verify-sync.cjs --continuity` 运行[接续用例](../scripts/verify-continuity.cjs)。
- 电脑 Chrome 新建「河岸四季」项目、速记和拍摄计划。独立 Medium_Phone 包收到后开始计时，暂停、重载、继续、跨页结算并打卡。在手机填写复盘，电脑重新打开月报，逐项核对原计划 ID、项目引用、成果、复盘和唯一一条用时。以各次运行实际秒数为准。
- 电脑断网后与手机分别修改同一计划，联网、刷新后再次核对两个版本，选定一个后检查另一端。对照[电脑版本选择](design/implementation/desktop-sync-conflict.png)与[模拟器同步状态](design/implementation/android-sync-status.png)。
- 批量试验另用合成数据。通过旧格式 JSON 增加 400 篇资料、24 个项目和 36 项计划。合计 426 条知识库记录、37 项计划、1 条已保存用时、1 篇复盘。以 20px 阅读字号检索千段长文末尾，检查标题、正文和横向溢出。浏览器导出后在新会话先试错误口令，再恢复 465 条，重复导入全部跳过。存储测试模拟第二次写入失败并检查回退和重试。
- 手机在 Android 系统文件选择器中另存加密备份，复制到电脑的独立 Chrome 会话后[预览并恢复](design/implementation/desktop-sync-restore.png)。本次 383,174 字节，重载核对 465 条记录、9 秒用时及其项目关联。系统通知授权提示未关闭时，目标文件已创建但仍为零字节。应先处理提示并等待应用报告导出完成，再移动文件。实体设备及中断时的恢复仍待验证。
- 可复测的脚本为 [浏览器双会话与内存服务](../scripts/verify-sync.cjs)、[四种宽度](../scripts/verify-ui.cjs)和[核心存储](../scripts/verify-todo.mjs)。模拟器另用相同业务步骤。双浏览器另测单条删除传播、停用同步后仅本机写入和重新明确启用。同步实测使用本机 SQLite 内存库及临时账号。没有使用个人资料或向外网开通服务。

### 仍需做什么

以下优先顺序为本轮建议。历史原型不自动转为必做功能，后续以用户确认的方向为准。

| 顺序 | 领域 | 与早期方案相比仍缺的内容 |
| --- | --- | --- |
| 先保证资料可用 | 双端和备份 | 同一正文逐段处理冲突、同一成员被移动或移除时人工合并引用、接收设备在确认落盘前永久丢失的找回、服务端原件与上传分片回收、配额及未关联副本管理。继续验证其他视频格式、分片写入途中断电、存储上限、正式发行包升级和大文件迁移 |
| 先保证资料可用 | 设备与发布 | 实体 Android 与 Windows 原生窗口、跨网络 HTTPS 服务、系统大字体、后台被杀、跨午夜、通知准点率、原生文件跨设备读回及断电恢复仍需实测。iOS、macOS 与生产部署没有通过本轮验收。本机手动访问锁、自动清理和在线升级不应宣传为完整系统能力 |
| 接着完善日常操作 | 计划与今天 | 独立长短期目标、数量单位和累计进度、未完成部分续办、普通计划系统定时提醒。已有下一步和明日文字，完整的日终逐项安排仍缺 |
| 接着完善日常操作 | 项目与成果 | 成果版本快照、跨项目成果集合、项目日历和看板、带原件清单的交接导出。现有文件夹和子项目的层级有限 |
| 接着完善日常操作 | 知识库与学习 | 更多应用的分享兼容性和大文件分享、录音、外部文件引用与重新定位、网页离线副本、EPUB 阅读与书架、跨文件夹集合。现有笔记正文检索不含文件内容索引、OCR、音视频字幕或转写 |
| 接着完善日常操作 | 复盘与成长 | 从学习片段与成果追溯原文、按项目和主题回顾、从复盘明确安排改进计划、长期习惯及阅读趋势。现有月报和年度复盘不覆盖全部提案 |
| 后续探索 | 创作与 AI | 灵感瀑布流、思维导图、自由画布，用户限定资料范围且带来源的可选 AI 检索、学习和交接。现有本地交接由人手选内容 |
| 延期或未定 | 品牌、商业和基础设施 | Logo、长期品牌色、容量和价格、云服务商、NAS、正式版本与上架排期尚未定。被否决的配色、旧首页和旧筛选面板不作为欠项 |

## 五区界面与跨页使用

五个分区沿用知己原有的浅深绿和柔和圆角。[公共样式](../src/styles/base.css)统一一级页标题和工具区，电脑标题 32px，手机 28px。手机标题距左 16px，顶部操作按 44px 热区排布。电脑保留各页适合内容的宽度，空白写作页不强行铺满。小屏日历必要时将「月、周、年」移到第二行，切换窗口大小保留选中日期。

| 场景 | 电脑浏览器 | Android 模拟器 |
| --- | --- | --- |
| 空白日 | [计划](design/implementation/desktop-unified-plan.png) | [计划](design/implementation/android-unified-plan.png) |
| 浏览资料 | [知识库](design/implementation/desktop-unified-library.png) | [知识库](design/implementation/android-unified-library.png) |
| 没有计划用时 | [时间统计](design/implementation/desktop-unified-time.png) | [时间统计](design/implementation/android-unified-time.png) |
| 项目完成一项计划 | [时间线](design/implementation/desktop-unified-project.png) | [时间线](design/implementation/android-unified-project.png) |
| 从月报回看 | [复盘详情](design/implementation/desktop-unified-review.png) | [复盘详情](design/implementation/android-unified-review.png) |

- **空白状态**　没有记录时收起打卡排行、零值指标和图表。时间统计保留时段选择与「含其他专注」。普通资料、收集箱和全局搜索跳过无内容的笔记。旧记录留在「知识库 → 更多 → 空白笔记」，可正常编辑。附件、摘录、来源链接及项目均算内容。
- **查找和返回**　全局搜索支持方向键、回车、Esc、关闭和清空搜索。复盘详情按来源返回。自动生成标题和唯一一段「今天的记录」完全相同时只显示一次，原文与导出保留。按日回看区分计划、行动项和已保存的专注，收起空栏目。
- **验证路径**　今天保存想法 → 知识库创建项目并关联速记 → 写下一步并加入今天 → 打开计划开始、暂停、继续并收起计时 → 从项目页结束计时，填写成果并完成 → 复盘选中计划足迹后保存 → 从我的月度回顾打开复盘并返回。两端均用隔离样例，计时为各次实际测试秒数。Android 另测软键盘、跨页草稿和深色模式。
- **复测方法**　在本地运行 `npm run dev`，用可加载 Playwright 和 Chrome 的环境执行 [node scripts/verify-ui.cjs](../scripts/verify-ui.cjs)。新建独立浏览器上下文，检查 1320、769、390 和 320 像素。Playwright 为可选测试工具。模拟器流程另行测试，避免将样例写入日用应用。

## 我的与成长数据实装

[我的](../src/views/MobileMineView.vue)沿用知己绿系。电脑左侧看个人资料与本月摘要，右侧管理资料、账号和偏好。手机单列，顶部齿轮进入设置。点昵称直接编辑本机资料。头像暂用昵称首字。资料空间显示当前选择，账号状态取自本机登录记录，不表示已同步。无记录时隐藏零计数和空图表，保留成长数据入口。

| 场景 | 电脑浏览器 | Android 模拟器 |
| --- | --- | --- |
| 首次使用 | [空白个人页](design/implementation/desktop-mine-empty.png) | [空白个人页](design/implementation/android-mine-empty.png) |
| 日常使用 | [双栏个人页](design/implementation/desktop-mine-main.png) | [单列个人页](design/implementation/android-mine-main.png) |
| 时间与进展 | [月度回顾](design/implementation/desktop-mine-monthly.png) | [月度回顾](design/implementation/android-mine-monthly.png) |
| 复盘足迹 | [全年热力图](design/implementation/desktop-mine-year.png) | [月份与日期](design/implementation/android-mine-year.png) |
| 偏好 | [侧栏分类](design/implementation/desktop-mine-settings.png) | [顶部分类](design/implementation/android-mine-settings.png) |

截图使用隔离环境的样例，均非用户资料。继续核对[月度统计](../src/utils/growth.ts)时注意以下约定。

- **计时**　按本地日期拆分已保存的有效用时，排除暂停和待处理冲突。按计划 ID 汇总，已删除计划的历史用时保留。跨月计时在有有效时长的月份各记一段，成果归结束前最后一毫秒所在月。自由计时单列。更多统计中的日、周、月专注含自由计时，均截至今天。
- **坚持与完成**　按各计划有效完成日期计次。习惯按打卡天数展示。时间投入和打卡互相独立。
- **资料与项目**　普通资料和速记按归档日期统计，跳过空白草稿。当前空间的项目按新建、关联计划、计划完成或投入、记录、成果、下一步汇总，每月每个项目只列一次。引用关系按当前成员计算，移除关联后历史月报可能变化。访问和改名不算进展。
- **复盘**　月报按归档日期展示文章。年度页的日期、主题和标签只取所选年份，点日期可阅读或补写，主题与标签可直接查该年历史。电脑端有全年的热力图，手机以月份和可点按的日期替代密集小格。

[设置中心](../src/views/SettingsView.vue)分为外观与阅读、个人资料、系统与访问锁、备份与恢复、数据管理。本节初版只合并知识库资料。现已扩展为多类记录先预览再合并，范围见[双端互通与待办清单](#双端互通与待办清单)。

## 每日复盘与足迹引用

[复盘页](../src/views/ReviewLibrary.vue)默认打开当天。只写一句即可保存，不需要标题、标签或评分。「问题」「明天」按需展开，允许单独填写。明天想做的事暂时作为文章内容，保存时不会自动向计划页添加任务。开始写之前点「写长文」，可使用原有的模板、周期、行动项和完整编辑器。

| 场景 | 电脑 | Android 模拟器 |
| --- | --- | --- |
| 没有足迹 | [单栏书写](design/implementation/desktop-reflection-empty.png) | [空白日](design/implementation/android-reflection-empty.png) |
| 查看当天的记录 | [左右对照](design/implementation/desktop-reflection-day.png) | [先写再看](design/implementation/android-reflection-day.png) |
| 补充问题、明天和选中的足迹 | [引用两条](design/implementation/desktop-reflection-write.png) | [手机草稿](design/implementation/android-reflection-write.png) |
| 回看和搜索 | [历史复盘](design/implementation/desktop-reflection-history.png) | [历史复盘](design/implementation/android-reflection-history.png) |

**足迹怎样整理。** [归集逻辑](../src/utils/reviewDay.ts)只在有内容的分组显示信息，每组默认显示前三条，可以展开。点击名称打开当前原件。右侧加号选入一条，再点一次取消。书写区可展开核对和移除引用。选中时复制可读文字，保存为复盘章节。以后修改计划或笔记，不会去改已写好的复盘。

- 计划按 ID 合并当日打卡、完成状态、已保存的有效用时和计时成果。跨午夜按实际运行分段归日。自由计时、未结束计时和待处理冲突不进入计划用时。
- 项目按本层的记录、成果、关联计划和下一步归集。只查看项目不产生进展。旧项目中没有时间戳的下一步不推测记录日期。
- 阅读与记录包括当天归档的笔记和速记、当天打开过的资料与新阅读标记。打开记录只表明访问过，不推断读完、观看时长或计划用时。空白草稿不计入。已经出现在项目进展里的资料，除非新增了阅读标记，否则不重复展示。

**草稿与历史。** 此页的短复盘按资料空间在本机保留一份草稿，包含输入和选中的足迹，刷新后可恢复。跨过午夜仍按动笔日保存。放弃前需确认，保存失败保留输入。与首页的一句话输入和长文草稿各自独立。历史复盘按需加载，保留全文搜索、周期、主题、日期、常用筛选与电脑端的列表、卡片和时间轴。只有一页时隐藏分页，没有行动项时隐藏进度。

## 今天首页精简实装

「今天」优先显示可以继续的事情。沿用原主题、圆角和阴影，日期条直达计划页。默认空白日将速记和「添加计划、自由计时、写复盘」集中在一起。没有最近资料或下一步时隐藏「继续上次」，电脑也会收起空栏。没有今日活动时，点「写复盘」才展开输入区。

| 场景 | 电脑 | Medium_Phone 模拟器 |
| --- | --- | --- |
| 空白日 | [单栏](design/implementation/desktop-today-quiet.png) | [速记与三个入口](design/implementation/android-today-quiet.png) |
| 七项计划与最近资料 | [双栏](design/implementation/desktop-today-agenda.png) | [按需展开](design/implementation/android-today-agenda.png) |
| 暂停后继续或结束 | [电脑计时](design/implementation/desktop-today-timer.png) | [手机计时](design/implementation/android-today-timer.png) |
| 继续阅读与播放 | [电脑深色主题](design/implementation/desktop-today-resume.png) | [手机阅读位置](design/implementation/android-today-resume.png) |

- **今日计划**按提醒时间排列。四项以内全部显示，超过四项先显示至多四项未完成事项，展开后可查看全部和撤销完成。进度按整天计算。计时期间日期条让位给当前计时，能直接暂停、继续和结束。即使隐藏了计划模块也可操作计时。
- **继续上次**默认显示至多两条。有计时下一步和最近资料时各显示一条。可展开到最近三条下一步及三份资料。已显示在计划列表的下一步不重复展示。项目优先显示下一步。资料按当前空间的本地进度显示 PDF 页码或音视频时间，空白草稿不占位。
- **今日复盘**只展示实际发生的完成、用时、资料和复盘。可直接写一句，也可打开完整编辑器。收起和调整首页布局时保留本次输入，刷新前需要保存。手机与电脑沿用各自的布局设置。只保留「继续上次」且没有任何可接续内容时，提供知识库入口。

**实测范围。** Chrome 的 320、390、769、1320 像素宽度与 Medium_Phone 模拟器验证了空白日、速记、复盘收起和保存、长清单展开、周日期跳转、计时结束和恢复布局。计划倒计时保存后，下一步可加入今天。自由正计时独立保存，不计入复盘中的计划用时。截图使用隔离样例。另在电脑与模拟器分别导入两页 PDF 与 MP4 文件，回到首页后重新打开，确认第 2 页和第 2 秒均可接续。从首页打开资料，返回后仍是首页。

本轮采用的四项和两条是可试用的默认值。旧首页实装图与设计稿仅作对照。下次可根据长清单、连续计时和大字号阅读的实际体验再调整。

## 项目资料夹与本地交接

从「知识库 → 项目 → ＋ → 新建项目」进入。保留原绿系与圆角。新项目先显示「记一笔」、添加资料和写下一步。没有记录时收起统计、时间线和空的子项目区。右上角的「…」可关联计划、写下一步、创建资料夹或子项目、修改项目名称。有本层记录时可整理交接。旧界面中的「记进展」已改为「记一笔」。

| 使用场景 | 电脑 | Android |
| --- | --- | --- |
| 新建后开始记录 | [空项目](design/implementation/desktop-project-start.png) | [空项目](design/implementation/android-project-start.png) |
| 回看过程、安排下一步 | [双栏](design/implementation/desktop-project-resume.png) | [紧凑时间线](design/implementation/android-project-resume.png) |
| 找回文件和链接 | [项目资料列表](design/implementation/desktop-project-folders.png) | [资料夹内部](design/implementation/android-project-files.png) |
| 核对手选的内容 | [交接预览](design/implementation/desktop-project-brief.png) | [交接预览](design/implementation/android-project-brief.png) |

**用普通资料夹整理，或用子项目跟踪。** 例如在「老街光影记录」里把链接、决定和两份拍摄文件移入「光线与机位」，把需要单独推进的「夜景试拍」建为子项目。电脑并排看过程和下一步。手机上子项目横向排列，最近进展已经在时间线首条时省略重复摘要。电脑与手机都可切换是否汇总子项目。只有主动点「加入今天」或「安排明天」才会创建计划。

**资料夹。** 进入「资料」可以新建资料夹，点记录旁的「… → 移动资料」可移入已有资料夹或创建后移入。进入资料夹可关联知识库原件、存链接或导入文件。资料列表搜索会查到夹内内容，点来源可以回到原处。资料夹右侧「…」可改名或删除。删除前有确认，确认后内容回到项目的资料列表。原件、加入时间、记录类型和成果标记都保留。

**边界。** 普通资料夹只分一层，每个项目内一份原件同时放在一个位置。不同项目引用同一份资料时位置独立。沿用项目数据中的可选字段 `folders` 与 `records[id].folderId`。旧项目无需转换。资料夹只在知己内生效，不会移动本机磁盘文件。子项目仍为两层结构。

**本地交接。** 「… → 整理交接」默认不勾选。只列本层，父项目查看子项目动态不改变这个范围。可分别勾选下一步、计划、用时、资料与过程记录。选为成果的原件只列一次。未分夹笔记可带正文和网址，资料夹内只列标题和出处。附件内容、阅读批注和待处理冲突记录不参与。点预览后核对，返回可调整。点「复制文本」才写入剪贴板，失败时可以手动复制。关闭后清空选择。跨项目汇总、AI 处理和自动发送均未接入。

**验证。** 在独立的 Chrome 会话（320、769、1320 px）和 Medium_Phone 测试包中用合成记录实测新建、记录、成果、批量导入两份文件、存链接、搜索、改名、子项目范围、安排明天、交接预览、重载、移回和删除资料夹。另在 390 px 浏览器中测试先建空夹再关联已有资料、收起后继续速记，并模拟剪贴板写入和拒绝。核心测试覆盖保存失败回滚、移出后撤销、原件与用时去重、未勾选的正文及子项目不进入交接。未实测 Windows 原生窗口、实体手机、系统剪贴板或跨设备同步。

## 计划空白日与资料阅读实装

用户希望计划没有安排时保持清爽，同时继续开发电脑与手机的资料详情。以下以当前分支实现为准，旧截图仅用于版本对照。

| 场景 | 电脑 | 手机 |
| --- | --- | --- |
| 没有计划的日期 | [右侧只留日期和新建](design/implementation/desktop-plan-quiet.png) | [空白日](design/implementation/android-plan-quiet.png) · [点日期查看足迹](design/implementation/android-plan-menu.png) |
| 阅读和记录 | [左侧原文、右侧笔记](design/implementation/desktop-reading.png) | [阅读](design/implementation/android-reading.png) · [展开阅读笔记](design/implementation/android-reading-notes.png) |

- **计划。** 日历下只列所选日的安排。没有事项时保留日期、简短的「暂无安排」和新建，隐藏完成数与进度条。顶部「全部事项」负责管理。点日期旁的箭头可写当天复盘、进入项目或打开当天已有的资料和复盘。空分组和历史空笔记不显示，旧数据不删除。
- **新建笔记。** 先输入，再保存到知识库。返回后从新建入口接续尚未保存的内容。新建草稿按资料空间保留一份，独立于已有笔记的编辑草稿。取消或返回未填写的编辑页不会生成空记录。
- **阅读。** 电脑在原文右侧直接写笔记，手机用底部「记想法」唤起笔记面板。有内容后入口显示条数。手机的关联与附件、查找正文放在更多里。PDF 提供放大与适合宽度。PDF 和音视频在首次输入时锁定页码或时间点，点击笔记旁的定位按钮可以回看。普通文字和图片可记录随记。点击「记下」才保存阅读笔记，尚未提交的想法请在离开资料前保存。
- **验证。** 在隔离的 Chrome 会话及 Medium_Phone 安装包中验证空白日、新建和打卡、管理和日期菜单、空白新笔记取消、草稿重开、搜索、PDF 翻页与放大、视频定位和删除笔记。Chrome 另用当天仅有一份有效资料和一份空笔记的样例，核对足迹仍可找到有效资料。截图使用合成内容。未验证 Windows 原生窗口及实体手机。

## 知识库第三批实装

用户希望知识库像手机计划页一样简洁。打开先看内容，常用动作一步可见。下面按本轮实装交接，早期方案中关于常驻管理区、筛选栏和移动端视图开关的设计以本节为准。

| 使用场景 | 电脑 | 手机 |
| --- | --- | --- |
| 浏览资料 | [多列卡片](design/implementation/desktop-library.png)与[分栏预览](design/implementation/desktop-library-split.png) | [单列资料](design/implementation/android-library.png) |
| 添加与整理 | 右上角搜索、新增与更多。Ctrl / ⌘ + K 仍可全局查找 | [新增](design/implementation/android-library-add.png)和[更多](design/implementation/android-library-more.png) |
| 阅读与播放 | 原件在资料详情打开，可导出文件 | [PDF 页码和想法](design/implementation/android-library-pdf.png)、[视频回看](design/implementation/android-library-video.png) |

### 页面取舍

- **资料、项目、成果**是固定的三个入口。普通资料按归档时间倒序，置顶在前。项目页只列顶层，搜索包含子项目。成果保留原资料和来源项目两条路径。手机采用单列，电脑可在更多中切换卡片、列表和分栏。
- **删除首页的组织负担。** 撤下独立创建标签、分类管理、日期筛选、保存筛选和重复的悬浮笔。原标签、分类和旧筛选记录保留在对应空间，旧筛选不再提供调用入口。标题、正文、分类、标签、网址、附件名和标记都能参与搜索。编辑笔记时有需要再展开「更多信息」。收集箱、已置顶、多选移入回收站放进更多，有同步冲突才显示冲突入口。仅保留最近归档、最近修改、按标题三种排序，按资料空间记住选择。
- **收资料。** 点击「＋」可新建笔记、存链接、导入文件或新建项目。链接仅记录网址、标题与备注。文件可多选，先确认本机保存位置，内容相同可复用、另存或跳过。项目的「关联资料」可直接收集，资料同时能在知识库找到。移出项目保留原件。

### 文件边界与验收

- [文件服务](../src/services/localFiles.ts)在当前设备的 IndexedDB 中分空间保存文件和图片缩略图，笔记只引用附件。新导入文件默认不上传。已登录账户可从附件管理确认上传不超过 15 MB 的原件。当前 JSON 备份不含这些本机文件副本。清除应用数据、浏览器数据或换设备前需另外保留原件。使用同一 ID 和内容校验值补回缺失副本。旧版仅有摘要或预览的文件需重新导入。
- [阅读器](../src/components/MaterialReader.vue)支持图片、文本、PDF 和设备可解码的音视频。文本预览上限 1 MB。PDF 按需加载本地资源。Office、EPUB 和不兼容格式可保存和导出。首次输入想法锁定时间点或页码，回看时不覆盖原进度。位置按文件保存在本机，标记随笔记保存，播放或翻页不产生计划用时。文件正文索引、网页离线抓取和跨设备原件自动同步未实现。
- 在独立会话验证项目收集、成果返回、旧标签查找、重开文件、重复导入和标记定位。Chrome 另测图片、缺失副本、相同文件名但内容不符时拒绝补回，以及正确文件补回。Medium_Phone 实测 Android 系统另存为、重新选入和重复提示。未对真实账户执行上传，未验证实体手机、Windows 原生窗口或超大文件性能。截图使用合成资料，与实际工作区隔离。

## 项目文件夹第二批实装

本节保留早期实现和操作截图。新项目空白状态、添加入口、资料组织与交接以[项目资料夹与本地交接](#项目资料夹与本地交接)为准。

从「知识库 → ＋ → 新建项目」开始。仅需项目名。普通笔记和资料仍可独立使用。下表为同一组摄影测试数据在本地 Chrome 和 Medium_Phone 独立测试包上的操作截图。

| 想做的事 | 电脑 | Android |
| --- | --- | --- |
| 重新打开项目，看进展和下一步 | [双栏项目页](design/implementation/desktop-project-hub.png) | [项目首页](design/implementation/android-project-hub.png) |
| 打开子项目，查看记录和成果 | [深色模式](design/implementation/desktop-project-dark.png) | [子项目](design/implementation/android-project-child.png) |
| 找回一条决定的理由 | [时间线筛选](design/implementation/desktop-project-filter.png) | [搜索并按类型筛选](design/implementation/android-project-filter.png) |
| 在项目外找回原件 | [成果卡片](design/implementation/desktop-project-outcomes.png) | [成果卡片](design/implementation/android-project-outcomes.png) |

**已实现的操作**

1. **接着做。** 电脑左侧为时间线，右侧显示最近进展、下一步和项目目录。手机先看接续信息，再浏览时间线。单独打开项目或笔记会更新首页「继续上次」的顺序，不计入项目进展。
2. **只记录必要的事。** 「记进展」默认选进展，也可选想法、问题、决定或复盘，支持文字、链接与已有附件。计划关联、已保存用时及选为成果会出现在时间线。搜索支持正文、标签、文件名、来源项目及计时成果。切换到资料、计划或成果可查看对应原件。
3. **下一步由用户安排。** 写入时只存项目，点加入今天或安排明天才创建单日计划。再点入口会回到已建的计划。修改下一步保留之前建立的计划。项目内的「复盘」是一条过程笔记，暂未自动生成复盘页的独立文章。
4. **父子项目。** 本批限两层。知识库项目卡片默认列出顶层项目，子项目有单独入口，搜索可直接找到子项目。卡片上的资料与计划数统计本层。进入项目后可切换「含子项目」。汇总按原资料、附件、计划和用时 ID 去重，子项目来源可点击。历史项目无需转换。
5. **项目成果。** 在原件旁点书签即可选为或取消成果。知识库「成果」跨项目汇集同一份原件，卡片可进入来源项目。取消标记、解除关联均保留原件。移出后撤销还原记录类型和成果标记。同一分钟内连续记录并选为成果时，时间线默认合并相邻展示。按类型筛选仍可查原始事件。
6. **浏览偏好。** 电脑支持卡片、列表、分栏。手机采用单列。参照[本轮页面取舍](#页面取舍)。
7. **收尾与重开。** 项目有归档记录时才显示「进行中 / 已归档」切换。归档时可写结项回顾，保存本层当时的资料、成果和关联计划数量及已保存用时，不计子项目或未结算计时。计划独立执行，进行中的子项目仍可从知识库直接打开。重开后历次回顾默认收起，可单独选入交接。归档不冻结原件。
8. **中断后继续。** 项目表单按资料空间、项目和编辑对象保留本机草稿。另一端在本机保存前已同步相同字段的新内容时，先让人选择采用新版或保留输入。原件缺失或项目状态改变时，可复制文字、另存收集箱或恢复后继续。

**工程与验证**　[项目页](../src/views/ProjectFolder.vue)、[时间线](../src/components/ProjectTimeline.vue)及[汇总逻辑](../src/utils/project.ts)复用现有的笔记、计划和用时。旧记录如果没有关联时间，会显示原件创建时间。用 `npm run test:core` 检查旧结构、父子共用资料与计时、解除关联再撤销、存储失败重试和去重。用模拟数据检查电脑和安卓的返回路径、筛选、展示偏好及重载。旧稿仅作讨论记录，项目详情的最新界面以本节为准。

**后续范围**　EPUB 内置阅读、更多层级、成果版本快照、看板、AI 交接和跨设备离线并发合并仍需独立开发或验收。当前成果使用实时引用，编辑原件后会显示最新内容。

## 双端首批实装

以下截图来自本地应用的测试数据。电脑为 Chrome，手机为 Medium_Phone 中独立安装的同一套 WebView 页面。两端记录分开生成，编号和时长可以不同。

| 操作 | 电脑 | Android |
| --- | --- | --- |
| 打开今天、安排一天 | [浅色](design/implementation/desktop-home.png) · [深色](design/implementation/desktop-dark-home.png) | [首页与底栏](design/implementation/android-home.png) |
| 从日期进入计划 | [日历与清单](design/implementation/desktop-plan.png) | [六周月历](design/implementation/android-plan.png) · [年份快选](design/implementation/android-year.png) |
| 跨页结束计时，记下成果和下一步 | [双栏结算](design/implementation/desktop-finish.png) | [手机结算](design/implementation/android-finish.png) |
| 在知识库追踪一件事 | [项目资料与投入](design/implementation/desktop-folder.png) | [项目文件夹](design/implementation/android-folder.png) |

- **今天**　[首页](../src/views/DashboardHome.vue)按可用宽度排版。电脑主栏先看计划，右边接续资料。手机先速记再看计划。可调序、显隐、恢复默认，电脑可换栏。周日期直达那天的计划。「继续上次」按实际打开和进展排序，跳过空白草稿并保留原件。纯附件可用文件名标识。首项优先使用资料图片，缺图时显示内置山水插画。没有计划时直接邀请添加，隐藏分数。
- **计划**　普通待办只填标题即可保存。可临时计时，暂停后切页仍能结束。成果与下一步跟随用时记录。可从首页把下一步安排到今天或明天。复盘插入已保存的计划用时和成果。见[计时实现](TODO_REDESIGN_HANDOFF.md)第五节。
- **知识库**　[速记](../src/components/QuickCapture.vue)支持文字、链接和已有附件。可从笔记创建计划并返回原文。在[项目文件夹](../src/views/ProjectFolder.vue)记录进展、改名、关联资料和计划、查看已投入时间。移出仅解除关联，可撤销，原笔记仍在知识库。
- **复盘与我的**　复盘页展示今日摘要和精选内容，可以只写一句或进入完整编辑器。「我的」集中放成长数据、资料管理和设置，电脑分栏展示。

**验收范围**　核心算法和存储测试覆盖计时暂停、结算失败重试与项目关联。浏览器和 Android 模拟器使用隔离数据复查首页偏好、日历、计划、计时、项目、复盘、下一步与重载。正式包保留数据覆盖安装。Windows 原生窗口、实体手机、跨设备同步和旧库全量迁移未做本轮实测。项目后续进度见[项目文件夹第二批实装](#项目文件夹第二批实装)。媒体进度见[知识库第三批实装](#知识库第三批实装)。数量目标和 AI 交接仍在后续范围。

### 旧稿索引

| 对照 | 电脑端 | 手机端 |
| --- | --- | --- |
| 上轮统一规范 | [浅色首页](design/ui-system/desktop-home.png) · [深色首页](design/ui-system/dark-home.png) · [暂停](design/ui-system/desktop-paused.png) | [首页](design/ui-system/mobile-home.png) · [新建待办](design/ui-system/mobile-form.png) · [暂停](design/ui-system/mobile-paused.png) |
| 首页默认布局与个性化 | [日常](design/home-arrange/desktop-home.png) · [调整首页](design/home-arrange/desktop-editor.png) | [日常](design/home-arrange/mobile-home.png) · [调整首页](design/home-arrange/mobile-editor.png) |
| 上一轮，E 布局与项目接续 | [日常](design/home-flow/desktop-daily.png) · [暂停](design/home-flow/desktop-paused.png) | [日常](design/home-flow/mobile-daily.png) · [暂停](design/home-flow/mobile-paused.png) |
| 初版 E 原主题浅色示意 | [电脑预览](design/home-e/desktop.png) | [手机预览](design/home-e/mobile.png) |
| E 的排版依据，忽略酒红配色 | [电脑原稿](design/home-r2/E-desktop.png) | [手机原稿](design/home-r2/E-mobile.png) |

### 不看图片也能复现的布局

- **电脑**。左侧是主导航、常用收藏和设置。顶部保留后退、侧栏开关、搜索和新建。内容分两栏。主栏依次是「今天」与日期、一周日期条、今日计划、速记、今日复盘与足迹。计划行从左到右为完成圈、时间、标题、开始计时。右栏「继续上次」先放书籍、进度与继续阅读，再放视频播放位置和最近笔记。
- **手机**采用单列，标题区含「今天」、日期、搜索和新增。一周日期条下方依次放速记、今日计划、继续上次、今日复盘。时间排在任务标题前。底部五个导航位置保持可达。顺序见顶部当前方案。
- **状态**。上面两项记录初版 E 的顺序。当前建议只在「继续上次」内部按进展更新项目和书籍顺序，支持手动指定优先项。没有活动计时就隐藏计时器。计时中暂收日期条，保留「查看本周计划」入口。当前资料与计时放在一起，双端可见「暂停／继续」「结束」。完整六周月历留在计划页。

### 颜色依据

下表是现有[主题变量](../src/styles/tokens.css)和[手机端覆盖规则](../src/styles/mobile-swiftui.css)的快照。本轮在原色板内调整按钮和文字的搭配，见[颜色与可读性](design/ui-system/README.md#颜色与可读性)。用户的书封、照片、素材和事项自选色保持原样。

| 用途 | 变量 | 浅色 | 深色 |
| --- | --- | --- | --- |
| 主操作与选中日期 | `--zh-accent` | `#52A366` | `#5BBF74` |
| 强调文字 | `--zh-accent-deep` | `#327543` | `#8EE0A2` |
| 选中底色 | `--zh-accent-soft` | `#EAF6ED` | `rgba(91, 191, 116, 0.16)` |
| 正文 | `--zh-ink` | `#1D2520` | `#EDF4EF` |
| 电脑背景 / 面板 | `--zh-bg` / `--zh-panel` | `#F8FAF8` / `#FFFFFF` | `#0F1411` / `#161D19` |
| 手机背景 / 面板（≤ 768px） | `--zh-bg` / `--zh-panel` | `#F1F5F2` / `#FFFFFF` | `#080D0A` / `#151F19` |

## 下次从这里继续

本文是产品方向和变更记录的统一入口，可直接在 GitHub 编辑 Markdown。当前方案在 `feat/todo-time-tracking`。向只读取文本的工具提供[原始 Markdown](https://raw.githubusercontent.com/Hcici2/Zhiji-Gemini-UI-V2/refs/heads/feat/todo-time-tracking/docs/ZHIJI_PRODUCT_BRIEF.md)。选择仓库时确认分支，避免读到较早的 main。

1. 先核对本文顶部的现行方案、最后一条变更及用户最新反馈，再看[待办与计时交接记录](TODO_REDESIGN_HANDOFF.md)第四、五节。工程状态以当前分支和实际代码为准。
2. 先看[双端互通与待办清单](#双端互通与待办清单)，再看[五区界面](#五区界面与跨页使用)、[我的](#我的与成长数据实装)、[每日复盘](#每日复盘与足迹引用)、[今天](#今天首页精简实装)、[项目](#项目资料夹与本地交接)、[计划与阅读](#计划空白日与资料阅读实装)和[知识库](#知识库第三批实装)。建议优先核对跨设备附件、重叠计时、旧库升级与真机。历史稿不代表全部上线。
3. 决策有变化时，在同一次修改里更新顶部现行方案和末尾的变更记录。同步相关原图及相对路径，注明哪些内容是提案。其他工具入口只链接本文，避免维护多份互相矛盾的方案。

**可复制的续接语**

> 请在 Hcici2/Zhiji-Gemini-UI-V2 的 feat/todo-time-tracking 分支读取 docs/ZHIJI_PRODUCT_BRIEF.md 顶部、项目资料夹与本地交接、计划空白日与资料阅读实装、知识库第三批实装、项目文件夹第二批实装、双端首批实装和末尾变更记录。当前在正式开发，视觉沿用知己，整体布局按已讨论的方案重做。对照分支源码和测试区分已实现、提案和延期功能。涉及计时再读 docs/TODO_REDESIGN_HANDOFF.md 第四、五节。

## 双端统一界面规范

[知己 UI 设计规范 V1.1](design/ui-system/README.md) 是电脑与手机共同使用的规范正文。[设计参数](design/ui-system/tokens.json)提供对应数值。[按任务验收](design/ui-system/README.md#按任务验收)记录可复测的通过条件。更新设计决定时同步更新本页和该规范，避免为不同工具复制需求。

本轮[五组公共组件](design/ui-system/components/README.md)归档 61 张截图、三段复测步骤和待验证项。计划的用时、媒体位置和笔记标记分别记录。移出项目后，用户仍能在知识库搜索到原件。保存失败时保留输入以便重试。以上为交互提案。

上一轮整合三份通用规范和《UI灵感提示词》，优先保证任务完成、信息可读、操作可达与失败恢复。下面 41 张图保留 V1 评审现场，手机热区、辅助字号和占位色等以 V1.1 为准。

### 双端评审图与复查

每行是同一场景，电脑稿宽 1320，手机稿宽 390。不同场景按演示操作先后记录，示例日期固定为 2026 年 12 月 29 日。除两列外另查[320 窄屏表单](design/ui-system/narrow-form.png)、[736 单列首页](design/ui-system/compact-home.png)与[1024 深色电脑首页](design/ui-system/dark-home.png)。

| 场景 | 电脑 | 手机 |
| --- | --- | --- |
| 首页与导航 | [电脑](design/ui-system/desktop-home.png) | [手机](design/ui-system/mobile-home.png) |
| 浅色角色 | [电脑](design/ui-system/desktop-color.png) | [手机](design/ui-system/mobile-color.png) |
| 深色角色 | [电脑](design/ui-system/desktop-night.png) | [手机](design/ui-system/mobile-night.png) |
| 字号与字重 | [电脑](design/ui-system/desktop-type.png) | [手机](design/ui-system/mobile-type.png) |
| 间距、圆角、图标与尺寸表 | [电脑](design/ui-system/desktop-sizes.png) | [手机](design/ui-system/mobile-sizes.png) |
| 月历与当日计划 | [电脑](design/ui-system/desktop-plan.png) | [手机](design/ui-system/mobile-plan.png) |
| 年份快选 | [电脑](design/ui-system/desktop-years.png) | [手机](design/ui-system/mobile-years.png) |
| 新建与自定义周期 | [电脑](design/ui-system/desktop-form.png) | [手机](design/ui-system/mobile-form.png) |
| 在表单中选日期 | [电脑](design/ui-system/desktop-formdate.png) | [手机](design/ui-system/mobile-formdate.png) |
| 倒计时设置与资料播放 | [电脑](design/ui-system/desktop-media.png) | [手机](design/ui-system/mobile-media.png) |
| 暂停后切到知识库 | [电脑](design/ui-system/desktop-paused.png) | [手机](design/ui-system/mobile-paused.png) |
| 倒计时到点与加时 | [电脑](design/ui-system/desktop-elapsed.png) | [手机](design/ui-system/mobile-elapsed.png) |
| 结束与保存 | [电脑](design/ui-system/desktop-settle.png) | [手机](design/ui-system/mobile-settle.png) |
| 载入中 | [电脑](design/ui-system/desktop-loading.png) | [手机](design/ui-system/mobile-loading.png) |
| 收集箱空白 | [电脑](design/ui-system/desktop-empty.png) | [手机](design/ui-system/mobile-empty.png) |
| 异常与重试 | [电脑](design/ui-system/desktop-error.png) | [手机](design/ui-system/mobile-error.png) |
| 更多操作与保存反馈 | [电脑](design/ui-system/desktop-menu.png) | [手机](design/ui-system/mobile-menu.png) |
| 移入回收站前确认 | [电脑](design/ui-system/desktop-confirm.png) | [手机](design/ui-system/mobile-confirm.png) |
| 我的与成长入口 | [电脑](design/ui-system/desktop-nav4.png) | [手机](design/ui-system/mobile-nav4.png) |

**复查记录**　Chrome 评审稿覆盖 320、360、390、736、768、769、959、960、1024、1200、1320 共 11 种内容宽度，检查水平溢出、主题切换、五个入口、年月快选、自定义周期、错误重试、移除撤销、计时和播放进度。桌面另测搜索快捷键、侧栏收起与设备预览切换。样例初始 10 分，倒计时有效 5 分 7 秒，另一次正计时 1 分，三段合计 16 分 7 秒。暂停间隔与播放器快进均不计入。

**正式开发后的验收**　按同一套例子在桌面应用和 Android 模拟器复测。补验系统放大字体、读屏、软键盘与安全区、滚动时操作条可达、后台恢复、跨午夜、真实附件和升级前后数据一致性。以上浏览器结果仅用于设计评审。

## 我的与三种使用情境

**已确认**　用户选择「我的」作为手机底栏第五项。保留成长数据、成果和历史回看的能力。下表保留早期提案，数量为零时现采用隐藏，最新布局以[我的与成长数据实装](#我的与成长数据实装)为准。三种情境用来评审界面，正式使用无需让用户选择自己属于哪一类。

### 我的页面

| 位置 | 建议内容 | 点击后的去向 |
| --- | --- | --- |
| 个人资料 | 昵称、本机空间或账号状态，提供编辑入口 | 本机用户可修改昵称。账号与同步独立管理，本地使用无需先登录 |
| 数量概览 | 资料、复盘、今日计划 | 进入知识库、历史复盘和选中日清单。无安排显示「未安排」，有计划时显示已完成项数和计划总数 |
| 成长数据 | 本月已保存的计划用时与记录段数 | 打开成长详情查看各项投入、成果和历史复盘。未结束的计时保留在计时栏 |
| 我的资料 | 网站与工具、附件管理、回收站 | 查收藏、找回原件、恢复误删内容。缺失的附件仍有来源记录 |
| 数据与偏好 | 备份与恢复、设置中心。升级后按需增加核对入口 | 核对备份范围、查看偏好和本次升级需要处理的内容 |

手机采用单列。电脑沿用 E 的可折叠侧栏和双栏内容，左侧是个人概览与成长，右侧管理资料与偏好。成长和设置各保留桌面快捷入口，引用同一页面。示例中的风景图是固定配图，未读取私人相册或确定品牌图形。

**工程对照**　[手机底栏](../src/components/MobileBottomNav.vue)对应当前五个分区。[个人页](../src/views/MobileMineView.vue)提供成长数据、网站与工具、附件、回收站、账号与同步、设置。备份复用[设置中心](../src/views/SettingsView.vue)的既有能力。

### 三种情境的验收路径

1. **首次使用**　空白首页直接写速记或待办。速记只填正文，回车或点击保存，首页最近记录和知识库收集箱都能找到。待办只填标题，保存后出现在今日清单，可以立即勾选。无资料不凭空生成阅读进度，暂无计划不计算达成率。已有资料的用户可从首屏查看恢复方式。首分钟内完成第一次保存是待验证的体验目标，尚未计量真实用户耗时。
2. **日常使用**　不强制建立项目、目标或复盘。用户可直接完成「下班取快递」、记一条购物清单、查收藏，或从「我的」进入成长数据。无需切换简单模式。个人页避免把相同内容放到多个看板，首页仍以当前行动为先。
3. **升级后**　先恢复原来的页面数据和计时状态。只有需要处理的内容才在首页提示，允许关闭，从「我的 → 升级核对」再次进入。示例涵盖 243 份资料、16 个项目、3 项计划、24 篇复盘、25 段已保存计时、3 份附件索引和 1 条回收站记录。项目和资料均为模拟场景，不能据此判断旧版本已支持项目迁移。

### 升级时应保护什么

| 情况 | 评审中验证的行为 | 实施前还需核实 |
| --- | --- | --- |
| 原计划正暂停 | 接回 12 分 40 秒的计时。直接结束可存为 12 分 40 秒。另一次演练继续 20 秒、暂停 5 分钟再结束，结算为 13 分钟。本月从 6 小时 10 分钟增加到 6 小时 23 分钟 | 保存时核对计划与计时标识，防重复写入。另测运行中、倒计时到期、跨午夜、异常退出和通知唤起 |
| 附件原件不可用 | 文件索引仍可见。可先看关联笔记，取消定位不改原状态。确认示例照片后回到原索引 | 核对设备权限、原件可读性、来源和关联。文件名相同不足以证明是原件 |
| 旧内容较多 | 在资料和项目中找回「老街蓝门 · 第一次勘景」，按标题搜索进入笔记。查看历史复盘和用时 | 核对不同空间的权限边界、稳定标识、正文、附件引用和历史记录，抽检总数相同但内容有差异的情况 |
| 数据数量变化 | 回收站恢复「路线草稿」到收集箱，资料由 243 变为 244，回收站由 1 变为 0 | 固定升级前的清单，区分升级造成的差异和用户此后主动修改的数据。确认恢复到原目录或收集箱的规则 |
| 备份恢复 | 只读预览一个示例备份的内容和范围 | 先对隔离副本演练升级、失败恢复和回退。检查原备份覆盖哪些内容，校验后再切换。未验证前不覆盖用户原件 |

**验证边界**　独立原型在 Chrome 的 320、360、390、706、736、960、1024、1320 px 宽度下走查。测试使用临时示例、模拟时钟和示例文件，没有读取用户数据库、登录账号、上传资料、导入备份、迁移文件、执行真实系统升级或安装 Android、Tauri 包。切换示例保留各自本次操作，离开时暂停示例计时。恢复和定位不能据此视为已开发功能。

### 我的双端对照

| 场景 | 电脑端 | 手机端 |
| --- | --- | --- |
| 我的首页与成长入口 | [电脑](design/mine/desktop-mine.png) | [手机](design/mine/mobile-mine.png) |
| 查看已保存用时与复盘 | [电脑](design/mine/desktop-growth.png) | [手机](design/mine/mobile-growth.png) |
| 本机空间与同步入口 | [电脑](design/mine/desktop-account.png) | [手机](design/mine/mobile-account.png) |
| 首次打开，资料全空 | [电脑](design/mine/desktop-welcome.png) | [手机](design/mine/mobile-welcome.png) |
| 无标题速记 | [电脑](design/mine/desktop-firstnote.png) | [手机](design/mine/mobile-firstnote.png) |
| 第一次保存后的首页 | [电脑](design/mine/desktop-after.png) | [手机](design/mine/mobile-after.png) |
| 第一项待办 | [电脑](design/mine/desktop-firsttask.png) | [手机](design/mine/mobile-firsttask.png) |
| 只使用待办的首页 | [电脑](design/mine/desktop-taskonly.png) | [手机](design/mine/mobile-taskonly.png) |
| 暂无计划时的个人页 | [电脑](design/mine/desktop-emptymine.png) | [手机](design/mine/mobile-emptymine.png) |
| 查看示例备份范围 | [电脑](design/mine/desktop-recover.png) | [手机](design/mine/mobile-recover.png) |
| 日常使用与完成勾选 | [电脑](design/mine/desktop-daily.png) | [手机](design/mine/mobile-daily.png) |
| 从收集箱找回速记 | [电脑](design/mine/desktop-inbox.png) | [手机](design/mine/mobile-inbox.png) |
| 升级后接回暂停计时 | [电脑](design/mine/desktop-legacy.png) | [手机](design/mine/mobile-legacy.png) |
| 核对原有记录 | [电脑](design/mine/desktop-audit.png) | [手机](design/mine/mobile-audit.png) |
| 从我的再次查看核对结果 | [电脑](design/mine/desktop-legacyprofile.png) | [手机](design/mine/mobile-legacyprofile.png) |
| 附件索引与失效提示 | [电脑](design/mine/desktop-files.png) | [手机](design/mine/mobile-files.png) |
| 文件缺失时仍可查看笔记 | [电脑](design/mine/desktop-missing.png) | [手机](design/mine/mobile-missing.png) |
| 确认示例照片 | [电脑](design/mine/desktop-relink.png) | [手机](design/mine/mobile-relink.png) |
| 重新关联后核对来源 | [电脑](design/mine/desktop-linked.png) | [手机](design/mine/mobile-linked.png) |
| 搜索旧笔记 | [电脑](design/mine/desktop-find.png) | [手机](design/mine/mobile-find.png) |
| 跨页结束并核对用时 | [电脑](design/mine/desktop-settle.png) | [手机](design/mine/mobile-settle.png) |
| 确认计时只保存一次 | [电脑](design/mine/desktop-settled.png) | [手机](design/mine/mobile-settled.png) |
| 从回收站恢复记录 | [电脑](design/mine/desktop-trash.png) | [手机](design/mine/mobile-trash.png) |

补充对照有 [320 px 我的](design/mine/narrow-mine.png)、[320 px 暂停与个人页](design/mine/narrow-legacyprofile.png)、[736 px 我的](design/mine/compact-mine.png)、[深色我的](design/mine/dark-mine.png)和[深色首次打开](design/mine/dark-welcome.png)。

## 全局导航与跨页流程

**版本说明**　本节原图保存了上一轮「成长」位于底栏第五项的尝试。该位置已改为[我的](#我的与三种使用情境)，其余流程仍可参考。

**本轮判断**　按用户此刻要做的事组织五个入口。项目放在知识库中统一管理，计划和首页按需直达同一个项目。项目的价值在于隔了几天还能知道「上次做到了哪里，为什么，接下来做什么」。无需先创建项目才能使用知己。

### 一级入口和页面分工

| 入口 | 打开时先看到什么 | 再往下一层 | 从其他页面怎么回来 |
| --- | --- | --- | --- |
| 今天 | 今天的安排、速记与继续上次，有计时时优先操作当前事项 | 查看某项、打开原资料、写今日复盘 | 点日期进入计划对应日。选「接着做」打开原事项，保留上次的下一步 |
| 计划 | 选中日历日期和当天清单 | 全部事项、我的目标、关联项目、打卡与用时统计 | 从事项回到来源、目标或项目。计划页保留局部管理入口，避免再放一整列导航 |
| 知识库 | 所有资料、收集箱、项目文件夹 | 资料详情、学习工作区、普通资料夹、项目过程与成果 | 从项目回原资料，从资料安排计划。加入项目后仍可在所有资料找到原件 |
| 复盘 | 当天的足迹和一句话输入 | 选用时与成果、安排明日、回看历史、周期与模板 | 复盘保留保存时的内容，点击出处才看当前版本 |
| 我的 | 个人空间、成长数据、资料与偏好 | 各项投入、成果来源、历史复盘入口、账号与资料管理 | 通过成长数据查看计划与复盘，计划页内仍提供详细的打卡和时间分析 |

**三个容易混淆的地方**

1. **收集箱与全部资料**。收集箱只显示待整理的资料，整理后退出收集箱。同一份资料出现在项目、搜索结果和任务中时，修改标题应处处生效。移出项目保留原件。正式设计还要明确移除最后一个关联之后的归属。
2. **计划与项目**。计划回答某天做什么，项目保存长期过程与前因后果。日历上的「关联项目」只列已有计划关联的项目，完整目录在知识库。电脑侧栏的「项目文件夹」是常用快捷入口。复杂目标单独查看，普通项目允许只写一句目标。
3. **复盘与成长**。复盘记录当时如何理解这一天，成长汇总一段时间真实留下的东西。从成长打开复盘沿用同一篇记录。成果与实际用时独立，记录的多少不能直接说明能力提升。

### 全局操作与旧入口去向

| 操作 | 建议设计 | 需要保留的能力 |
| --- | --- | --- |
| 搜索 | 顶栏搜索。电脑可用 Ctrl K。按资料、项目、计划、成果和复盘分组，命中后回原处 | [现有搜索](../src/components/CommandSearchModal.vue)中的笔记、复盘、网站工具、附件、待办和工作区边界。原型只搜索场景内的示例文字 |
| 新建 | 全局加号提供速记、待办、收集资料、项目文件夹。当天清单的加号直接写待办，资料内「安排计划」预带引用，项目内创建保留项目归属 | 不同入口共用保存规则。上下文要看得见、能取消。引用多份资料时明确选择 |
| 计时 | 同时只保留一个活动计时。电脑与手机切换页面后都能暂停、继续、结束。结束页分开填写成果、下一步，允许只存时间 | 复用[计时分支能力](TODO_REDESIGN_HANDOFF.md)，保留正倒计时、提醒、通知操作、按本地午夜拆分和恢复。当前流程稿只演示正计时 |
| 返回 | 在资料或项目中安排计划后可以返回出处。全局搜索返回保留查询。关掉结算回到暂停状态，放弃记录二次确认 | 接入前单独检查系统返回键、未保存输入、返回位置、跨设备缺少原件时的保留与重定位 |
| 个人管理 | 手机底栏「我的」集中访问成长数据、账户与同步、设置、回收站等。电脑侧栏底部保留设置 | [现有手机底栏](../src/components/MobileBottomNav.vue)用「首页、知识库、待办、复盘、我的」。[电脑侧栏](../src/components/AppSidebar.vue)已有多个独立页面。页面整合仍待评审 |

**第五项已确定为「我的」。** 后续让没有听过讲解的人分别找一次「昨天的成果」和「回收站」，验证个人页内部的分组和文字是否易懂。

### 用两个示例日核对记录

1. **12 月 29 日，收集。** 从「新建 → 收集资料」保存示例照片《蓝门与树影》。可以到此为止。也可以直接安排计划，或在「加入项目」里创建「老街里的蓝」，可选填目标「选出 3 张能讲述老街的照片」。
2. **安排与执行。** 在项目里安排「挑选蓝门组照」。计划保留资料入口。工作 8 分钟，暂停 3 分钟，进入知识库再打开照片，从顶部结束计时。填写本次成果及「对比两张照片的光影，再选一张远景」，选「仅保存记录」。
3. **日终选择。** 当日另有拉伸 10 分钟，共 18 分钟。复盘可勾选带入已保存的用时与成果。只把选片勾到明天，保留当天的投入。其他未完成事项留在原日。已有周期安排单独出现一次。重复保存不会增加新的续办。
4. **12 月 30 日，接着做。** 切换示例日，首页恢复原事项、下一步和资料。再做 10 分钟并「保存并完成」。项目两次共 18 分钟，全部计划共 28 分钟。昨天的复盘仍保留当时的 8 分钟选片和 10 分钟拉伸，次日已有记录后保护续办。
5. **找回。** 搜索「蓝门」可从原照片、计划和文字成果分别进入。项目叫「老街里的蓝」，按普通文字匹配无需强行命中「蓝门」。改照片标题后项目内显示新标题。重新打开已存复盘，不把之后的状态写回原文。

**同样重要的短路径**　首页速记允许直接写正文。普通待办只写标题，可以直接打勾。摘抄可以单独存放，也可跳过项目直接安排计划。只读书不启动计时，不会产生投入时长。新用户不必了解全部五个分区。

### 关联与核算规则

| 内容 | 写入位置 | 其他页面的处理 |
| --- | --- | --- |
| 资料、文件、书页与时间点 | 知识库保存来源，附件管理负责真实文件 | 通过稳定标识与位置引用。移动或重命名保留引用。文件缺失保留说明，不默认重新上传 |
| 项目、目标、计划 | 项目引用资料与计划。计划保留原身份，每次安排有本地日期。目标单独记录 | 同名允许并存，按标识区分。续办引用原计划，保留旧日进展。重复习惯逐日记录 |
| 计时与成果 | 确认保存后生成一次有效记录，成果可选。下一步与是否安排到明天分别确认 | 任务、项目、资料、成长共同引用。按计时记录去重，排除暂停。项目合计不可与全局合计直接相加。实时计时与已保存合计分别标注 |
| 复盘 | 只带入用户选中的内容，保存时保留当时的文本、用时与来源 | 历史回看保持当时的含义，查看来源展示最新进展。原件删除、隐私清除和失效处理要在正式实现前确定 |

### 首版取舍

这里的首版指这轮改版的第一批可用能力。以下为建议顺序，不代表发布承诺或删除现有功能。

| 优先级 | 建议范围 | 验收依据 |
| --- | --- | --- |
| 先保护现有功能 | 保留旧笔记、附件、书签、复盘与模板、日历习惯、正倒计时、统计、账户设置、备份恢复。沿用原主题 | 旧用户能找回原内容，升级后不重复计时、不丢记录。先用隔离数据做前后对照和恢复演练 |
| 首批补齐 | 统一五区的入口与返回。速记、文字、链接与现有附件能进入收集箱，搜索后可直接安排或加入浅层项目。用时可附成果和下一步，复盘可选带入及续办，次日从首页继续 | 单独速记、普通待办、一次完整的两日接续均可完成。项目、目标、复盘、AI 对日常记录均为可选 |
| 随后完善 | 多媒体预览与定位、数量修正和复杂目标、项目时间线、多项目引用、成果筛选、跨端缺失原件提示、更多复盘方式 | 核对来源、日期、单位、权限、离线可用性及旧数据兼容后逐项推进 |
| 后置探索 | 深层子项目、自由画布与导图、自动转写、语义搜索、跨项目 AI 分析、复杂报表 | 先从真实使用中确认需求。需处理私人内容的能力由用户主动开启 |

### 全局流程双端对照

| 场景 | 电脑端 | 手机端 |
| --- | --- | --- |
| 今天与继续上次 | [电脑](design/workflow/desktop-today.png) | [手机](design/workflow/mobile-today.png) |
| 统一新建入口 | [电脑](design/workflow/desktop-new.png) | [手机](design/workflow/mobile-new.png) |
| 选择示例照片 | [电脑](design/workflow/desktop-capture.png) | [手机](design/workflow/mobile-capture.png) |
| 收集后可直接安排或加入项目 | [电脑](design/workflow/desktop-note.png) | [手机](design/workflow/mobile-note.png) |
| 可选项目与目标 | [电脑](design/workflow/desktop-create.png) | [手机](design/workflow/mobile-create.png) |
| 从原资料安排一次行动 | [电脑](design/workflow/desktop-project.png) | [手机](design/workflow/mobile-project.png) |
| 确认计划来源 | [电脑](design/workflow/desktop-arrange.png) | [手机](design/workflow/mobile-arrange.png) |
| 完整月历与选中日清单 | [电脑](design/workflow/desktop-plan.png) | [手机](design/workflow/mobile-plan.png) |
| 计时暂停后切到知识库 | [电脑](design/workflow/desktop-library.png) | [手机](design/workflow/mobile-library.png) |
| 从目录找回项目 | [电脑](design/workflow/desktop-folders.png) | [手机](design/workflow/mobile-folders.png) |
| 在资料页直接结束 | [电脑](design/workflow/desktop-pause.png) | [手机](design/workflow/mobile-pause.png) |
| 写下成果与下一步 | [电脑](design/workflow/desktop-finish.png) | [手机](design/workflow/mobile-finish.png) |
| 挑选要带入的内容与明日安排 | [电脑](design/workflow/desktop-review.png) | [手机](design/workflow/mobile-review.png) |
| 回看保存时的内容 | [电脑](design/workflow/desktop-saved.png) | [手机](design/workflow/mobile-saved.png) |
| 次日回到今天 | [电脑](design/workflow/desktop-tomorrow.png) | [手机](design/workflow/mobile-tomorrow.png) |
| 从计划再看原资料与下一步 | [电脑](design/workflow/desktop-resume.png) | [手机](design/workflow/mobile-resume.png) |
| 两天的项目进展 | [电脑](design/workflow/desktop-log.png) | [手机](design/workflow/mobile-log.png) |
| 全部计划用时与成果 | [电脑](design/workflow/desktop-growth.png) | [手机](design/workflow/mobile-growth.png) |
| 搜索蓝门，按类型回到原记录 | [电脑](design/workflow/desktop-search.png) | [手机](design/workflow/mobile-search.png) |

补充对照有 [320 px 首页](design/workflow/narrow-today.png)、[320 px 结算](design/workflow/narrow-finish.png)、[736 px 计划](design/workflow/compact-plan.png)、[深色首页](design/workflow/dark-today.png)和[深色知识库](design/workflow/dark-library.png)。

**验证边界**　Chrome 下检查 320、360、390、706、736、960、1024 和 1320 px，覆盖跨页暂停结算、原路返回、选择性续办、重复保存、搜索、改名、长标题与无项目路径。独立原型使用临时数据、示例图片、两个可切换日期和模拟时钟。截图记录各步骤，未实现真实相册导入、跨端同步、持久化或全部子页面。没有改动正式应用或运行原生安装包。

## 计划主页面

**本轮范围**　保留知己的原主题和完整日历。打开「计划」先回答两个问题，选中这天要做什么，已经投入了多少时间。用户同意这个方向及五个功能分区。以下控件、位置、默认值和示例数据供评审。现有应用的计时和统计能力见[交接记录](TODO_REDESIGN_HANDOFF.md)第四、五节。

### 日常操作与入口

- **电脑**　日历在左，当日清单在右。侧栏在这张局部稿里展示日历、全部事项、我的目标、关联项目、数据统计和日历偏好。窄窗口收为图标。事项详情左侧操作，右侧查关联。结束计时左侧核对时长，右侧填本次新增量并保存。正式整合需保留应用的一级导航。
- **手机**　顶栏左侧偏好，右侧统计与管理。月历下方只列选中日期的事项，末尾留目标和项目入口。试把「＋ 新建」放在日期右侧，便于确认添加到哪天，也避免覆盖最后一行的打卡按钮。长清单下入口是否好找、与右下角悬浮按钮如何取舍，仍需实机评审。
- **日期**　默认六周，支持周历、全年十二个月、紧凑的年份与月份网格、一键回到今天。复用[现有日历计算](../src/utils/lunarCalendar.ts)。圆章表示今天，淡底表示所选日期。灰点、半段绿、整段绿分别表示有安排但未完成、完成一部分、全部完成。可切换周起始日和农历显示。
- **新建**　默认单日待办，沿用所选日期，输入标题后保存或按回车。选择重复习惯才显示周期，用平铺选项和星期按钮。更多设置可选提醒、清单计时按钮、倒计时、数量和关联。临时想计时可以直接打开当天事项详情。
- **管理**　进行中、未开始、已结束三个页签。习惯显示重复规则和累计打卡天数。编辑、结束事项、重开和删除放在详情。结束计时只处理这次记录，结束事项影响后续安排，打卡只改变当天状态。
- **目标与项目**　我的目标按短期、长期分组。检查底片的张数与最终入选的成片数量分开。项目内可以查看同一批计划和目标，也能返回书页与视频出处。资料与成果的完整过程沿用[项目文件夹提案](#项目文件夹提案)，避免在计划页再建一份资料库。
- **统计**　打卡按日看完成项，数量分事项保留单位。用时可以看当日、截至所选日的近七天、所选月或全部计划。运行中的有效时间计入，暂停期间排除。示例在移除事项后保留已保存的用时并标明来源，正式删除和历史保留规则仍待确认。

### 可复查的操作路径

1. 以 2026 年 12 月 29 日为示例日。新建「下班取照片」，只填标题即可保存。打开详情可以计时，确认放弃后不增加用时。
2. 打开「检查 12 张底片」，从 5 张再记 2 张。数量变为 7 张，打卡与成片目标维持原值。目标「选出一组老街成片」仍是 1 / 3。
3. 计时 8 分钟，暂停 3 分钟，进入「关联项目」点「结束」。本次新增数量留在 0，选「仅保存记录」。该事项从 18 分钟变为 26 分钟，连同晨间拉伸的 10 分钟，当日共 36 分钟，仍可继续计时。
4. 在详情选「明天继续」，确认后 30 日只出现一次该事项，沿用 7 / 12 张，今天的 26 分钟保留在 29 日。撤回后明日安排移除，原日记录保留。此处只演示一次续办，更多保护条件见[计划跨天的规则](#计划跨天的规则)。
5. 阅读倒计时到 25 分钟自动暂停，加时后再读 1 分钟，选「保存并完成」。当日累计 62 分钟，加上此前夜拍的 40 分钟，全部计划合计 102 分钟。下方统计截图取自计时前，初始当日 28 分钟、全部 68 分钟。

### 计划页双端对照

| 评审位置 | 电脑端 | 手机端 |
| --- | --- | --- |
| 默认六周月历与当日清单 | [电脑](design/plan-hub/desktop-month.png) | [手机](design/plan-hub/mobile-month.png) |
| 周历 | [电脑](design/plan-hub/desktop-week.png) | [手机](design/plan-hub/mobile-week.png) |
| 全年概览 | [电脑](design/plan-hub/desktop-year.png) | [手机](design/plan-hub/mobile-year.png) |
| 紧凑的年份选择 | [电脑](design/plan-hub/desktop-years.png) | [手机](design/plan-hub/mobile-years.png) |
| 只写标题 | [电脑](design/plan-hub/desktop-simple.png) | [手机](design/plan-hub/mobile-simple.png) |
| 自定义习惯与可选设置 | [电脑](design/plan-hub/desktop-advanced.png) | [手机](design/plan-hub/mobile-advanced.png) |
| 管理全部事项 | [电脑](design/plan-hub/desktop-manage.png) | [手机](design/plan-hub/mobile-manage.png) |
| 事项详情 | [电脑](design/plan-hub/desktop-detail.png) | [手机](design/plan-hub/mobile-detail.png) |
| 短期和长期目标 | [电脑](design/plan-hub/desktop-goals.png) | [手机](design/plan-hub/mobile-goals.png) |
| 目标进度与关联事项 | [电脑](design/plan-hub/desktop-goal.png) | [手机](design/plan-hub/mobile-goal.png) |
| 查看项目的计划、目标和资料 | [电脑](design/plan-hub/desktop-project.png) | [手机](design/plan-hub/mobile-project.png) |
| 引用的书页与视频时间点 | [电脑](design/plan-hub/desktop-source.png) | [手机](design/plan-hub/mobile-source.png) |
| 计时暂停 | [电脑](design/plan-hub/desktop-paused.png) | [手机](design/plan-hub/mobile-paused.png) |
| 切到项目后仍能结束 | [电脑](design/plan-hub/desktop-pausedprojects.png) | [手机](design/plan-hub/mobile-pausedprojects.png) |
| 结束计时与记录数量 | [电脑](design/plan-hub/desktop-finish.png) | [手机](design/plan-hub/mobile-finish.png) |
| 确认明天继续 | [电脑](design/plan-hub/desktop-carry.png) | [手机](design/plan-hub/mobile-carry.png) |
| 打卡情况 | [电脑](design/plan-hub/desktop-stats.png) | [手机](design/plan-hub/mobile-stats.png) |
| 当日用时 | [电脑](design/plan-hub/desktop-time.png) | [手机](design/plan-hub/mobile-time.png) |
| 全部计划累计用时 | [电脑](design/plan-hub/desktop-alltime.png) | [手机](design/plan-hub/mobile-alltime.png) |
| 按单位分别查看数量 | [电脑](design/plan-hub/desktop-quantity.png) | [手机](design/plan-hub/mobile-quantity.png) |

补充对照有 [320 px 月历](design/plan-hub/narrow-month.png)、[320 px 结算](design/plan-hub/narrow-finish.png)、[736 px 双栏](design/plan-hub/compact-month.png)、[深色月历](design/plan-hub/dark-month.png)和[深色暂停](design/plan-hub/dark-paused.png)。

**验证范围**　独立原型使用临时示例数据，Chrome 检查 320、360、390、706、736、960、1024 和 1320 px。计时长场景用模拟时钟核算。未写入应用数据、发送真实提醒或运行 Android、Tauri 安装包。正式产品仍需验证实际跨午夜、恢复现场、历史记录迁移、多端同步和原生通知。此次没有修改应用源码。

## 一个月的摄影学习计划

**用户确认的方向**　待办、习惯、目标、项目分工明确，彼此可以关联。数量可选，允许按页、节、次、字、张等自定单位。未完成的单日待办由用户选择是否继续，习惯按原周期出现，长期项目保留累计进展。允许用户只记一项普通待办。下文中的控件、统计口径与撤回规则是这轮评审建议。

| 概念 | 用户关心的问题 | 「老街里的蓝」示例 |
| --- | --- | --- |
| 项目 | 在做哪件事，为什么这样做 | 12 月用一抹蓝串起一组老街照片，保存资料、试拍、取舍和复盘 |
| 目标 | 做到什么程度算达到预期 | 亲自从候选照片中选出 3 张成片。改目标不删除作品 |
| 待办 | 这次具体做什么 | 检查 12 张底片，可以分几次、跨两天完成 |
| 习惯 | 哪件事按周期重复 | 每日看一张好照片，分日期打卡，每天独立记录 |

**入口设计**　日常新建优先提供待办与习惯。目标可在已有项目里设置，计划可选关联项目。原型展示从「计划」进入某个关联项目之后的内容。电脑左边切换项目内页面，中间处理任务，右边核对目标、记录和资料。手机用项目内页签和单列。该局部导航仅用于本次体验，保留正式应用的日历、管理和全局入口。

### 从资料到作品

1. **12 月 1 日，定方向。** 沿用[知识库学习案例](#知识库第二轮提案)的《观看的距离》第 36 页与摄影课 08:16 片段。可从「项目与资料」再把蓝门参考图关联进来。从计划查看出处不会自动新增任务、用时或成果。
2. **7 日和 14 日，试拍两轮。** 第一次机位太近，第二次退后两步带回 12 张底片。在项目里保留改机位的原因。案例只展示其中四张候选图。
3. **21 日至 22 日，跨午夜整理。** 23:48 至 23:56 工作 8 分钟，暂停到次日 00:04，再工作到 00:17，记 13 分钟。月合计 21 分钟，暂停的 8 分钟不计。明细展示的是事先拆好的样例。
4. **28 日和 29 日，执行与接续。** 已检查 5 张，用时 18 分钟。输入本次新增 2 张、8 分钟后，累计 7 张、26 分钟。确认明天继续后，29 日承接 7 张，当天新增和当天用时从零开始。再检查 5 张并补记 15 分钟，确认完成。原习惯仅出现一次。
5. **月末，决定哪些值得留下。** 先有一张巷口照片，再选蓝门与远处的白房子并保存。项目引用三份成片，取消入选只解除成果关联。复盘可回查当月过程和分日用时。尚未检查完底片也可以选出成片，两个完成状态独立。

### 三种记录方式

| 要记录的内容 | 建议输入方式 | 应避免的误计 |
| --- | --- | --- |
| 这次做了多少 | 选片使用「本次新增」，保存前显示变更前后数量。用时与数量可以只填一项 | 已检查 5 张，再新增 2 张，累计为 7 张。单独保存时间不会增加数量 |
| 今天做到多少 | 摄影手记示例设置每天 500 字，用「当天累计」修正输入。示例接受整数目标与自定义单位 | 从 260 字修正为 340 字，当天结果为 340 字。次日重新计数。达标与打卡分别操作 |
| 实际选了哪些 | 成果集按原件去重，以确认保存的入选作品为准 | 检查 12 张、入选 3 张，分别展示。书籍页码、观看位置和新增学习量也分开处理 |

**默认建议**　常规记录以「本次新增」为主。修正累计值时必须明确写出作用日期和修改前后的差异。一个输入框只表达一种含义。不要把数量达标默认当成打卡。现有计划若设置了计时达标自动打卡，仍按已有配置处理。

**跨天保护**　续办沿用同一项工作，原日保留投入。确认前不创建明日安排。若次日尚未记录，可撤回本次新增的安排，保留原日和重复习惯。次日已有进度或用时后，改为查看记录。正式实现还要处理同名不同来源、多端重复提交、已编辑或已打卡时的撤回、目标超额和连续多天续办。见[计划跨天的规则](#计划跨天的规则)。

**核算示例**　起始时长由 20 分钟学习、45 分钟试拍、55 分钟复拍、21 分钟跨日整理、10 分钟看图、18 分钟选片组成，共 169 分钟。再录 8 分钟和 15 分钟，月合计 192 分钟，即 3 小时 12 分钟。28 日为 36 分钟，29 日为 15 分钟。项目、任务、资料和复盘引用同一段用时。修改成片或打卡不额外增加时长。

### 本轮双端评审

| 体验步骤 | 电脑端 | 手机端 |
| --- | --- | --- |
| 项目目标与过程 | [电脑](design/plan-month/desktop-project.png) | [手机](design/plan-month/mobile-project.png) |
| 把已有参考图关联到计划 | [电脑](design/plan-month/desktop-reference.png) | [手机](design/plan-month/mobile-reference.png) |
| 每日计划与已有用时 | [电脑](design/plan-month/desktop-today.png) | [手机](design/plan-month/mobile-today.png) |
| 新增两张和八分钟 | [电脑](design/plan-month/desktop-log.png) | [手机](design/plan-month/mobile-log.png) |
| 添加自定义单位的习惯 | [电脑](design/plan-month/desktop-units.png) | [手机](design/plan-month/mobile-units.png) |
| 修正当天累计字数 | [电脑](design/plan-month/desktop-quantity.png) | [手机](design/plan-month/mobile-quantity.png) |
| 确认明天继续 | [电脑](design/plan-month/desktop-carry.png) | [手机](design/plan-month/mobile-carry.png) |
| 查看承接数量和本日新增 | [电脑](design/plan-month/desktop-next.png) | [手机](design/plan-month/mobile-next.png) |
| 续办有记录后保护历史 | [电脑](design/plan-month/desktop-lock.png) | [手机](design/plan-month/mobile-lock.png) |
| 核对第二天的检查结果 | [电脑](design/plan-month/desktop-done.png) | [手机](design/plan-month/mobile-done.png) |
| 打开资料仍可结束计时 | [电脑](design/plan-month/desktop-pause.png) | [手机](design/plan-month/mobile-pause.png) |
| 结束时选择数量和用时 | [电脑](design/plan-month/desktop-settle.png) | [手机](design/plan-month/mobile-settle.png) |
| 从四张候选图中选三张 | [电脑](design/plan-month/desktop-results.png) | [手机](design/plan-month/mobile-results.png) |
| 复盘与实际成片 | [电脑](design/plan-month/desktop-closed.png) | [手机](design/plan-month/mobile-closed.png) |
| 按日期核对总用时 | [电脑](design/plan-month/desktop-totals.png) | [手机](design/plan-month/mobile-totals.png) |

另见[紧凑双栏](design/plan-month/compact-results.png)、[深色计划](design/plan-month/dark-today.png)、[深色复盘](design/plan-month/dark-review.png)、[320 px 记录](design/plan-month/narrow-log.png)和[窄屏暂停](design/plan-month/narrow-pause.png)。摄影素材沿用[知识库示例](design/knowledge-v2/prompts.md)。

**验证边界**　这是一个模拟 12 月学习经历的独立原型，日期、时长和照片均为示例。可操作 28 日与 29 日，其他日期来自示例历史。自建事项演示名称、单日或每日、数量和打卡，续办及计时演示集中在检查底片这项待办上。项目内示例提供正计时与直接补记分钟。正式应用的正倒计时、跨日分段、补录冲突校验和通知以[计时交接记录](TODO_REDESIGN_HANDOFF.md)第五节与代码为准。未验证真实设备跨午夜运行、数据迁移或同步。

## 首页自定义与日终收尾

### 用户确认的三项原则

| 主题 | 已确认方向 | 本轮试验，尚待评审 |
| --- | --- | --- |
| 首页布局 | 提供默认布局，允许用户调整模块顺序、显示与隐藏 | 电脑分主栏、右栏，手机单列。两种布局分别记住，每种均可单独恢复默认 |
| 自动变化 | 计时和最近内容可动态更新，主要入口位置保持稳定 | 翻到新书页或保存项目进展才更新相对顺序。复盘留在原位，用户点「今天先到这」主动收尾 |
| AI | 维持轻量首页，AI 自选使用 | 首页不常驻聊天框。将来可以从搜索、速记、项目和复盘内按需调用。仅保存、排序和安排明天均无需 AI |

**与上一轮的区别**　[五种状态](#首页五种状态)尝试晚间把复盘移到上方。考虑到晚间仍有人在学习、加班或处理计划，这次保留复盘位置，晚间示例只更新按钮文案和当天内容。首页无需推断用户是否结束一天，保存复盘后也能继续使用计划。

### 调整方式

1. **保持默认也能用。** 电脑顶栏点「调整首页」，手机点搜索和加号之间的调节图标。今日计划、速记、继续上次、今日复盘都可上下调整或隐藏。电脑还可在主栏和右栏之间移动。一周日期条可单独收起。
2. **先试再保存。** 点「取消」放弃这次编辑，点「完成」才应用。隐藏只影响首页，计划、收集箱与复盘的原始记录仍能从各自入口找到。恢复默认限于当前布局。隐藏计划不会遮住运行或暂停中的计时器，仍然能直接结束。
3. **把变化放在熟悉的位置。** 「继续上次」默认比较书籍和项目最近一次实质进展。只打开资料看一眼就返回，顺序不变。可固定书籍或项目优先。其他模块保持原顺序，本轮未定义所有资料类型的混排规则。

| 场景 | 电脑端 | 手机端 |
| --- | --- | --- |
| 默认首页 | [电脑双栏](design/home-arrange/desktop-home.png) | [手机单列](design/home-arrange/mobile-home.png) |
| 调整次序与可见性 | [编辑双栏](design/home-arrange/desktop-editor.png) | [编辑单列](design/home-arrange/mobile-editor.png) |
| 收起日期条、隐藏复盘 | [调整中](design/home-arrange/desktop-edited.png) | [调整中](design/home-arrange/mobile-edited.png) |
| 应用后的首页 | [速记移到右栏](design/home-arrange/desktop-custom.png) | [计划放在速记前](design/home-arrange/mobile-custom.png) |
| 设置继续上次的顺序 | [顺序偏好](design/home-arrange/desktop-preference.png) | [顺序偏好](design/home-arrange/mobile-preference.png) |
| 隐藏今日计划后仍能结束计时 | [暂停状态](design/home-arrange/desktop-protected.png) | [暂停状态](design/home-arrange/mobile-protected.png) |

### 三个日常场景

- **只记一笔。** 写下「下雨天，可以只拍橱窗里的倒影。」直接存入收集箱。当天没有计划时，首页不展示空计划列表、零分钟或完成率。之后需要行动时仍可用「新建」。
- **只读书。** 没有项目就不占项目位置。上次读到《观看的距离》第 36 页，翻至第 37 页后，回首页能看到新的页码和原句。阅读不会自动生成待办、计时或打卡。电脑让上次读到的句子与速记相邻，手机让书封、继续阅读和原句连在一起。
- **事情没做完也能收尾。** 四件事完成两件。拉伸 10 分钟、首页设计 43 分钟、阅读 12 分钟，合计 65 分钟。阅读没读完，慢跑没开始。只选阅读「明天继续」并保存，今天仍完成 2/4，保留阅读的 12 分钟。明天新增一条阅读安排，原来的摄影安排保留。再次保存不重复添加，也可一项不选直接收尾。

| 核对内容 | 电脑端 | 手机端 |
| --- | --- | --- |
| 无计划的一条速记 | [收集箱](design/home-arrange/desktop-memo.png) | [收集箱](design/home-arrange/mobile-memo.png) |
| 没有项目的阅读日 | [读书](design/home-arrange/desktop-reading.png) | [读书](design/home-arrange/mobile-reading.png) |
| 只选阅读，保留未完成的慢跑 | [收尾选择](design/home-arrange/desktop-wrap.png) | [收尾选择](design/home-arrange/mobile-wrap.png) |
| 回看今天的完成数和实际用时 | [复盘后](design/home-arrange/desktop-after.png) | [复盘后](design/home-arrange/mobile-after.png) |
| 核对明天的已有安排与新增事项 | [明天](design/home-arrange/desktop-tomorrow.png) | [明天](design/home-arrange/mobile-tomorrow.png) |

另见[紧凑双栏编辑](design/home-arrange/compact-editor.png)、[深色编辑](design/home-arrange/dark-editor.png)、[深色收尾](design/home-arrange/dark-wrap.png)、[320 px 收尾](design/home-arrange/narrow-wrap.png)和[窄屏暂停](design/home-arrange/narrow-protected.png)。摄影素材沿用[知识库示例](design/knowledge-v2/prompts.md)。

### 计划跨天的规则

下表记录首页阶段提出的核对条件。后续[摄影学习案例](#一个月的摄影学习计划)补充了两天之间的累计、周期习惯和撤回保护。应用现有的 [TodoHabitItem 与 FocusSessionLog](../src/types.ts) 分别记录计划和已保存用时，完成记录按日期区分。实际接入需确认续办关系的存储、撤回和历史兼容。

| 条件 | 建议行为 |
| --- | --- |
| 未完成的单日待办，今天已有用时 | 默认不选。用户选择后安排明天继续，保留今天的历史，明天的新增用时从零开始 |
| 重复习惯，明天已按规则安排 | 指向已有事项，避免复制或改变重复周期。明天未排期时，单次加做需明确选择 |
| 同一个来源已经安排过明天 | 回显目标日期和已有安排。按来源关系及目标日期识别，不用标题判断。两条同名但不同来源的事项应能共存 |
| 仍在计时、暂停或跨午夜 | 保留计时控制，先处理当前计时。保存用时按实际分段归日，复盘不重复计入未保存部分 |
| 撤回明日安排 | 只处理本次新增的安排。若明天已有打卡、修改或用时，需先查看影响，保留已有历史 |

**边界**　GitHub 保存本文和静态截图。对话原型切换示例会重载示例记录，布局偏好在同一预览中可保留。电脑与手机切换用于对照，未接入真实账户、设备存储、同步、原生通知或 AI。浏览器评审不能代替正式应用验收。

## 首页五种状态

本节保留上一轮的设计试验。关于复盘位置、最近内容排序与可配置范围，以[本轮首页讨论](#首页自定义与日终收尾)为准。

**本轮评审目标**　让人打开首页就能开始第一件事，离开一段时间后还能接上次的进度。保持 E 的电脑双栏、手机单栏和原主题色。场景切换器与电脑、手机切换按钮仅供对话中评审，正式首页无需用户手选状态。

| 场景 | 首屏优先内容 | 电脑 | 手机 |
| --- | --- | --- | --- |
| 初次使用 | 一周日期、添加第一项计划、随手记。没有项目和资料时，收起右栏与收藏 | [初次](design/home-flow/desktop-first.png) | [初次](design/home-flow/mobile-first.png) |
| 日常 | 日期、计划、速记、继续上次、复盘。手机把速记放在计划前，复盘收为一行 | [日常](design/home-flow/desktop-daily.png) | [日常](design/home-flow/mobile-daily.png) |
| 专注中 | 当前计划、用时、暂停、结束和相关资料。其余计划仍可查看 | [运行](design/home-flow/desktop-running.png) | [运行](design/home-flow/mobile-running.png) |
| 已暂停 | 时间停止变化，原位显示继续与结束。可直接结束并选择怎样保存 | [暂停](design/home-flow/desktop-paused.png) | [暂停](design/home-flow/mobile-paused.png) |
| 晚间 | 复盘提前，展示已完成项数、已保存用时和一条项目进展。可写一句话，也能继续添加计划 | [晚间](design/home-flow/desktop-night.png) | [晚间](design/home-flow/mobile-night.png) |

### 从项目接着做

1. **先找到上下文。** 日常状态下，「继续上次」只给近期项目一行。进入「知己 APP 改版」查上次的决定，再打开关联的「核对首页计时布局」。资料、书籍和课程可以单独打开，不自动开始计时。
2. **进入专注。** 点计划右侧播放键直接开始正计时，点标题进入详情可选倒计时。活动计划从下方列表移到顶部，完成总数仍包含它。它的资料同步移到计时区，「继续上次」腾出位置。进入资料页后保留小计时条，仍可暂停、继续或结束。
3. **结束与完成分开。** 点「结束」先暂停，返回后保持暂停。可以仅保存用时，也可以保存并完成计划。示例未启用达标自动打卡。放弃需再次确认。进展和下一步均可留空，普通事项不要求建立项目。
4. **保留下一步。** 写「暂停和结束已并排放置」，再留「检查手机横屏下的结束按钮」。仅保存后，原计划保持未完成，项目行显示下一步。重新打开仍能查看本次进展和已保存用时。如果计划已完成，下一步需用户选择「安排到今天」再确认，避免自动新增待办。

| 操作 | 电脑 | 手机 |
| --- | --- | --- |
| 进入项目，核对决定 | [项目](design/home-flow/desktop-project.png) | [项目](design/home-flow/mobile-project.png) |
| 选择计时方式 | [计划详情](design/home-flow/desktop-detail.png) | [计划详情](design/home-flow/mobile-detail.png) |
| 倒计时与到点暂停 | [倒计时](design/home-flow/desktop-countdown.png) · [到点](design/home-flow/desktop-due.png) | [倒计时](design/home-flow/mobile-countdown.png) · [到点](design/home-flow/mobile-due.png) |
| 暂停后打开项目，仍可直接结束 | [项目内计时条](design/home-flow/desktop-timerproject.png) | [项目内计时条](design/home-flow/mobile-timerproject.png) |
| 暂停结算，决定是否完成计划 | [结束计时](design/home-flow/desktop-finish.png) | [结束计时](design/home-flow/mobile-finish.png) |
| 仅保存后回首页，下一步出现在项目行 | [保存后](design/home-flow/desktop-saved.png) | [保存后](design/home-flow/mobile-saved.png) |
| 再打开项目，回查过程 | [进展记录](design/home-flow/desktop-history.png) | [进展记录](design/home-flow/mobile-history.png) |
| 查看当天足迹并写复盘 | [复盘](design/home-flow/desktop-review.png) | [复盘](design/home-flow/mobile-review.png) |

另见[紧凑双栏](design/home-flow/compact-daily.png)、[深色日常](design/home-flow/dark-daily.png)、[深色暂停](design/home-flow/dark-paused.png)、[320 px 暂停](design/home-flow/narrow-paused.png)和[窄屏结算](design/home-flow/narrow-finish.png)。摄影图取自[知识库示例](design/knowledge-v2/prompts.md)。

### 本轮取舍与验证边界

- 电脑保留可折叠导航、收藏、搜索和新建。中等宽度先将侧栏收为图标，再转为手机单栏。手机仍用五个底部入口。原 E 图的「我的」在此稿试用「成长」。速记先验证文字保存，附件和录音交互另评。
- 示例把项目排在书前，也可从「首页显示」切为书籍优先、紧凑间距或隐藏「继续上次」。建议实际使用按最近一次有意义的进展排序，允许用户指定偏好。普通用户无需先建项目。
- 复盘只算已保存的计划用时。「成长」的今日累计可以含当前有效用时。示例倒计时 25 分钟，到点暂停，可加时 5 分钟或直接结束。正式应用的目标、达标自动打卡、分段与跨日计算以[计时交接记录](TODO_REDESIGN_HANDOFF.md)第五节及实际代码为准。
- GitHub 保存讨论记录与静态截图。对话原型使用示例日期、计划、书页与课程静帧。切换场景会载入该组示例，切换设备布局保留当前操作。仅演示同一次预览内的接续，不写入真实应用，不验证长期存储、系统通知或跨端同步。复盘前移的触发条件仍待评审。

## 历史视觉稿索引

第一轮 A、B、C 仅存于离线历史归档。第二轮中仅采用 E 的布局。以下 D 是第二轮新稿编号，与此前口头提出的绿色融合版无关。所有书封、署名、时间和图片均为演示占位，图中控件不能操作。

| 第二轮稿件 | 查看双端原图 | 观察重点与遗留问题 |
| --- | --- | --- |
| D 雾白与钴蓝 | [电脑](design/home-r2/D-desktop.png) · [手机](design/home-r2/D-mobile.png) | 阅读中。计时、书籍进度与打开书籍集中展示。速记靠前，需要检查是否抢了当前任务的注意力。 |
| E 纸白与酒红 | [电脑](design/home-r2/E-desktop.png) · [手机](design/home-r2/E-mobile.png) | 无活动计时。时间在任务标题前，书籍与课程可续读。封面偏大，需验证收紧后的布局和计时状态。 |
| F 石墨与淡紫 | [电脑](design/home-r2/F-desktop.png) · [手机](design/home-r2/F-mobile.png) | 深色模式，阅读中。保留清楚的暂停、结束操作，去掉卡片底部含义不明的第二条进度线。 |

图稿由内置 imagegen 生成。[第二轮历史提示词](design/home-r2/prompts.md)与[当前配色预览提示词](design/home-e/prompts.md)仅供复现，产品决定见本文顶部。

## 决策边界

| 状态 | 依据与范围 |
| --- | --- |
| 用户已确认 | 面向更多人使用。整体先规划，再按模块推进。把知识、行动、时间和复盘关联起来。首页优先顺序、知识库、成果复盘与项目文件夹的方向见下文。 |
| 用户已确认的导航 | 手机底栏第五项为「我的」。此前的「成长」独立占位方案不再采用。 |
| 已同意继续探索 | 以今天、计划、知识库、复盘、我的组织功能，贯穿全局搜索、快速创建与计时。前四项命名与顺序、成长入口样式及电脑布局仍可调整。 |
| 暂定采用 | 首页采用 E 的电脑与手机布局，使用知己原应用主题。 |
| 未采用 | 两轮 A 至 F 的候选配色，包括 E 的酒红。用户此前也认为橙色与整体违和。 |
| 明确延期 | Logo 与品牌标志。暂不以叶片、书页或其他标志定稿。 |
| 尚未决定 | 长期品牌色、字体、主题系列、口号、正式版本、商业模式、容量定价、云服务、NAS、AI 供应商、数据迁移方案和排期。 |

## 用户确认的方向

### 产品与首页

- 用户希望公开面向更多人使用。重点场景是学习、知识整理、创作、执行与复盘。新人能快速完成第一件事，熟练用户能长期找回自己的记录。
- 首页的功能优先级为**当前事项 → 今天的计划 → 快速记录 → 最近内容 → 成长概览 → 日历**。没有活动计时时，计划靠前。具体控件的位置参照 E 的双端布局，手机速记入口可前置。
- 首页可以包含今日足迹与回顾入口。完整六周月历保留在计划页，历史复盘、完整报表和分类筛选各有去处。让用户直接开始、继续或结束手头的事。
- 桌面侧重并列阅读与操作、键鼠效率、快捷搜索和稳定导航。手机侧重单手操作、快速收集、清楚的按钮与底部导航。双方都应可操作计时和保存结果。

### 知识库的四项选择

| 问题 | 已确认的方向 | 设计时要回答的问题 |
| --- | --- | --- |
| 资料从哪里来 | F，多来源。电脑文件、网页、外部平台分享、手机相册与截图、录音、书籍、摘抄和自己的灵感。 | 入口能否先保存到收集箱，之后再整理？能否区分网络链接、导入副本和本地引用？ |
| 阅读和播放多深入 | 先 B 基础预览，再 C 深度学习。 | 能否记住播放与阅读位置、记时间点笔记、摘抄并追溯原文，关联计划和计时？ |
| 如何组织 | E，资料夹、标签、集合与搜索并存。 | 普通人只用资料夹与搜索是否足够？同一资料加入多个集合能否只保存一份文件？ |
| AI 用在哪里 | F，用户自选启用。先处理和检索自己的资料，后评估成长分析。 | 能否查到来源、页码和播放位置？未启用 AI 时能否正常收集、检索和使用？ |

### 知识库追加的三项选择

用户在第一轮交互稿之后同意以下推荐。字母仅对应那次的三个问题，交接时以这张表的文字为准。

| 问题 | 已确认方向 | 先后顺序 |
| --- | --- | --- |
| 知识库首页 | D，多视图，记住用户的浏览习惯 | 默认混合网格，可切列表、资料夹等。逐步验证书架与其他专业视图 |
| 视频与书籍学习 | C，独立学习工作区，支持笔记、来源、计划、计时、成果和复盘 | 先可阅读和播放，再深化标注与实践。D 中的 AI 转写、总结、问答和学习卡片后续可选 |
| 灵感整理 | D，瀑布流与自由画布都纳入规划 | 先做瀑布流。先保障检索、阅读和追溯，后续再考虑画布拖拽、分组、缩放和连线 |

### 成果复盘与项目的方向

用户在知识库第二轮后同意以下三项推荐。均为产品方向，尚未确认每一项交互细节。

| 主题 | 方向 |
| --- | --- |
| 成果 | 计划可选附文字、照片、视频、音频和文件，逐步形成按时间、项目和主题查看的个人成果集。普通打卡仍可直接完成 |
| 复盘 | 支持极简、日常、深度、自定义。可汇总计划、已保存用时、学习资料、笔记和成果，由用户决定是否带进复盘 |
| 项目 | 按需汇集计划、资料、用时、成果与复盘。普通使用可完全跳过项目。优先用现有页面进入，暂不增加第六个一级导航 |

### 项目文件夹追加选择

用户同意[项目文件夹的基本设计](#项目文件夹提案)。用「接着做」找回上次进展和下一步，按需记录过程、资料、计划与成果。以下三项为后续方向，字母仅对应本轮讨论。

| 主题 | 已确认方向 | 优先顺序 |
| --- | --- | --- |
| 层级 | D，普通文件夹和子项目可并存。需要单独追踪进展时才建子项目 | 先用浅层结构，避免存一份文件也要填项目设置 |
| 查看方式 | E，时间线、日历、看板、文件夹，以及后续的思维导图与自由画布 | 先保证时间线和文件好用。再验证日历与看板，导图和画布后置 |
| AI | D，用户可手选记录或限定到指定项目，结果带出处，尊重私密设置，使用范围由用户控制 | 先保证不用 AI 也能找回原文与整理记录。模型、处理方式和服务商未定 |

## 项目接续与交接

**检验场景**　假设隔两周重新打开「知己 APP 改版」，要找回上次的进展、为什么换了配色、下一步要做什么。需要交给另一个人或工具时，只带出相关内容。以下是本轮交互提案。

**打开项目**　电脑左侧切换项目，右侧看内容。手机从「项目目录」进入子项目。顶部「接着做」只留最近一次有意义的进展和一个下一步，点「核对上次记录」回看原文。在新项目里，先让用户写下第一条想法。

**选择层级**　示例只有「知己 APP 改版」和下一层。「首页设计」「知识库」「计划与计时」各有进展，适合作为子项目。「设计稿」只需要按文件浏览，保持普通文件夹即可。以后需要持续追踪时，可对已有文件夹开启过程记录，保留原有文件和引用。父项目汇总动态时注明来源，计划、附件、已保存用时按原记录去重。

**选择视图**　上一轮的过程、资料、计划、成果回答「记录了什么」。本轮的时间线、日历、看板、文件回答「怎样找回来」。建议正式界面保留一排切换入口，在对应视图内筛选内容，避免把两组各四项堆在一起。想法可以一直留在时间线里。只有明确加入计划，才出现在任务看板上。

### 整理交接的范围

1. **先选内容。** 默认手选，本次勾选的条目逐条可查。选「本项目范围」时只包括当前层可用的记录。父项目可以浏览子项目动态，整理交接时仍需进入目标子项目另选。普通文件夹示例只列文件名和出处，不带出关联的笔记正文。
2. **再选处理方式。** 默认本地整理，按时间和来源列出条目。可选用 AI 生成摘要或回答问题。实际接入前，应列出将处理的文字、去向和用途，排除私密内容、未选原文和附件，允许逐项移除。没有足够依据时直接说明。
3. **核对后再决定用途。** 点「核对」回到依据。更换项目、改变选择范围或撤回时，重置本次模拟授权。交接预览不会自动发给别人。若未来接入外部服务，需另行说明保留和删除规则，不能承诺清空本地预览就能撤回已经发出的资料。

**同一问题的两次检查**　问「为什么用绿色？」。只选「知识库」时，所选两条记录都没提配色，应提示缺少依据。改选「首页设计」后重新授权，才能看到用户暂时保留 E 的布局、沿用知己原主题的决定，并能回查 `f15bb03`。这是对示例交互的检查，真实模型的检索权限和回答质量仍需独立验证。

| 场景 | 电脑端 | 手机端 |
| --- | --- | --- |
| 重开项目，查看上次进展与下一步 | [时间线](design/project-return/desktop-overview.png) | [时间线](design/project-return/mobile-overview.png) |
| 从决定找到当时的首页稿和理由 | [原记录](design/project-return/desktop-source.png) | [原记录](design/project-return/mobile-source.png) |
| 按日期查当天发生的事 | [日历](design/project-return/desktop-calendar.png) | [日历](design/project-return/mobile-calendar.png) |
| 只推进待做的计划，保留历史决定 | [看板](design/project-return/desktop-board.png) | [看板](design/project-return/mobile-board.png) |
| 找一份设计稿 | [文件](design/project-return/desktop-files.png) | [文件](design/project-return/mobile-files.png) |
| 不启用 AI，只选一条记录 | [本地整理](design/project-return/desktop-local.png) | [本地整理](design/project-return/mobile-local.png) |
| 核对本次选择和处理方式 | [范围](design/project-return/desktop-access.png) | [范围](design/project-return/mobile-access.png) |
| 整理知识库的两条记录 | [模拟交接](design/project-return/desktop-brief.png) | [模拟交接](design/project-return/mobile-brief.png) |
| 问配色，只选知识库 | [依据不足](design/project-return/desktop-limited.png) | [依据不足](design/project-return/mobile-limited.png) |
| 问配色，改选首页设计 | [回答与来源](design/project-return/desktop-answered.png) | [回答与来源](design/project-return/mobile-answered.png) |

另见[深色桌面](design/project-return/dark-overview.png)和[320 px 窄屏](design/project-return/narrow-overview.png)。GitHub 保留静态截图。对话中的原型使用仓库已有的设计图与提交摘要，日期取自提交，决定状态按后续反馈补充。看板任务和下一步为示例。模拟问答使用预设内容，未调用模型、读取用户私有资料或改动实际计划。

### 知己 APP 改版交接示例

以下示例由作者按多个模块的公开记录整理，便于复制给后续协作者。与上面的单个子项目交接分开。

> **已实现**　[日历与打卡管理](https://github.com/Hcici2/Zhiji-Gemini-UI-V2/commit/7f95edb0b0bd1ac01825f944bcf86a8bf9d5a54c)已进 main。[计划计时](https://github.com/Hcici2/Zhiji-Gemini-UI-V2/commit/a13f52fecc42f637601521c318812e56fc394832)和[桌面结束操作](https://github.com/Hcici2/Zhiji-Gemini-UI-V2/commit/49d05dddb74b305e8963894830b2602aaae677c6)在 feat/todo-time-tracking 分支，尚未合入 main。
>
> **保留的决定**　[首页暂用 E 布局](https://github.com/Hcici2/Zhiji-Gemini-UI-V2/commit/f15bb03078d3ff300c0d599cb5330cf68affde44)。用户喜欢排版，对候选配色不满意。继续沿用知己浅色和深色主题，主色分别为 `#52A366` 和 `#5BBF74`。酒红未采用，Logo 与最终配色延后。
>
> **历史提案**　[知识库收集与检索](https://github.com/Hcici2/Zhiji-Gemini-UI-V2/commit/18a9037334c467c5f69a7f2bde8d785ec1560cad)、[阅读与学习工作区](https://github.com/Hcici2/Zhiji-Gemini-UI-V2/commit/91515eed42a5c9bdbaf48a91ad3b5f41beb74a61)、[项目文件夹](https://github.com/Hcici2/Zhiji-Gemini-UI-V2/commit/f1d11c46f421198cd5753c9c3f6f3350cc61ce27)已有双端设计稿。最新进展见[双端首批实装](#双端首批实装)。
>
> **当时建议**　回到首页 E。在「继续上次」里给最近活跃的项目留一行，与书籍、视频和笔记共用位置。没有项目就不显示。有活动计时时优先展示当前计划、暂停或继续、结束。保存后可选写一句进展和下一步。再打开时能直接回到那条记录。

## 项目文件夹提案

这一轮的基本设计已确认。具体控件、归档和存储方式仍待评审。新增的层级、视图与权限讨论见[项目接续与交接](#项目接续与交接)。

**用户意图**　为一件事建一个文件夹，从最初的想法到最后的成品都放在里面。过一阵子还能接着做，也能查明某个决定为什么发生。

**建议的入口**　知识库的「新建」保留普通资料夹，增加「项目文件夹」。已有资料夹可以选择「开启过程记录」，先保留现有文件位置和层级。项目也可由首页「继续上次」或相关计划进入。一个文件夹只要求名称，目标、截止日期、阶段、模板都可跳过。这里的文件夹属于知己内部，是否映射电脑磁盘目录另行讨论。

### 打开后先看到什么

| 位置 | 解决的问题 | 建议交互 |
| --- | --- | --- |
| 接着做 | 上次停在哪？ | 展示最近一条有内容的进展与一条可改的下一步。加入今日计划后直接引用这条计划。电脑放右边，手机放上方 |
| 过程 | 走过哪些弯路？ | 默认看近期记录，可展开全部。按时间串起想法、进展、问题、决定、成果和复盘。单独查看想法与决定，能快速找回理由 |
| 资料 | 文件在哪？ | 放入或关联图片、音视频、书籍、文档、网页和已有笔记。后续可建子目录。点一份资料看第一次加入、后来引用、选为成果等记录 |
| 计划 | 接下来做什么？ | 查看相关计划、完成状态和用时。只写一句下一步也可以，明确选择后才加入日历。复用现有计时与结算 |
| 成果 | 做出了什么？ | 允许把已有文件选为成果，保留试稿和原记录。可以顺手写一句复盘，也可稍后再写。全局成果集引用同一份内容 |

### 怎样长期记得下去

1. **只留一个「记一笔」。** 直接写一句或放一份资料即可保存，默认归当前项目和当天。想法、问题、决定等是可选标记，无需先整理目录。长文可关联已有笔记。想法可以原样保留，不自动变成待办。
2. **自动记事实，手写原因。** 在项目里新增资料、确认计划、结束并保存计时、选定成果时可留下简短事件。连续导入可合为一条。普通浏览、打开文件、每次改字、暂停与继续无需刷满时间线。项目外的行为必须先明确关联。一次计划实际用时只算一次。
3. **保留改变主意的过程。** 一条决定可写清选择、理由和依据。后来改变时，追加新记录并标出替代关系。旧结论可回查。正式成果有更新时保留上一版，能查到当时实际使用的文件版本。
4. **一份内容，多处可见。** 一张试拍照可以同时出现在项目资料、当日进展、成果与复盘。引用同一原件，时间线按事件显示。移出项目只解除项目关系。若原件失效，保留文字和出处供重新关联。
5. **做完可以归档。** 建议提供「最初想做什么、关键决定、最终成果、实际投入、留给下次的话」的结项回顾。归档后退出首页的进行中列表，保留搜索和重开。后续可研究带附件清单的 Markdown 导出，便于跨工具交接。归档、导出、版本历史和实际文件系统接入仍为提案。

### 两个检验例子

- **开发知己 APP。** 曾尝试多套配色，后来采用 E 布局与原绿色，Logo 延期。只保留最终图片会丢失原因。建议把这个选择作为一条决定，关联旧稿、新稿和理由。下一条记录再写具体进展。试建时可参考[只写一条决定的文件夹](design/project-folder/mobile-start.png)。
- **老街摄影计划。** 从「用一抹蓝色串起三张图」的想法出发，记录第一次机位太近、看过 08:16 的示范、决定退后两步、完成试拍、选照片、写复盘。用户可以只选一张照片，也可以保留整段经历。

| 本轮交互稿 | 电脑 | 手机 |
| --- | --- | --- |
| 上次进展、下一步、过程时间线 | [电脑](design/project-folder/desktop-timeline.png) | [手机](design/project-folder/mobile-timeline.png) |
| 查找想法、问题与决定 | [电脑](design/project-folder/desktop-decision.png) | [手机](design/project-folder/mobile-decision.png) |
| 浏览项目资料 | [电脑](design/project-folder/desktop-assets.png) | [手机](design/project-folder/mobile-assets.png) |
| 从成品追溯第一次试拍 | [电脑](design/project-folder/desktop-path.png) | [手机](design/project-folder/mobile-path.png) |
| 写一句复盘和下一步 | [电脑](design/project-folder/desktop-memo.png) | [手机](design/project-folder/mobile-memo.png) |
| 查看成果和复盘 | [电脑](design/project-folder/desktop-outcomes.png) | [手机](design/project-folder/mobile-outcomes.png) |

另见[深色模式](design/project-folder/dark-timeline.png)和[窄屏](design/project-folder/narrow-timeline.png)。沿用[第一轮](design/knowledge-v1/prompts.md)与[第二轮](design/knowledge-v2/prompts.md)示例照片。对话中的独立设计稿只模拟新建与切换文件夹、记一笔、选择示例图、看资料历程、标记成果、写复盘与安排下一步。时间为样例。GitHub 保存本文和静态截图。真实文件、长期存储、项目间同步、跨项目统计及系统日历均未接入。

## 知识库第二轮提案

**一个可检验的目标**　读到《观看的距离》第 36 页，记住「门框一旦入画，海就有了远近」。再从摄影课 08:16 的示范里学到退后两步，选一张蓝色木门的照片当参照。去老街实践时，打开一条计划就能查看这三份资料。每个出处都能准确返回。收集到任何一步都可以停下。

本轮把阅读器、视频课和灵感墙放在同一个摄影练习中方便比较。三个页签只服务于演示，产品的全局导航仍按前面的规划讨论。示例中的读本、课程和计划都是虚构的。

| 评审场景 | 电脑端 | 手机端 | 操作和预期 |
| --- | --- | --- | --- |
| 读书 | [分栏](design/knowledge-v2/desktop-reader.png) | [单列](design/knowledge-v2/mobile-reader.png) | 选一句原文，写下个人想法，存入灵感墙。重复保存更新同一份摘抄 |
| 查出处 | [回看原句](design/knowledge-v2/desktop-source.png) | [返回进度](design/knowledge-v2/mobile-source.png) | 从第 37 页回查第 36 页摘抄，原句高亮，可直接继续第 37 页 |
| 视频学习 | [章节和笔记](design/knowledge-v2/desktop-video.png) | [播放与记录](design/knowledge-v2/mobile-video.png) | 点章节或调整进度，输入时锁定时间点。只挑有用的笔记放入灵感墙 |
| 灵感墙 | [多列瀑布流](design/knowledge-v2/desktop-wall.png) | [双列瀑布流](design/knowledge-v2/mobile-wall.png) | 看图、回看视频、跳回原文。切列表或筛选类型后保留已选项 |
| 一次练习 | [左边安排，右边核对](design/knowledge-v2/desktop-compose.png) | [确认练习](design/knowledge-v2/mobile-compose.png) | 点三次「选用」，确认行动与日期后创建一项计划 |
| 查看资料 | [计划详情](design/knowledge-v2/desktop-plan.png) | [计划详情](design/knowledge-v2/mobile-plan.png) | 可以先看参考资料，也可以开始计时。试选新的资料时先保留原选材，确认后再更新 |
| 暂停后回看 | [电脑计时操作](design/knowledge-v2/desktop-paused.png) | [手机计时操作](design/knowledge-v2/mobile-paused.png) | 暂停时仍能继续或结束。结束可仅保存用时，也可保存并完成 |

另有[深色阅读器](design/knowledge-v2/dark-reader.png)、[深色视频课](design/knowledge-v2/dark-video.png)、[深色灵感墙](design/knowledge-v2/dark-wall.png)、[320 px 窄屏灵感墙](design/knowledge-v2/narrow-wall.png)和[示例素材说明](design/knowledge-v2/prompts.md)。

### 有三种位置必须分别保存

| 位置 | 什么时候变化 | 例子 |
| --- | --- | --- |
| 学习进度 | 用户正常阅读、播放时更新 | 已读第 37 页，视频学到 12:30 |
| 摘抄或片段的出处 | 创建记录时保存。只有明确修正来源时才改 | 第 36 页第三句，或 08:16 的示范 |
| 临时回看的位置 | 从计划或灵感墙打开原文后，在当前回看范围内变化 | 回看 08:16 后又拖到 09:00，点「继续上次」仍回 12:30 |

演示用三页固定读本和三幅章节静帧。真实 PDF 需要文件版本、页码、文本与选区。可重排电子书还要保留章节、原句和相邻文字，字号变化后仍能查回。版本不符、同句重复或本机缺原件时保留原摘抄，提示核对或重新关联。避免静默跳错位置。

### 布局和取舍

- **阅读。** 电脑左右分栏，可拖动中间分隔条，键盘方向键也能调节。专注模式收起笔记。手机优先显示正文和翻页，想法与已存摘抄放在下方。交互稿支持选句、调字号和翻页，连续选字、跨页摘抄、软键盘遮挡仍待真机验证。
- **视频。** 章节提供快速定位，笔记保留时间点，倍速只影响观看进度。播放时间不自动折算成练习用时。计划计时单独开始、暂停和结束。具体结算仍以[现有计划计时规则](TODO_REDESIGN_HANDOFF.md)为准。
- **灵感墙。** 建议将它作为集合的一种看法。普通笔记可以留在书中，用户明确选出要使用的几条再展示。墙上的摘抄显示原文、出处和个人想法，视频显示截帧、时间点与笔记。用户切换瀑布流或列表时保持筛选和选择。建议按设备、按资料夹或集合分别记住布局，避免电脑的偏好挤压手机屏幕。
- **计划。** 三份素材共享一次练习。先试选，再确认，保留原资料与笔记。解除全部关联也应保留计划和已记录的用时。墙上资料变化不能无提示删除计划所需的出处。真实接入前仍须处理[两条任务数据路径](#交给后续开发前)。
- **第一轮与本轮如何衔接。** 单条笔记想直接实践，沿用第一轮的「加入计划」。需要比较几份参考资料时用灵感墙选材。无需把所有资料都整理进一面墙。第二轮交互稿集中演示组合路径，一次只演示一个集合与一条计划。

**后续进展**　[项目文件夹](#项目文件夹提案)已用示例照片演示从试拍到成果与复盘。真实媒体导入、不同设备接续和单独保存用时仍需在未来接入时核对。自由画布和 AI 保持后置。

## 知识库第一轮提案

**评审问题**　几周后只记得「门框可以当前景」，忘了课程名称，能否搜回那一句、回到示范画面，并找到当时准备做的练习？

建议用一个知识库承载素材和自己的想法。资料夹回答「放在哪」，类型回答「是什么」，搜索回答「我记得什么」。用户可以在「摄影练习」里同时放视频、录音、书、照片和自己的笔记。资料不必都变成任务，愿意实践时才出现计划和计时。一个只想保存摘抄的人，到保存这一步就能结束。

### 先看这组例子

| 场景 | 电脑 · 1320 px | 手机 · 390 px | 需要评审的行为 |
| --- | --- | --- | --- |
| 混合浏览 | [电脑网格](design/knowledge-v1/desktop-home.png) | [手机网格](design/knowledge-v1/mobile-home.png) | 从「全部」进入，资料夹和类型可叠加筛选，可切换列表 |
| 搜「前景」 | [电脑结果](design/knowledge-v1/desktop-match.png) | [手机结果](design/knowledge-v1/mobile-match.png) | 展示笔记原句、来源和 08:16，保留查找上下文 |
| 打开命中位置 | [左右分栏](design/knowledge-v1/desktop-notes.png) | [上下排列](design/knowledge-v1/mobile-notes.png) | 直接定位画面并突出对应笔记，点击 02:45 可跳到另一条 |
| 加入计划 | [电脑确认](design/knowledge-v1/desktop-confirm.png) | [手机确认](design/knowledge-v1/mobile-confirm.png) | 保留原话，另写「去老街拍三张框景照片」，确认日期后创建 |
| 开始练习 | [电脑计划](design/knowledge-v1/desktop-task.png) | [手机计划](design/knowledge-v1/mobile-task.png) | 可直接开始计时，也可以先回到来源复习 |
| 暂停后回看 | [电脑暂停](design/knowledge-v1/desktop-paused.png) | [手机暂停](design/knowledge-v1/mobile-paused.png) | 在资料页能看到计划名、用时、继续和结束，原笔记可反查计划 |

补充对照有深色模式的[网格](design/knowledge-v1/dark-home.png)与[详情](design/knowledge-v1/dark-notes.png)，以及 320 px 窄屏的[网格](design/knowledge-v1/narrow-home.png)与[详情](design/knowledge-v1/narrow-notes.png)。[示例图与生成说明](design/knowledge-v1/prompts.md)只用于视觉复现，示例书名、课程、文字和用时均为虚构。

### 入口和日常整理

- **电脑**沿用首页左导航，知识库下放收集箱与常用资料夹。顶部搜索和新建，主区默认三列网格。看图时优先展示封面，长标题或搜索结果用列表。打开视频后左边看画面，右边写笔记。缩窄时先收起侧栏，再改成单列详情。
- **手机**从底部「知识库」进入，点标题旁的箭头选资料夹。顶部保留新增、搜索和视图切换，素材双列，笔记排在播放器下方。后续真机重点看键盘弹起后能否同时看到时间点和保存按钮。
- **默认全部，收集箱待整理。** 同一份资料同时出现在全部和收集箱。移入资料夹后离开收集箱，仍可在全部找到。默认放最近新增，重看进度交给首页「继续上次」，避免每次打开都打乱位置。新用户先看到写想法、粘贴链接、导入文件三个入口，可跳过创建资料夹。
- **资料夹和集合分工。** 「新建资料夹」可混放不同类型。每条资料只有一个主要存放位置，可用标签描述多个特征。后续用集合跨资料夹挑选内容，例如「周末选题」引用摄影练习和旅行灵感里的资料。移出集合只断开这一处引用。首轮原型仅演示选择已有资料夹。
- **保留旧入口的职责。** 收藏网址可作为资料来源，常用工具保留快捷打开。附件管理继续负责存储占用、引用、找回和清理。旧笔记的置顶、版本、冲突、回收站和导出能力应保留，安放位置待设计。

### 保存时让用户知道存了什么

| 收集方式 | 建议保存的内容 | 找不到原件时 |
| --- | --- | --- |
| 写灵感、摘抄 | 允许无标题，以首行识别。摘抄另存来源和自己的想法 | 保留文字，允许补来源 |
| 粘贴网址、外部平台分享 | 默认仅保存链接、可选标题和备注。明确显示「仅存网址」 | 保留原地址与备注，可换链接。平台不支持跳转时提示手动定位 |
| 导入图片、书籍、音视频 | 明示「导入副本」和大小，重复文件先提示打开已有资料，允许用户判断是否另存版本 | 区分尚未传到本机、读取失败和已删除。保留笔记，提供重新关联 |
| 引用本机大文件 | 后续在支持持续访问的平台提供，标明「引用原文件 · 仅本机」 | 重选文件前核对版本，避免把旧笔记跳到错误片段 |

文件名相同不足以判定重复。删除资料前应列出受影响的笔记和计划，分开执行移出集合、移入回收站、永久清除。解除本机引用不删除用户磁盘上的文件。私有媒体不默认上传、转写或发给 AI。

### 搜索与来源

1. 优先搜索标题、标签、备注、自己的笔记与摘抄。展示命中片段、资料名和位置。没结果时显示当前筛选范围，允许清除筛选。返回时还原关键词和浏览位置。
2. 音视频记录时间点。**第一次输入有效文字时锁定位置**，继续播放或拖动进度不改变这条草稿的出处。清空后重新输入可重新定位。例子中在 06:36 开始写，拖回 00:00 再保存，回看仍到 06:36。
3. 书籍先验证 PDF 页码和选中文字，再试可重排电子书的章节、段落和上下文。照片可保留图注，网页可保留引用段落。内容换版、页码变化时展示原摘抄供核对。
4. 区分最近播放位置与固定笔记位置。点「继续上次」回到个人进度，点搜索结果或计划来源回到当时的片段。只回看片段时应提供「回到上次进度」。
5. 文档正文、OCR、字幕、转写和语义查询分阶段验证。只搜过用户笔记时，就写清楚范围。没有字幕或转写时不声称搜过音视频原话。关闭 AI 仍可保存、搜索和回到原文。

### 从一条笔记到一次练习

- 选择「加入计划」后分别显示来源原句和可编辑的行动名称。例子里的行动名称是预填样例，实际可由用户自己写。确认前不创建计划。确认后原按钮改成「查看计划」，防止重复点击生成多条待办。已有计划的关联入口和其他日期选择待评审。
- 播放和计划计时独立。一节 24 分钟的视频，看了 8 分钟，主动计时练习 15 分钟，暂停 3 分钟，复盘中本次计划用时为 **15 分钟**。打开多份参考资料也只计算一次。结束可仅保存用时或保存并完成，保留现有放弃确认。
- 复盘先列已保存用时和行动，再提供返回来源的入口。加一句自己的观察，例如「离门框远一步，前景就不会挡住树冠」。复盘正文由用户选择是否带入笔记和私有来源。

### 交给后续开发前

**现有代码存在两条任务路径。** [笔记详情](../src/views/KnowledgeDetailView.vue)调用 `addStandaloneTask`，写入带 `linkedNoteId` 的 `standaloneTasks`，由 `allActions` 展示。新版日历使用 `todoHabits`，计时按 `todoId` 查找计划。详见[状态管理](../src/store/useZhijiStore.ts)、[类型](../src/types.ts)及[计时交接](TODO_REDESIGN_HANDOFF.md)第四、五节。

建议让新确认的练习对应一个可计时的日历计划。计划与资料之间保留稳定的资料、笔记、位置和版本关联，不按标题或数组顺序找回。旧任务继续可读，先核对重复项、备份和回退办法，再单独决定是否迁移。验收时核对日历当天只有一项、从计划能返回原片段、保存的用时只出现一次、删除来源不连带清除计划用时。

**本轮范围**　对话中的独立交互稿演示灵感、链接与示例视频收集、资料夹、关键词命中、时间点笔记、加入单次计划、正计时及保存回看。GitHub 保存本文与静态截图。演示用静帧和模拟进度，未做真实导入、读写私人文件、跨设备同步、系统通知或应用数据迁移。原应用功能不变。

**接续情况**　[第二轮](#知识库第二轮提案)已用固定页码演示从摘抄回到原句。「只存一张图」以及更换设备后找回自己的摘抄仍待验证。

## 产品蓝图与工作流程（规划中）

以下是优先验证的提案。它们不等于已经开发的功能或首版必须上线的清单。

| 模块 | 主要工作 | 与其他模块的关系 |
| --- | --- | --- |
| 今天 | 当前事项、今天的安排、速记、继续上次、足迹、今日回顾 | 展示已有计划和资料，避免重复创建记录 |
| 计划 | 单次待办、周期习惯、日历、计时、计划管理与统计 | 计划可关联资料。长期目标可以后置，简单待办无需先建目标 |
| 知识库 | 笔记、灵感、摘抄、图片、音视频、书籍、网页、文档 | 收集 → 找回 → 阅读或播放 → 做笔记 → 付诸行动 |
| 复盘 | 极简、日常与深度回顾，日周月年、项目与自定义模板 | 带入实际记录，由用户确认是否把改进措施加入计划 |
| 我的 | 个人空间、成长数据、资料管理、账号与偏好 | 成长数据提供时间分配、计划执行、习惯趋势、阅读和知识成果、历史足迹。不用记录数量直接推断能力提升 |

- **导航提案**。电脑使用可折叠侧栏、常用收藏与顶部工具栏。手机第五项已选「我的」，成长数据从个人页进入。见[我的与三种使用情境](#我的与三种使用情境)。
- **公共操作**。搜索可跨内容、计划与复盘。创建按当前页面提供常用操作。活动计时跨页保留，结束后确认保存、完成或打卡、返回、放弃。资料引用同一条计时，累计时只算一次。
- **资源边界**。网页资料可以归入知识库，常用工具保留启动入口。附件管理负责真实文件、占用与引用关系。移出集合、删除笔记、删除原文件是不同操作。
- **存储提案**。本地优先，支持可导出和迁移。比较导入副本、引用原文件与仅存链接。文件移动可重新定位，跨端缺少原件时明确说明。元数据、缩略图、原件分开考虑。私人内容不默认上传或转写。
- **检索路线**。标题、标签、备注等 → 可解析正文及页码 → OCR、字幕、音视频转写及时间点 → 可核对出处的语义查询。清楚标示未索引、处理中和失败的情况。
- **浏览提案**。网格、列表、阅读分栏、灵感板、书架按场景取舍。先验证文件预览、来源和多处引用，再决定更复杂的编辑能力。

### 四条关键路径

1. **随手记录**。直接输入想法 → 保存到收集箱 → 稍后加标签、整理成笔记或创建计划。允许无标题，尽量减少必填项。
2. **素材收集**。系统分享、粘贴或拖入 → 明确链接或文件 → 可选备注 → 保存 → 可以再次找到。保存链接不承诺拥有离线副本。
3. **学习执行**。从计划进入资料 → 恢复进度 → 用户选择是否计时 → 记下带来源的摘抄或时间点 → 结束并保存。书籍阅读进度与当日计时目标分别标注。
4. **日终回顾**。查看当天足迹 → 带入真实时间、完成事项与笔记 → 记录收获 → 处理未完成事项 → 确认明天的计划。尊重用户隐藏私人记录的选择。

### 首页评审清单

- 正常无计时、运行、暂停、完成全部计划、新用户空白、晚间回顾。没有计时就让出空间，暂停后仍能直接结束。首屏能否找到创建、继续或回顾入口？
- 当前任务使用的书籍或视频直接从任务区打开，「继续上次」优先显示其他内容。速记不被长清单推到找不到的位置。
- 检查桌面默认 1320 × 840 和最小 960 × 640、手机窄屏、安全区、键盘遮挡、长标题、深浅主题。图片稿只能用来评审静态设计，交互、对比度和实际尺寸需要在后续实现里验证。
- 视觉方向通过后再定颜色、字体、间距、图标、按钮、选择器、弹窗、侧栏与移动抽屉的一致规范。未确定的视觉稿不能作为既有主题的替换指令。

## 已有工程基线

记录时工作分支为 `feat/todo-time-tracking`。以下为历史提交与验证范围。交接时请重新检查 `git status -sb` 和 `git log -3 --oneline`。

| 版本 | 已完成内容 |
| --- | --- |
| `7f95edb` | 日历改版已合入 main。默认六周月历、周历、年览、农历节气节日、年月快选、当日事项、管理和打卡统计。年与重复周期选择器曾因原生长列表体验不佳而调整。 |
| `a13f52f` | 计划正倒计时、暂停和恢复、目标、用时记录、统计、复盘与 Android 通知操作。 |
| `49d05dd` | 首页、顶栏、事项详情和计时面板均可结束计时。桌面日历与清单并排，手机保留单列。计时分支尚未合入 main。 |

此前在隔离网页中验证过桌面运行、暂停、继续、结束、仅保存、保存并完成和统计联动。Medium_Phone 核对过移动布局与剩余目标。上次桌面检查没有运行 Windows Tauri 原生程序。网页、Android 实时预览包和离线包的数据来源各自独立。计时通知与事项定时提醒是两件事。

**实施前先梳理的数据问题**。在 `src/store/useZhijiStore.ts` 中，首页待办数根据当天的 `todoHabits` 计算，精选复盘勾选项源于复盘内部，`actionCompletionRate` 根据 `allActions` 计算。三个口径不等价。计划用时和所有专注也有不同范围。应先确认关联标识、日期、去重、历史迁移与统计文案，保护旧笔记、附件和计时记录。

## 决策变更记录

| 顺序 | 结论 | 状态 |
| --- | --- | --- |
| 01 | 从复盘主导的总览转向面向公众的今日工作台，整体规划、分模块推进 | 方向确认 |
| 02 | 多来源知识库，基础预览走向深度学习，灵活组织，AI 自选 | 方向确认 |
| 03 | 五模块、三项全局操作、四条关键路径 | 进入设计验证 |
| 04 | 首轮三套配色均未接受，用户要求重新设计，Logo 延后 | 已否决与延期 |
| 05 | 第二轮 D、E、F 试验不同的色彩和排版 | 历史对照 |
| 06 | 用户暂选 E 双端布局，颜色沿用原应用，酒红未采用。Logo 与新品牌色延期。产品方案在 GitHub 以可编辑的 Markdown 供不同 AI 工具接续 | 当前暂定 |
| 07 | 经用户同意继续讨论知识库。提交[第一轮提案](#知识库第一轮提案)供评审，覆盖混合资料、搜索定位、笔记、计划和复盘。具体交互尚未确认，应用代码未改 | 待评审 |
| 08 | 用户同意[多视图、学习工作区、瀑布流先于自由画布](#知识库追加的三项选择)三项推荐。AI 深度功能保留为可选后续项 | 方向确认 |
| 09 | [第二轮提案](#知识库第二轮提案)演示书摘、视频片段、图片共同用于一次练习，区分回看与学习进度。页面细节和后续成果复盘仍待评审 | 设计阶段 |
| 10 | 用户同意[长期成果集、多种复盘模式、可选项目空间](#成果复盘与项目的方向) | 方向确认 |
| 11 | 用户提出用一个文件夹记录一件事的整个过程、想法和内容。[项目文件夹提案](#项目文件夹提案)试验过程、资料、计划、成果四个视图和接续入口 | 需求已记录，方案待评审 |
| 12 | 用户同意项目文件夹的基本设计及[普通文件夹与子项目、多视图、限定范围的可选 AI](#项目文件夹追加选择)。先用浅层结构、时间线和文件，导图与画布后置 | 方向确认 |
| 13 | [项目接续与交接](#项目接续与交接)使用实际提交演示重开项目、追溯决定、手选交接、本层范围和缺少依据时的处理。建议下一步回到首页 E 验证接续与计时 | 交互提案，未接入应用 |
| 14 | 用户同意回到 E 布局与原主题，按初次使用、日常、专注中、已暂停和晚间五种情况评审电脑与手机首页 | 评审方向确认 |
| 15 | [首页五种状态](#首页五种状态)演示项目接续、打开资料时保留计时、结束后留下一步与晚间复盘。项目优先、计时期间暂收日期条、复盘前移仍需反馈 | 交互提案，未接入应用 |
| 16 | 用户同意默认首页可自定义、自动变化保持有限、AI 按需调用三项建议 | 方向确认 |
| 17 | [首页自定义与日终收尾](#首页自定义与日终收尾)试验双端单独调序、隐藏模块、只记一笔、只读书和未完成计划选择性续办。建议复盘保持原位，计划跨天规则另行核对 | 交互提案，未接入应用 |
| 18 | 用户同意区分待办、习惯、目标和项目，提供可选数量进度与自定义单位，按事项性质处理跨天接续，以一个月学习案例检验关联 | 方向确认 |
| 19 | [一个月的摄影学习计划](#一个月的摄影学习计划)试验从资料到执行、计时、次日接续、成片与复盘的过程。记录时区分新增量和当天累计量，数量、打卡、成果与用时分别核算 | 交互提案，未接入应用 |
| 20 | 用户同意回到现有日历，评审计划主页面、全部事项、我的目标、关联项目及统计，普通待办保持简单 | 评审方向确认 |
| 21 | [计划主页面](#计划主页面)试验双端入口、仅标题新建、临时计时、暂停后跨页结束、明日续办与多周期用时。目标和项目入口的位置、删除后历史处理仍待反馈 | 交互提案，未接入应用 |
| 22 | 用户同意继续整体规划。用两天的案例把首页、计划、知识库、项目、复盘与成长连起来，检查入口和优先级 | 评审方向确认 |
| 23 | [全局导航与跨页流程](#全局导航与跨页流程)试用五个入口与可选的项目文件夹，区分资料引用、真实投入和复盘保存时的内容。记录旧入口去向和[首版取舍](#首版取舍) | 交互提案，未接入应用 |
| 24 | 用户选择手机底栏第五项「我的」。此前第五项为「成长」的方案退为历史稿，成长能力保留 | 已确认 |
| 25 | [我的与三种使用情境](#我的与三种使用情境)试验个人页、空白首屏、日常记录、升级后核对旧资料与暂停计时。个人页内部布局和升级流程待评审 | 交互提案，未接入应用 |
| 26 | 用户同意继续统一 UI 设计规范，要求电脑端和手机端一起设计 | 评审方向确认 |
| 27 | [双端统一界面规范](#双端统一界面规范)把原绿系、排版和控件整理成[可读参数](design/ui-system/tokens.json)，对照双端首页、年月与重复周期、跨页结束计时、播放和状态反馈 | 尺寸、配色分工和控件行为待评审，未接入应用 |
| 28 | 用户明确易用性优先于独特风格。整合四份材料形成[知己 UI 设计规范 V1.1](design/ui-system/README.md)，补充首行对齐、按内容分栏、触控与失败恢复、真实任务试用 | 设计依据已更新，具体参数待实测，未改应用 |
| 29 | 用户同意继续以公共组件评审电脑和手机的交互与配色 | 确认继续设计评审 |
| 30 | [五组公共组件](design/ui-system/components/README.md)串起同一项目的计划、日期、资料、失败恢复和计时笔记。记录了跨页直接结束、保存汇总与原件找回的检查结果 | 浏览器交互提案，待用户试用，未改应用 |
| 31 | 用户明确只保留原应用的视觉风格，重新设计信息布局并进入正式开发。沿用绿系、圆角与轻阴影，保留规范和旧稿 | 已确认，撤回原样保留旧首页和悬浮底栏的理解 |
| 32 | [双端首批实装](#双端首批实装)覆盖今天、计划、知识库、复盘和我的，增加项目资料关联、计时成果、下一步和日复盘 | 已开发，见本分支代码和实测范围，后续能力分批推进 |
| 33 | 用户同意继续深入知识库和项目文件夹。先实现浅层子项目、时间线、成果和计划接续。继续遵循原应用风格 | [第二批实装](#项目文件夹第二批实装)，首批页面与资料继续兼容 |
| 34 | 用户希望知识库像计划页一样精简。移除首页分类管理、标签管理和复杂筛选。保留旧数据、搜索和收起的排序。补上真实文件、网址、PDF 页码和音视频标记 | [知识库第三批实装](#知识库第三批实装)，旧图中的手机布局切换和管理工具栏已撤下 |
| 35 | 用户要求空计划日清爽，并继续双端资料详情设计。空白日收起统计和足迹，新增笔记首次保存才入库。电脑并排阅读与记录，手机按需展开 | [实装与测试](#计划空白日与资料阅读实装)，原文件导入、进度和标记继续兼容 |
| 36 | 继续完善双端项目文件夹，空白时收起统计和空面板。普通资料夹整理原件，子项目单独跟踪，手选本层记录生成本地交接文本 | [项目资料夹与本地交接](#项目资料夹与本地交接)，资料夹采用单层。交接范围和入口待试用反馈 |
| 37 | 将空白日的精简原则用于「今天」。隐藏空统计与空栏，长清单优先显示未完成项，保留速记、复盘、计时和资料接续 | [今天首页精简实装](#今天首页精简实装)，默认预览数量待试用反馈 |
| 38 | 用户同意推进复盘。自动汇总当天的计划、用时、项目、资料与灵感，手选内容写入。问题与明天按需填写。空白日隐藏足迹 | [每日复盘与足迹引用](#每日复盘与足迹引用)，历史检索独立，暂不自动创建明日计划 |
| 39 | 用户同意继续整理双端「我的」、成长数据和设置。个人页按内容显示摘要，月度追溯投入和进展，年度查看复盘，备份标明实际合并范围 | [我的与成长数据实装](#我的与成长数据实装)，下一轮核对五个分区的一致性 |
| 40 | 用户同意继续全局检查。统一主页面标题和工具区域，精简无数据时的统计、搜索与复盘详情，保留旧空白笔记的找回路径 | [五区界面与跨页使用](#五区界面与跨页使用)，记录双端项目流程与可重复的浏览器回归测试 |
| 41 | 用户要求全面检查、用真实操作记录验证双端互通，并核对仍未完成的方案。统一同步路径，移除模拟成功提示，补齐计划、打卡、备份预览和恢复 | [双端实测及待办](#双端互通与待办清单)，区分实测、未验、延期与未定内容 |
| 42 | 继续双端实用性检查。阅读器、计划计时窗和今天支持换设备继续。原件需主动上传，阅读位置随记录同步，计时先暂停再接收 | [实测与剩余范围](#双端互通与待办清单)及[操作说明](PRODUCT_MANUAL.md#换设备继续用) |
| 43 | 继续双端可靠性验证。笔记草稿按资料独立暂存，回收站同步可恢复的已同步版本，计划统计按实际工作片段核对重叠，「我的」展示本机文件占用 | [双端实测与待办](#双端互通与待办清单)及[恢复操作](PRODUCT_MANUAL.md#草稿误删与重叠用时) |
| 44 | 继续检查双端误删与恢复。计划随打卡回收，用时单独恢复。长篇复盘按原文分别保留本机草稿，原文变化后可对照另存。收起模板工具，去掉手机回收站重复标题和计划重复备注，修正长文创建时间的时区显示 | [双端验证与缺口](#双端互通与待办清单)及[操作说明](PRODUCT_MANUAL.md#草稿误删与重叠用时) |
| 45 | 项目表单按编辑对象暂存，收到同字段变更后手动核对，误删后可恢复并接着写。项目支持归档、重开、结项回顾和归档时的统计，重开不覆盖旧记录 | [双端验证与缺口](#双端互通与待办清单)及[项目使用说明](PRODUCT_MANUAL.md#项目从开始到结项) |
| 46 | 逐份验证项目附件、跨端进度、手动补回和删除恢复。修复先恢复附件再恢复笔记时可能丢失引用的问题。资料页提供恢复附件入口。项目和知识库的文件副标题统一为类型及进度或大小 | [双端验证与缺口](#双端互通与待办清单)及[换设备继续用](PRODUCT_MANUAL.md#换设备继续用) |
| 47 | 资料和项目合并可独立判断的字段及两边追加的成员与附件。相互覆盖的修改留待本人核对，账号页直接展示冲突的下一步等差异。原件中断重开可看进度。模拟器验证至 256 MiB | [双端验证与缺口](#双端互通与待办清单)及[离线修改](PRODUCT_MANUAL.md#两端离线修改同一份内容) |
| 48 | 手机系统分享先确认再保存，电脑按拖放位置导入。统一普通速记与本机草稿，保留项目独立输入。收集箱可批量整理并关联项目，移回时保留关联。原件按需传输 | [实测记录](#按实际操作验证)及[使用步骤](PRODUCT_MANUAL.md#快速收集与整理) |

后续每次形成新结论，在此追加「用户反馈、受影响的页面、采用或撤回的决定、对应稿件或提交」。同步更新顶部的当前阶段。用户的新指示优先于本文，未确认的建议保留为提案。
