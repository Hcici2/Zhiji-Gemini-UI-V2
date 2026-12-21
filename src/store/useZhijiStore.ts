import { computed, ref, watch } from 'vue'
import type {
  ActionItem,
  ActiveTimerState,
  FocusSessionLog,
  LibraryDisplayMode,
  NavPage,
  PageFilterState,
  ReviewEditorDraft,
  ReviewEntry,
  ReviewPeriod,
  ReviewTopic,
  ThemeMode,
  TimerMode,
  UserPreferences
} from '../types'
import { createDemoSeedData } from '../services/mock/demoSeedService'
import { readStorageJson, removeStorageKey, safeClone, writeStorageJson } from '../services/storageService'
import {
  calculateStreaks,
  formatLocalDate,
  getLocalTodayStr
} from '../utils/date'

const STORAGE_KEY = 'zhiji-workspace-v2'
const DRAFT_KEY = 'zhiji-editor-draft-v2'

interface PersistedWorkspace {
  schemaVersion: 2
  initialized: boolean
  dataSourceMode: 'demo' | 'user'
  reviews: ReviewEntry[]
  standaloneTasks: ActionItem[]
  focusSessions: FocusSessionLog[]
  activeTimer: ActiveTimerState
  preferences: UserPreferences
}

const defaultPreferences: UserPreferences = {
  theme: 'light',
  readingFontSize: 15.5,
  readingLineHeight: 1.82,
  sidebarCollapsed: false,
  userName: '林木',
  userSubtitle: '本地资料空间'
}

function createIdleTimer(): ActiveTimerState {
  return {
    mode: 'countdown',
    targetMinutes: 25,
    running: false,
    paused: false,
    accumulatedSec: 0,
    segmentStartedAt: null,
    sessionStartedAt: null,
    activeTaskText: '整理今日复盘与核心行动项',
    activeTaskId: null
  }
}

// 1. 实时本地日期（跨午夜自动更新）
const todayStr = ref<string>(getLocalTodayStr())
const storageError = ref<string | null>(null)
const dataSourceMode = ref<'demo' | 'user'>('demo')

function loadInitialWorkspace(): PersistedWorkspace {
  const res = readStorageJson<Partial<PersistedWorkspace>>(STORAGE_KEY)
  if (!res.ok) {
    storageError.value = res.errorMessage ?? '本地存储读取异常，已启用内存工作模式。'
  }

  // 严格区分“首次初始化”与“用户主动清空”
  if (res.data && res.data.initialized === true) {
    return {
      schemaVersion: 2,
      initialized: true,
      dataSourceMode: res.data.dataSourceMode === 'user' ? 'user' : 'demo',
      reviews: Array.isArray(res.data.reviews) ? res.data.reviews : [],
      standaloneTasks: Array.isArray(res.data.standaloneTasks) ? res.data.standaloneTasks : [],
      focusSessions: Array.isArray(res.data.focusSessions) ? res.data.focusSessions : [],
      activeTimer: res.data.activeTimer ? { ...createIdleTimer(), ...res.data.activeTimer } : createIdleTimer(),
      preferences: { ...defaultPreferences, ...(res.data.preferences ?? {}) }
    }
  }

  // 首次启动：写入合成演示数据并立即标记 initialized = true
  const seed = createDemoSeedData(todayStr.value)
  const fresh: PersistedWorkspace = {
    schemaVersion: 2,
    initialized: true,
    dataSourceMode: 'demo',
    reviews: seed.reviews,
    standaloneTasks: seed.standaloneTasks,
    focusSessions: seed.focusSessions,
    activeTimer: createIdleTimer(),
    preferences: { ...defaultPreferences }
  }
  const writeRes = writeStorageJson(STORAGE_KEY, fresh)
  if (!writeRes.ok) {
    storageError.value = writeRes.errorMessage ?? null
  }
  return fresh
}

const initial = loadInitialWorkspace()
dataSourceMode.value = initial.dataSourceMode

// 核心持久化状态
const reviews = ref<ReviewEntry[]>(initial.reviews)
const standaloneTasks = ref<ActionItem[]>(initial.standaloneTasks)
const focusSessions = ref<FocusSessionLog[]>(initial.focusSessions)
const activeTimer = ref<ActiveTimerState>(initial.activeTimer)
const preferences = ref<UserPreferences>(initial.preferences)

// 全局导航与界面状态
const activePage = ref<NavPage>('home')
const previousPage = ref<NavPage>('home')
const sidebarMobileOpen = ref(false)
const libraryDisplayMode = ref<LibraryDisplayMode>('grid')
const selectedReviewId = ref<string>(reviews.value[0]?.id ?? '')

const reviewFilters = ref<PageFilterState>({
  topic: '全部',
  period: '全部',
  tag: '',
  keyword: '',
  sortBy: 'latest'
})

// 页面滚动位置记忆
const pageScrollMap = new Map<NavPage, number>()

// 弹窗与草稿保护状态
const editorModalOpen = ref(false)
const editingReviewId = ref<string | null>(null)
const editorPresetDate = ref<string>(todayStr.value)
const editorPresetTopic = ref<ReviewTopic | null>(null)
const editorDirty = ref(false)
const commandSearchOpen = ref(false)
const savedDraftMeta = ref<ReviewEditorDraft | null>(readStorageJson<ReviewEditorDraft>(DRAFT_KEY).data)

// Toast 提示
const toastMessage = ref('')
const toastTone = ref<'info' | 'success' | 'warning' | 'error'>('success')
let toastTimer: number | undefined

function showToast(message: string, tone: 'info' | 'success' | 'warning' | 'error' = 'success') {
  toastMessage.value = message
  toastTone.value = tone
  if (toastTimer) window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toastMessage.value = ''
  }, 3000)
}

// 持久化写入函数（捕获异常并明确提示）
function persistWorkspace(): boolean {
  const payload: PersistedWorkspace = {
    schemaVersion: 2,
    initialized: true,
    dataSourceMode: dataSourceMode.value,
    reviews: reviews.value,
    standaloneTasks: standaloneTasks.value,
    focusSessions: focusSessions.value,
    activeTimer: activeTimer.value,
    preferences: preferences.value
  }
  const result = writeStorageJson(STORAGE_KEY, payload)
  if (!result.ok) {
    storageError.value = result.errorMessage ?? '本地存储写入失败'
    showToast('本地暂存失败，请查看顶部提示或导出备份', 'error')
    return false
  }
  if (storageError.value) {
    storageError.value = null
  }
  return true
}

function retryPersist() {
  if (persistWorkspace()) {
    showToast('本地数据已重新保存成功', 'success')
  }
}

// 主题与排版实时应用
function applyThemeAndTypography() {
  const root = document.documentElement
  root.setAttribute('data-theme', preferences.value.theme)
  root.style.setProperty('--zh-body', `${preferences.value.readingFontSize}px`)
  root.style.setProperty('--zh-body-lh', String(preferences.value.readingLineHeight))
}

applyThemeAndTypography()

watch(
  [reviews, standaloneTasks, focusSessions, activeTimer, preferences, dataSourceMode],
  () => {
    applyThemeAndTypography()
    persistWorkspace()
  },
  { deep: true }
)

// ==================== 计时器（基于时间戳，切页与刷新不丢状态） ====================
const nowMs = ref<number>(Date.now())
let clockInterval: number | undefined

function ensureClockRunning() {
  if (clockInterval) return
  clockInterval = window.setInterval(() => {
    nowMs.value = Date.now()
    checkMidnightRollover()
  }, 1000)
}

function checkMidnightRollover() {
  const latest = getLocalTodayStr()
  if (latest !== todayStr.value) {
    todayStr.value = latest
    showToast(`已进入新的一天（${latest}），日历与今日统计已更新`, 'info')
  }
}

ensureClockRunning()
if (typeof window !== 'undefined') {
  window.addEventListener('focus', () => {
    nowMs.value = Date.now()
    checkMidnightRollover()
  })
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      nowMs.value = Date.now()
      checkMidnightRollover()
    }
  })
  window.addEventListener('beforeunload', (event: BeforeUnloadEvent) => {
    if (editorDirty.value || activeTimer.value.running) {
      event.preventDefault()
      event.returnValue = ''
    }
  })
}

/** 当前活动计时的实时有效秒数（暂停期间不增长） */
const timerElapsedSeconds = computed(() => {
  const t = activeTimer.value
  let total = t.accumulatedSec
  if (t.running && t.segmentStartedAt) {
    total += Math.max(0, Math.floor((nowMs.value - t.segmentStartedAt) / 1000))
  }
  return total
})

const timerTargetSeconds = computed(() => Math.max(60, activeTimer.value.targetMinutes * 60))

/** 倒计时剩余秒数（不显示负数） */
const timerRemainingSeconds = computed(() => {
  if (activeTimer.value.mode === 'stopwatch') return 0
  return Math.max(0, timerTargetSeconds.value - timerElapsedSeconds.value)
})

/** 倒计时超时秒数 */
const timerOvertimeSeconds = computed(() => {
  if (activeTimer.value.mode === 'stopwatch') return 0
  return Math.max(0, timerElapsedSeconds.value - timerTargetSeconds.value)
})

const isTimerActive = computed(() => activeTimer.value.running || activeTimer.value.paused)

function startTimer(opts?: { taskText?: string; taskId?: string | null; mode?: TimerMode; targetMinutes?: number }) {
  const t = activeTimer.value
  if (opts?.taskText !== undefined) t.activeTaskText = opts.taskText
  if (opts?.taskId !== undefined) t.activeTaskId = opts.taskId
  if (opts?.mode !== undefined && !t.running && !t.paused) t.mode = opts.mode
  if (opts?.targetMinutes !== undefined && !t.running && !t.paused) t.targetMinutes = opts.targetMinutes

  if (t.running) return
  const now = Date.now()
  nowMs.value = now
  if (!t.sessionStartedAt) {
    t.sessionStartedAt = now
    t.accumulatedSec = 0
  }
  t.segmentStartedAt = now
  t.running = true
  t.paused = false
}

function pauseTimer() {
  const t = activeTimer.value
  if (!t.running) return
  const now = Date.now()
  nowMs.value = now
  if (t.segmentStartedAt) {
    t.accumulatedSec += Math.max(0, Math.floor((now - t.segmentStartedAt) / 1000))
  }
  t.segmentStartedAt = null
  t.running = false
  t.paused = true
}

function toggleStartOrPauseTimer() {
  if (activeTimer.value.running) {
    pauseTimer()
  } else {
    startTimer()
  }
}

/**
 * 结束本次计时（严格区分“结束本次计时”与“完成整个任务”）
 */
function finishTimerSession(markTaskDone = false) {
  const t = activeTimer.value
  if (!t.running && !t.paused) return
  const now = Date.now()
  nowMs.value = now
  const effectiveSeconds = timerElapsedSeconds.value
  const startedAt = t.sessionStartedAt ?? now

  if (effectiveSeconds >= 1) {
    const log: FocusSessionLog = {
      id: 'fs-' + now,
      date: formatLocalDate(new Date(now)),
      taskText: t.activeTaskText.trim() || '专注工作',
      mode: t.mode,
      startedAt,
      endedAt: now,
      effectiveSeconds,
      completedTask: markTaskDone
    }
    focusSessions.value.unshift(log)
  }

  if (markTaskDone && t.activeTaskId) {
    markActionDoneById(t.activeTaskId, true)
  }

  t.running = false
  t.paused = false
  t.accumulatedSec = 0
  t.segmentStartedAt = null
  t.sessionStartedAt = null

  const mins = Math.max(1, Math.round(effectiveSeconds / 60))
  showToast(
    markTaskDone
      ? `已结束本次计时（有效 ${mins} 分钟）并标记任务完成`
      : `已结束本次计时，记录有效用时 ${mins} 分钟`,
    'success'
  )
}

function resetTimer(minutes?: number, mode?: TimerMode) {
  const t = activeTimer.value
  if (minutes !== undefined) t.targetMinutes = minutes
  if (mode !== undefined) t.mode = mode
  t.running = false
  t.paused = false
  t.accumulatedSec = 0
  t.segmentStartedAt = null
  t.sessionStartedAt = null
}

// ==================== 统一实时派生指标（零硬编码虚假数据） ====================
const sortedReviews = computed(() =>
  [...reviews.value].sort((a, b) => {
    if (a.pinned && !b.pinned) return -1
    if (!a.pinned && b.pinned) return 1
    return b.date.localeCompare(a.date)
  })
)

const selectedReview = computed(
  () => reviews.value.find(r => r.id === selectedReviewId.value) ?? sortedReviews.value[0] ?? null
)

const allActions = computed(() => {
  const fromReviews = reviews.value.flatMap(r =>
    r.actions.map(act => ({
      ...act,
      sourceReviewId: r.id,
      sourceTitle: r.title,
      sourceTopic: r.topic
    }))
  )
  const standalone = standaloneTasks.value.map(act => ({
    ...act,
    sourceReviewId: null as string | null,
    sourceTitle: '日常待办',
    sourceTopic: '收集箱' as ReviewTopic
  }))
  return [...standalone, ...fromReviews]
})

const pendingActionsCount = computed(() => allActions.value.filter(a => !a.done).length)
const doneActionsCount = computed(() => allActions.value.filter(a => a.done).length)

const actionCompletionRate = computed<number | null>(() => {
  const total = allActions.value.length
  if (total === 0) return null
  return Math.round((doneActionsCount.value / total) * 100)
})

const totalWordCount = computed(() =>
  reviews.value.reduce((sum, item) => sum + (item.wordCount || 0), 0)
)

const avgWordCount = computed(() => {
  if (reviews.value.length === 0) return 0
  return Math.round(totalWordCount.value / reviews.value.length)
})

const streaks = computed(() =>
  calculateStreaks(
    reviews.value.map(r => r.date),
    todayStr.value
  )
)

const todayFocusSeconds = computed(() => {
  const logged = focusSessions.value
    .filter(s => s.date === todayStr.value)
    .reduce((sum, s) => sum + s.effectiveSeconds, 0)
  return logged + (isTimerActive.value ? timerElapsedSeconds.value : 0)
})

const todayFocusMinutes = computed(() => Math.floor(todayFocusSeconds.value / 60))

const todayFocusSessionsCount = computed(
  () => focusSessions.value.filter(s => s.date === todayStr.value).length
)

const topicCounts = computed(() => {
  const map: Record<ReviewTopic, number> = {
    项目复盘: 0,
    读书笔记: 0,
    思维模型: 0,
    生活实验: 0,
    收集箱: 0
  }
  for (const r of reviews.value) {
    map[r.topic] = (map[r.topic] ?? 0) + 1
  }
  return map
})

const periodCounts = computed(() => {
  const map: Record<ReviewPeriod, number> = {
    日复盘: 0,
    周复盘: 0,
    月度总结: 0,
    年度复盘: 0
  }
  for (const r of reviews.value) {
    map[r.period] = (map[r.period] ?? 0) + 1
  }
  return map
})

const topTags = computed(() => {
  const counter = new Map<string, number>()
  for (const r of reviews.value) {
    for (const tag of r.tags) {
      counter.set(tag, (counter.get(tag) ?? 0) + 1)
    }
  }
  return [...counter.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([tag, count]) => ({ tag, count }))
})

const availableYears = computed(() => {
  const currentYear = Number(todayStr.value.slice(0, 4))
  const set = new Set<number>([currentYear, currentYear - 1])
  for (const r of reviews.value) {
    const y = Number(r.date.slice(0, 4))
    if (Number.isInteger(y) && y > 1900) set.add(y)
  }
  return [...set].sort((a, b) => b - a)
})

/**
 * 某一日的真实复盘聚合映射（单数据源，供首页月历与年度热力图共享）
 */
const reviewsByDate = computed(() => {
  const map = new Map<string, ReviewEntry[]>()
  for (const r of reviews.value) {
    const list = map.get(r.date) ?? []
    list.push(r)
    map.set(r.date, list)
  }
  return map
})

function getDateActivityLevel(dateStr: string): 0 | 1 | 2 | 3 | 4 {
  const list = reviewsByDate.value.get(dateStr)
  if (!list || list.length === 0) return 0
  const totalWords = list.reduce((s, r) => s + r.wordCount, 0)
  const hasDeep = list.some(r => r.depth === 'deep')
  if (list.length >= 2 || totalWords >= 700) return 4
  if (hasDeep || totalWords >= 350) return 3
  if (totalWords >= 120) return 2
  return 1
}

// ==================== 导航与业务操作 ====================
function toggleTheme(mode?: ThemeMode) {
  preferences.value.theme = mode ?? (preferences.value.theme === 'light' ? 'dark' : 'light')
  showToast(preferences.value.theme === 'dark' ? '已切换至护眼深色模式' : '已切换至清新浅色模式', 'info')
}

function toggleSidebarCollapsed() {
  preferences.value.sidebarCollapsed = !preferences.value.sidebarCollapsed
}

function navigateTo(
  page: NavPage,
  opts?: { topic?: ReviewTopic | '全部'; period?: ReviewPeriod | '全部'; tag?: string }
) {
  pageScrollMap.set(activePage.value, window.scrollY)
  if (page !== 'detail') {
    previousPage.value = activePage.value === 'detail' ? previousPage.value : activePage.value
  }
  if (opts?.topic !== undefined) reviewFilters.value.topic = opts.topic
  if (opts?.period !== undefined) reviewFilters.value.period = opts.period
  if (opts?.tag !== undefined) reviewFilters.value.tag = opts.tag

  activePage.value = page
  sidebarMobileOpen.value = false

  const savedScroll = pageScrollMap.get(page) ?? 0
  window.requestAnimationFrame(() => {
    window.scrollTo({ top: page === 'detail' ? 0 : savedScroll, behavior: 'auto' })
  })
}

function openReviewDetail(id: string) {
  pageScrollMap.set(activePage.value, window.scrollY)
  if (activePage.value !== 'detail') {
    previousPage.value = activePage.value
  }
  selectedReviewId.value = id
  activePage.value = 'detail'
  sidebarMobileOpen.value = false
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function openNewReviewModal(opts?: { date?: string; topic?: ReviewTopic }) {
  editingReviewId.value = null
  editorPresetDate.value = opts?.date ?? todayStr.value
  editorPresetTopic.value = opts?.topic ?? null
  editorModalOpen.value = true
}

function openEditReviewModal(id: string) {
  editingReviewId.value = id
  editorModalOpen.value = true
}

function saveEditorDraft(draft: ReviewEditorDraft): boolean {
  savedDraftMeta.value = safeClone(draft)
  const res = writeStorageJson(DRAFT_KEY, draft)
  if (!res.ok) {
    storageError.value = res.errorMessage ?? '草稿暂存失败'
    return false
  }
  return true
}

function clearEditorDraft() {
  savedDraftMeta.value = null
  removeStorageKey(DRAFT_KEY)
}

function saveReview(entry: ReviewEntry) {
  dataSourceMode.value = 'user'
  const cleanEntry = safeClone(entry)
  const idx = reviews.value.findIndex(r => r.id === cleanEntry.id)
  if (idx >= 0) {
    reviews.value[idx] = cleanEntry
    showToast('复盘已更新并保存到本地', 'success')
  } else {
    reviews.value.unshift(cleanEntry)
    showToast('新复盘已保存并同步到日历与统计', 'success')
  }
  selectedReviewId.value = cleanEntry.id
  editorDirty.value = false
  clearEditorDraft()
  editorModalOpen.value = false
}

function deleteReview(id: string) {
  const idx = reviews.value.findIndex(r => r.id === id)
  if (idx < 0) return
  dataSourceMode.value = 'user'
  reviews.value.splice(idx, 1)
  showToast('已删除该条复盘记录', 'info')
  if (activePage.value === 'detail') {
    activePage.value = 'reviews'
  }
}

function togglePinReview(id: string) {
  const target = reviews.value.find(r => r.id === id)
  if (!target) return
  target.pinned = !target.pinned
  showToast(target.pinned ? '已置顶至复盘列表前列' : '已取消置顶', 'info')
}

function markActionDoneById(actionId: string, done: boolean) {
  const sTask = standaloneTasks.value.find(a => a.id === actionId)
  if (sTask) {
    sTask.done = done
    sTask.completedAt = done ? todayStr.value : null
    return
  }
  for (const rev of reviews.value) {
    const item = rev.actions.find(a => a.id === actionId)
    if (item) {
      item.done = done
      item.completedAt = done ? todayStr.value : null
      return
    }
  }
}

function toggleActionItem(actionId: string, reviewId: string | null) {
  dataSourceMode.value = 'user'
  if (reviewId) {
    const rev = reviews.value.find(r => r.id === reviewId)
    const item = rev?.actions.find(a => a.id === actionId)
    if (item) {
      item.done = !item.done
      item.completedAt = item.done ? todayStr.value : null
    }
  } else {
    const item = standaloneTasks.value.find(a => a.id === actionId)
    if (item) {
      item.done = !item.done
      item.completedAt = item.done ? todayStr.value : null
    }
  }
}

function addStandaloneTask(text: string, dueDate?: string) {
  const trimmed = text.trim()
  if (!trimmed) return
  dataSourceMode.value = 'user'
  standaloneTasks.value.unshift({
    id: 'task-' + Date.now(),
    text: trimmed,
    done: false,
    dueDate: dueDate ?? todayStr.value,
    completedAt: null
  })
  showToast('已添加到待办列表', 'success')
}

function removeStandaloneTask(id: string) {
  dataSourceMode.value = 'user'
  standaloneTasks.value = standaloneTasks.value.filter(t => t.id !== id)
}

function reviewToMarkdown(entry: ReviewEntry): string {
  const lines: string[] = [
    `# ${entry.title}`,
    '',
    `> 周期：${entry.period} | 主题：${entry.topic} | 归档日期：${entry.date}`,
    ''
  ]
  if (entry.insight) {
    lines.push('## 核心洞察', `> ${entry.insight}`, '')
  }
  for (const sec of entry.sections) {
    lines.push(`## ${sec.heading}`, '')
    for (const p of sec.paragraphs) {
      lines.push(p, '')
    }
    if (sec.subitems?.length) {
      for (const sub of sec.subitems) {
        lines.push(`### ${sub.title}`, sub.body, '')
      }
    }
  }
  if (entry.actions.length) {
    lines.push('## 行动项', '')
    for (const a of entry.actions) {
      lines.push(`- [${a.done ? 'x' : ' '}] ${a.text}`)
    }
    lines.push('')
  }
  if (entry.tags.length) {
    lines.push(entry.tags.map(t => `#${t}`).join(' '))
  }
  return lines.join('\n')
}

async function copyMarkdown(entry: ReviewEntry) {
  const md = reviewToMarkdown(entry)
  try {
    await navigator.clipboard.writeText(md)
    showToast('已复制 Markdown 到剪贴板', 'success')
  } catch {
    showToast('浏览器限制剪贴板访问，可使用“导出 .md”下载', 'warning')
  }
}

function downloadMarkdown(entry: ReviewEntry) {
  const md = reviewToMarkdown(entry)
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${entry.date}-${entry.slug}.md`
  a.click()
  URL.revokeObjectURL(url)
  showToast(`已导出 ${entry.date}-${entry.slug}.md`, 'success')
}

function exportAllJsonBackup() {
  const blob = new Blob(
    [
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          app: '知己 ZHIJI · UI V2.0',
          dataSourceMode: dataSourceMode.value,
          reviews: safeClone(reviews.value),
          standaloneTasks: safeClone(standaloneTasks.value),
          focusSessions: safeClone(focusSessions.value),
          preferences: safeClone(preferences.value)
        },
        null,
        2
      )
    ],
    { type: 'application/json;charset=utf-8' }
  )
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `zhiji-backup-${todayStr.value}.json`
  a.click()
  URL.revokeObjectURL(url)
  showToast('完整 JSON 数据备份已下载', 'success')
}

function clearAllData() {
  dataSourceMode.value = 'user'
  reviews.value = []
  standaloneTasks.value = []
  focusSessions.value = []
  resetTimer()
  selectedReviewId.value = ''
  clearEditorDraft()
  showToast('已清空所有记录，当前为空白资料空间（刷新不会恢复演示数据）', 'info')
}

function resetDemoData() {
  const seed = createDemoSeedData(todayStr.value)
  dataSourceMode.value = 'demo'
  reviews.value = seed.reviews
  standaloneTasks.value = seed.standaloneTasks
  focusSessions.value = seed.focusSessions
  resetTimer(25, 'countdown')
  selectedReviewId.value = seed.reviews[0]?.id ?? ''
  clearEditorDraft()
  showToast('已恢复初始演示数据', 'success')
}

export function useZhijiStore() {
  return {
    todayStr,
    storageError,
    dataSourceMode,
    reviews,
    sortedReviews,
    standaloneTasks,
    focusSessions,
    activeTimer,
    preferences,
    activePage,
    previousPage,
    sidebarMobileOpen,
    libraryDisplayMode,
    selectedReviewId,
    selectedReview,
    reviewFilters,
    editorModalOpen,
    editingReviewId,
    editorPresetDate,
    editorPresetTopic,
    editorDirty,
    savedDraftMeta,
    commandSearchOpen,
    toastMessage,
    toastTone,
    timerElapsedSeconds,
    timerTargetSeconds,
    timerRemainingSeconds,
    timerOvertimeSeconds,
    isTimerActive,
    allActions,
    pendingActionsCount,
    doneActionsCount,
    actionCompletionRate,
    totalWordCount,
    avgWordCount,
    streaks,
    todayFocusMinutes,
    todayFocusSessionsCount,
    topicCounts,
    periodCounts,
    topTags,
    availableYears,
    reviewsByDate,
    getDateActivityLevel,
    showToast,
    retryPersist,
    toggleTheme,
    toggleSidebarCollapsed,
    navigateTo,
    openReviewDetail,
    openNewReviewModal,
    openEditReviewModal,
    saveEditorDraft,
    clearEditorDraft,
    saveReview,
    deleteReview,
    togglePinReview,
    toggleActionItem,
    addStandaloneTask,
    removeStandaloneTask,
    startTimer,
    pauseTimer,
    toggleStartOrPauseTimer,
    finishTimerSession,
    resetTimer,
    reviewToMarkdown,
    copyMarkdown,
    downloadMarkdown,
    exportAllJsonBackup,
    clearAllData,
    resetDemoData
  }
}
