export type ReviewPeriod = '日复盘' | '周复盘' | '月度总结' | '年度复盘'

export type ReviewTopic = '项目复盘' | '读书笔记' | '思维模型' | '生活实验' | '收集箱'

/**
 * 正式确认的一级导航与详情路由标识（符合 UI V2.0 第四/七部分导航规范）
 */
export type NavPage =
  | 'home'        // 总览首页
  | 'knowledge'   // 知识管理 · 我的知识库 (UI-04)
  | 'note-detail' // 知识管理 · 独立知识阅读与专注写作页 (UI-04)
  | 'bookmarks'   // 知识管理 · 网站与工具 (UI-04)
  | 'attachments' // 知识管理 · 附件管理 (UI-04)
  | 'reviews'       // 个人成长 · 个人复盘
  | 'detail'        // 复盘阅读详情页
  | 'review-editor' // 复盘独立编辑页
  | 'focus'       // 个人成长 · 待办
  | 'analytics'   // 个人成长 · 成长数据
  | 'trash'       // 底部固定 · 回收站 (UI-04)
  | 'storage'
  | 'settings'    // 底部固定 · 设置中心
  | 'account'     // 底部固定 · 个人账号 (UI-04)
  | 'mine'        // 移动端独立全屏 · 我的空间

export type LibraryDisplayMode = 'grid' | 'list' | 'timeline'
export type SettingsPanel = 'appearance' | 'profile' | 'system' | 'backup' | 'data'
export type KnowledgeViewMode = 'split' | 'cards' | 'table'
export type ThemeMode = 'light' | 'dark'
export type TimerMode = 'countdown' | 'stopwatch'
export type TaskPriority = '普通' | '重要' | '紧急'
export type DateRangePreset = 'all' | 'today' | '7d' | '30d' | 'month' | 'custom'
export type WorkspaceId = 'local' | 'account-linmu' | 'account-research'

export type TodoHabitKind = 'habit' | 'todo'
export type TodoRepeatMode = 'daily' | 'weekdays' | 'weekends' | 'custom' | 'once'
export type TodoHabitStatus = 'active' | 'upcoming' | 'ended'

export interface TodoHabitItem {
  sourceNote?: { id:string; workspace:WorkspaceId }
  timing?: { mode: TimerMode; goalMinutes: number; autoCheck: boolean }
  id: string
  title: string
  kind: TodoHabitKind
  icon: string
  color: string
  reminderTime?: string // HH:mm
  repeatMode: TodoRepeatMode
  repeatDays?: number[] // 1=周一 .. 7=周日
  startDate: string // YYYY-MM-DD
  endDate?: string | null // YYYY-MM-DD
  isLongTerm: boolean
  endedManually?: boolean
  endedAt?: string | null
  /** 打卡记录映射：YYYY-MM-DD -> 打卡时间 HH:mm */
  completedDates: Record<string, string>
  note?: string
  createdAt: string
}

export interface ActionItem {
  id: string
  text: string
  done: boolean
  priority?: TaskPriority
  dueDate?: string // YYYY-MM-DD
  dueTime?: string // HH:mm
  plannedStart?: string // HH:mm
  plannedEnd?: string // HH:mm
  plannedMinutes?: number
  reminderAt?: string // YYYY-MM-DD HH:mm
  linkedNoteId?: string | null
  noteDetail?: string
  completedAt?: string | null // YYYY-MM-DD
  completedTimestamp?: number | null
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
  mood?: number
  energy?: number
  depth: 'deep' | 'note'
  pinned?: boolean
  readMinutes: number
  wordCount: number
  linkedIds?: string[]
  linkedNoteIds?: string[]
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
  isBuiltin?: boolean
  createdAt?: string
}

export interface WorkSegment {
  start: number
  end: number
}

export interface SessionNotes {
  outcome?: string
  nextStep?: string
}

export interface FocusSessionLog extends SessionNotes {
  followUpId?: string
  todoId?: string
  segments?: WorkSegment[]
  id: string
  taskId?: string | null
  date: string // YYYY-MM-DD（按实际工作日期归属）
  taskText: string
  mode: TimerMode
  startedAt: number
  endedAt: number
  effectiveSeconds: number
  pausedSeconds?: number
  totalSpanSeconds?: number
  plannedMinutes?: number
  completedTask: boolean
  deviceLabel?: string
  correctionReason?: string
  correctedAt?: string
  conflictPending?: boolean
  /** 由当前设备按工作片段计算，不跨端传播。 */
  localOverlap?: boolean
  countAlongside?: string[]
  beforeOverlap?: {effectiveSeconds:number;segments?:WorkSegment[];pausedSeconds?:number}
}

export interface ActiveTimerState extends SessionNotes {
  todoId?: string
  segments?: WorkSegment[]
  targetSeconds?: number
  mode: TimerMode
  targetMinutes: number
  running: boolean
  paused: boolean
  /** 本次计时累计已执行的有效秒数（不含当前运行段与暂停时间） */
  accumulatedSec: number
  /** 本次计时累计已暂停秒数 */
  pausedAccumulatedSec?: number
  /** 当前运行段的起始时间戳（ms） */
  segmentStartedAt: number | null
  /** 当前暂停起始时间戳（ms） */
  pauseStartedAt?: number | null
  /** 整次计时开始时间戳（ms） */
  sessionStartedAt: number | null
  activeTaskText: string
  activeTaskId: string | null
  /** 倒计时到点弹窗防重标记 */
  duePromptDismissed?: boolean
  deviceLabel?: string
}

export interface ReviewEditorDraft {
  editingId: string | null
  baseDigest?: string
  pendingAction?: string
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
  linkedNoteIds?: string[]
  savedAt: number
}

// ==================== UI-04 知识库、网站、附件、回收站与多空间类型 ====================

export interface NoteVersionSnapshot {
  id: string
  savedAt: string
  deviceLabel: string
  title: string
  body: string
  wordCount: number
  summary: string
}

export interface NoteConflictRecord {
  id: string
  conflictType: 'concurrent-edit' | 'delete-vs-edit'
  detectedAt: string
  remoteDevice: string
  remoteTitle: string
  remoteBody: string
  remoteDeleted?: boolean
  summary: string
}

export type ProjectRecordKind = '进展' | '想法' | '问题' | '决定' | '复盘' | '资料'

export interface ProjectFolderInfo {
  id: string
  name: string
}

export interface ProjectCloseout {
  at: number
  summary: string
  reopenedAt?: number
  totals?: { materials:number; results:number; plans:number; seconds:number }
}

export interface ProjectData {
  noteIds: string[]
  todoIds: string[]
  closures?: ProjectCloseout[]
  parentId?: string
  // 同一份原件在不同项目中可以承担不同角色。旧项目只有两个 ID 列表。
  folders?: ProjectFolderInfo[]
  records?: Record<string, { kind: ProjectRecordKind; at: number; resultAt?: number; folderId?: string }>
  planLinks?: Record<string, number>
  next?: { text: string; taskId: string; at?: number }
}

export interface MaterialMark {
  id: string
  fileId: string
  fileName: string
  checksum: string
  unit: 'page' | 'seconds' | 'note'
  position: number
  text: string
  createdAt: number
}

export interface KnowledgeNote {
  marks?: MaterialMark[]
  /** 项目沿用笔记的正文、附件、版本及回收站，成员关系独立于双向链接。 */
  project?: ProjectData
  progressAt?: number
  id: string
  title: string // 允许为空，无标题时使用可辨摘要
  body: string // Markdown 长文本
  excerpt: string
  category: string // '收集箱' 表示待整理
  tags: string[]
  pinned: boolean
  archiveDate: string // YYYY-MM-DD（决定日历归属）
  createdAt: string
  updatedAt: string
  lastViewedAt?: string
  sourceUrl?: string
  wordCount: number
  readMinutes: number
  linkedNoteIds: string[]
  attachmentIds: string[]
  versions: NoteVersionSnapshot[]
  conflict?: NoteConflictRecord | null
  syncState?: 'local-only' | 'synced' | 'pending-upload' | 'conflict'
}

export interface NoteEditorDraft {
  editingId: string | null
  baseDigest?: string
  title: string
  body: string
  category: string
  tagsInput: string
  archiveDate: string
  pinned: boolean
  sourceUrl: string
  linkedNoteIds: string[]
  attachmentIds: string[]
  savedAt: number
}

export interface SavedSearchFilter {
  id: string
  name: string
  scope: 'knowledge' | 'reviews'
  keyword: string
  category: string
  tags: string[]
  datePreset: DateRangePreset
  dateFrom: string
  dateTo: string
  sortBy: string
  pinned: boolean
  order: number
}

export interface WebBookmark {
  id: string
  name: string
  domain: string
  url: string
  description: string
  noteBody: string
  category: string
  tags: string[]
  createdAt: string
  status: 'valid' | 'broken' | 'no-url'
  linkedNoteId?: string | null
  pinned?: boolean
}

export type AttachmentKind = 'image' | 'pdf' | 'doc' | 'video' | 'audio' | 'other'
export type AttachmentSyncStatus = 'ready' | 'waiting-wifi' | 'missing' | 'checksum-error'

export interface AttachmentFile {
  /** 本机 IndexedDB 中保存的独立副本。旧版预览片段不能当作原件。 */
  localCopy?: boolean
  hasCover?: boolean
  id: string
  fileName: string
  fileType: AttachmentKind
  mimeType: string
  sizeBytes: number
  uploadedAt: string // YYYY-MM-DD HH:mm
  uploadDate: string // YYYY-MM-DD
  linkedNoteIds: string[]
  historicalRefNoteTitle?: string
  syncStatus: AttachmentSyncStatus
  previewSupported: boolean
  previewDataUrl?: string
  previewText?: string
  checksum: string
}

export type TrashObjectKind = 'note' | 'attachment' | 'review' | 'task' | 'todo_habit' | 'focus_session'

export interface TrashEntry {
  id: string
  kind: TrashObjectKind
  originalId: string
  title: string
  summary: string
  sourceLabel: string
  relationHint: string
  deletedAt: string // ISO or YYYY-MM-DD HH:mm
  deletedDate: string // YYYY-MM-DD
  retentionRule: 'note-policy' | 'manual-only'
  payload: KnowledgeNote | AttachmentFile | ReviewEntry | ActionItem | TodoHabitItem | FocusSessionLog
}

export interface AuthorizedDevice {
  id: string
  name: string
  platform: 'Windows' | 'Android' | 'Web'
  isCurrent: boolean
  lastActiveAt: string
  status: 'authorized' | 'revoked'
}

export interface LanTransferRecord {
  id: string
  time: string
  peerName: string
  summary: string
  status: 'success' | 'waiting-wifi' | 'failed'
}

export interface LanSyncState {
  serviceRunning: boolean
  selectedNetwork: string
  pairingCode: string
  pairedDeviceName: string | null
  wifiOnlyAttachments: boolean
  autoReconnect: boolean
  lastSuccessAt: string | null
  pendingCount: number
  history: LanTransferRecord[]
}

export interface AccountSyncState {
  accountEmail: string
  displayName: string
  connectionMode: 'online' | 'offline' | 'auth-expired'
  deviceReachable: boolean
  recordsExchanged: boolean
  attachmentsVerified: boolean
  lastSuccessAt: string
  pendingChangesCount: number
  unknownPendingCount?: boolean
  wifiOnlyAttachments: boolean
  devices: AuthorizedDevice[]
}

export interface UserPreferences {
  theme: ThemeMode
  readingFontSize: number
  readingLineHeight: number
  readingDensity: 'compact' | 'comfortable' | 'airy'
  readingMaxWidth: 'standard' | 'wide'
  sidebarCollapsed: boolean
  userName: string
  userSubtitle: string
  closeWindowBehavior: 'tray-keep-timer' | 'ask' | 'quit-protect'
  autoPurgeTrashNotes30d: boolean
  attachmentDirectory: string
  localLockEnabled: boolean
  localLockPasscode: string
  autoCheckUpdates: boolean
  autoDownloadUpdates: boolean
}

export interface PageFilterState {
  topic: ReviewTopic | '全部'
  period: ReviewPeriod | '全部'
  tag: string
  keyword: string
  sortBy: 'latest' | 'oldest' | 'updated' | 'readMinutes' | 'title'
  datePreset?: DateRangePreset
  dateFrom?: string
  dateTo?: string
}
