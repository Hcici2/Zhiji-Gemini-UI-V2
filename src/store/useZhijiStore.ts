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
  SettingsPanel,
  TaskPriority,
  ThemeMode,
  TimerMode,
  TodoHabitItem,
  TodoHabitStatus,
  TrashEntry,
  UserPreferences,
  WorkspaceId
} from '../types'
import { createDemoSeedData, reviewTemplates } from '../services/mock/demoSeedService'
import { activeStorageAdapter, readStorageJson, removeStorageKey, safeClone, writeStorageJson } from '../services/storageService'
import {
  calculateStreaks,
  countRealCharacters,
  estimateReadMinutes,
  formatDateTimeShort,
  formatDurationExact,
  formatLocalDate,
  getLocalTodayStr,
  shiftDateStr,
  getWeekStartStr
} from '../utils/date'
import { byDay, segmentMs, summarize } from '../utils/planTime'
import { timeOverlaps, timeSignature } from '../utils/timeOverlaps'
import { reflectionSections, type DayReflection } from '../utils/reviewDay'
import { getWeekdayIso } from '../utils/lunarCalendar'
import { useKnowledgeWorkspace, WORKSPACE_OPTIONS } from './useKnowledgeWorkspace'
import { exportOriginal } from '../services/native/exportOriginal'

const STORAGE_KEY = 'zhiji-workspace-v2'
const DRAFT_KEY = 'zhiji-editor-draft-v2'

interface PersistedWorkspace {
  schemaVersion: 2
  initialized: boolean
  dataSourceMode: 'demo' | 'user'
  reviews: ReviewEntry[]
  standaloneTasks: ActionItem[]
  focusSessions: FocusSessionLog[]
  todoHabits: TodoHabitItem[]
  activeTimer: ActiveTimerState
  timerTransfer?: {id:string; owner:string; device:string} & (
    {phase:'send';timer:ActiveTimerState} | {phase:'receipt'}
  )
  preferences: UserPreferences
}

const defaultPreferences: UserPreferences = {
  theme: 'light',
  readingFontSize: 15.5,
  readingLineHeight: 1.82,
  readingDensity: 'comfortable',
  readingMaxWidth: 'standard',
  sidebarCollapsed: false,
  userName: '知己用户',
  userSubtitle: '本机资料空间',
  closeWindowBehavior: 'tray-keep-timer',
  autoPurgeTrashNotes30d: true,
  attachmentDirectory: 'D:\\ZhijiData\\attachments',
  localLockEnabled: false,
  localLockPasscode: '',
  autoCheckUpdates: true,
  autoDownloadUpdates: false
}

const knowledgeWs = useKnowledgeWorkspace()

function createIdleTimer(): ActiveTimerState {
  return {
    mode: 'countdown',
    targetMinutes: 25,
    running: false,
    paused: false,
    accumulatedSec: 0,
    pausedAccumulatedSec: 0,
    segmentStartedAt: null,
    pauseStartedAt: null,
    sessionStartedAt: null,
    activeTaskText: '自由计时',
    activeTaskId: null,
    duePromptDismissed: false,
    deviceLabel: 'Windows 桌面端'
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
    const fallbackHabits =
      res.data.dataSourceMode === 'demo' ? createDemoSeedData(todayStr.value).todoHabits : []
    return {
      schemaVersion: 2,
      initialized: true,
      dataSourceMode: res.data.dataSourceMode === 'user' ? 'user' : 'demo',
      reviews: Array.isArray(res.data.reviews) ? res.data.reviews : [],
      standaloneTasks: Array.isArray(res.data.standaloneTasks) ? res.data.standaloneTasks : [],
      focusSessions: Array.isArray(res.data.focusSessions) ? res.data.focusSessions : [],
      todoHabits: Array.isArray(res.data.todoHabits) ? res.data.todoHabits : fallbackHabits,
      activeTimer: res.data.activeTimer ? { ...createIdleTimer(), ...res.data.activeTimer } : createIdleTimer(),
      timerTransfer: res.data.timerTransfer,
      preferences: { ...defaultPreferences, ...(res.data.preferences ?? {}) }
    }
  }

  // 首次使用从空白开始，旧记录保持原样。演示数据只在设置中手动载入。
  const fresh: PersistedWorkspace = {
    schemaVersion: 2,
    initialized: true,
    dataSourceMode: 'user',
    reviews: [],
    standaloneTasks: [],
    focusSessions: [],
    todoHabits: [],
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
const overlaps = computed(()=>timeOverlaps(focusSessions.value))
watch(overlaps,rows=>{
  const pending = new Set(rows.map(row=>row.log.id))
  for (const log of focusSessions.value) {
    if (pending.has(log.id)) {
      log.localOverlap=true
      log.conflictPending=true
    } else if (log.localOverlap) {
      delete log.localOverlap
      delete log.conflictPending
    }
  }
},{immediate:true})
const todoHabits = ref<TodoHabitItem[]>(initial.todoHabits)
const activeTimer = ref<ActiveTimerState>(initial.activeTimer)
const timerTransfer = ref<PersistedWorkspace['timerTransfer']>(initial.timerTransfer)
const claimingTimer = ref(false)
const preferences = ref<UserPreferences>(initial.preferences)

// 全局导航与界面状态
const MOBILE_ROOT_PAGES = new Set<NavPage>(['home', 'knowledge', 'focus', 'reviews', 'mine'])
const activePage = ref<NavPage>('home')
const projectId = ref('')
const quickSheetOpen = ref(false)
const planRequest = ref<{ date:string; id?:string } | null>(null)
const libraryRequest = ref<'inbox' | 'projects' | 'all' | null>(null)
function openLibrary(tab:'inbox' | 'projects' | 'all' = 'all') {
  projectId.value = ''
  navigateTo('knowledge')
  libraryRequest.value = tab
}
function openPlanDay(date = todayStr.value, id?:string) {
  navigateTo('focus')
  planRequest.value = { date, id }
}
const currentProject = computed(() => knowledgeWs.knowledgeNotes.value.find(n => n.id === projectId.value && n.project))
const parentProject = computed(() => {
  const id = currentProject.value?.project?.parentId
  return id && id !== projectId.value ? knowledgeWs.knowledgeNotes.value.find(n => n.id === id && n.project) : undefined
})
let libraryScroll = 0
let parentScroll = 0
watch(knowledgeWs.currentWorkspace, () => { projectId.value = '' })
watch(currentProject, current => {
  if (!current && projectId.value) projectId.value = ''
})
function openKnowledge(id: string) {
  const note = knowledgeWs.knowledgeNotes.value.find(n => n.id === id)
  if (!note) return
  if (!note.project) return openNoteDetail(id, false)
  // 继续上次按实际访问时间排序。浏览项目不产生动态，也不覆盖笔记编辑时间。
  note.progressAt = Date.now()
  if (activePage.value !== 'knowledge') navigateTo('knowledge')
  else if (!projectId.value) libraryScroll = window.scrollY
  parentScroll = note.project.parentId === projectId.value ? window.scrollY : 0
  projectId.value = id
  pushBrowserBackState('knowledge')
  window.requestAnimationFrame(() => window.scrollTo(0, 0))
}
function closeProject(toLibrary = false) {
  projectId.value = toLibrary ? '' : parentProject.value?.id ?? ''
  window.requestAnimationFrame(() => window.scrollTo(0, projectId.value ? parentScroll : libraryScroll))
}
const todoEditorRequest = ref<{ id?: string } | null>(null)

function openTodoEditor(id?: string) {
  if (!id) openPlanDay()
  else navigateTo('focus')
  todoEditorRequest.value = { id }
}
const previousPage = ref<NavPage>('home')
const navHistory = ref<NavPage[]>([])
const isSubPage = computed(() => !MOBILE_ROOT_PAGES.has(activePage.value))
const sidebarMobileOpen = ref(false)
const libraryDisplayMode = ref<LibraryDisplayMode>('grid')
const selectedReviewId = ref<string>(reviews.value[0]?.id ?? '')
const reviewArchiveOpen = ref(false)
const settingsPanel = ref<SettingsPanel>('appearance')
const growthView = ref({ month:'', annual:false, year:Number(todayStr.value.slice(0,4)), calendarMonth:Number(todayStr.value.slice(5,7)) })
function openReviewHistory(year?:number,topic:ReviewTopic | '全部' = '全部', tag='') {
  reviewFilters.value = {
    keyword:'',period:'全部',topic,tag,sortBy:'latest',
    datePreset:year ? 'custom' : 'all',dateFrom:year ? year + '-01-01' : '',dateTo:year ? year + '-12-31' : ''
  }
  navigateTo('reviews',{topic})
}
const dayDraftKey = computed(() => 'zhiji-day-draft-v1:' + knowledgeWs.currentWorkspace.value)
const dayDraftReset = ref(0)
function clearDayDraft() {
  removeStorageKey(dayDraftKey.value)
  dayDraftReset.value++
}
function showReviewArchive(open:boolean) {
  if (open && !reviewArchiveOpen.value) pushBrowserBackState('reviews')
  reviewArchiveOpen.value = open
  window.scrollTo(0,0)
}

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
const editorDrafts = ref<ReviewEditorDraft[]>(loadReviewDrafts())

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
    todoHabits: todoHabits.value,
    activeTimer: activeTimer.value,
    timerTransfer: timerTransfer.value,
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

// 仅在主题或阅读排版真正变更时更新 :root，避免每次点击待办/计时触发全页样式重算
watch(
  [
    () => preferences.value.theme,
    () => preferences.value.readingFontSize,
    () => preferences.value.readingLineHeight
  ],
  () => {
    applyThemeAndTypography()
  }
)

let persistTimer: number | null = null
function schedulePersistWorkspace() {
  if (persistTimer !== null) window.clearTimeout(persistTimer)
  persistTimer = window.setTimeout(() => {
    persistTimer = null
    persistWorkspace()
  }, 260)
}

if (typeof window !== 'undefined') {
  const flushPersist = () => {
    if (persistTimer !== null) {
      window.clearTimeout(persistTimer)
      persistTimer = null
      persistWorkspace()
    }
  }
  window.addEventListener('pagehide', flushPersist)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPersist()
  })
}

watch(
  [reviews, standaloneTasks, focusSessions, todoHabits, activeTimer, timerTransfer, preferences, dataSourceMode],
  () => {
    schedulePersistWorkspace()
  },
  { deep: true }
)

// ==================== 计时器（基于时间戳，切页与刷新不丢状态） ====================
const nowMs = ref<number>(Date.now())
let clockInterval: number | undefined

function ensureClockRunning() {
  if (clockInterval) return
  let tickCount = 0
  clockInterval = window.setInterval(() => {
    if (activeTimer.value.running) {
      nowMs.value = Date.now()
    }
    tickCount += 1
    if (tickCount >= 60) {
      tickCount = 0
      checkMidnightRollover()
    }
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

const timerPanel = ref<'setup' | 'running' | 'finish' | null>(null)
const timerPlan = ref<TodoHabitItem | null>(null)
const activePlan = computed(() => todoHabits.value.find(h => h.id === activeTimer.value.todoId))
const timerTargetSeconds = computed(() => activeTimer.value.targetSeconds ?? Math.max(60, activeTimer.value.targetMinutes * 60))
const isTimerActive = computed(() => activeTimer.value.running || activeTimer.value.paused)

function accumulatedMs() {
  const t = activeTimer.value
  return t.segments ? segmentMs(t.segments) : t.accumulatedSec * 1000
}

function segmentEnd(now: number) {
  const t = activeTimer.value
  const start = t.segmentStartedAt ?? now
  const deadline = t.mode === 'countdown' && !t.duePromptDismissed
    ? start + timerTargetSeconds.value * 1000 - accumulatedMs() : Infinity
  return Math.max(start, Math.min(now, deadline))
}

const timerElapsedSeconds = computed(() => {
  const t = activeTimer.value
  const runningMs = t.running && t.segmentStartedAt ? segmentEnd(nowMs.value) - t.segmentStartedAt : 0
  return Math.floor((accumulatedMs() + runningMs) / 1000)
})
const timerRemainingSeconds = computed(() => activeTimer.value.mode === 'countdown'
  ? Math.max(0, timerTargetSeconds.value - timerElapsedSeconds.value) : 0)
const timerOvertimeSeconds = computed(() => activeTimer.value.mode === 'countdown'
  ? Math.max(0, timerElapsedSeconds.value - timerTargetSeconds.value) : 0)
const isTimerDuePromptVisible = computed(() => activeTimer.value.mode === 'countdown' &&
  isTimerActive.value && !activeTimer.value.duePromptDismissed && !timerRemainingSeconds.value)
const timerPausedSeconds = computed(() => {
  const start = activeTimer.value.sessionStartedAt
  return start ? Math.max(0, Math.floor((nowMs.value - start) / 1000) - timerElapsedSeconds.value) : 0
})

function startTimer(opts?: {
  taskText?: string
  taskId?: string | null
  mode?: TimerMode
  targetMinutes?: number
  targetSeconds?: number
  todoId?: string
}) {
  const t = activeTimer.value
  if (timerTransfer.value?.phase==='send' || claimingTimer.value) {
    showToast('请先在「今天」完成计时转交','info')
    return false
  }
  if (isTimerActive.value && opts) return false
  if (t.running) return true
  const now = Date.now()
  nowMs.value = now
  if (!t.paused) {
    const minutes = opts?.targetMinutes ?? 25
    Object.assign(t, createIdleTimer(), {
      activeTaskText: opts?.taskText ?? '自由计时', activeTaskId: opts?.taskId ?? null,
      todoId: opts?.todoId, segments: [], mode: opts?.mode ?? 'countdown',
      targetMinutes: minutes, targetSeconds: opts?.targetSeconds ?? minutes * 60,
      sessionStartedAt: now, deviceLabel: /Android/i.test(globalThis.navigator?.userAgent ?? '') ? 'Android' : '网页 / 桌面端'
    })
  } else if (isTimerDuePromptVisible.value) {
    t.duePromptDismissed = true
  }
  t.pauseStartedAt = null
  t.segmentStartedAt = now
  t.running = true
  t.paused = false
  return true
}

function pauseTimer() {
  const t = activeTimer.value
  if (!t.running || !t.segmentStartedAt) return
  const now = Date.now()
  const end = segmentEnd(now)
  if (t.segments) {
    t.segments.push({ start: t.segmentStartedAt, end })
    t.accumulatedSec = Math.floor(segmentMs(t.segments) / 1000)
  } else t.accumulatedSec += Math.floor((end - t.segmentStartedAt) / 1000)
  t.segmentStartedAt = null
  t.pauseStartedAt = end
  t.running = false
  t.paused = true
  nowMs.value = now
}

watch(isTimerDuePromptVisible, due => {
  if (!due) return
  pauseTimer()
  timerPanel.value = 'running'
}, { immediate: true })

function continueTimerOvertime() {
  if (isTimerDuePromptVisible.value) startTimer()
}
function toggleStartOrPauseTimer() {
  if (activeTimer.value.running) pauseTimer()
  else startTimer()
}

function openTimer(plan?: TodoHabitItem) {
  if (isTimerActive.value) {
    if (plan && plan.id !== activeTimer.value.todoId) {
      showToast('请先保存当前计时，再开始其他计划', 'info')
      pauseTimer()
      timerPanel.value = 'finish'
    } else timerPanel.value = 'running'
    return
  }
  timerPlan.value = plan ?? null
  timerPanel.value = 'setup'
}
function settleTimer() {
  if (!isTimerActive.value) return
  pauseTimer()
  timerPanel.value = 'finish'
}

const liveSession = computed<FocusSessionLog | null>(() => {
  const t = activeTimer.value
  if (!isTimerActive.value || !t.sessionStartedAt) return null
  const endedAt = t.paused ? t.pauseStartedAt ?? nowMs.value : segmentEnd(nowMs.value)
  const segments = t.segments?.slice()
  if (t.running && t.segmentStartedAt) segments?.push({ start: t.segmentStartedAt, end: endedAt })
  const effectiveSeconds = timerElapsedSeconds.value
  const span = Math.floor((endedAt - t.sessionStartedAt) / 1000)
  return {
    id: 'fs-' + t.sessionStartedAt, taskId: t.activeTaskId, todoId: t.todoId, segments,
    date: formatLocalDate(new Date(t.sessionStartedAt)), taskText: t.activeTaskText.trim() || '自由计时',
    mode: t.mode, startedAt: t.sessionStartedAt, endedAt, effectiveSeconds,
    pausedSeconds: Math.max(0, span - effectiveSeconds), totalSpanSeconds: span,
    plannedMinutes: t.mode === 'countdown' ? t.targetMinutes : undefined,
    completedTask: false, deviceLabel: t.deviceLabel
  }
})

const planDays = computed(() => {
  const totals = new Map<string, Record<string, number>>()
  for (const log of focusSessions.value) {
    if (!log.todoId || log.conflictPending) continue
    const days = totals.get(log.todoId) ?? {}
    for (const [key, sec] of Object.entries(byDay(log))) days[key] = (days[key] ?? 0) + sec
    totals.set(log.todoId, days)
  }
  return totals
})
function planSeconds(id: string, date: string, live = true) {
  const saved = planDays.value.get(id)?.[date] ?? 0
  const log = live && activeTimer.value.todoId === id ? liveSession.value : null
  return saved + (log ? byDay(log)[date] ?? 0 : 0)
}

function finishTimerSession(markTaskDone = false) {
  pauseTimer()
  const log = liveSession.value
  if (!log) return
  const plan = activePlan.value
  if (log.effectiveSeconds > 0) {
    const paused = activeTimer.value
    const previousMode = dataSourceMode.value
    const before = plan && { ...plan.completedDates }
    const action = log.taskId && !plan
      ? standaloneTasks.value.find(a => a.id === log.taskId) ??
        reviews.value.flatMap(r => r.actions).find(a => a.id === log.taskId)
      : undefined
    const oldAction = action && { done: action.done, completedAt: action.completedAt }
    log.outcome = paused.outcome?.trim() || undefined
    log.nextStep = paused.nextStep?.trim() || undefined
    if (plan) {
      for (const day of Object.keys(byDay(log))) {
        const goal = plan.timing?.goalMinutes
        const reached = plan.timing?.autoCheck && goal && planSeconds(plan.id, day) >= goal * 60
        if ((reached || (markTaskDone && day === log.date)) && isTodoHabitScheduledOnDate(plan, day)) {
          if (!plan.completedDates[day]) toggleTodoHabitCheckIn(plan.id, day)
          log.completedTask = true
        }
      }
    } else if (markTaskDone && log.taskId) {
      markActionDoneById(log.taskId, true)
      log.completedTask = true
    }
    focusSessions.value.unshift(log)
    // 一次写入用时、完成状态和空闲计时器。空间不足时停留在结算页，允许原样重试。
    activeTimer.value = createIdleTimer()
    if (!persistWorkspace()) {
      focusSessions.value.shift()
      if (plan && before) plan.completedDates = before
      if (action && oldAction) Object.assign(action, oldAction)
      dataSourceMode.value = previousMode
      activeTimer.value = paused
      timerPanel.value = 'finish'
      return
    }
    showToast('已保存 ' + formatDurationExact(log.effectiveSeconds) + (log.completedTask ? '，已完成' : ''), 'success')
  }
  resetTimer()
}

function saveManualTime(plan: TodoHabitItem, start: number, end: number, id?: string) {
  if (!Number.isFinite(start) || !Number.isFinite(end) || end > Date.now() || end - start < 1000 || end - start > 86400000)
    return '起止时间须在过去，且单次不超过 24 小时'
  const rows = focusSessions.value
  const overlap = [...rows, liveSession.value].some(log => log && log.id !== id && !log.conflictPending &&
    (log.segments ?? [{ start: log.startedAt, end: log.endedAt }]).some(s => start < s.end && end > s.start))
  if (overlap) return '该时段与已有计时重叠'
  const seconds = Math.floor((end - start) / 1000)
  const previous = rows.find(r => r.id === id && r.todoId === plan.id)
  const record: FocusSessionLog = {
    id: previous?.id ?? 'manual-' + Date.now(), todoId: plan.id, taskText: plan.title,
    outcome: previous?.outcome, nextStep: previous?.nextStep, followUpId: previous?.followUpId,
    date: formatLocalDate(new Date(start)), startedAt: start, endedAt: end,
    mode: previous?.mode ?? 'stopwatch', effectiveSeconds: seconds, completedTask: previous?.completedTask ?? false,
    totalSpanSeconds: seconds, correctionReason: id ? '手动修正' : '手动补录', correctedAt: formatDateTimeShort(Date.now())
  }
  if (previous) rows.splice(rows.indexOf(previous), 1, record)
  else rows.unshift(record)
  rows.sort((a, b) => b.startedAt - a.startedAt)
  return ''
}

function correctFocusSession(sessionId: string, newStartMs: number, newEndMs: number, reason: string): boolean {
  const target = focusSessions.value.find(s => s.id === sessionId)
  if (!target) return false
  const trimmedReason = reason.trim()
  if (!trimmedReason) {
    showToast('请填写时间更正原因', 'warning')
    return false
  }
  if (newEndMs <= newStartMs) {
    showToast('结束时间必须晚于开始时间', 'warning')
    return false
  }
  const spanSec = Math.max(1, Math.floor((newEndMs - newStartMs) / 1000))
  const pausedSec = Math.min(target.pausedSeconds ?? 0, Math.max(0, spanSec - 1))
  target.startedAt = newStartMs
  target.endedAt = newEndMs
  target.totalSpanSeconds = spanSec
  target.effectiveSeconds = Math.max(1, spanSec - pausedSec)
  delete target.segments
  target.date = formatLocalDate(new Date(newEndMs))
  target.correctionReason = trimmedReason
  target.correctedAt = formatDateTimeShort(Date.now())
  showToast('已保存执行时间更正并保留修改原因', 'success')
  return true
}

function resolveFocusSessionConflict(signature:string, strategy:'keep-both'|'discard-overlap'|'mark-deduped') {
  const conflict=overlaps.value.find(row=>row.signature===signature)
  if (!conflict) return showToast('记录已更新，请重新核对','warning')
  const {log,prior,exact,remaining,seconds}=conflict
  const before=safeClone(log)
  if (strategy==='keep-both') {
    log.countAlongside=[...new Set([...(log.countAlongside ?? []),...prior.map(timeSignature)])]
    log.correctionReason='确认两段工作分别计时'
  } else {
    if (!exact && strategy==='mark-deduped') return showToast('旧记录缺少暂停位置，无法准确扣除','warning')
    log.beforeOverlap ??= {effectiveSeconds:log.effectiveSeconds,segments:log.segments,pausedSeconds:log.pausedSeconds}
    log.segments=strategy==='mark-deduped' ? remaining : []
    log.effectiveSeconds=strategy==='mark-deduped' ? seconds : 0
    log.pausedSeconds=Math.max(0,Math.floor((log.endedAt-log.startedAt)/1000)-log.effectiveSeconds)
    log.correctionReason=strategy==='mark-deduped' ? '仅统计未重叠的工作片段' : '保留成果，此条不计用时'
  }
  log.correctedAt=formatDateTimeShort(Date.now())
  delete log.localOverlap
  delete log.conflictPending
  if (!persistWorkspace()) {
    focusSessions.value[focusSessions.value.findIndex(r=>r.id===log.id)]=before
    return showToast('未能保存，已保留待确认记录','warning')
  }
  showToast('已更新用时统计','success')
}

function resetTimer(minutes = 25, mode: TimerMode = 'countdown') {
  activeTimer.value = { ...createIdleTimer(), targetMinutes: minutes, mode }
  timerPanel.value = null
  timerPlan.value = null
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
  () => reviews.value.find(r => r.id === selectedReviewId.value) ?? null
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

const pendingActionsCount = computed(() => {
  const today = todayStr.value
  const pendingHabits = getTodoHabitsForDate(today).filter(h => !h.completedDates[today]).length
  return pendingHabits
})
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

const pendingFocusConflictsCount = computed(
  () => focusSessions.value.filter(s => s.conflictPending).length
)

/** 按跨日分摊规则计算每日有效专注秒数（暂停与待裁决重叠争议不重复计入正式总计） */
const focusSecondsByDate = computed(() => summarize(focusSessions.value, '', '9999', true).days)
const currentDays = computed(() => liveSession.value ? byDay(liveSession.value) : {})
function during(from: string) {
  const today = todayStr.value
  const sum = (days: Record<string, number>) => Object.entries(days)
    .reduce((total, [day, sec]) => total + (day >= from && day <= today ? sec : 0), 0)
  return sum(focusSecondsByDate.value) + sum(currentDays.value)
}
const todayFocusSeconds = computed(() => during(todayStr.value))
const weekFocusSeconds = computed(() => during(getWeekStartStr(todayStr.value)))
const monthFocusSeconds = computed(() => during(todayStr.value.slice(0, 7) + '-01'))

const todayFocusMinutes = computed(() => Math.floor(todayFocusSeconds.value / 60))
const weekFocusMinutes = computed(() => Math.floor(weekFocusSeconds.value / 60))
const monthFocusMinutes = computed(() => Math.floor(monthFocusSeconds.value / 60))

const todayFocusSessionsCount = computed(
  () => focusSessions.value.filter(s => s.date === todayStr.value && !s.conflictPending && s.effectiveSeconds>0).length
)

const allReviewTemplates = computed(() => [...knowledgeWs.customTemplates.value, ...reviewTemplates])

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

function pushBrowserBackState(page: NavPage) {
  if (typeof window === 'undefined' || !window.history?.pushState) return
  try {
    window.history.pushState({ zhijiPage: page }, '')
  } catch {
    // ignore in restricted WebView contexts
  }
}

function defaultParentFor(page: NavPage): NavPage {
  if (page === 'note-detail') return 'knowledge'
  if (page === 'detail' || page === 'review-editor') return 'reviews'
  if (['analytics', 'bookmarks', 'attachments', 'trash', 'storage', 'account', 'settings'].includes(page)) {
    return 'mine'
  }
  return 'home'
}

function navigateTo(
  page: NavPage,
  opts?: { topic?: ReviewTopic | '全部'; period?: ReviewPeriod | '全部'; tag?: string; panel?:SettingsPanel }
) {
  pageScrollMap.set(activePage.value, window.scrollY)
  if (page === 'settings') {
    settingsPanel.value = opts?.panel ?? 'appearance'
    pageScrollMap.set(page,0)
  }
  if (page === 'analytics' && activePage.value !== 'analytics') {
    growthView.value = { month:'', annual:false, year:Number(todayStr.value.slice(0,4)), calendarMonth:Number(todayStr.value.slice(5,7)) }
    pageScrollMap.set(page,0)
  }
  if (MOBILE_ROOT_PAGES.has(page)) {
    navHistory.value = []
  } else if (activePage.value !== page) {
    navHistory.value.push(activePage.value)
    pushBrowserBackState(page)
  }
  if (page !== 'detail') {
    previousPage.value = activePage.value === 'detail' ? previousPage.value : activePage.value
  }
  if (page === 'reviews' && opts) {
    reviewArchiveOpen.value = true
    pageScrollMap.set('reviews',0)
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

function goBack() {
  if (activePage.value === 'knowledge' && currentProject.value) return closeProject()
  if (activePage.value === 'note-detail' && knowledgeWs.noteNavTrail.value.length > 0) {
    goBackNoteHistory()
    return
  }
  if (activePage.value === 'review-editor') {
    editorModalOpen.value = false
  }
  const popped = navHistory.value.pop()
  const target = popped && popped !== activePage.value ? popped : defaultParentFor(activePage.value)
  pageScrollMap.set(activePage.value, window.scrollY)
  activePage.value = target
  sidebarMobileOpen.value = false
  const savedScroll = pageScrollMap.get(target) ?? 0
  window.requestAnimationFrame(() => {
    window.scrollTo({ top: savedScroll, behavior: 'auto' })
  })
}

function openReviewDetail(id: string) {
  pageScrollMap.set(activePage.value, window.scrollY)
  if (activePage.value === 'review-editor') {
    // 保存后详情替换编辑页，返回时不再进入已提交的表单。
    if (navHistory.value[navHistory.value.length - 1] === 'detail') navHistory.value.pop()
  } else if (activePage.value !== 'detail') {
    navHistory.value.push(activePage.value)
    previousPage.value = activePage.value
    pushBrowserBackState('detail')
  }
  selectedReviewId.value = id
  activePage.value = 'detail'
  sidebarMobileOpen.value = false
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function openNewReviewModal(opts?: { date?: string; topic?: ReviewTopic }) {
  if (activePage.value === 'review-editor') {
    showToast('请先保存或关闭当前复盘', 'info')
    return
  }
  editingReviewId.value = null
  editorPresetDate.value = opts?.date ?? todayStr.value
  editorPresetTopic.value = opts?.topic ?? null
  editorModalOpen.value = true
  navigateTo('review-editor')
  window.scrollTo({ top: 0, behavior: 'auto' })
}

function openEditReviewModal(id: string) {
  editingReviewId.value = id
  editorModalOpen.value = true
  navigateTo('review-editor')
  window.scrollTo({ top: 0, behavior: 'auto' })
}

watch(editorModalOpen, open => {
  if (!open && activePage.value === 'review-editor') {
    goBack()
  }
})

function editorDraftKey(id: string | null) {
  return DRAFT_KEY + (id === null ? ':new' : ':review:' + id)
}

function loadReviewDrafts() {
  const drafts = new Map<string | null, ReviewEditorDraft>()
  const keys = [DRAFT_KEY, editorDraftKey(null), ...activeStorageAdapter.keys(DRAFT_KEY + ':review:')]
  for (const key of keys) {
    const draft = readStorageJson<ReviewEditorDraft>(key).data
    if (!draft || !(draft.editingId === null || typeof draft.editingId === 'string') ||
        typeof draft.title !== 'string' || !Array.isArray(draft.sections) ||
        !Array.isArray(draft.actions) || !Array.isArray(draft.linkedIds)) continue
    drafts.set(draft.editingId, draft)
  }
  return [...drafts.values()].sort((a, b) => b.savedAt - a.savedAt)
}

function clearLegacyEditorDraft(id?: string | null) {
  if (id === undefined || readStorageJson<ReviewEditorDraft>(DRAFT_KEY).data?.editingId === id) {
    removeStorageKey(DRAFT_KEY)
  }
}

function saveEditorDraft(draft: ReviewEditorDraft): boolean {
  const id = draft.editingId
  const res = writeStorageJson(editorDraftKey(id), draft)
  // 写满时依然保留本次运行的内容，旧版草稿待新键写入成功再移除。
  editorDrafts.value = [safeClone(draft), ...editorDrafts.value.filter(d => d.editingId !== id)]
  if (!res.ok) {
    storageError.value = res.errorMessage ?? '草稿暂存失败'
    return false
  }
  clearLegacyEditorDraft(id)
  return true
}

function clearEditorDraft(id?: string | null) {
  for (const draft of editorDrafts.value) {
    if (id === undefined || draft.editingId === id) removeStorageKey(editorDraftKey(draft.editingId))
  }
  clearLegacyEditorDraft(id)
  editorDrafts.value = editorDrafts.value.filter(d => id !== undefined && d.editingId !== id)
}

function saveDayNote(value:string, extras?:DayReflection) {
  const parts = reflectionSections(value,extras)
  if (!parts.length) return false
  const now = Date.now()
  const date = extras?.date || todayStr.value
  const body = parts.flatMap(s => s.paragraphs).join('\n')
  const wordCount = countRealCharacters(body)
  const mode = dataSourceMode.value
  dataSourceMode.value = 'user'
  reviews.value.unshift({
    id:'daily-' + now, slug:date + '-daily-' + now, title:body.split('\n')[0].slice(0, 40),
    date, createdAt:formatDateTimeShort(now), updatedAt:formatDateTimeShort(now), period:'日复盘',
    topic:'生活实验', excerpt:body.slice(0,120), insight:'', depth:'note',
    tags:[], sections:parts.map((part,i) => ({ id:'s-' + now + '-' + i, ...part })), actions:[],
    wordCount, readMinutes:estimateReadMinutes(wordCount)
  })
  if (!persistWorkspace()) {
    reviews.value.shift()
    dataSourceMode.value = mode
    return false
  }
  showToast('复盘已保存', 'success')
  return true
}

function saveReview(entry: ReviewEntry) {
  const mode = dataSourceMode.value
  const idx = reviews.value.findIndex(r => r.id === entry.id)
  const old = reviews.value[idx]
  dataSourceMode.value = 'user'
  if (old) reviews.value[idx] = safeClone(entry)
  else reviews.value.unshift(safeClone(entry))
  if (!persistWorkspace()) {
    if (old) reviews.value[idx] = old
    else reviews.value.shift()
    dataSourceMode.value = mode
    return false
  }
  showToast(old ? '复盘已更新' : '复盘已保存', 'success')
  selectedReviewId.value = entry.id
  editorDirty.value = false
  clearEditorDraft(editingReviewId.value)
  editorModalOpen.value = false
  return true
}

function openNoteDetail(noteId: string | null, pushTrail = true) {
  pageScrollMap.set(activePage.value, window.scrollY)
  if (activePage.value === 'note-detail' && pushTrail && knowledgeWs.selectedNoteId.value && knowledgeWs.selectedNoteId.value !== noteId) {
    knowledgeWs.noteNavTrail.value.push(knowledgeWs.selectedNoteId.value)
  } else if (activePage.value !== 'note-detail') {
    navHistory.value.push(activePage.value)
    previousPage.value = activePage.value
    knowledgeWs.noteNavTrail.value = []
    pushBrowserBackState('note-detail')
  }
  // 新建时先写草稿，首次保存成功才生成知识库条目和阅读记录。
  knowledgeWs.selectedNoteId.value = noteId ?? ''
  const opened = knowledgeWs.knowledgeNotes.value.find(n => n.id === noteId)
  if (opened) {
    opened.progressAt = Date.now()
    opened.lastViewedAt = formatDateTimeShort(opened.progressAt)
  }
  if (noteId) knowledgeWs.markLastReadNote(noteId)
  activePage.value = 'note-detail'
  sidebarMobileOpen.value = false
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function goBackNoteHistory() {
  const prevId = knowledgeWs.noteNavTrail.value.pop()
  if (prevId) {
    knowledgeWs.selectedNoteId.value = prevId
    return
  }
  goBack()
}

function switchWorkspaceWithGuard(ws: WorkspaceId) {
  if (ws === knowledgeWs.currentWorkspace.value) return
  if (isTimerActive.value) {
    pauseTimer()
    showToast('切换空间前已自动暂停当前计时，防止跨空间统计混淆', 'warning')
  }
  knowledgeWs.switchWorkspace(ws, todayStr.value)
  const meta = WORKSPACE_OPTIONS.find(w => w.id === ws)
  if (meta) {
    preferences.value.userSubtitle = meta.label
  }
  showToast(`已切换至「${meta?.label ?? ws}」，列表、附件与搜索已隔离`, 'info')
}

function convertReviewToNote(entry: ReviewEntry): boolean {
  const bodyLines: string[] = []
  if (entry.insight) bodyLines.push(`> 核心洞察：${entry.insight}`, '')
  for (const sec of entry.sections) {
    bodyLines.push(`## ${sec.heading}`, '')
    for (const p of sec.paragraphs) bodyLines.push(p, '')
    if (sec.subitems?.length) {
      for (const sub of sec.subitems) {
        bodyLines.push(`### ${sub.title}`, sub.body, '')
      }
    }
  }
  const created = knowledgeWs.saveKnowledgeNote({
    title: `${entry.title}（复盘转存）`,
    body: bodyLines.join('\n').trim(),
    category: entry.topic === '收集箱' ? '收集箱' : '方法沉淀',
    tags: [...entry.tags, '复盘转笔记'],
    archiveDate: entry.date,
    pinned: false
  })
  showToast('已独立转为知识库笔记，原复盘记录保持不变', 'success')
  openNoteDetail(created.id, false)
  return true
}

// 先落盘可恢复副本，再移除原件。任一存储区写入失败都保留原件。
function recycleRecord<T extends ReviewEntry | TodoHabitItem | FocusSessionLog>(
  rows: T[], row: T, meta: Pick<TrashEntry, 'kind' | 'title' | 'summary' | 'sourceLabel' | 'relationHint'>
) {
  const index = rows.indexOf(row)
  if (index < 0) return false
  knowledgeWs.pushTrashEntry({
    ...meta, originalId: row.id, payload: safeClone(row),
    retentionRule: meta.kind === 'review' ? 'note-policy' : 'manual-only'
  })
  const copied = knowledgeWs.persistKnowledgeSpace()
  if (copied) rows.splice(index, 1)
  const mode = dataSourceMode.value
  dataSourceMode.value = 'user'
  if (!copied || !persistWorkspace()) {
    dataSourceMode.value = mode
    knowledgeWs.trashItems.value.shift()
    if (copied) {
      rows.splice(index, 0, row)
      knowledgeWs.persistKnowledgeSpace()
    }
    showToast('未移入回收站，原记录已保留，请检查存储空间', 'warning')
    return false
  }
  showToast('已移入回收站，可在「我的」中恢复', 'info')
  return true
}

function deleteReview(id: string) {
  const row = reviews.value.find(r => r.id === id)
  if (!row || !recycleRecord(reviews.value, row, {
    kind: 'review', title: row.title, summary: row.excerpt,
    sourceLabel: `个人复盘 · ${row.period}`,
    relationHint: `含 ${row.actions.length} 条行动项 · ${row.tags.length} 个标签`
  })) return
  if (activePage.value === 'detail') activePage.value = 'reviews'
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

function addStandaloneTask(
  text: string,
  dueDateOrOpts?:
    | string
    | {
        dueDate?: string
        dueTime?: string
        priority?: TaskPriority
        plannedStart?: string
        plannedEnd?: string
        plannedMinutes?: number
        reminderAt?: string
        linkedNoteId?: string | null
        noteDetail?: string
      }
) {
  const trimmed = text.trim()
  if (!trimmed) return
  dataSourceMode.value = 'user'
  const opts = typeof dueDateOrOpts === 'string' ? { dueDate: dueDateOrOpts } : dueDateOrOpts ?? {}
  standaloneTasks.value.unshift({
    id: 'task-' + Date.now(),
    text: trimmed,
    done: false,
    priority: opts.priority ?? '普通',
    dueDate: opts.dueDate ?? todayStr.value,
    dueTime: opts.dueTime,
    plannedStart: opts.plannedStart,
    plannedEnd: opts.plannedEnd,
    plannedMinutes: opts.plannedMinutes,
    reminderAt: opts.reminderAt,
    linkedNoteId: opts.linkedNoteId ?? null,
    noteDetail: opts.noteDetail,
    completedAt: null
  })
  showToast('已添加到待办列表', 'success')
}

function updateTask(
  actionId: string,
  reviewId: string | null,
  patch: Partial<ActionItem>
) {
  dataSourceMode.value = 'user'
  const target = reviewId
    ? reviews.value.find(r => r.id === reviewId)?.actions.find(a => a.id === actionId)
    : standaloneTasks.value.find(a => a.id === actionId)
  if (!target) return
  Object.assign(target, patch)
  if (patch.done !== undefined) {
    target.completedAt = patch.done ? todayStr.value : null
    target.completedTimestamp = patch.done ? Date.now() : null
  }
}

function batchUpdateTasks(
  targets: { id: string; sourceReviewId: string | null }[],
  patch: Partial<ActionItem>
) {
  for (const t of targets) {
    updateTask(t.id, t.sourceReviewId, patch)
  }
  showToast(`已批量更新 ${targets.length} 条任务`, 'success')
}

function removeStandaloneTask(id: string, sourceReviewId?: string | null) {
  dataSourceMode.value = 'user'
  let removed: ActionItem | undefined
  let sourceTitle = ''
  if (sourceReviewId) {
    const rev = reviews.value.find(r => r.id === sourceReviewId)
    if (rev) {
      const idx = rev.actions.findIndex(a => a.id === id)
      if (idx >= 0) {
        ;[removed] = rev.actions.splice(idx, 1)
        sourceTitle = rev.title
      }
    }
  } else {
    const idx = standaloneTasks.value.findIndex(t => t.id === id)
    if (idx >= 0) {
      ;[removed] = standaloneTasks.value.splice(idx, 1)
    }
  }
  if (!removed) return
  knowledgeWs.pushTrashEntry({
    kind: 'task',
    originalId: removed.id,
    title: removed.text,
    summary: removed.dueDate ? `截止 ${removed.dueDate} · 优先级：${removed.priority ?? '普通'}` : '无截止日期',
    sourceLabel: sourceTitle ? `复盘行动项 · ${sourceTitle}` : '待办',
    relationHint: removed.linkedNoteId ? '关联有知识库来源笔记' : sourceTitle ? `来自复盘「${sourceTitle}」` : '独立待办任务',
    retentionRule: 'note-policy',
    payload: safeClone(removed)
  })
  showToast('任务已移入回收站，可随时恢复', 'info')
}

function restoreTrashEntry(trashId: string) {
  const original=knowledgeWs.trashItems.value.find(t=>t.id===trashId)
  if (!original) return
  const records = {
    review: reviews.value, task: standaloneTasks.value, todo_habit: todoHabits.value,
    focus_session: focusSessions.value, note: knowledgeWs.knowledgeNotes.value, attachment: knowledgeWs.attachments.value
  }
  const rows = records[original.kind]
  if (!rows || original.payload?.id !== original.originalId) {
    showToast('记录不完整，已保留在回收站', 'warning')
    return false
  }
  if (rows.some(r => r.id === original.originalId)) {
    showToast('原记录已存在，未重复恢复或覆盖', 'warning')
    return false
  }
  const before = original.kind === 'note' || original.kind === 'attachment'
    ? safeClone({ notes: records.note, attachments: records.attachment }) : null
  const item = knowledgeWs.takeTrashItemForRestore(trashId)
  if (!item) return false
  if (item.kind === 'review') records.review.unshift(safeClone(item.payload as ReviewEntry))
  if (item.kind === 'task') records.task.unshift(safeClone(item.payload as ActionItem))
  if (item.kind === 'todo_habit') records.todo_habit.unshift(safeClone(item.payload as TodoHabitItem))
  if (item.kind === 'focus_session') records.focus_session.unshift(safeClone(item.payload as FocusSessionLog))
  const written = before !== null || persistWorkspace()
  if (!written || !knowledgeWs.persistKnowledgeSpace()) {
    if (before) {
      knowledgeWs.knowledgeNotes.value = before.notes
      knowledgeWs.attachments.value = before.attachments
    } else {
      rows.shift()
      if (written) persistWorkspace()
    }
    knowledgeWs.trashItems.value.unshift(item)
    showToast('恢复未完成，请检查本机存储空间后重试', 'warning')
    return false
  }
  showToast(`已恢复「${item.title}」`, 'success')
  return true
}

// ==================== 全新待办与打卡事项（日历每日待办/打卡） ====================
function getTodoHabitStatus(item: TodoHabitItem, refDateStr = todayStr.value): TodoHabitStatus {
  if (item.endedManually) return 'ended'
  if (item.kind === 'todo') {
    if (item.startDate > refDateStr) return 'upcoming'
    if (item.startDate < refDateStr && Boolean(item.completedDates[item.startDate])) return 'ended'
    return 'active'
  }
  if (!item.isLongTerm && item.endDate && item.endDate < refDateStr) return 'ended'
  if (item.startDate > refDateStr) return 'upcoming'
  return 'active'
}

function isTodoHabitScheduledOnDate(item: TodoHabitItem, dateStr: string): boolean {
  if (item.completedDates[dateStr]) return true
  if (item.endedManually && (!item.endedAt || dateStr >= item.endedAt)) return false
  if (item.kind === 'todo') {
    return item.startDate === dateStr
  }
  if (dateStr < item.startDate) return false
  if (!item.isLongTerm && item.endDate && dateStr > item.endDate) return false

  if (item.repeatMode === 'daily') return true
  if (item.repeatMode === 'once') return item.startDate === dateStr
  const wd = getWeekdayIso(dateStr)
  if (item.repeatMode === 'weekdays') return wd >= 1 && wd <= 5
  if (item.repeatMode === 'weekends') return wd === 6 || wd === 7
  if (item.repeatMode === 'custom') {
    return Array.isArray(item.repeatDays) && item.repeatDays.includes(wd)
  }
  return true
}

function getTodoHabitsForDate(dateStr: string): TodoHabitItem[] {
  return todoHabits.value.filter(item => isTodoHabitScheduledOnDate(item, dateStr))
}

function addTodoHabit(
  input: Omit<TodoHabitItem, 'id' | 'completedDates' | 'createdAt' | 'endedManually' | 'endedAt'>,
  stepId?: string
): TodoHabitItem {
  dataSourceMode.value = 'user'
  const created: TodoHabitItem = {
    ...safeClone(input),
    id: stepId ?? `habit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    completedDates: {},
    endedManually: false,
    endedAt: null,
    createdAt: new Date().toISOString()
  }
  todoHabits.value.unshift(created)
  if (!stepId) showToast(`已添加「${created.title}」`, 'success')
  return created
}

// 下一步在用户确认前只存在于项目中。相同的步骤 ID 让两份本地存储间的重试可重复执行。
function scheduleProjectStep(projectId: string, tomorrow = false) {
  const owner = knowledgeWs.knowledgeNotes.value.find(n => n.id === projectId)
  const step = owner?.project?.next
  if (!owner || owner.conflict || !step?.text.trim()) return
  const previous = todoHabits.value.find(t => t.id === step.taskId)
  if (previous) {
    if (previous.sourceNote?.id !== owner.id || previous.sourceNote.workspace !== knowledgeWs.currentWorkspace.value) return
    return knowledgeWs.changeProjectMember(owner.id, 'todoIds', previous.id, true) ? previous : undefined
  }
  const day = tomorrow ? shiftDateStr(todayStr.value, 1) : todayStr.value
  const mode = dataSourceMode.value
  const task = addTodoHabit({
    title: step.text.slice(0, 80), note: step.text, kind: 'todo', icon: '✅', color: '#52a366',
    repeatMode: 'once', startDate: day, endDate: day, isLongTerm: false,
    sourceNote: { id: owner.id, workspace: knowledgeWs.currentWorkspace.value }
  }, step.taskId)
  const written = persistWorkspace()
  if (!written || !knowledgeWs.changeProjectMember(owner.id, 'todoIds', task.id, true)) {
    todoHabits.value.shift()
    dataSourceMode.value = mode
    if (written) persistWorkspace()
    return
  }
  showToast(tomorrow ? '已加入明日计划' : '已加入今日计划', 'success')
  return task
}

function scheduleFollowUp(id: string, tomorrow: boolean) {
  const log = focusSessions.value.find(s => s.id === id)
  if (!log?.nextStep || log.conflictPending) return
  if (log.followUpId && todoHabits.value.some(h => h.id === log.followUpId)) return
  const date = tomorrow ? shiftDateStr(todayStr.value, 1) : todayStr.value
  const original = todoHabits.value.find(h => h.id === log.todoId)
  const mode = dataSourceMode.value
  const task = addTodoHabit({
    title: log.nextStep.slice(0, 80), note: log.nextStep + '\n来自「' + log.taskText + '」',
    kind: 'todo', icon: original?.icon ?? '✅', color: original?.color ?? '#52a366',
    repeatMode: 'once', startDate: date, endDate: date, isLongTerm: false,
    timing: original?.timing ?? { mode: 'stopwatch', goalMinutes: 0, autoCheck: false }
  })
  const previous = log.followUpId
  log.followUpId = task.id
  if (!persistWorkspace()) {
    todoHabits.value.shift()
    dataSourceMode.value = mode
    log.followUpId = previous
    return
  }
  showToast(tomorrow ? '已加入明日待办' : '已加入今日待办', 'success')
  return task
}

function updateTodoHabit(id: string, patch: Partial<TodoHabitItem>) {
  const target = todoHabits.value.find(item => item.id === id)
  if (!target) return
  dataSourceMode.value = 'user'
  Object.assign(target, safeClone(patch))
  if ('timing' in patch && !patch.timing) delete target.timing
  showToast('已更新待办设置', 'success')
}

function toggleTodoHabitCheckIn(id: string, dateStr: string): boolean {
  const target = todoHabits.value.find(item => item.id === id)
  if (!target) return false
  dataSourceMode.value = 'user'
  if (target.completedDates[dateStr]) {
    delete target.completedDates[dateStr]
    return false
  }
  const now = new Date()
  const hh = String(now.getHours()).padStart(2, '0')
  const mm = String(now.getMinutes()).padStart(2, '0')
  target.completedDates[dateStr] = `${hh}:${mm}`
  return true
}

function toggleTodoHabitEnded(id: string) {
  const target = todoHabits.value.find(item => item.id === id)
  if (!target) return
  dataSourceMode.value = 'user'
  if (getTodoHabitStatus(target) === 'ended') {
    target.endedManually = false
    target.endedAt = null
    // 自然到期的周期目标重开为长期目标，已完成的旧待办移到今天，保留历史打卡。
    if (target.kind === 'todo' && target.startDate < todayStr.value) {
      target.startDate = todayStr.value
      target.endDate = todayStr.value
    } else if (target.kind === 'habit' && target.endDate && target.endDate < todayStr.value) {
      target.isLongTerm = true
      target.endDate = null
    }
    showToast(`已重新开启「${target.title}」`, 'success')
  } else {
    target.endedManually = true
    target.endedAt = todayStr.value
    showToast(`已结束「${target.title}」`, 'info')
  }
}

function deleteTodoHabit(id: string) {
  const plan = todoHabits.value.find(item => item.id === id)
  if (!plan) return false
  const transfer = timerTransfer.value
  if ((isTimerActive.value && activeTimer.value.todoId === id) ||
      (transfer?.phase === 'send' && transfer.timer.todoId === id)) {
    showToast('请先结束计时或完成交接，再删除计划', 'warning')
    return false
  }
  const count = Object.keys(plan.completedDates).length
  return recycleRecord(todoHabits.value, plan, {
    kind: 'todo_habit', title: plan.title, sourceLabel: plan.kind === 'todo' ? '单日待办' : '重复打卡',
    summary: plan.kind === 'todo' ? plan.startDate + (count ? ' · 已完成' : ' · 未完成')
      : plan.startDate + ' 起 · 已打卡 ' + count + ' 天',
    relationHint: '打卡随计划恢复，历史用时保留'
  })
}

function deleteFocusSession(id: string) {
  const log = focusSessions.value.find(s => s.id === id)
  if (!log || log.conflictPending) return false
  return recycleRecord(focusSessions.value, log, {
    kind: 'focus_session', title: log.taskText, sourceLabel: '计划用时',
    summary: formatDateTimeShort(log.startedAt) + ' · ' + formatDurationExact(log.effectiveSeconds),
    relationHint: '恢复后重新计入统计，不改变打卡状态'
  })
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

async function exportAllJsonBackup() {
  const settings = safeClone(preferences.value)
  settings.localLockEnabled = false
  settings.localLockPasscode = ''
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
          todoHabits: safeClone(todoHabits.value),
          preferences: settings
        },
        null,
        2
      )
    ],
    { type: 'application/json;charset=utf-8' }
  )
  try {
    if (await exportOriginal(`zhiji-backup-${todayStr.value}.json`,blob)) showToast('已导出计划、用时与复盘 JSON', 'success')
  } catch { showToast('导出失败，请检查保存位置后重试','error') }
}

function clearAllData() {
  dataSourceMode.value = 'user'
  reviews.value = []
  standaloneTasks.value = []
  focusSessions.value = []
  todoHabits.value = []
  knowledgeWs.clearKnowledgeSpace()
  resetTimer()
  selectedReviewId.value = ''
  clearEditorDraft()
  clearDayDraft()
  showToast('已清空所有记录，当前为空白资料空间（刷新不会恢复演示数据）', 'info')
}

function resetDemoData() {
  const seed = createDemoSeedData(todayStr.value)
  dataSourceMode.value = 'demo'
  reviews.value = seed.reviews
  standaloneTasks.value = seed.standaloneTasks
  focusSessions.value = seed.focusSessions
  todoHabits.value = seed.todoHabits
  knowledgeWs.resetKnowledgeSpace(todayStr.value)
  resetTimer(25, 'countdown')
  selectedReviewId.value = seed.reviews[0]?.id ?? ''
  clearEditorDraft()
  clearDayDraft()
  showToast('已恢复初始演示数据', 'success')
}

export function useZhijiStore() {
  return {
    persistWorkspace,
    todayStr,
    storageError,
    dataSourceMode,
    reviews,
    sortedReviews,
    standaloneTasks,
    focusSessions,
    todoHabits,
    activeTimer,
    timerTransfer, claimingTimer,
    preferences,
    activePage,
    previousPage,
    isSubPage,
    sidebarMobileOpen,
    libraryDisplayMode,
    selectedReviewId,
    selectedReview,
    reviewFilters,
    reviewArchiveOpen,
    openReviewHistory,
    settingsPanel,
    growthView,
    showReviewArchive,
    dayDraftKey,
    dayDraftReset,
    editorModalOpen,
    editingReviewId,
    editorPresetDate,
    editorPresetTopic,
    editorDirty,
    editorDrafts,
    commandSearchOpen,
    toastMessage,
    toastTone,
    timerElapsedSeconds,
    timerPanel, timerPlan, activePlan, liveSession, planDays, planSeconds,
    openTimer, settleTimer, saveManualTime,
    timerTargetSeconds,
    timerRemainingSeconds,
    timerOvertimeSeconds,
    timerPausedSeconds,
    isTimerActive,
    isTimerDuePromptVisible,
    allActions,
    pendingActionsCount,
    doneActionsCount,
    actionCompletionRate,
    totalWordCount,
    avgWordCount,
    streaks,
    focusSecondsByDate,
    todayFocusSeconds,
    weekFocusSeconds,
    monthFocusSeconds,
    todayFocusMinutes,
    weekFocusMinutes,
    monthFocusMinutes,
    todayFocusSessionsCount,
    pendingFocusConflictsCount,
    overlaps,
    allReviewTemplates,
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
    goBack,
    openReviewDetail,
    openNoteDetail,
    goBackNoteHistory,
    switchWorkspaceWithGuard,
    convertReviewToNote,
    openNewReviewModal,
    openEditReviewModal,
    saveEditorDraft,
    clearEditorDraft,
    saveReview,
    saveDayNote,
    deleteReview,
    togglePinReview,
    toggleActionItem,
    addStandaloneTask,
    updateTask,
    batchUpdateTasks,
    removeStandaloneTask,
    restoreTrashEntry,
    openTodoEditor,
    quickSheetOpen,
    planRequest,
    openPlanDay,
    openLibrary,
    libraryRequest,
    currentProject,
    parentProject,
    scheduleProjectStep,
    openKnowledge,
    closeProject,
    todoEditorRequest,
    getTodoHabitStatus,
    isTodoHabitScheduledOnDate,
    getTodoHabitsForDate,
    addTodoHabit,
    scheduleFollowUp,
    updateTodoHabit,
    toggleTodoHabitCheckIn,
    toggleTodoHabitEnded,
    deleteTodoHabit,
    deleteFocusSession,
    startTimer,
    pauseTimer,
    continueTimerOvertime,
    toggleStartOrPauseTimer,
    finishTimerSession,
    correctFocusSession,
    resolveFocusSessionConflict,
    resetTimer,
    reviewToMarkdown,
    copyMarkdown,
    downloadMarkdown,
    exportAllJsonBackup,
    clearAllData,
    resetDemoData,
    // 知识库、网站、附件、回收站与同步状态透出
    ...knowledgeWs
  }
}
