export type ReviewPeriod = '日复盘' | '周复盘' | '月度总结' | '年度复盘'

export type ReviewTopic = '项目复盘' | '读书笔记' | '思维模型' | '生活实验' | '收集箱'

/**
 * 正式确认的一级导航与详情路由标识（符合 UI V2.0 第四部分导航规范）
 */
export type NavPage =
  | 'home'        // 总览首页
  | 'knowledge'   // 知识管理 · 我的知识库 (UI-04)
  | 'bookmarks'   // 知识管理 · 网站与工具 (UI-04)
  | 'attachments' // 知识管理 · 附件管理 (UI-04)
  | 'reviews'     // 个人成长 · 个人复盘
  | 'detail'      // 复盘阅读详情页
  | 'focus'       // 个人成长 · 待办与专注
  | 'analytics'   // 个人成长 · 成长数据
  | 'trash'       // 底部固定 · 回收站 (UI-04)
  | 'settings'    // 底部固定 · 设置中心
  | 'account'     // 底部固定 · 个人账号 (UI-04)

export type LibraryDisplayMode = 'grid' | 'list' | 'timeline'

export type ThemeMode = 'light' | 'dark'

export type TimerMode = 'countdown' | 'stopwatch'

export interface ActionItem {
  id: string
  text: string
  done: boolean
  dueDate?: string
  completedAt?: string | null // YYYY-MM-DD
}

export interface ReviewSubItem {
  id: string
  title: string
  body: string
}

export interface ReviewSection {
  id: string
  heading: string
  paragraphs: string[]
  subitems?: ReviewSubItem[]
}

export interface ReviewEntry {
  id: string
  slug: string
  title: string
  period: ReviewPeriod
  topic: ReviewTopic
  date: string // 归档日期 YYYY-MM-DD
  createdAt?: string
  updatedAt?: string
  weekLabel?: string
  excerpt: string
  insight: string
  sections: ReviewSection[]
  actions: ActionItem[]
  tags: string[]
  mood?: number // 可选个人自评 1-5
  energy?: number // 可选精力自评 1-5
  depth: 'deep' | 'note'
  pinned?: boolean
  readMinutes: number
  wordCount: number
  linkedIds?: string[]
}

export interface ReviewTemplate {
  id: string
  name: string
  description: string
  period: ReviewPeriod
  topic: ReviewTopic
  insightPlaceholder: string
  sections: { heading: string; placeholder: string }[]
  defaultTags: string[]
}

export interface FocusSessionLog {
  id: string
  date: string // YYYY-MM-DD（按实际工作日期归属）
  taskText: string
  mode: TimerMode
  startedAt: number
  endedAt: number
  effectiveSeconds: number
  completedTask: boolean
}

export interface ActiveTimerState {
  mode: TimerMode
  targetMinutes: number
  running: boolean
  paused: boolean
  /** 本次计时累计已执行的有效秒数（不含当前运行段与暂停时间） */
  accumulatedSec: number
  /** 当前运行段的起始时间戳（ms），暂停或空闲时为 null */
  segmentStartedAt: number | null
  /** 整次计时开始时间戳（ms） */
  sessionStartedAt: number | null
  activeTaskText: string
  activeTaskId: string | null
}

export interface ReviewEditorDraft {
  editingId: string | null
  title: string
  date: string
  period: ReviewPeriod
  topic: ReviewTopic
  mood: number
  energy: number
  pinned: boolean
  insight: string
  sections: {
    id: string
    heading: string
    content: string
    subitems: ReviewSubItem[]
  }[]
  actions: ActionItem[]
  tagsInput: string
  linkedIds: string[]
  savedAt: number
}

export interface UserPreferences {
  theme: ThemeMode
  readingFontSize: number
  readingLineHeight: number
  sidebarCollapsed: boolean
  userName: string
  userSubtitle: string
}

export interface PageFilterState {
  topic: ReviewTopic | '全部'
  period: ReviewPeriod | '全部'
  tag: string
  keyword: string
  sortBy: 'latest' | 'oldest' | 'readMinutes'
}
