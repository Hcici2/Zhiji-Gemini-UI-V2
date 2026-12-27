import type { ActionItem, FocusSessionLog, ReviewEntry, ReviewTemplate, TodoHabitItem } from '../../types'
import { countRealCharacters, estimateReadMinutes, getIsoWeekLabel, shiftDateStr } from '../../utils/date'

export const reviewTemplates: ReviewTemplate[] = [
  {
    id: 'tpl-daily',
    name: '每日微复盘',
    description: '5 分钟轻量收尾：今日进展、精力观察与明日最重要一件事',
    period: '日复盘',
    topic: '收集箱',
    insightPlaceholder: '今天最有价值的一次觉察或决定是什么？',
    sections: [
      { heading: '一、今日关键推进', placeholder: '记录今天真正推动进度或让你感到充实的 1-3 件事…' },
      { heading: '二、卡点与精力观察', placeholder: '哪个时间段专注度最高？哪里出现了分心或阻力？' },
      { heading: '三、明日最重要一件事', placeholder: '如果明天只完成一件事就能算成功，它会是什么？' }
    ],
    defaultTags: ['每日复盘', '精力管理'],
    isBuiltin: true
  },
  {
    id: 'tpl-weekly',
    name: '周度深度复盘（GRAI）',
    description: '回顾目标、评估结果、分析原因并提炼可复用的行动规律',
    period: '周复盘',
    topic: '项目复盘',
    insightPlaceholder: '提炼本周最重要的一条方法论或决策洞察…',
    sections: [
      { heading: '一、本周核心洞察', placeholder: '跳出琐碎事务，本周认知上最大的收获是什么？' },
      { heading: '二、项目推进与踩坑记录', placeholder: '哪些决策带来了正反馈？踩了什么坑，下次如何规避？' },
      { heading: '三、下周聚焦方向', placeholder: '收敛精力，下周最重要的 3 个推进重点…' }
    ],
    defaultTags: ['周复盘', '方法论', '认知迭代'],
    isBuiltin: true
  },
  {
    id: 'tpl-reading',
    name: '读书与输入复盘',
    description: '从阅读中抽取核心观点，连接个人经历与现实行动',
    period: '周复盘',
    topic: '读书笔记',
    insightPlaceholder: '这本书最颠覆或印证你原有观念的一句话是什么？',
    sections: [
      { heading: '一、核心框架拆解', placeholder: '用自己的语言概括作者最底层的逻辑结构…' },
      { heading: '二、与我当下的连接', placeholder: '书里的哪个视角可以直接用来解决我现在面临的问题？' },
      { heading: '三、最小行动实验', placeholder: '未来 7 天内，我准备把书里的哪一个小建议落到日常里？' }
    ],
    defaultTags: ['读书笔记', '知识内化'],
    isBuiltin: true
  },
  {
    id: 'tpl-monthly',
    name: '月度总结与校准',
    description: '盘点整月目标达成度、注意力流向与核心习惯节奏',
    period: '月度总结',
    topic: '思维模型',
    insightPlaceholder: '如果用一句话概括这个月，你会写下什么？',
    sections: [
      { heading: '一、月度目标与里程碑回顾', placeholder: '对照月初设定的核心目标，完成了哪些，哪些需要调整？' },
      { heading: '二、高频精力消耗源与修复方式', placeholder: '什么让你持续高能？什么在悄悄消耗你的注意力？' },
      { heading: '三、下月节奏校准', placeholder: '下个月需要停止做、继续做、开始做的三件事…' }
    ],
    defaultTags: ['月度总结', '目标校准'],
    isBuiltin: true
  }
]

function computeRealMetrics(entry: Omit<ReviewEntry, 'wordCount' | 'readMinutes'>): ReviewEntry {
  const parts: string[] = [entry.title, entry.insight]
  for (const s of entry.sections) {
    parts.push(s.heading, ...s.paragraphs)
    if (s.subitems) {
      for (const sub of s.subitems) {
        parts.push(sub.title, sub.body)
      }
    }
  }
  const wordCount = countRealCharacters(parts.join(''))
  return {
    ...entry,
    wordCount,
    readMinutes: estimateReadMinutes(wordCount)
  }
}

/**
 * 基于当前真实本地日期动态生成合成演示数据，确保任何日期打开都有真实的日历与统计闭环。
 * 严格使用虚构示例内容，不冒充真实用户历史。
 */
export function createDemoSeedData(todayStr: string): {
  reviews: ReviewEntry[]
  standaloneTasks: ActionItem[]
  focusSessions: FocusSessionLog[]
  todoHabits: TodoHabitItem[]
} {
  const d0 = todayStr
  const d1 = shiftDateStr(todayStr, -1)
  const d2 = shiftDateStr(todayStr, -2)
  const d4 = shiftDateStr(todayStr, -4)
  const d7 = shiftDateStr(todayStr, -7)
  const d10 = shiftDateStr(todayStr, -10)
  const d14 = shiftDateStr(todayStr, -14)
  const d21 = shiftDateStr(todayStr, -21)
  const d32 = shiftDateStr(todayStr, -32)
  const d46 = shiftDateStr(todayStr, -46)

  const rawReviews: Omit<ReviewEntry, 'wordCount' | 'readMinutes'>[] = [
    {
      id: 'rev-demo-weekly-latest',
      slug: `${d0}-weekly-system`,
      title: '个人知识体系重构与每周复盘闭环实践',
      period: '周复盘',
      topic: '项目复盘',
      date: d0,
      createdAt: `${d0}T09:30:00`,
      updatedAt: `${d0}T14:20:00`,
      weekLabel: getIsoWeekLabel(d0),
      excerpt: '本周聚焦于个人知识空间与复盘工作流解耦。核心体会：收集不等于消化，记录不等于行动，复盘的价值在于把散落经验提炼成可复用的决策模型。',
      insight: '真正有效的复盘不是流水账，而是提炼出“在特定场景下，做出了什么决策，导致了什么结果，以及下一次如何优化”的闭环机制。',
      sections: [
        {
          id: 'sec-insight',
          heading: '一、本周核心洞察',
          paragraphs: [
            '在持续打磨个人知识库的过程中，我越来越清晰地意识到“收集不等于消化，记录不等于行动”。过去常常花大量时间调整目录层级，却很少回头检视旧笔记如何影响今天的判断。',
            '把每日复盘与任务执行放到同一条工作流后，记录阻力明显下降：每天收尾前用 10 分钟对照行动项和真实用时做轻量整理，周末自然就能长出高质量的周度洞察。'
          ]
        },
        {
          id: 'sec-pitfall',
          heading: '二、项目推进与踩坑记录',
          paragraphs: [
            '围绕知识库界面升级与日常整理流程，本周完成了导航收敛与数据口径校准，也复盘出两个典型误区：'
          ],
          subitems: [
            {
              id: 'sub-1',
              title: '1. 信息架构的“重构与解耦”',
              body: '将临时性项目与长期领域主题彻底分离，一级导航只保留高频核心空间，避免一打开软件就被过多分散入口干扰注意力。'
            },
            {
              id: 'sub-2',
              title: '2. 踩坑记录：虚假数据与过度工具化',
              body: '误区：早期为了界面饱满引入了固定演示统计数字，反而削弱了软件的可信度。解决方式：所有计数、字数、热力图与连续天数严格由真实记录实时计算。'
            }
          ]
        },
        {
          id: 'sec-next',
          heading: '三、下周聚焦方向',
          paragraphs: [
            '下周继续打磨知识库阅读体验、任务执行历史与附件预览关联，保证每一条记录从收集、整理到回顾都顺畅无阻。'
          ]
        }
      ],
      actions: [
        { id: 'act-1', text: '完成新版导航结构与深浅色主题视觉验收', done: true, dueDate: d0, completedAt: d0 },
        { id: 'act-2', text: '归档上月收集箱中未分类的 12 条摘录', done: true, dueDate: d1, completedAt: d1 },
        { id: 'act-3', text: '沉淀 3 个高频决策思维模型卡片', done: false, dueDate: shiftDateStr(d0, 3), completedAt: null },
        { id: 'act-4', text: '固定每周日晚 21:00 进行 20 分钟周复盘', done: false, dueDate: shiftDateStr(d0, 6), completedAt: null }
      ],
      tags: ['知识体系', '认知迭代', '方法论', '复盘思维'],
      mood: 5,
      energy: 4,
      depth: 'deep',
      pinned: true,
      linkedIds: ['rev-demo-mvp', 'rev-demo-pdca']
    },
    {
      id: 'rev-demo-daily-1',
      slug: `${d1}-daily-flow`,
      title: '日复盘：上午 90 分钟专注块带来的心流观察',
      period: '日复盘',
      topic: '收集箱',
      date: d1,
      createdAt: `${d1}T21:10:00`,
      updatedAt: `${d1}T21:25:00`,
      weekLabel: getIsoWeekLabel(d1),
      excerpt: '上午连续完成两个 45 分钟深度工作区块，顺利推进核心文档梳理；下午精力下降时没有硬撑，通过 20 分钟快走迅速恢复了判断力。',
      insight: '保护好上午前两小时不被碎片消息打断，一天最难的创造性工作通常就能稳步落地。',
      sections: [
        {
          id: 'sec-d1-1',
          heading: '一、今日关键推进',
          paragraphs: [
            '集中整理了近期功能边界清单，明确了“先修基础数据可靠性、再推进全局视觉与导航”的顺序，减少了返工成本。'
          ]
        },
        {
          id: 'sec-d1-2',
          heading: '二、精力与节奏记录',
          paragraphs: [
            '09:00–11:15 状态最佳；15:00 出现明显倦意，出门散步后重新进入阅读与整理状态。'
          ]
        }
      ],
      actions: [
        { id: 'act-d1-1', text: '核对日历跨月与闰年边界测试样例', done: true, dueDate: d1, completedAt: d1 },
        { id: 'act-d1-2', text: '明日上午先完成草稿防丢失校验再处理杂事', done: true, dueDate: d0, completedAt: d0 }
      ],
      tags: ['每日复盘', '深度工作', '精力管理'],
      mood: 4,
      energy: 4,
      depth: 'deep',
      linkedIds: ['rev-demo-weekly-latest']
    },
    {
      id: 'rev-demo-daily-2',
      slug: `${d2}-daily-modular`,
      title: '随笔：把复杂系统拆成小而美的独立模块',
      period: '日复盘',
      topic: '思维模型',
      date: d2,
      createdAt: `${d2}T20:40:00`,
      updatedAt: `${d2}T20:55:00`,
      weekLabel: getIsoWeekLabel(d2),
      excerpt: '整理状态层与组件依赖时的体会：解耦不只是代码洁癖，更是为了降低未来每一次演进的心理门槛。',
      insight: '好架构的本质不是炫技，而是让三个月后的自己依然敢于从容修改。',
      sections: [
        {
          id: 'sec-d2-1',
          heading: '今日观察',
          paragraphs: [
            '将样式变量、日期算法、持久化服务与页面视图分离之后，不仅测试变简单了，深浅色主题和响应式适配也能一次到位。'
          ]
        }
      ],
      actions: [
        { id: 'act-d2-1', text: '梳理深浅色 CSS 变量与组件边界文档', done: true, dueDate: d2, completedAt: d2 }
      ],
      tags: ['系统思考', '持续迭代', '知识管理'],
      mood: 4,
      energy: 4,
      depth: 'note',
      linkedIds: ['rev-demo-weekly-latest']
    },
    {
      id: 'rev-demo-mvp',
      slug: `${d4}-product-mvp`,
      title: '本地知识库 MVP 验证与真实交互摩擦复盘',
      period: '周复盘',
      topic: '项目复盘',
      date: d4,
      createdAt: `${d4}T19:00:00`,
      updatedAt: `${d4}T19:45:00`,
      weekLabel: getIsoWeekLabel(d4),
      excerpt: '连续两周在真实工作流中重度使用本地知识空间，梳理出检索、筛选、计时与复盘之间最影响手感的 4 处细节。',
      insight: '用户最先感受到的不是底层有多复杂，而是打开软件 3 秒内是否顺手、安心、无干扰。',
      sections: [
        {
          id: 'sec-mvp-1',
          heading: '一、真实使用反馈',
          paragraphs: [
            '本地优先带来的秒开体验非常安心，但在多模块来回切换时，顶栏操作分散和重复按钮容易让人分神。'
          ]
        },
        {
          id: 'sec-mvp-2',
          heading: '二、收敛方案',
          paragraphs: [
            '统一全局搜索入口、统一新建入口、收拢侧边栏为“总览首页 + 知识管理 + 个人成长 + 底部固定区”四段结构。'
          ]
        }
      ],
      actions: [
        { id: 'act-mvp-1', text: '整理统一全局顶栏的快捷操作清单', done: true, dueDate: d2, completedAt: d2 }
      ],
      tags: ['产品复盘', 'MVP实践', '交互设计'],
      mood: 4,
      energy: 4,
      depth: 'deep',
      linkedIds: ['rev-demo-weekly-latest']
    },
    {
      id: 'rev-demo-naval',
      slug: `${d7}-reading-leverage`,
      title: '《纳瓦尔宝典》精读：杠杆、专长与判断力复盘',
      period: '周复盘',
      topic: '读书笔记',
      date: d7,
      createdAt: `${d7}T16:15:00`,
      updatedAt: `${d7}T17:00:00`,
      weekLabel: getIsoWeekLabel(d7),
      excerpt: '拆解代码与内容这两类无许可杠杆的复利特征，对照自身日程分配，识别并减少低复利的碎片忙碌。',
      insight: '判断力比单纯的忙碌更稀缺；提升判断力最稳健的途径，就是长期记录并回看自己的关键决策。',
      sections: [
        {
          id: 'sec-nav-1',
          heading: '一、无许可杠杆的核心启发',
          paragraphs: [
            '每写下一篇结构清晰的思考总结、每打磨一个可长期复用的工作流，都是在为未来的自己积累复利资产。'
          ]
        },
        {
          id: 'sec-nav-2',
          heading: '二、日程行动映射',
          paragraphs: [
            '每周固定留出两个无会议的半天，专门用于深度阅读、写作和核心项目推进。'
          ]
        }
      ],
      actions: [
        { id: 'act-nav-1', text: '在周日程中锁定周三、周六上午为深度创造块', done: true, dueDate: d4, completedAt: d4 },
        { id: 'act-nav-2', text: '整理近半年 5 个重要决策的因果复盘', done: false, dueDate: shiftDateStr(d0, 5), completedAt: null }
      ],
      tags: ['阅读笔记', '商业思维', '认知提升', '长期主义'],
      mood: 5,
      energy: 5,
      depth: 'deep',
      linkedIds: ['rev-demo-pdca']
    },
    {
      id: 'rev-demo-antifragile',
      slug: `${d10}-reading-antifragile`,
      title: '《反脆弱》与《原则》交叉笔记：构建个人韧性系统',
      period: '周复盘',
      topic: '读书笔记',
      date: d10,
      createdAt: `${d10}T20:00:00`,
      updatedAt: `${d10}T20:35:00`,
      weekLabel: getIsoWeekLabel(d10),
      excerpt: '用杠铃策略分配个人时间与精力：80% 夯实稳健基本盘，20% 用来低成本试错高上限的新技能与跨领域实验。',
      insight: '痛苦 + 反思 = 进步；让每一次小波动都变成校准系统的低成本样本，而非情绪内耗的导火索。',
      sections: [
        {
          id: 'sec-anti-1',
          heading: '一、个人时间的杠铃策略',
          paragraphs: [
            '一端极度稳健（规律睡眠、健康体能、主业深耕），另一端保持探索弹性（独立软件实践、跨学科阅读）。'
          ]
        }
      ],
      actions: [
        { id: 'act-anti-1', text: '列出下季度 20% 探索时间想验证的 3 个小实验', done: false, dueDate: shiftDateStr(d0, 8), completedAt: null }
      ],
      tags: ['反脆弱', '读书笔记', '长期主义', '系统思考'],
      mood: 5,
      energy: 4,
      depth: 'deep',
      linkedIds: ['rev-demo-naval']
    },
    {
      id: 'rev-demo-pdca',
      slug: `${d14}-model-pdca`,
      title: 'PDCA 双循环与第一性原理落地反思',
      period: '周复盘',
      topic: '思维模型',
      date: d14,
      createdAt: `${d14}T18:20:00`,
      updatedAt: `${d14}T19:00:00`,
      weekLabel: getIsoWeekLabel(d14),
      excerpt: '把经典思维模型真正嵌入日常复盘，避免“收藏即学会”。从表象问题下钻到流程与环境根因，形成可执行改进。',
      insight: '单循环解决“把事做对”，双循环追问“做的是不是对的事”。',
      sections: [
        {
          id: 'sec-pdca-1',
          heading: '一、为什么复盘容易流于形式',
          paragraphs: [
            '很多复盘止步于“下次更细心”这类表态，没有改动触发环境或检查清单，结果同样的问题很快再次发生。'
          ]
        },
        {
          id: 'sec-pdca-2',
          heading: '二、第一性原理三问',
          paragraphs: [
            '1）这件事最本质的目标是什么？2）当前做法里哪些只是惯性假设？3）有没有明天就能验证的更短路径？'
          ]
        }
      ],
      actions: [
        { id: 'act-pdca-1', text: '将“第一性原理三问”写入周复盘模板说明', done: true, dueDate: d10, completedAt: d10 }
      ],
      tags: ['思维框架', '第一性原理', 'PDCA', '复盘闭环'],
      mood: 5,
      energy: 4,
      depth: 'deep',
      linkedIds: ['rev-demo-weekly-latest', 'rev-demo-naval']
    },
    {
      id: 'rev-demo-focus-exp',
      slug: `${d21}-life-focus`,
      title: '深度工作与时间颗粒度管理实验记录',
      period: '周复盘',
      topic: '生活实验',
      date: d21,
      createdAt: `${d21}T21:00:00`,
      updatedAt: `${d21}T21:30:00`,
      weekLabel: getIsoWeekLabel(d21),
      excerpt: '连续两周使用 25/45 分钟专注区块记录真实有效用时，对比关闭非紧急桌面通知前后的心流连续度。',
      insight: '一次 2 分钟的打断，真正损耗的是重新回到深度思考所需的 20 分钟。',
      sections: [
        {
          id: 'sec-exp-1',
          heading: '一、时间颗粒度实验对比',
          paragraphs: [
            '拆分到 25–45 分钟真实计时块后，任务预估偏差缩小了一半，拖延时的启动阻力也显著降低。'
          ]
        }
      ],
      actions: [
        { id: 'act-exp-1', text: '工作时段改为每日两次集中处理消息', done: true, dueDate: d14, completedAt: d14 }
      ],
      tags: ['时间管理', '深度工作', '刻意练习', '生活实验'],
      mood: 4,
      energy: 5,
      depth: 'deep',
      linkedIds: ['rev-demo-daily-1']
    },
    {
      id: 'rev-demo-monthly',
      slug: `${d32}-monthly-calibration`,
      title: '上月总结：在复杂节奏中保持专注与从容',
      period: '月度总结',
      topic: '生活实验',
      date: d32,
      createdAt: `${d32}T20:15:00`,
      updatedAt: `${d32}T21:00:00`,
      weekLabel: d32.slice(0, 7).replace('-', '.'),
      excerpt: '盘点整月核心目标进度，分析主要精力消耗源，通过“手机不进卧室 + 晨间单核任务”实验明显提升了情绪平稳度。',
      insight: '精力管理的核心不是压缩睡眠，而是减少低质量焦虑和频繁上下文切换带来的隐形耗电。',
      sections: [
        {
          id: 'sec-m-1',
          heading: '一、目标达成与偏差复盘',
          paragraphs: [
            '设定 4 项核心里程碑，按期完成 3 项，1 项因范围膨胀主动拆分为两阶段推进。'
          ]
        }
      ],
      actions: [
        { id: 'act-m-1', text: '坚持“手机不进卧室”满 30 天', done: true, dueDate: d21, completedAt: d21 }
      ],
      tags: ['月度总结', '精力管理', '自我认知', '生活实验'],
      mood: 4,
      energy: 4,
      depth: 'deep',
      linkedIds: ['rev-demo-focus-exp']
    },
    {
      id: 'rev-demo-annual',
      slug: `${d46}-annual-draft`,
      title: '年度复盘初稿：从“囤积信息”走向“构建复利系统”',
      period: '年度复盘',
      topic: '项目复盘',
      date: d46,
      createdAt: `${d46}T19:30:00`,
      updatedAt: `${d46}T20:20:00`,
      weekLabel: `${d46.slice(0, 4)} 年度`,
      excerpt: '回望本年度的关键转折：开始坚持记录真实复盘与行动闭环，逐步把分散的知识与待办收敛为平静可持续的个人系统。',
      insight: '一年真正能做透的长期大事不超过三件，勇敢放下杂音，节奏自然会变从容。',
      sections: [
        {
          id: 'sec-ann-1',
          heading: '一、年度三大里程碑',
          paragraphs: [
            '1）建立稳定的每日微复盘与周度深复盘节奏；2）持续打磨个人知识与复盘工具；3）重建规律作息与体能底座。'
          ]
        }
      ],
      actions: [
        { id: 'act-ann-1', text: '年末前补全全年阅读清单与关键项目总结', done: false, dueDate: shiftDateStr(d0, 10), completedAt: null }
      ],
      tags: ['年度复盘', '长期主义', '数字花园'],
      mood: 5,
      energy: 5,
      depth: 'deep',
      linkedIds: ['rev-demo-weekly-latest']
    }
  ]

  const reviews = rawReviews.map(computeRealMetrics)

  const standaloneTasks: ActionItem[] = [
    {
      id: 'task-s0-observe',
      text: '核对观测手记暗部噪点并校准镜头参数',
      done: false,
      priority: '紧急',
      dueDate: d0,
      dueTime: '20:30',
      plannedStart: '19:30',
      plannedEnd: '20:15',
      plannedMinutes: 45,
      reminderAt: `${d0} 19:20`,
      linkedNoteId: 'kn-observe-log',
      noteDetail: '对照手机端离线补记，确认是否需要补充除雾带采购项。',
      completedAt: null
    },
    {
      id: 'task-s1',
      text: '整理本月读书摘录并补充思维模型标签',
      done: false,
      priority: '重要',
      dueDate: shiftDateStr(d0, 1),
      plannedStart: '10:00',
      plannedEnd: '10:45',
      plannedMinutes: 45,
      linkedNoteId: 'kn-reading-index',
      completedAt: null
    },
    {
      id: 'task-s2',
      text: '导出一次完整本地 JSON 数据备份',
      done: true,
      priority: '普通',
      dueDate: d0,
      plannedMinutes: 15,
      completedAt: d0,
      completedTimestamp: Date.now() - 2 * 3600 * 1000
    },
    {
      id: 'task-s3',
      text: '规划明日上午两个 45 分钟核心深度工作议题',
      done: false,
      priority: '重要',
      dueDate: d0,
      dueTime: '22:00',
      plannedMinutes: 25,
      completedAt: null
    },
    {
      id: 'task-s4-overdue',
      text: '清理上月收集箱中 3 条未分类剪藏',
      done: false,
      priority: '普通',
      dueDate: d2,
      plannedMinutes: 20,
      linkedNoteId: 'kn-inbox-1',
      completedAt: null
    }
  ]

  const now = Date.now()
  const focusSessions: FocusSessionLog[] = [
    {
      id: 'fs-demo-1',
      taskId: 'task-s0-observe',
      date: d0,
      taskText: '核对观测手记暗部噪点并校准镜头参数',
      mode: 'countdown',
      startedAt: now - 3 * 3600 * 1000,
      endedAt: now - 3 * 3600 * 1000 + 28 * 60 * 1000,
      effectiveSeconds: 25 * 60,
      pausedSeconds: 3 * 60,
      totalSpanSeconds: 28 * 60,
      plannedMinutes: 45,
      completedTask: false,
      deviceLabel: 'Windows 桌面端'
    },
    {
      id: 'fs-demo-2',
      taskId: 'act-1',
      date: d0,
      taskText: '梳理个人知识体系重构复盘正文',
      mode: 'countdown',
      startedAt: now - 90 * 60 * 1000,
      endedAt: now - 90 * 60 * 1000 + 25 * 60 * 1000,
      effectiveSeconds: 25 * 60,
      pausedSeconds: 0,
      totalSpanSeconds: 25 * 60,
      plannedMinutes: 25,
      completedTask: false,
      deviceLabel: 'Windows 桌面端'
    },
    {
      id: 'fs-demo-3',
      taskId: 'act-d1-1',
      date: d1,
      taskText: '核对日历跨月与闰年边界测试样例',
      mode: 'stopwatch',
      startedAt: now - 26 * 3600 * 1000,
      endedAt: now - 26 * 3600 * 1000 + 44 * 60 * 1000,
      effectiveSeconds: 40 * 60,
      pausedSeconds: 4 * 60,
      totalSpanSeconds: 44 * 60,
      plannedMinutes: 30,
      completedTask: true,
      deviceLabel: 'Windows 桌面端',
      correctionReason: '补录中途离席接电话 4 分钟暂停区间',
      correctedAt: `${d1} 20:15`
    },
    {
      id: 'fs-demo-conflict-android',
      taskId: 'task-s0-observe',
      date: d0,
      taskText: '核对观测手记暗部噪点并校准镜头参数',
      mode: 'stopwatch',
      startedAt: now - 3 * 3600 * 1000 + 10 * 60 * 1000,
      endedAt: now - 3 * 3600 * 1000 + 24 * 60 * 1000,
      effectiveSeconds: 14 * 60,
      pausedSeconds: 0,
      totalSpanSeconds: 14 * 60,
      plannedMinutes: 45,
      completedTask: false,
      deviceLabel: 'Pixel · Android 端（离线重叠区间）',
      conflictPending: true
    }
  ]

  const todoHabits: TodoHabitItem[] = [
    {
      id: 'habit-early-rise',
      title: '早起',
      kind: 'habit',
      icon: '⏰',
      color: '#f7a45a',
      reminderTime: '07:00',
      repeatMode: 'daily',
      startDate: d7,
      endDate: null,
      isLongTerm: true,
      endedManually: false,
      endedAt: null,
      completedDates: {
        [d1]: '06:58',
        [d2]: '07:02',
        [d4]: '06:55'
      },
      note: '起床后先喝一杯温水，拉开窗帘清醒 5 分钟',
      createdAt: `${d7}T07:00:00`
    },
    {
      id: 'habit-reading',
      title: '每日阅读 30 分钟',
      kind: 'habit',
      icon: '📖',
      color: '#52a366',
      reminderTime: '21:30',
      repeatMode: 'daily',
      startDate: d10,
      endDate: null,
      isLongTerm: true,
      endedManually: false,
      endedAt: null,
      completedDates: {
        [d0]: '21:10',
        [d1]: '21:40',
        [d2]: '21:20'
      },
      note: '睡前放下手机，专注纸质书或长文阅读',
      createdAt: `${d10}T21:00:00`
    },
    {
      id: 'habit-water',
      title: '喝水 8 杯',
      kind: 'habit',
      icon: '💧',
      color: '#4ea3f1',
      reminderTime: '10:00',
      repeatMode: 'daily',
      startDate: d4,
      endDate: null,
      isLongTerm: true,
      endedManually: false,
      endedAt: null,
      completedDates: {
        [d1]: '18:30'
      },
      note: '上午下午各补水 4 杯，保持精力清爽',
      createdAt: `${d4}T09:00:00`
    },
    {
      id: 'todo-today-review',
      title: '整理本周复盘与核心清单',
      kind: 'todo',
      icon: '📝',
      color: '#9b7ef5',
      reminderTime: '20:00',
      repeatMode: 'once',
      startDate: d0,
      endDate: d0,
      isLongTerm: false,
      endedManually: false,
      endedAt: null,
      completedDates: {},
      note: '梳理本周关键推进与下周重点',
      createdAt: `${d0}T09:00:00`
    },
    {
      id: 'habit-upcoming-run',
      title: '晨跑 3 公里',
      kind: 'habit',
      icon: '🏃',
      color: '#ef6c57',
      reminderTime: '07:30',
      repeatMode: 'weekdays',
      startDate: shiftDateStr(d0, 3),
      endDate: shiftDateStr(d0, 33),
      isLongTerm: false,
      endedManually: false,
      endedAt: null,
      completedDates: {},
      note: '下周开始执行 30 天晨跑计划',
      createdAt: `${d0}T10:00:00`
    }
  ]

  return { reviews, standaloneTasks, focusSessions, todoHabits }
}
