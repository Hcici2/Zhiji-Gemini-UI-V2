import type {
  AccountSyncState,
  AttachmentFile,
  KnowledgeNote,
  LanSyncState,
  SavedSearchFilter,
  TrashEntry,
  WebBookmark,
  WorkspaceId
} from '../../types'
import { countRealCharacters, estimateReadMinutes, shiftDateStr } from '../../utils/date'

function buildNote(
  raw: Omit<KnowledgeNote, 'wordCount' | 'readMinutes'>
): KnowledgeNote {
  const wc = countRealCharacters(`${raw.title}${raw.body}`)
  return {
    ...raw,
    wordCount: wc,
    readMinutes: estimateReadMinutes(wc)
  }
}

const SVG_SKY_PREVIEW =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#17332a"/>
          <stop offset="55%" stop-color="#285947"/>
          <stop offset="100%" stop-color="#6fa66a"/>
        </linearGradient>
      </defs>
      <rect width="640" height="360" fill="url(#g)"/>
      <circle cx="490" cy="98" r="34" fill="#eef6ee" opacity="0.88"/>
      <path d="M0 280 Q150 215 310 255 T640 235 L640 360 L0 360 Z" fill="#122720" opacity="0.86"/>
      <text x="36" y="64" fill="#e9f4ea" font-family="sans-serif" font-size="22" font-weight="600">山脊天文台 · 虚构观测示意</text>
      <text x="36" y="96" fill="#cde5cf" font-family="sans-serif" font-size="14">示例原件预览（合成 SVG 图像，不含真实隐私数据）</text>
    </svg>`
  )

const SVG_ARCH_PREVIEW =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
      <rect width="640" height="360" fill="#f2f7f3"/>
      <rect x="44" y="48" width="160" height="84" rx="14" fill="#ffffff" stroke="#2d6a4f" stroke-width="2"/>
      <rect x="240" y="48" width="160" height="84" rx="14" fill="#ffffff" stroke="#2d6a4f" stroke-width="2"/>
      <rect x="436" y="48" width="160" height="84" rx="14" fill="#ffffff" stroke="#2d6a4f" stroke-width="2"/>
      <rect x="140" y="210" width="360" height="92" rx="16" fill="#e3f1e7" stroke="#1b4332" stroke-width="2"/>
      <text x="82" y="96" fill="#1b4332" font-family="sans-serif" font-size="16" font-weight="600">收集与摘录</text>
      <text x="278" y="96" fill="#1b4332" font-family="sans-serif" font-size="16" font-weight="600">整理与关联</text>
      <text x="476" y="96" fill="#1b4332" font-family="sans-serif" font-size="16" font-weight="600">执行与复盘</text>
      <text x="206" y="262" fill="#1b4332" font-family="sans-serif" font-size="18" font-weight="600">本地优先资料空间 · 架构草图</text>
    </svg>`
  )

export interface KnowledgeSpaceSeed {
  categories: string[]
  knowledgeNotes: KnowledgeNote[]
  bookmarks: WebBookmark[]
  attachments: AttachmentFile[]
  trashItems: TrashEntry[]
  savedFilters: SavedSearchFilter[]
  accountSync: AccountSyncState
  lanSync: LanSyncState
}

export function createKnowledgeSeedData(todayStr: string, workspace: WorkspaceId = 'local'): KnowledgeSpaceSeed {
  const d0 = todayStr
  const d1 = shiftDateStr(todayStr, -1)
  const d2 = shiftDateStr(todayStr, -2)
  const d3 = shiftDateStr(todayStr, -3)
  const d5 = shiftDateStr(todayStr, -5)
  const d8 = shiftDateStr(todayStr, -8)
  const d15 = shiftDateStr(todayStr, -15)

  if (workspace === 'account-research') {
    const researchNote = buildNote({
      id: 'kn-res-1',
      title: '独立研究空间 · 文献摘录规范',
      body: '## 一、空间隔离说明\n本空间为独立同步账号「课题研究空间」，与本机默认资料空间完全隔离。\n\n## 二、摘要结构\n- 核心问题与假设\n- 实验设计与样本边界\n- 可复用的工程启发',
      excerpt: '独立研究空间内的示例笔记，用于验证多空间切换后列表、搜索、附件与草稿彻底隔离。',
      category: '方法沉淀',
      tags: ['研究规范', '空间隔离'],
      pinned: true,
      archiveDate: d0,
      createdAt: `${d0} 09:15`,
      updatedAt: `${d0} 10:02`,
      linkedNoteIds: [],
      attachmentIds: [],
      versions: [
        {
          id: 'ver-res-1',
          savedAt: `${d0} 09:15`,
          deviceLabel: 'Windows 桌面端',
          title: '独立研究空间 · 文献摘录规范',
          body: '初始草稿：建立独立研究资料目录。',
          wordCount: 16,
          summary: '初次创建'
        }
      ],
      syncState: 'synced'
    })

    return {
      categories: ['收集箱', '方法沉淀', '文献资料', '实验观察'],
      knowledgeNotes: [researchNote],
      bookmarks: [
        {
          id: 'bm-res-1',
          name: 'Open Research Archive 示例',
          domain: 'archive.example.org',
          url: 'https://archive.example.org/papers',
          description: '虚构的公开论文索引示例，用于演示研究空间的网站收藏隔离。',
          noteBody: '阅读说明：优先查看近三年综述，整理后归入「文献资料」分类。',
          category: '文献资料',
          tags: ['研究', '论文'],
          createdAt: d0,
          status: 'valid',
          linkedNoteId: 'kn-res-1',
          pinned: true
        }
      ],
      attachments: [],
      trashItems: [],
      savedFilters: [
        {
          id: 'sf-res-1',
          name: '已置顶研究规范',
          scope: 'knowledge',
          keyword: '',
          category: '方法沉淀',
          tags: ['研究规范'],
          datePreset: 'all',
          dateFrom: '',
          dateTo: '',
          sortBy: 'latest',
          pinned: true,
          order: 1
        }
      ],
      accountSync: {
        accountEmail: 'research@zhiji.example',
        displayName: '林木 · 研究账号',
        connectionMode: 'online',
        deviceReachable: true,
        recordsExchanged: true,
        attachmentsVerified: true,
        lastSuccessAt: `${d0} 10:05`,
        pendingChangesCount: 0,
        wifiOnlyAttachments: true,
        devices: [
          {
            id: 'dev-res-win',
            name: 'ThinkBook · Windows 桌面端',
            platform: 'Windows',
            isCurrent: true,
            lastActiveAt: `${d0} 10:05`,
            status: 'authorized'
          }
        ]
      },
      lanSync: {
        serviceRunning: false,
        selectedNetwork: 'WLAN · 192.168.10.24',
        pairingCode: 'ZHJ-RES-4920',
        pairedDeviceName: null,
        wifiOnlyAttachments: true,
        autoReconnect: true,
        lastSuccessAt: null,
        pendingCount: 0,
        history: []
      }
    }
  }

  const attachments: AttachmentFile[] = [
    {
      id: 'att-sky-01',
      fileName: '山脊观测站-夜空实拍示意.svg',
      fileType: 'image',
      mimeType: 'image/svg+xml',
      sizeBytes: 186420,
      uploadedAt: `${d1} 21:40`,
      uploadDate: d1,
      linkedNoteIds: ['kn-observe-log'],
      syncStatus: 'ready',
      previewSupported: true,
      previewDataUrl: SVG_SKY_PREVIEW,
      checksum: 'sha256:9f2a...41c8'
    },
    {
      id: 'att-arch-02',
      fileName: '个人知识流架构草图.svg',
      fileType: 'image',
      mimeType: 'image/svg+xml',
      sizeBytes: 94210,
      uploadedAt: `${d2} 14:15`,
      uploadDate: d2,
      linkedNoteIds: ['kn-local-arch', 'kn-reading-index'],
      syncStatus: 'ready',
      previewSupported: true,
      previewDataUrl: SVG_ARCH_PREVIEW,
      checksum: 'sha256:3b8d...7e12'
    },
    {
      id: 'att-lens-pdf',
      fileName: '常用定焦镜头参数对照表.pdf',
      fileType: 'pdf',
      mimeType: 'application/pdf',
      sizeBytes: 2480120,
      uploadedAt: `${d3} 18:20`,
      uploadDate: d3,
      linkedNoteIds: ['kn-lens-list'],
      syncStatus: 'ready',
      previewSupported: true,
      previewText: '【虚构 PDF 摘要预览】\n1. 35mm F1.8：轻量扫街与夜景人文，最近对焦 0.25m。\n2. 50mm F1.4：标准视角，适合夜间静物与建筑局部。\n3. 85mm F2.0：中长焦压缩感，适合远景山脊轮廓记录。',
      checksum: 'sha256:71cd...a903'
    },
    {
      id: 'att-video-04',
      fileName: '延时摄影参数校准片段.mp4',
      fileType: 'video',
      mimeType: 'video/mp4',
      sizeBytes: 18450900,
      uploadedAt: `${d5} 22:10`,
      uploadDate: d5,
      linkedNoteIds: ['kn-observe-log'],
      syncStatus: 'waiting-wifi',
      previewSupported: false,
      checksum: 'sha256:44fe...112a'
    },
    {
      id: 'att-orphan-05',
      fileName: '季度计划备忘摘录-未关联.txt',
      fileType: 'doc',
      mimeType: 'text/plain',
      sizeBytes: 12480,
      uploadedAt: `${d8} 11:05`,
      uploadDate: d8,
      linkedNoteIds: [],
      historicalRefNoteTitle: '观测手记（旧版本 v1 曾引用）',
      syncStatus: 'ready',
      previewSupported: true,
      previewText: '【纯文本原件预览】\n- 第一周：收拢收集箱待整理条目\n- 第二周：核对所有外链收藏与常用工具\n- 第三周：清理无引用临时文件并归档备份',
      checksum: 'sha256:c019...8b22'
    },
    {
      id: 'att-broken-06',
      fileName: '旧设备导出的压缩资料包.zip',
      fileType: 'other',
      mimeType: 'application/zip',
      sizeBytes: 6340100,
      uploadedAt: `${d15} 09:30`,
      uploadDate: d15,
      linkedNoteIds: [],
      syncStatus: 'missing',
      previewSupported: false,
      checksum: 'sha256:e501...0f9a'
    }
  ]

  const knowledgeNotes: KnowledgeNote[] = [
    buildNote({
      id: 'kn-observe-log',
      title: '观测手记：秋夜山脊能见度与曝光测试',
      body: `## 一、现场环境记录\n昨晚 21:00 抵达西侧观测平台，风速平稳，高空薄云在 22:15 后逐渐散开。\n\n## 二、参数与器材配合\n本次沿用「镜头清单」中记录的 35mm 与 50mm 组合，ISO 维持在 1600，单张曝光 8 秒，星点边缘控制明显优于上月测试。\n\n## 三、待跟进事项\n- 整理实拍原图并补全暗部噪点对比\n- 为本次测试补充今日到期的校准任务\n- 核对手机端离线补充的现场笔记差异`,
      excerpt: '归档于昨天的观测实录，双向关联「镜头清单」与夜空示意图，并包含一条待裁决的跨设备并发编辑记录。',
      category: '实验观察',
      tags: ['观测记录', '摄影实验', '跨端示例'],
      pinned: true,
      archiveDate: d1,
      createdAt: `${d1} 21:30`,
      updatedAt: `${d0} 08:40`,
      lastViewedAt: `${d0} 09:10`,
      linkedNoteIds: ['kn-lens-list', 'kn-local-arch'],
      attachmentIds: ['att-sky-01', 'att-video-04'],
      versions: [
        {
          id: 'ver-obs-2',
          savedAt: `${d1} 22:45`,
          deviceLabel: 'Windows 桌面端',
          title: '观测手记：秋夜山脊能见度与曝光测试',
          body: '## 一、现场环境记录\n昨晚 21:00 抵达西侧观测平台，能见度良好。\n\n## 二、参数与器材配合\n35mm 定焦表现稳定，待回家后进一步核对噪点。',
          wordCount: 74,
          summary: '补充曝光参数与待跟进清单'
        },
        {
          id: 'ver-obs-1',
          savedAt: `${d1} 21:32`,
          deviceLabel: 'Android 手机端',
          title: '观测手记（现场速记）',
          body: '风速较小，薄云预计 22 点后散开，先架设三脚架并记录镜头参数。',
          wordCount: 32,
          summary: '现场初次速记'
        }
      ],
      conflict: {
        id: 'conf-obs-1',
        conflictType: 'concurrent-edit',
        detectedAt: `${d0} 08:42`,
        remoteDevice: 'Pixel · Android 端（离线编辑）',
        remoteTitle: '观测手记：山脊能见度记录（现场补记）',
        remoteBody: `## 一、现场环境记录\n昨晚 21:00 抵达西侧观测平台，风速平稳，高空薄云在 22:15 后逐渐散开。\n\n## 二、手机端离线补充\n返程前补测了一组 50mm F1.4 样张，湿度升高后镜片出现轻微结露，下次务必携带除雾带。`,
        summary: '电脑端修改了标题与三段结构，手机端在离线期间补充了返程结露观察。'
      },
      syncState: 'conflict'
    }),
    buildNote({
      id: 'kn-lens-list',
      title: '镜头清单与外出携带检查表',
      body: `## 一、主力镜头组合\n1. **35mm F1.8**：轻便挂机，兼顾环境叙事与夜景。\n2. **50mm F1.4**：弱光主力，适合细节特写。\n3. **85mm F2.0**：远景压缩与静物记录。\n\n## 二、出发前核对\n- 备用电池两块已满电\n- 存储卡完成备份并清空\n- 快装板、气吹与除雾带齐全`,
      excerpt: '常用器材与出行前核对清单，已与「观测手记」双向关联，并附带参数对照表 PDF。',
      category: '资料清单',
      tags: ['摄影实验', '清单', '常用工具'],
      pinned: true,
      archiveDate: d2,
      createdAt: `${d2} 10:20`,
      updatedAt: `${d1} 19:15`,
      linkedNoteIds: ['kn-observe-log'],
      attachmentIds: ['att-lens-pdf'],
      versions: [
        {
          id: 'ver-lens-1',
          savedAt: `${d2} 10:20`,
          deviceLabel: 'Windows 桌面端',
          title: '镜头清单与外出携带检查表',
          body: '整理 35mm / 50mm / 85mm 三支常用镜头及出发核对表。',
          wordCount: 34,
          summary: '初次整理清单'
        }
      ],
      syncState: 'synced'
    }),
    buildNote({
      id: 'kn-local-arch',
      title: '本地优先个人知识库的设计原则',
      body: `## 一、为什么坚持本地优先\n个人长期思考应当首先属于自己：离线可写、毫秒级检索、导出为标准 Markdown 或 JSON，不因网络波动或第三方服务变更而中断。\n\n## 二、一份内容，多种进入方式\n收集箱、全部知识、置顶视图、月历日期和网站收藏，本质上都是同一份笔记的不同视图切片。修改分类只改变归属，不会凭空制造重复副本。\n\n## 三、失败时的退路\n任何保存、删除、同步冲突都应保留恢复路径：本地草稿保护、历史版本对照、独立回收站保留规则，确保用户随时安心操作。`,
      excerpt: '梳理知己本地优先理念与“一份内容、多种进入方式”的信息架构思考，附带架构示意图。',
      category: '方法沉淀',
      tags: ['知识体系', '本地优先', '架构思考'],
      pinned: false,
      archiveDate: d0,
      createdAt: `${d0} 08:15`,
      updatedAt: `${d0} 08:50`,
      linkedNoteIds: ['kn-observe-log', 'kn-reading-index'],
      attachmentIds: ['att-arch-02'],
      versions: [],
      syncState: workspace === 'local' ? 'local-only' : 'synced'
    }),
    buildNote({
      id: 'kn-inbox-1',
      title: '待整理：关于信息降噪与每周信息断食的摘录',
      body: `今天听播客时记下的一段启发：\n> 信息焦虑往往不是因为知道得太少，而是把“浏览”误当成了“思考”。\n\n打算周末有空时归入「方法沉淀」或「阅读笔记」，并补充自己的实践体会。`,
      excerpt: '位于收集箱中的快速摘录，等待进一步补充标签并归入正式分类。',
      category: '收集箱',
      tags: ['待整理', '信息降噪'],
      pinned: false,
      archiveDate: d0,
      createdAt: `${d0} 11:20`,
      updatedAt: `${d0} 11:20`,
      linkedNoteIds: [],
      attachmentIds: [],
      versions: [],
      syncState: 'pending-upload'
    }),
    buildNote({
      id: 'kn-inbox-untitled',
      title: '',
      body: `无标题速记示例：下午和产品朋友聊到“时间颗粒度”——把大任务拆到 25 分钟可启动的最小动作，能显著降低拖延阻力。晚上整理进思维模型库。`,
      excerpt: '无标题速记示例：下午和产品朋友聊到“时间颗粒度”——把大任务拆到 25 分钟可启动的最小动作…',
      category: '收集箱',
      tags: ['灵感速记'],
      pinned: false,
      archiveDate: d1,
      createdAt: `${d1} 15:40`,
      updatedAt: `${d1} 15:40`,
      linkedNoteIds: [],
      attachmentIds: [],
      versions: [],
      syncState: 'local-only'
    }),
    buildNote({
      id: 'kn-reading-index',
      title: '长文阅读索引：系统思考与认知工具书单',
      body: `## 一、系统动力学与复杂性\n- 《系统之美》：识别存量、流量与增强/调节回路。\n- 《反脆弱》：用杠铃策略在不确定性中保持韧性。\n\n## 二、个人知识管理与写作\n- 《卡片笔记写作法》：用永久笔记建立跨主题连接。\n- 《金字塔原理》：结论先行，以上统下，归类分组。\n\n## 三、阅读后的落地检查\n每读完一本书，至少提炼 1 条可直接用于下周工作或生活的最小行动实验，避免停留在摘抄层面。`,
      excerpt: '系统思考与知识管理书单整理，关联「本地优先个人知识库的设计原则」。',
      category: '读书资料',
      tags: ['书单', '系统思考', '阅读笔记'],
      pinned: false,
      archiveDate: d5,
      createdAt: `${d5} 16:00`,
      updatedAt: `${d3} 20:10`,
      sourceUrl: 'https://notes.example.com/reading-index',
      linkedNoteIds: ['kn-local-arch'],
      attachmentIds: ['att-arch-02'],
      versions: [],
      syncState: 'synced'
    })
  ]

  const bookmarks: WebBookmark[] = [
    {
      id: 'bm-1',
      name: 'MDN Web Docs · 前端与排版参考',
      domain: 'developer.mozilla.org',
      url: 'https://developer.mozilla.org/zh-CN/',
      description: '日常查阅 CSS 变量、无障碍键盘交互与 Web API 规范的首选工具站点。',
      noteBody: '阅读说明：重点收藏了 Grid 布局、prefers-color-scheme 与 Clipboard API 章节，方便做 UI 细节核对。',
      category: '效率工具',
      tags: ['前端参考', 'CSS', '工具'],
      createdAt: d0,
      status: 'valid',
      linkedNoteId: 'kn-local-arch',
      pinned: true
    },
    {
      id: 'bm-2',
      name: 'Vue 3 官方中文文档',
      domain: 'cn.vuejs.org',
      url: 'https://cn.vuejs.org/',
      description: '组合式 API、响应式原理与 TypeScript 最佳实践参考手册。',
      noteBody: '阅读说明：注意避免对 reactive Proxy 直接使用 structuredClone，优先使用安全深拷贝封装。',
      category: '技术文档',
      tags: ['Vue3', 'TypeScript'],
      createdAt: d2,
      status: 'valid',
      linkedNoteId: null,
      pinned: true
    },
    {
      id: 'bm-3',
      name: '天文晴空指数查询（示例工具）',
      domain: 'clear-sky.example.org',
      url: 'https://clear-sky.example.org/forecast',
      description: '外出夜空观测前查看云量、视宁度与湿度的虚构示例工具。',
      noteBody: '阅读说明：搭配「观测手记」使用，建议在出发前 3 小时二次确认云层变化。',
      category: '生活实验',
      tags: ['观测记录', '天气工具'],
      createdAt: d3,
      status: 'valid',
      linkedNoteId: 'kn-observe-log',
      pinned: false
    },
    {
      id: 'bm-4',
      name: '旧版个人排版指南（待补录网址）',
      domain: '未填写有效网址',
      url: '',
      description: '仅保留了文字摘要和中文排版行距建议，尚未补全原始出处链接。',
      noteBody: '阅读说明：即使没有有效网址，依然可以完整阅读这份中文排版说明——正文推荐 15–16px、行高 1.75–1.85、单行 32–42 汉字。',
      category: '设计灵感',
      tags: ['排版', '无网址示例'],
      createdAt: d8,
      status: 'no-url',
      linkedNoteId: null,
      pinned: false
    }
  ]

  const trashItems: TrashEntry[] = [
    {
      id: 'tr-note-1',
      kind: 'note',
      originalId: 'kn-old-draft-99',
      title: '临时草稿：旧版导航方案对比备忘',
      summary: '已合并入新版确认导航规范，移入回收站保留 30 天备查。',
      sourceLabel: '我的知识库 · 收集箱',
      relationHint: '含 2 个标签，无外部附件引用',
      deletedAt: `${d2} 17:45`,
      deletedDate: d2,
      retentionRule: 'note-policy',
      payload: buildNote({
        id: 'kn-old-draft-99',
        title: '临时草稿：旧版导航方案对比备忘',
        body: '旧版双栏与四段侧栏对比记录，已确认收敛为“总览首页 / 知识管理 / 个人成长 / 底部固定区”。',
        excerpt: '已合并入新版确认导航规范，移入回收站保留 30 天备查。',
        category: '收集箱',
        tags: ['导航对比', '旧稿'],
        pinned: false,
        archiveDate: d5,
        createdAt: `${d5} 14:00`,
        updatedAt: `${d2} 17:40`,
        linkedNoteIds: [],
        attachmentIds: [],
        versions: [],
        syncState: 'local-only'
      })
    },
    {
      id: 'tr-att-1',
      kind: 'attachment',
      originalId: 'att-trash-01',
      title: '废弃配色测试图-v0.png',
      summary: '早期配色尝试截图（420 KB），已移入附件回收站，需手动永久删除。',
      sourceLabel: '附件管理 · 图像',
      relationHint: '当前无任何笔记引用',
      deletedAt: `${d3} 13:10`,
      deletedDate: d3,
      retentionRule: 'manual-only',
      payload: {
        id: 'att-trash-01',
        fileName: '废弃配色测试图-v0.png',
        fileType: 'image',
        mimeType: 'image/png',
        sizeBytes: 430080,
        uploadedAt: `${d8} 10:00`,
        uploadDate: d8,
        linkedNoteIds: [],
        syncStatus: 'ready',
        previewSupported: true,
        previewDataUrl: SVG_ARCH_PREVIEW,
        checksum: 'sha256:aa12...9c00'
      }
    }
  ]

  const savedFilters: SavedSearchFilter[] = [
    {
      id: 'sf-1',
      name: '近 7 天方法与实验',
      scope: 'knowledge',
      keyword: '',
      category: '全部',
      tags: ['观测记录'],
      datePreset: '7d',
      dateFrom: shiftDateStr(d0, -6),
      dateTo: d0,
      sortBy: 'latest',
      pinned: true,
      order: 1
    },
    {
      id: 'sf-2',
      name: '收集箱待整理',
      scope: 'knowledge',
      keyword: '',
      category: '收集箱',
      tags: [],
      datePreset: 'all',
      dateFrom: '',
      dateTo: '',
      sortBy: 'latest',
      pinned: true,
      order: 2
    },
    {
      id: 'sf-3',
      name: '深度周复盘合集',
      scope: 'reviews',
      keyword: '',
      category: '项目复盘',
      tags: [],
      datePreset: '30d',
      dateFrom: shiftDateStr(d0, -29),
      dateTo: d0,
      sortBy: 'latest',
      pinned: false,
      order: 3
    }
  ]

  const accountSync: AccountSyncState = {
    accountEmail: 'linmu@zhiji.example',
    displayName: '林木 · 个人同步账号',
    connectionMode: workspace === 'local' ? 'offline' : 'online',
    deviceReachable: workspace !== 'local',
    recordsExchanged: workspace !== 'local',
    attachmentsVerified: false,
    lastSuccessAt: `${d0} 08:45`,
    pendingChangesCount: workspace === 'local' ? 0 : 2,
    wifiOnlyAttachments: true,
    devices: [
      {
        id: 'dev-win-main',
        name: 'ThinkBook · Windows 桌面端',
        platform: 'Windows',
        isCurrent: true,
        lastActiveAt: `${d0} 09:20`,
        status: 'authorized'
      },
      {
        id: 'dev-android-pixel',
        name: 'Pixel · Android 手机端',
        platform: 'Android',
        isCurrent: false,
        lastActiveAt: `${d0} 08:42`,
        status: 'authorized'
      }
    ]
  }

  const lanSync: LanSyncState = {
    serviceRunning: false,
    selectedNetwork: 'WLAN · 192.168.10.24',
    pairingCode: 'ZHJ-LAN-8374',
    pairedDeviceName: 'Pixel · Android 手机端',
    wifiOnlyAttachments: true,
    autoReconnect: true,
    lastSuccessAt: `${d1} 23:05`,
    pendingCount: 1,
    history: [
      {
        id: 'lan-1',
        time: `${d1} 23:05`,
        peerName: 'Pixel · Android 手机端',
        summary: '双向同步 3 条笔记、1 条任务执行记录',
        status: 'success'
      },
      {
        id: 'lan-2',
        time: `${d1} 23:06`,
        peerName: 'Pixel · Android 手机端',
        summary: '延时摄影参数校准片段.mp4 等待仅 Wi-Fi 传输',
        status: 'waiting-wifi'
      }
    ]
  }

  return {
    categories: ['收集箱', '方法沉淀', '实验观察', '资料清单', '读书资料'],
    knowledgeNotes,
    bookmarks,
    attachments,
    trashItems,
    savedFilters,
    accountSync,
    lanSync
  }
}
