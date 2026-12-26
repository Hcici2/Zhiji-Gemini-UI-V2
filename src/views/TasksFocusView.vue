<script setup lang="ts">
import { computed, ref } from 'vue'
import ZhIcon from '../components/ZhIcon.vue'
import ZhSelect from '../components/ZhSelect.vue'
import ZhDatePicker from '../components/ZhDatePicker.vue'
import ZhTimePicker from '../components/ZhTimePicker.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { askConfirm } from '../composables/useConfirmDialog'
import { useBatchOutsideDismiss } from '../composables/useMobileOutsideClose'
import { formatDurationExact, formatTimeHMS } from '../utils/date'
import type { TaskPriority } from '../types'

const store = useZhijiStore()

const newTaskText = ref('')
const newTaskPriority = ref<TaskPriority>('普通')
const newTaskDueDate = ref(store.todayStr.value)
const newTaskPlannedMin = ref<number | undefined>(25)
const showQuickPlanOpts = ref(false)
const taskKeyword = ref('')
const taskTab = ref<'pending' | 'overdue' | 'today' | 'nodate' | 'done' | 'all'>('pending')
const presetMinutes = [15, 25, 45, 60]
const linkedNoteOptions = computed(() => [
  { value: '', label: '无关联笔记' },
  ...store.knowledgeNotes.value.map(n => ({ value: n.id, label: store.getNoteDisplayTitle(n) }))
])
const customMinutesInput = ref(30)

// 批量选择与任务详情编辑
const batchMode = ref(false)
const selectedTaskIds = ref<string[]>([])
const batchDateInput = ref(store.todayStr.value)
const expandedTaskId = ref<string | null>(null)

// 执行历史时间更正
const correctingLogId = ref<string | null>(null)
const correctStartStr = ref('')
const correctEndStr = ref('')
const correctReason = ref('')

const overdueCount = computed(
  () => store.allActions.value.filter(t => !t.done && !!t.dueDate && t.dueDate < store.todayStr.value).length
)
const todayDueCount = computed(
  () => store.allActions.value.filter(t => !t.done && t.dueDate === store.todayStr.value).length
)

const filteredTasks = computed(() => {
  const q = taskKeyword.value.trim().toLowerCase()
  const today = store.todayStr.value
  return store.allActions.value.filter(t => {
    if (taskTab.value === 'pending' && t.done) return false
    if (taskTab.value === 'done' && !t.done) return false
    if (taskTab.value === 'overdue' && (t.done || !t.dueDate || t.dueDate >= today)) return false
    if (taskTab.value === 'today' && (t.done || t.dueDate !== today)) return false
    if (taskTab.value === 'nodate' && (t.done || !!t.dueDate)) return false
    if (q && !`${t.text} ${t.sourceTitle} ${t.priority ?? ''}`.toLowerCase().includes(q)) return false
    return true
  })
})

function isOverdue(dueDate?: string, done?: boolean) {
  return !done && !!dueDate && dueDate < store.todayStr.value
}

function getLinkedNoteTitle(noteId?: string | null) {
  if (!noteId) return ''
  const n = store.knowledgeNotes.value.find(item => item.id === noteId)
  return n ? store.getNoteDisplayTitle(n) : '原笔记已移出'
}

function toggleSelectTask(id: string) {
  if (selectedTaskIds.value.includes(id)) {
    selectedTaskIds.value = selectedTaskIds.value.filter(x => x !== id)
  } else {
    selectedTaskIds.value.push(id)
  }
}

function selectAllFiltered() {
  selectedTaskIds.value = filteredTasks.value.map(t => t.id)
}

function runBatchAction(type: 'done' | 'pending' | 'reschedule' | 'clear-date') {
  const targets = store.allActions.value
    .filter(t => selectedTaskIds.value.includes(t.id))
    .map(t => ({ id: t.id, sourceReviewId: t.sourceReviewId }))
  if (!targets.length) return
  if (type === 'done') store.batchUpdateTasks(targets, { done: true })
  else if (type === 'pending') store.batchUpdateTasks(targets, { done: false })
  else if (type === 'reschedule') store.batchUpdateTasks(targets, { dueDate: batchDateInput.value })
  else if (type === 'clear-date') store.batchUpdateTasks(targets, { dueDate: undefined })
  selectedTaskIds.value = []
}

function applyCustomMinutes() {
  const m = Math.max(1, Math.min(240, Math.round(Number(customMinutesInput.value) || 25)))
  customMinutesInput.value = m
  store.resetTimer(m, 'countdown')
}

function openCorrection(log: (typeof store.focusSessions.value)[number]) {
  correctingLogId.value = log.id
  const toLocalInput = (ms: number) => {
    const d = new Date(ms)
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
  }
  correctStartStr.value = toLocalInput(log.startedAt)
  correctEndStr.value = toLocalInput(log.endedAt)
  correctReason.value = log.correctionReason ?? ''
}

function saveCorrection(logId: string) {
  const sMs = new Date(correctStartStr.value).getTime()
  const eMs = new Date(correctEndStr.value).getTime()
  if (Number.isNaN(sMs) || Number.isNaN(eMs)) {
    store.showToast('请输入有效的起止时间', 'warning')
    return
  }
  if (store.correctFocusSession(logId, sMs, eMs, correctReason.value)) {
    correctingLogId.value = null
  }
}

const timerDisplay = computed(() => {
  const mode = store.activeTimer.value.mode
  const sec =
    mode === 'countdown'
      ? store.timerOvertimeSeconds.value > 0
        ? store.timerOvertimeSeconds.value
        : store.timerRemainingSeconds.value
      : store.timerElapsedSeconds.value
  const m = Math.floor(sec / 60)
  const s = sec % 60
  const prefix = mode === 'countdown' && store.timerOvertimeSeconds.value > 0 ? '+' : ''
  return `${prefix}${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
})

const timerStatusLabel = computed(() => {
  const t = store.activeTimer.value
  if (t.mode === 'countdown' && store.timerOvertimeSeconds.value > 0) {
    return t.running ? '已超时，继续工作中' : '已超时（暂停中）'
  }
  if (t.running) return t.mode === 'countdown' ? '倒计时专注中' : '正计时进行中'
  if (t.paused) return '已暂停（剩余已冻结）'
  return t.mode === 'countdown' ? '倒计时准备就绪' : '正计时准备就绪'
})

const progressPct = computed(() => {
  if (store.activeTimer.value.mode === 'stopwatch') return 0
  const total = store.timerTargetSeconds.value || 1
  return Math.min(100, Math.round((store.timerElapsedSeconds.value / total) * 100))
})

const ringCircumference = 2 * Math.PI * 66
const ringDashOffset = computed(() => ringCircumference * (1 - progressPct.value / 100))

// 60 格精密表盘刻度（借鉴 Instruments 精密仪表质感，融入森林绿变量体系）
const dialTicks = computed(() => {
  const activeCount =
    store.activeTimer.value.mode === 'countdown'
      ? Math.round((progressPct.value / 100) * 60)
      : store.timerElapsedSeconds.value % 60
  return Array.from({ length: 60 }, (_, i) => {
    const angle = (i * 6 - 90) * (Math.PI / 180)
    const isMajor = i % 5 === 0
    const rOuter = 88
    const rInner = isMajor ? 81 : 84
    return {
      i,
      isMajor,
      active: i < activeCount,
      x1: 96 + rInner * Math.cos(angle),
      y1: 96 + rInner * Math.sin(angle),
      x2: 96 + rOuter * Math.cos(angle),
      y2: 96 + rOuter * Math.sin(angle)
    }
  })
})

const dialTipPos = computed(() => {
  const ratio =
    store.activeTimer.value.mode === 'countdown'
      ? progressPct.value / 100
      : (store.timerElapsedSeconds.value % 60) / 60
  const angle = (ratio * 360 - 90) * (Math.PI / 180)
  return {
    cx: 96 + 66 * Math.cos(angle),
    cy: 96 + 66 * Math.sin(angle)
  }
})

const recentSessions = computed(() => store.focusSessions.value.slice(0, 8))

async function confirmRemoveTask(task: (typeof store.allActions.value)[number]) {
  const hasLogs = store.focusSessions.value.some(s => s.taskId === task.id)
  const consequence = [
    `确定将任务「${task.text}」移入任务回收站吗？`,
    task.linkedNoteId ? '· 关联的知识库来源笔记不会被删除。' : '',
    hasLogs ? '· 该任务已产生的专注执行履历将完整保留。' : '',
    '· 可随时前往“回收站”恢复该任务。'
  ]
    .filter(Boolean)
    .join('\n')
  const ok = await askConfirm({
    title: '移入任务回收站',
    message: consequence,
    confirmText: '移入回收站',
    tone: 'danger'
  })
  if (!ok) return
  if (expandedTaskId.value === task.id) expandedTaskId.value = null
  store.removeStandaloneTask(task.id, task.sourceReviewId)
}

const mobileSearchOpen = ref(false)
const mobileAddSheetOpen = ref(false)
const mobileTimerSheetOpen = ref(false)

function toggleMobileSearch() {
  const next = !mobileSearchOpen.value
  mobileSearchOpen.value = next
  if (next) {
    batchMode.value = false
    selectedTaskIds.value = []
    mobileAddSheetOpen.value = false
    mobileTimerSheetOpen.value = false
    showQuickPlanOpts.value = false
  }
}

function toggleBatchMode() {
  const next = !batchMode.value
  batchMode.value = next
  selectedTaskIds.value = []
  if (next) {
    mobileSearchOpen.value = false
    mobileAddSheetOpen.value = false
    mobileTimerSheetOpen.value = false
    showQuickPlanOpts.value = false
  }
}

useBatchOutsideDismiss(batchMode, '.task-card-wrap', () => {
  batchMode.value = false
  selectedTaskIds.value = []
})

function openMobileAddSheet() {
  mobileSearchOpen.value = false
  batchMode.value = false
  selectedTaskIds.value = []
  mobileTimerSheetOpen.value = false
  showQuickPlanOpts.value = false
  mobileAddSheetOpen.value = true
}

function openMobileTimerSheet() {
  mobileSearchOpen.value = false
  batchMode.value = false
  selectedTaskIds.value = []
  mobileAddSheetOpen.value = false
  showQuickPlanOpts.value = false
  expandedTaskId.value = null
  mobileTimerSheetOpen.value = true
}

function submitTask() {
  if (!newTaskText.value.trim()) return
  store.addStandaloneTask(newTaskText.value, {
    dueDate: newTaskDueDate.value || undefined,
    priority: newTaskPriority.value,
    plannedMinutes: newTaskPlannedMin.value
  })
  newTaskText.value = ''
  mobileAddSheetOpen.value = false
}

const timerCardEl = ref<HTMLElement | null>(null)

function scrollToTimerCard() {
  if (typeof window !== 'undefined' && window.innerWidth <= 768) {
    openMobileTimerSheet()
    return
  }
  timerCardEl.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function bindTaskToFocus(id: string, text: string, plannedMinutes?: number) {
  if (store.isTimerActive.value) {
    store.showToast('当前已有活动计时，请先结束本次计时再切换目标任务', 'warning')
    scrollToTimerCard()
    return
  }
  store.activeTimer.value.activeTaskId = id
  store.activeTimer.value.activeTaskText = text
  if (plannedMinutes && plannedMinutes >= 1 && plannedMinutes <= 240 && store.activeTimer.value.mode === 'countdown') {
    store.resetTimer(plannedMinutes, 'countdown')
    store.activeTimer.value.activeTaskId = id
    store.activeTimer.value.activeTaskText = text
  }
  store.showToast(`已设为聚焦任务「${text.slice(0, 14)}」`, 'success')
  if (typeof window !== 'undefined' && window.innerWidth <= 768) {
    openMobileTimerSheet()
  } else {
    window.setTimeout(scrollToTimerCard, 80)
  }
}
</script>

<template>
  <div class="page-focus">
    <header class="page-header">
      <div>
        <h1 class="page-title">待办与专注</h1>
        <p v-if="store.actionCompletionRate.value !== null" class="page-subtitle mobile-only-rate tnum">
          待办达成率 <strong>{{ store.actionCompletionRate.value }}%</strong>
        </p>
      </div>
      <!-- 移动端右上角极简图标入口（借鉴 Things 3 / TickTick：搜索、批量、新建收进右上角，不占独立行） -->
      <div class="mobile-focus-header-actions">
        <button
          type="button"
          class="zh-icon-btn"
          :class="{ active: mobileSearchOpen || !!taskKeyword.trim() }"
          aria-label="筛选待办"
          title="筛选待办"
          @click="toggleMobileSearch"
        >
          <ZhIcon name="search" :size="17" />
        </button>
        <button
          type="button"
          class="zh-icon-btn"
          data-batch-toggle
          :class="{ active: batchMode }"
          aria-label="批量管理"
          title="批量管理"
          @click="toggleBatchMode"
        >
          <ZhIcon name="check-square" :size="17" />
        </button>
        <button
          type="button"
          class="zh-btn-primary mobile-add-trigger"
          aria-label="新建待办"
          title="新建待办"
          @click="openMobileAddSheet"
        >
          <ZhIcon name="plus" :size="17" />
        </button>
      </div>
    </header>

    <!-- 移动端顶部实时专注计时条（随时看清当前任务与具体剩余/已计时间，一键开始或定位大表盘） -->
    <section class="zh-card mobile-focus-strip">
      <button type="button" class="mfs-left" @click="scrollToTimerCard">
        <span class="mfs-dot" :class="{ running: store.activeTimer.value.running }" />
        <div class="mfs-info">
          <div class="mfs-clock-row">
            <strong class="mfs-clock tnum">{{ timerDisplay }}</strong>
            <span class="mfs-status">{{ timerStatusLabel }}</span>
          </div>
          <span class="mfs-task">{{ store.activeTimer.value.activeTaskText || '点击下方任务「计时」绑定目标' }}</span>
        </div>
      </button>
      <div class="mfs-actions">
        <button
          v-if="!store.activeTimer.value.running"
          type="button"
          class="zh-btn-primary sm-btn"
          @click="store.startTimer()"
        >
          <ZhIcon name="play" :size="13" />
          <span>{{ store.timerElapsedSeconds.value > 0 ? '继续' : '开始' }}</span>
        </button>
        <button
          v-else
          type="button"
          class="zh-btn-soft sm-btn"
          @click="store.pauseTimer()"
        >
          <ZhIcon name="pause" :size="13" />
          <span>暂停</span>
        </button>
      </div>
    </section>

    <div class="focus-grid">
      <!-- 左 62%：行动项与待办列表 -->
      <section class="zh-card tasks-panel">
        <div class="tasks-top">
          <div class="tab-pills">
            <button type="button" class="zh-filter-chip" :class="{ active: taskTab === 'pending' }" @click="taskTab = 'pending'">
              待完成 <span class="chip-count">{{ store.pendingActionsCount.value }}</span>
            </button>
            <button type="button" class="zh-filter-chip" :class="{ active: taskTab === 'overdue' }" @click="taskTab = 'overdue'">
              逾期 <span class="chip-count">{{ overdueCount }}</span>
            </button>
            <button type="button" class="zh-filter-chip" :class="{ active: taskTab === 'today' }" @click="taskTab = 'today'">
              今日到期 <span class="chip-count">{{ todayDueCount }}</span>
            </button>
            <button type="button" class="zh-filter-chip" :class="{ active: taskTab === 'nodate' }" @click="taskTab = 'nodate'">
              无日期
            </button>
            <button type="button" class="zh-filter-chip" :class="{ active: taskTab === 'done' }" @click="taskTab = 'done'">
              已完成 <span class="chip-count">{{ store.doneActionsCount.value }}</span>
            </button>
            <button type="button" class="zh-filter-chip" :class="{ active: taskTab === 'all' }" @click="taskTab = 'all'">
              全部
            </button>
          </div>
          <div class="desktop-tasks-meta">
            <button
              type="button"
              class="mini-action-btn"
              :class="{ active: batchMode }"
              @click="batchMode = !batchMode; selectedTaskIds = []"
            >
              {{ batchMode ? '退出批量' : '批量管理' }}
            </button>
            <span class="completion-badge tnum">
              {{ store.actionCompletionRate.value !== null ? `达成率 ${store.actionCompletionRate.value}%` : '暂无任务' }}
            </span>
          </div>
        </div>

        <div class="task-search-row" :class="{ 'mobile-search-visible': mobileSearchOpen || !!taskKeyword.trim() }">
          <input
            v-model="taskKeyword"
            type="search"
            class="zh-input task-search-input"
            placeholder="按任务名称、来源或优先级筛选…"
          />
        </div>

        <div v-if="batchMode" class="batch-bar mobile-bottom-batch-dock">
          <div class="batch-dock-head">
            <span class="tnum">已选 <strong>{{ selectedTaskIds.length }}</strong> 项</span>
            <button type="button" class="batch-dock-close" @click="batchMode = false; selectedTaskIds = []">完成</button>
          </div>
          <button type="button" class="mini-action-btn" @click="selectAllFiltered">全选当前</button>
          <button type="button" class="mini-action-btn" @click="selectedTaskIds = []">清空</button>
          <button type="button" class="mini-action-btn" :disabled="!selectedTaskIds.length" @click="runBatchAction('done')">批量完成</button>
          <button type="button" class="mini-action-btn" :disabled="!selectedTaskIds.length" @click="runBatchAction('pending')">恢复待办</button>
          <ZhDatePicker v-model="batchDateInput" size="sm" placeholder="改期日期" min-width="134px" />
          <button type="button" class="mini-action-btn" :disabled="!selectedTaskIds.length" @click="runBatchAction('reschedule')">改期</button>
          <button type="button" class="mini-action-btn" :disabled="!selectedTaskIds.length" @click="runBatchAction('clear-date')">取消日期</button>
        </div>

        <form class="quick-add-wrap" @submit.prevent="submitTask">
          <div class="quick-add-form">
            <input
              v-model="newTaskText"
              type="text"
              placeholder="快速添加一条行动项，按回车保存…"
            />
            <button
              type="button"
              class="zh-icon-btn"
              :class="{ active: showQuickPlanOpts }"
              title="设置优先级、截止日期与计划耗时"
              @click="showQuickPlanOpts = !showQuickPlanOpts"
            >
              <ZhIcon name="sliders" :size="15" />
            </button>
            <button type="submit" class="zh-btn-primary">添加</button>
          </div>
          <!-- 移动端改为底部配置弹层，不再把 3 行输入框硬塞在列表上方 -->
          <div
            v-if="showQuickPlanOpts"
            class="quick-plan-sheet-wrap"
            @click.self="showQuickPlanOpts = false"
          >
            <div class="quick-plan-opts">
              <div class="qpo-mobile-head">
                <div class="mobile-sheet-grabber" />
                <div class="mobile-sheet-header">
                  <h3>新建待办选项</h3>
                  <button type="button" class="sheet-close-btn" aria-label="关闭" @click="showQuickPlanOpts = false">
                    <ZhIcon name="close" :size="16" />
                  </button>
                </div>
              </div>

              <div class="qpo-field">
                <span class="qpo-label">优先级</span>
                <div class="qpo-prio-row">
                  <button
                    v-for="p in (['普通', '重要', '紧急'] as const)"
                    :key="p"
                    type="button"
                    class="zh-filter-chip"
                    :class="{ active: newTaskPriority === p }"
                    @click="newTaskPriority = p"
                  >
                    {{ p }}
                  </button>
                </div>
              </div>

              <div class="qpo-field">
                <span class="qpo-label">截止日期</span>
                <ZhDatePicker v-model="newTaskDueDate" size="sm" placeholder="不限日期" min-width="100%" />
              </div>

              <div class="qpo-field">
                <span class="qpo-label">计划专注时长</span>
                <div class="qpo-min-row">
                  <input
                    v-model.number="newTaskPlannedMin"
                    type="number"
                    min="5"
                    max="240"
                    class="zh-input quick-min"
                    placeholder="25"
                    aria-label="计划耗时"
                  />
                  <span class="qpo-unit">分钟</span>
                </div>
              </div>

              <div class="qpo-mobile-foot mobile-sheet-footer">
                <button
                  type="button"
                  class="zh-btn-soft"
                  @click="newTaskPriority = '普通'; newTaskDueDate = store.todayStr.value; newTaskPlannedMin = 25"
                >
                  重置默认
                </button>
                <button type="button" class="zh-btn-primary" @click="showQuickPlanOpts = false">完成</button>
              </div>
            </div>
          </div>
        </form>

        <div class="task-list">
          <div
            v-for="task in filteredTasks"
            :key="task.id"
            class="task-card-wrap"
            :class="{ done: task.done, overdue: isOverdue(task.dueDate, task.done) }"
          >
            <div class="task-row" :class="{ done: task.done }">
              <input
                v-if="batchMode"
                type="checkbox"
                :checked="selectedTaskIds.includes(task.id)"
                @change="toggleSelectTask(task.id)"
              />
              <label class="task-check-wrap">
                <input
                  type="checkbox"
                  :checked="task.done"
                  @change="store.toggleActionItem(task.id, task.sourceReviewId)"
                />
                <span class="task-box">
                  <ZhIcon v-if="task.done" name="check" :size="12" />
                </span>
              </label>

              <div
                class="task-body task-body-clickable"
                role="button"
                tabindex="0"
                :aria-expanded="expandedTaskId === task.id"
                @click="expandedTaskId = expandedTaskId === task.id ? null : task.id"
                @keydown.enter.prevent="expandedTaskId = expandedTaskId === task.id ? null : task.id"
              >
                <div class="task-title-line">
                  <span class="task-text">{{ task.text }}</span>
                  <span
                    v-if="task.priority && task.priority !== '普通'"
                    class="prio-badge"
                    :class="task.priority === '紧急' ? 'urgent' : 'important'"
                  >
                    {{ task.priority }}
                  </span>
                </div>
                <div class="task-meta">
                  <button
                    v-if="task.sourceReviewId"
                    type="button"
                    class="task-source-link"
                    @click.stop="store.openReviewDetail(task.sourceReviewId)"
                  >
                    来自复盘：{{ task.sourceTitle }}
                  </button>
                  <button
                    v-else-if="task.linkedNoteId"
                    type="button"
                    class="task-source-link"
                    @click.stop="store.openNoteDetail(task.linkedNoteId, false)"
                  >
                    来源笔记：{{ getLinkedNoteTitle(task.linkedNoteId) }}
                  </button>
                  <span v-else class="task-source-plain">日常待办</span>
                  <span v-if="task.dueDate" class="task-due tnum" :class="{ overdue: isOverdue(task.dueDate, task.done) }">
                    {{ isOverdue(task.dueDate, task.done) ? '已逾期 ' : '截止 ' }}{{ task.dueDate }}{{ task.dueTime ? ` ${task.dueTime}` : '' }}
                  </span>
                  <span v-if="task.plannedStart || task.plannedEnd" class="task-due tnum">
                    时段 {{ task.plannedStart || '--:--' }}–{{ task.plannedEnd || '--:--' }}
                  </span>
                  <span v-if="task.plannedMinutes" class="task-due tnum">计划 {{ task.plannedMinutes }}m</span>
                  <span v-if="task.reminderAt" class="task-due tnum">提醒 {{ task.reminderAt.slice(5) }}</span>
                </div>
              </div>

              <div class="task-row-actions">
                <button
                  type="button"
                  class="mini-action-btn"
                  title="展开计划与详情"
                  @click="expandedTaskId = expandedTaskId === task.id ? null : task.id"
                >
                  <ZhIcon name="sliders" :size="13" />
                </button>
                <button
                  v-if="!task.done"
                  type="button"
                  class="mini-action-btn"
                  title="设为当前专注目标"
                  @click="bindTaskToFocus(task.id, task.text, task.plannedMinutes)"
                >
                  <ZhIcon name="timer" :size="14" />
                  <span>计时</span>
                </button>
                <button
                  type="button"
                  class="mini-del-btn"
                  title="移入回收站（可恢复）"
                  @click="confirmRemoveTask(task)"
                >
                  <ZhIcon name="trash" :size="14" />
                </button>
              </div>
            </div>

            <!-- 展开的任务计划与关联编辑区（桌面端内联，移动端升格为 Things 3 风格 2 列分组底部弹层，点击空白自动收回） -->
            <div
              v-if="expandedTaskId === task.id"
              class="task-edit-sheet-wrap"
              @click.self="expandedTaskId = null"
            >
              <div class="task-detail-drawer">
                <div class="td-mobile-head">
                  <div class="mobile-sheet-grabber" />
                  <div class="mobile-sheet-header">
                    <h3>编辑待办</h3>
                    <button type="button" class="sheet-close-btn" aria-label="关闭" @click="expandedTaskId = null">
                      <ZhIcon name="close" :size="16" />
                    </button>
                  </div>
                </div>

                <label class="drawer-full-field">
                  <span>任务内容</span>
                  <textarea
                    rows="2"
                    :value="task.text"
                    class="zh-input drawer-textarea"
                    placeholder="修改待办标题…"
                    @change="($event.target as HTMLTextAreaElement).value.trim() && store.updateTask(task.id, task.sourceReviewId, { text: ($event.target as HTMLTextAreaElement).value.trim() })"
                  />
                </label>

                <div class="drawer-full-field td-prio-field">
                  <span class="qpo-label">优先级</span>
                  <div class="qpo-prio-row">
                    <button
                      v-for="p in (['普通', '重要', '紧急'] as const)"
                      :key="`ed-${task.id}-${p}`"
                      type="button"
                      class="zh-filter-chip"
                      :class="{ active: (task.priority ?? '普通') === p }"
                      @click="store.updateTask(task.id, task.sourceReviewId, { priority: p })"
                    >
                      {{ p }}
                    </button>
                  </div>
                </div>

                <div class="td-pair-row">
                  <label>
                    <span>截止日期</span>
                    <ZhDatePicker
                      :model-value="task.dueDate ?? ''"
                      size="sm"
                      placeholder="无截止日"
                      min-width="100%"
                      @update:model-value="val => store.updateTask(task.id, task.sourceReviewId, { dueDate: val || undefined })"
                    />
                  </label>
                  <label>
                    <span>预计分钟</span>
                    <input
                      type="number"
                      min="5"
                      max="300"
                      :value="task.plannedMinutes ?? ''"
                      class="zh-input sm-field"
                      placeholder="25"
                      @change="store.updateTask(task.id, task.sourceReviewId, { plannedMinutes: Number(($event.target as HTMLInputElement).value) || undefined })"
                    />
                  </label>
                </div>

                <div class="td-pair-row">
                  <label>
                    <span>计划开始</span>
                    <ZhTimePicker
                      :model-value="task.plannedStart ?? ''"
                      title="选择计划开始时间"
                      placeholder="选择时间"
                      @update:model-value="val => store.updateTask(task.id, task.sourceReviewId, { plannedStart: val || undefined })"
                    />
                  </label>
                  <label>
                    <span>计划结束</span>
                    <ZhTimePicker
                      :model-value="task.plannedEnd ?? ''"
                      title="选择计划结束时间"
                      placeholder="选择时间"
                      @update:model-value="val => store.updateTask(task.id, task.sourceReviewId, { plannedEnd: val || undefined })"
                    />
                  </label>
                </div>

                <label class="drawer-full-field">
                  <span>关联知识笔记</span>
                  <ZhSelect
                    :model-value="task.linkedNoteId ?? ''"
                    :options="linkedNoteOptions"
                    size="sm"
                    min-width="100%"
                    @update:model-value="val => store.updateTask(task.id, task.sourceReviewId, { linkedNoteId: (val as string) || null })"
                  />
                </label>

                <div class="td-mobile-foot mobile-sheet-footer">
                  <button type="button" class="zh-btn-primary" @click="expandedTaskId = null">完成</button>
                </div>
              </div>
            </div>
          </div>

          <div v-if="filteredTasks.length === 0" class="tasks-empty">
            <ZhIcon name="sparkle" :size="20" />
            <span>{{ taskTab === 'pending' ? '当前没有待完成任务，轻松一下或新增一条计划。' : '这一分组下暂无记录。' }}</span>
          </div>
        </div>
      </section>

      <!-- 右 38%：持久化计时器 + 最近执行履历（移动端按需从底部弹出） -->
      <aside class="focus-side">
        <div
          class="timer-sheet-wrap"
          :class="{ 'is-mobile-open': mobileTimerSheetOpen }"
          @click.self="mobileTimerSheetOpen = false"
        >
          <section ref="timerCardEl" class="zh-card timer-card">
            <div class="timer-mobile-sheet-head">
              <div class="mobile-sheet-grabber" />
              <div class="mobile-sheet-header">
                <h3>专注计时</h3>
                <button type="button" class="sheet-close-btn" aria-label="关闭专注计时" @click="mobileTimerSheetOpen = false">
                  <ZhIcon name="close" :size="16" />
                </button>
              </div>
            </div>
            <div class="timer-head">
            <div class="mode-switch">
              <button
                type="button"
                :class="{ active: store.activeTimer.value.mode === 'countdown' }"
                :disabled="store.isTimerActive.value"
                @click="store.resetTimer(store.activeTimer.value.targetMinutes, 'countdown')"
              >
                倒计时
              </button>
              <button
                type="button"
                :class="{ active: store.activeTimer.value.mode === 'stopwatch' }"
                :disabled="store.isTimerActive.value"
                @click="store.resetTimer(store.activeTimer.value.targetMinutes, 'stopwatch')"
              >
                正计时
              </button>
            </div>
            <span class="zh-pill zh-pill-green tnum">今日 {{ store.todayFocusMinutes.value }} 分钟</span>
          </div>

          <div class="timer-ring-wrap" :class="{ 'is-running': store.activeTimer.value.running }">
            <svg viewBox="0 0 192 192" class="timer-svg precision-dial">
              <!-- 外圈 60 格精密刻度 -->
              <g class="dial-ticks">
                <line
                  v-for="t in dialTicks"
                  :key="t.i"
                  :x1="t.x1"
                  :y1="t.y1"
                  :x2="t.x2"
                  :y2="t.y2"
                  :stroke="t.active ? 'var(--zh-accent)' : t.isMajor ? 'var(--zh-border-strong)' : 'var(--zh-border)'"
                  :stroke-width="t.isMajor ? 1.8 : 1.1"
                  stroke-linecap="round"
                />
              </g>
              <!-- 底轨与进度弧 -->
              <circle cx="96" cy="96" r="66" fill="none" stroke="var(--zh-field)" stroke-width="8" />
              <circle cx="96" cy="96" r="66" fill="none" stroke="var(--zh-border)" stroke-width="1" />
              <circle
                v-if="store.activeTimer.value.mode === 'countdown'"
                cx="96"
                cy="96"
                r="66"
                fill="none"
                :stroke="store.timerOvertimeSeconds.value > 0 ? 'var(--zh-warning)' : 'var(--zh-accent)'"
                stroke-width="7.5"
                stroke-linecap="round"
                class="dial-arc"
                :stroke-dasharray="ringCircumference"
                :stroke-dashoffset="ringDashOffset"
                transform="rotate(-90 96 96)"
              />
              <!-- 轨道游标点 -->
              <circle
                v-if="store.isTimerActive.value"
                :cx="dialTipPos.cx"
                :cy="dialTipPos.cy"
                r="4.5"
                :fill="store.timerOvertimeSeconds.value > 0 ? 'var(--zh-warning)' : 'var(--zh-accent)'"
                stroke="var(--zh-panel)"
                stroke-width="2"
                class="dial-tip"
              />
            </svg>
            <div class="timer-center">
              <div class="timer-clock tnum" :class="{ overtime: store.timerOvertimeSeconds.value > 0 }">
                {{ timerDisplay }}
              </div>
              <div class="timer-status">{{ timerStatusLabel }}</div>
            </div>
          </div>

          <div class="active-focus-box">
            <span class="active-focus-label">当前执行任务</span>
            <input v-model="store.activeTimer.value.activeTaskText" type="text" class="active-focus-input" />
          </div>

          <div v-if="store.activeTimer.value.mode === 'countdown'" class="preset-row">
            <button
              v-for="m in presetMinutes"
              :key="m"
              type="button"
              class="preset-btn tnum"
              :disabled="store.isTimerActive.value"
              :class="{ active: store.activeTimer.value.targetMinutes === m }"
              @click="store.resetTimer(m, 'countdown')"
            >
              {{ m }} 分钟
            </button>
            <div class="custom-min-wrap">
              <span class="custom-min-label">自定义时长</span>
              <div class="custom-min-right">
                <input
                  v-model.number="customMinutesInput"
                  type="number"
                  min="1"
                  max="240"
                  :disabled="store.isTimerActive.value"
                  class="zh-input custom-min-input tnum"
                  aria-label="自定义分钟数"
                  @keydown.enter.prevent="applyCustomMinutes"
                />
                <span class="custom-min-unit">分钟</span>
                <button type="button" class="preset-btn custom-apply-btn" :disabled="store.isTimerActive.value" @click="applyCustomMinutes">
                  应用
                </button>
              </div>
            </div>
          </div>

          <!-- 倒计时到点三种动作提示条 -->
          <div v-if="store.isTimerDuePromptVisible.value" class="due-prompt-card" role="alert">
            <strong>目标时长已到达，请选择下一步动作：</strong>
            <div class="due-prompt-btns">
              <button type="button" class="zh-btn-soft sm-btn" @click="store.finishTimerSession(false)">结束并保留待办</button>
              <button type="button" class="zh-btn-primary sm-btn" @click="store.finishTimerSession(true)">结束并完成任务</button>
              <button type="button" class="zh-btn-soft sm-btn" @click="store.continueTimerOvertime()">继续计时（记超时）</button>
            </div>
          </div>

          <div class="timer-controls">
            <button type="button" class="zh-btn-primary timer-main-btn" @click="store.toggleStartOrPauseTimer()">
              <ZhIcon :name="store.activeTimer.value.running ? 'pause' : 'play'" :size="15" />
              <span>{{ store.activeTimer.value.running ? '暂停' : store.activeTimer.value.paused ? '继续' : '开始计时' }}</span>
            </button>
            <button
              v-if="store.isTimerActive.value"
              type="button"
              class="zh-btn-soft"
              title="结束本次计时并记录用时，任务保持待办"
              @click="store.finishTimerSession(false)"
            >
              <ZhIcon name="stop" :size="14" />
              <span>结束本次</span>
            </button>
          </div>

          <button
            v-if="store.isTimerActive.value && store.activeTimer.value.activeTaskId"
            type="button"
            class="zh-btn-soft complete-task-btn"
            @click="store.finishTimerSession(true)"
          >
            <ZhIcon name="check" :size="14" />
            <span>完成任务并结束</span>
          </button>
          </section>
        </div>

        <!-- 真实执行历史（精确到秒、含暂停/总跨度/计划差异/更正原因） -->
        <section class="zh-card history-card">
          <div class="history-head">
            <h3>执行履历与时间更正</h3>
            <span class="tnum">
              本周已裁决 {{ store.weekFocusMinutes.value }}m · 共 {{ store.focusSessions.value.length }} 条
              <strong v-if="store.pendingFocusConflictsCount.value > 0" style="color: var(--zh-warning);">
                （含 {{ store.pendingFocusConflictsCount.value }} 条待裁决重叠）
              </strong>
            </span>
          </div>
          <div v-if="recentSessions.length" class="history-list">
            <div v-for="log in recentSessions" :key="log.id" class="history-item-box">
              <div class="history-row">
                <div class="history-main">
                  <div class="history-task">
                    <span v-if="log.conflictPending" class="prio-badge important" style="margin-right: 4px;">跨端重叠待裁决</span>
                    {{ log.taskText }}
                  </div>
                  <div class="history-sub tnum">
                    {{ log.date }} · {{ formatTimeHMS(log.startedAt).slice(0, 5) }}–{{ formatTimeHMS(log.endedAt).slice(0, 5) }}
                    · 暂停 {{ formatDurationExact(log.pausedSeconds ?? 0) }}
                    <span v-if="log.plannedMinutes"> · 计划 {{ log.plannedMinutes }}m</span>
                    <span v-if="log.deviceLabel"> · {{ log.deviceLabel }}</span>
                  </div>
                  <div v-if="log.correctionReason" class="correction-tag">
                    已更正：{{ log.correctionReason }}
                  </div>
                </div>
                <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 4px;">
                  <span class="zh-pill zh-pill-neutral tnum">{{ formatDurationExact(log.effectiveSeconds) }}</span>
                  <button v-if="!log.conflictPending" type="button" class="correct-link-btn" @click="openCorrection(log)">更正时间</button>
                </div>
              </div>

              <!-- 跨端离线重叠计时裁决区（未裁决前不重复计入正式统计） -->
              <div v-if="log.conflictPending" class="due-prompt-card" style="margin-top: 2px;">
                <span>检测到双端离线重叠计时，裁决前暂不计入正式总计：</span>
                <div class="due-prompt-btns">
                  <button type="button" class="zh-btn-primary sm-btn" @click="store.resolveFocusSessionConflict(log.id, 'discard-overlap')">放弃重复区间</button>
                  <button type="button" class="zh-btn-soft sm-btn" @click="store.resolveFocusSessionConflict(log.id, 'mark-deduped')">仅留非重叠段</button>
                  <button type="button" class="zh-btn-soft sm-btn" @click="store.resolveFocusSessionConflict(log.id, 'keep-both')">确认为独立段</button>
                </div>
              </div>

              <div v-if="correctingLogId === log.id" class="correction-form">
                <div class="corr-grid">
                  <label>
                    开始日期与时间
                    <div class="corr-dt-row">
                      <ZhDatePicker
                        :model-value="correctStartStr.slice(0, 10)"
                        size="sm"
                        @update:model-value="d => (correctStartStr = `${d || store.todayStr.value}T${correctStartStr.slice(11, 16) || '09:00'}`)"
                      />
                      <ZhTimePicker
                        :model-value="correctStartStr.slice(11, 16)"
                        title="更正开始时间"
                        :clearable="false"
                        @update:model-value="t => (correctStartStr = `${correctStartStr.slice(0, 10) || store.todayStr.value}T${t || '09:00'}`)"
                      />
                    </div>
                  </label>
                  <label>
                    结束日期与时间
                    <div class="corr-dt-row">
                      <ZhDatePicker
                        :model-value="correctEndStr.slice(0, 10)"
                        size="sm"
                        @update:model-value="d => (correctEndStr = `${d || store.todayStr.value}T${correctEndStr.slice(11, 16) || '09:30'}`)"
                      />
                      <ZhTimePicker
                        :model-value="correctEndStr.slice(11, 16)"
                        title="更正结束时间"
                        :clearable="false"
                        @update:model-value="t => (correctEndStr = `${correctEndStr.slice(0, 10) || store.todayStr.value}T${t || '09:30'}`)"
                      />
                    </div>
                  </label>
                </div>
                <input
                  v-model="correctReason"
                  type="text"
                  class="zh-input sm-field"
                  placeholder="必填：填写时间更正原因（如：忘记暂停离席 5 分钟）…"
                />
                <div style="display: flex; gap: 6px; justify-content: flex-end;">
                  <button type="button" class="zh-btn-soft sm-btn" @click="correctingLogId = null">取消</button>
                  <button type="button" class="zh-btn-primary sm-btn" @click="saveCorrection(log.id)">保存更正</button>
                </div>
              </div>
            </div>
          </div>
          <p v-else class="history-empty">尚未记录有效专注时长，点击上方“开始计时”体验。</p>
        </section>
      </aside>
    </div>

    <!-- 移动端底部「新建待办」弹层（由右上角 + 图标唤起，不再常驻占屏） -->
    <div
      v-if="mobileAddSheetOpen"
      class="mobile-sheet-overlay mobile-add-task-sheet"
      @click.self="mobileAddSheetOpen = false"
    >
      <form class="mobile-sheet-panel" @submit.prevent="submitTask">
        <div class="mobile-sheet-grabber" />
        <div class="mobile-sheet-header">
          <h3>新建待办</h3>
          <button type="button" class="sheet-close-btn" aria-label="关闭" @click="mobileAddSheetOpen = false">
            <ZhIcon name="close" :size="16" />
          </button>
        </div>

        <div class="qpo-field">
          <span class="qpo-label">任务内容</span>
          <input
            v-model="newTaskText"
            type="text"
            class="zh-input"
            placeholder="输入要推进的行动项…"
          />
        </div>

        <div class="qpo-field">
          <span class="qpo-label">优先级</span>
          <div class="qpo-prio-row">
            <button
              v-for="p in (['普通', '重要', '紧急'] as const)"
              :key="`add-${p}`"
              type="button"
              class="zh-filter-chip"
              :class="{ active: newTaskPriority === p }"
              @click="newTaskPriority = p"
            >
              {{ p }}
            </button>
          </div>
        </div>

        <div class="qpo-field">
          <span class="qpo-label">截止日期</span>
          <ZhDatePicker v-model="newTaskDueDate" size="sm" placeholder="不限日期" min-width="100%" />
        </div>

        <div class="qpo-field">
          <span class="qpo-label">计划专注时长</span>
          <div class="qpo-min-row">
            <input
              v-model.number="newTaskPlannedMin"
              type="number"
              min="5"
              max="240"
              class="zh-input quick-min"
              placeholder="25"
              aria-label="计划耗时"
            />
            <span class="qpo-unit">分钟</span>
          </div>
        </div>

        <div class="mobile-sheet-footer">
          <button type="button" class="zh-btn-soft" @click="mobileAddSheetOpen = false">取消</button>
          <button type="submit" class="zh-btn-primary" :disabled="!newTaskText.trim()">添加待办</button>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.page-focus {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.page-title {
  font-size: var(--zh-title-xl);
  font-weight: 700;
  color: var(--zh-ink);
}

.page-subtitle {
  margin-top: 4px;
  font-size: 13px;
  color: var(--zh-muted);
}

.focus-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(310px, 1fr);
  gap: 20px;
  align-items: start;
}

.tasks-panel {
  padding: 22px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.tasks-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.tab-pills {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.completion-badge {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--zh-accent-deep);
  padding: 4px 12px;
  border-radius: 999px;
  background: var(--zh-accent-soft);
}

.quick-add-form {
  display: flex;
  gap: 10px;
}

.quick-add-form input {
  flex: 1;
  min-width: 0;
  height: 38px;
  padding: 0 14px;
  border-radius: 12px;
  border: 1px solid var(--zh-border);
  background: var(--zh-field);
  font-size: 13.5px;
  color: var(--zh-ink);
  outline: none;
}

.quick-add-form input:focus {
  border-color: var(--zh-accent);
  background: var(--zh-panel);
}

.task-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.task-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 13px 15px;
  border-radius: 14px;
  background: var(--zh-field);
  border: 1px solid var(--zh-border);
}

.task-row:hover {
  background: var(--zh-hover);
  border-color: var(--zh-border-strong);
}

.task-check-wrap {
  position: relative;
  cursor: pointer;
}

.task-check-wrap input {
  position: absolute;
  opacity: 0;
}

.task-box {
  width: 20px;
  height: 20px;
  border-radius: 6px;
  border: 1.5px solid var(--zh-border-strong);
  background: var(--zh-panel);
  color: var(--zh-on-accent);
  display: grid;
  place-items: center;
}

.task-row.done .task-box {
  background: var(--zh-accent);
  border-color: var(--zh-accent);
}

.task-body {
  flex: 1;
  min-width: 0;
}

.task-text {
  font-size: 14px;
  font-weight: 500;
  color: var(--zh-ink);
}

.task-row.done .task-text {
  color: var(--zh-muted);
  text-decoration: line-through;
}

.task-meta {
  margin-top: 4px;
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--zh-muted);
}

.task-source-link {
  border: none;
  background: transparent;
  padding: 0;
  font-size: 12px;
  color: var(--zh-accent-deep);
}

.task-source-link:hover {
  text-decoration: underline;
}

.task-row-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.mini-action-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid var(--zh-border);
  background: var(--zh-panel);
  color: var(--zh-accent-deep);
  font-size: 12px;
  font-weight: 600;
}

.mini-action-btn:hover {
  background: var(--zh-accent-soft);
  border-color: var(--zh-accent);
}

.mini-del-btn {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--zh-muted);
  display: grid;
  place-items: center;
}

.mini-del-btn:hover {
  background: var(--zh-danger-soft);
  color: var(--zh-danger);
}

.tasks-empty {
  padding: 36px 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  color: var(--zh-muted);
  text-align: center;
}

.focus-side {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.timer-card {
  padding: 22px;
  background: var(--zh-grad-mint);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 15px;
}

.timer-head {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.mode-switch {
  display: inline-flex;
  padding: 3px;
  border-radius: 10px;
  background: var(--zh-panel);
  border: 1px solid var(--zh-border);
}

.mode-switch button {
  border: none;
  background: transparent;
  padding: 4px 10px;
  border-radius: 7px;
  font-size: 12px;
  font-weight: 600;
  color: var(--zh-muted);
}

.mode-switch button.active {
  background: var(--zh-accent-soft);
  color: var(--zh-accent-deep);
}

.timer-ring-wrap {
  position: relative;
  width: 204px;
  height: 204px;
  display: grid;
  place-items: center;
  margin: 4px auto 6px;
}

.timer-svg {
  width: 100%;
  height: 100%;
}

.timer-svg circle:last-child {
  transition: stroke-dashoffset 450ms ease;
}

.timer-center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.timer-clock {
  font-size: 34px;
  font-weight: 600;
  color: var(--zh-ink);
  letter-spacing: -0.03em;
  line-height: 1.1;
}

.timer-clock.overtime {
  color: var(--zh-warning);
}

.timer-status {
  font-size: 11.5px;
  color: var(--zh-muted);
  margin-top: 2px;
}

.active-focus-box {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.active-focus-label {
  font-size: 11.5px;
  color: var(--zh-muted);
}

.active-focus-input {
  width: 100%;
  height: 36px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid var(--zh-border);
  background: var(--zh-panel);
  color: var(--zh-ink);
  font-size: 13px;
  outline: none;
}

.preset-row {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}

.preset-btn {
  height: 30px;
  border-radius: 9px;
  border: 1px solid var(--zh-border);
  background: var(--zh-panel);
  color: var(--zh-ink-secondary);
  font-size: 12px;
  font-weight: 600;
}

.preset-btn.active {
  background: var(--zh-accent-soft);
  border-color: var(--zh-accent);
  color: var(--zh-accent-deep);
}

.timer-controls {
  width: 100%;
  display: flex;
  gap: 8px;
}

.timer-main-btn {
  flex: 1;
}

.complete-task-link {
  border: none;
  background: transparent;
  font-size: 12px;
  font-weight: 600;
  color: var(--zh-accent-deep);
  text-decoration: underline;
}

.history-card {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.history-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.history-head h3 {
  font-size: 14.5px;
  font-weight: 700;
  color: var(--zh-ink);
}

.history-head span {
  font-size: 12px;
  color: var(--zh-muted);
}

.history-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.history-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 11px;
  border-radius: 11px;
  background: var(--zh-field);
}

.history-main {
  min-width: 0;
}

.history-task {
  font-size: 13px;
  font-weight: 600;
  color: var(--zh-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.history-sub {
  font-size: 11.5px;
  color: var(--zh-muted);
  margin-top: 2px;
}

.history-empty {
  font-size: 12.5px;
  color: var(--zh-muted);
}

.task-search-row {
  margin-bottom: 10px;
}

.task-search-input {
  width: 100%;
  height: 34px;
  font-size: 12.5px;
}

.batch-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  padding: 8px 10px;
  margin-bottom: 10px;
  border-radius: 10px;
  background: var(--zh-accent-soft);
  border: 1px solid var(--zh-accent-ring);
  font-size: 12px;
}

.batch-date {
  height: 28px;
  padding: 0 8px;
  font-size: 12px;
  width: 132px;
}

.quick-add-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.quick-plan-opts {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.quick-select {
  width: 126px;
  height: 34px;
  font-size: 12.5px;
}

.quick-date {
  width: 136px;
  height: 34px;
  font-size: 12px;
}

.quick-min {
  width: 96px;
  height: 34px;
  font-size: 12.5px;
}

.task-card-wrap {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
}

.task-title-line {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.prio-badge {
  font-size: 11px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 999px;
}

.prio-badge.urgent {
  background: rgba(220, 38, 38, 0.12);
  color: var(--zh-danger);
}

.prio-badge.important {
  background: rgba(217, 119, 6, 0.14);
  color: var(--zh-warning);
}

.task-due.overdue {
  color: var(--zh-danger);
  font-weight: 600;
}

.task-detail-drawer {
  margin-top: 8px;
  margin-left: 32px;
  padding: 12px 16px;
  border-radius: 12px;
  background: var(--zh-field);
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.task-detail-drawer label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 11.5px;
  color: var(--zh-muted);
}

.sm-field {
  height: 30px;
  padding: 0 8px;
  font-size: 12px;
  width: 100%;
}

.custom-min-wrap {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 2px;
  padding: 5px 8px 5px 12px;
  border-radius: 10px;
  background: var(--zh-panel);
  border: 1px solid var(--zh-border);
}

.custom-min-label {
  font-size: 12px;
  color: var(--zh-muted);
  font-weight: 500;
}

.custom-min-right {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.custom-min-input {
  width: 58px;
  height: 28px;
  padding: 0 6px;
  font-size: 12.5px;
  font-weight: 600;
  text-align: center;
  border-radius: 8px;
}

.custom-min-unit {
  font-size: 12px;
  color: var(--zh-muted);
}

.custom-apply-btn {
  height: 28px;
  padding: 0 12px;
  border-radius: 8px;
  background: var(--zh-accent-soft);
  border-color: var(--zh-accent-ring);
  color: var(--zh-accent-deep);
  white-space: nowrap;
}

.custom-apply-btn:hover:not(:disabled) {
  background: var(--zh-accent-soft-hover);
}

.due-prompt-card {
  margin-top: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(217, 119, 6, 0.32);
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12.5px;
}

.due-prompt-btns {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.sm-btn {
  height: 30px;
  padding: 0 10px;
  font-size: 12px;
}

.history-item-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.correction-tag {
  margin-top: 3px;
  font-size: 11px;
  color: var(--zh-accent-deep);
}

.correct-link-btn {
  border: none;
  background: transparent;
  color: var(--zh-muted);
  font-size: 11px;
  cursor: pointer;
}

.correct-link-btn:hover {
  color: var(--zh-accent);
  text-decoration: underline;
}

.correction-form {
  padding: 12px;
  border-radius: 12px;
  background: var(--zh-field);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.corr-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.corr-grid label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 11.5px;
  color: var(--zh-muted);
}

.timer-ring-wrap::before {
  content: '';
  position: absolute;
  inset: 14px;
  border-radius: 50%;
  background: radial-gradient(circle, var(--zh-accent-soft) 0%, transparent 72%);
  opacity: 0;
  pointer-events: none;
  transition: opacity 400ms ease;
}

.timer-ring-wrap.is-running::before {
  opacity: 0.9;
  animation: zh-focus-breathe 4.2s ease-in-out infinite;
}

@keyframes zh-focus-breathe {
  0%, 100% { transform: scale(0.95); opacity: 0.55; }
  50% { transform: scale(1.06); opacity: 0.95; }
}

.precision-dial {
  position: relative;
  z-index: 1;
  width: 100%;
  height: 100%;
  display: block;
}

.timer-center {
  z-index: 2;
  text-align: center;
  pointer-events: none;
}

.dial-arc {
  transition: stroke-dashoffset 480ms var(--zh-ease-spring), stroke 220ms ease;
  filter: drop-shadow(0 0 6px var(--zh-accent-ring));
}

.timer-ring-wrap.is-running .dial-tip {
  filter: drop-shadow(0 0 6px var(--zh-accent));
}

.task-row.done .task-box {
  animation: zh-check-pop 280ms var(--zh-ease-tactile);
}

.timer-boundary-note {
  margin-top: 8px;
  font-size: 11.5px;
  color: var(--zh-muted);
}

.timer-boundary-note summary {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  list-style: none;
}

.timer-boundary-note p {
  margin-top: 6px;
  line-height: 1.55;
  padding: 8px 10px;
  border-radius: 9px;
  background: var(--zh-field);
}

.complete-task-btn {
  width: 100%;
  justify-content: center;
}

.qpo-mobile-head,
.qpo-mobile-foot {
  display: none;
}

.qpo-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.qpo-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--zh-muted);
}

.qpo-prio-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.qpo-prio-row > button {
  justify-content: center;
}

.qpo-min-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.qpo-min-row .quick-min {
  flex: 1;
}

.qpo-unit {
  font-size: 13px;
  color: var(--zh-muted);
  flex-shrink: 0;
}

.td-mobile-head,
.td-mobile-foot {
  display: none;
}

.td-pair-row {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.td-prio-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.drawer-textarea {
  width: 100%;
  min-height: 60px;
  padding: 10px 12px;
  line-height: 1.5;
  resize: none;
  font-family: inherit;
}

.td-time-input {
  width: 100%;
  padding: 0 12px !important;
}

.corr-dt-row {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
  gap: 8px;
}

.task-body-clickable {
  cursor: pointer;
}

.drawer-full-field {
  grid-column: 1 / -1;
}

.desktop-tasks-meta {
  display: flex;
  align-items: center;
  gap: 8px;
}

.mobile-only-rate,
.mobile-focus-header-actions,
.mobile-add-task-sheet {
  display: none;
}

.mobile-focus-strip,
.timer-mobile-sheet-head {
  display: none;
}

@media (max-width: 768px) {
  .task-edit-sheet-wrap {
    position: fixed;
    inset: 0;
    z-index: 65;
    background: rgba(12, 20, 15, 0.42);
    display: flex;
    align-items: flex-end;
    justify-content: center;
  }
  .task-edit-sheet-wrap .task-detail-drawer {
    width: 100%;
    max-height: 85vh;
    overflow-y: auto;
    margin: 0 !important;
    padding: 12px 16px calc(24px + env(safe-area-inset-bottom, 0px)) !important;
    border-radius: 28px 28px 0 0 !important;
    background: var(--zh-panel) !important;
    box-shadow: 0 -16px 40px rgba(0, 0, 0, 0.22);
    display: flex !important;
    flex-direction: column;
    gap: 12px !important;
    animation: iosSheetUp 220ms cubic-bezier(0.32, 0.72, 0, 1);
  }
  .td-mobile-head {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .td-mobile-foot {
    display: flex !important;
  }
  .task-detail-drawer label {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .task-detail-drawer .sm-field,
  .task-detail-drawer .td-time-input {
    min-height: 44px;
    border-radius: 12px !important;
  }
  .mobile-only-rate {
    display: block;
  }
  .mobile-focus-header-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .mobile-add-trigger {
    width: 44px;
    height: 44px;
    padding: 0 !important;
    justify-content: center;
  }
  .mobile-add-task-sheet {
    display: flex;
  }
  .desktop-tasks-meta,
  .quick-add-wrap {
    display: none !important;
  }
  .task-search-row:not(.mobile-search-visible) {
    display: none !important;
  }
  .quick-plan-sheet-wrap {
    position: fixed;
    inset: 0;
    z-index: 65;
    background: rgba(12, 20, 15, 0.42);
    display: flex;
    align-items: flex-end;
    justify-content: center;
  }
  .quick-plan-sheet-wrap .quick-plan-opts {
    width: 100%;
    padding: 12px 16px calc(24px + env(safe-area-inset-bottom, 0px));
    border-radius: 28px 28px 0 0;
    background: var(--zh-panel);
    box-shadow: 0 -16px 40px rgba(0, 0, 0, 0.22);
    display: flex !important;
    flex-direction: column;
    gap: 16px !important;
  }
  .qpo-mobile-head {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .qpo-mobile-foot {
    display: flex !important;
  }
  .mobile-focus-strip {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 16px !important;
  }
  .mfs-left {
    flex: 1;
    min-width: 0;
    border: none;
    background: transparent;
    padding: 0;
    display: flex;
    align-items: center;
    gap: 10px;
    text-align: left;
    cursor: pointer;
  }
  .mfs-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--zh-muted);
    flex-shrink: 0;
  }
  .mfs-dot.running {
    background: var(--zh-accent);
    box-shadow: 0 0 0 4px var(--zh-accent-ring);
  }
  .mfs-info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .mfs-clock-row {
    display: flex;
    align-items: baseline;
    gap: 8px;
  }
  .mfs-clock {
    font-size: 20px;
    font-weight: 700;
    color: var(--zh-ink);
    line-height: 1.1;
  }
  .mfs-status {
    font-size: 11.5px;
    color: var(--zh-accent-deep);
    font-weight: 600;
  }
  .mfs-task {
    font-size: 12.5px;
    color: var(--zh-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .mfs-actions {
    flex-shrink: 0;
  }
  .timer-sheet-wrap:not(.is-mobile-open) {
    display: none !important;
  }
  .timer-sheet-wrap.is-mobile-open {
    position: fixed;
    inset: 0;
    z-index: 65;
    background: rgba(12, 20, 15, 0.42);
    display: flex;
    align-items: flex-end;
    justify-content: center;
  }
  .timer-sheet-wrap.is-mobile-open .timer-card {
    width: 100%;
    max-height: 88vh;
    overflow-y: auto;
    margin: 0 !important;
    padding: 12px 16px calc(24px + env(safe-area-inset-bottom, 0px)) !important;
    border-radius: 28px 28px 0 0 !important;
    background: var(--zh-panel) !important;
    box-shadow: 0 -16px 40px rgba(0, 0, 0, 0.22);
    gap: 12px;
    animation: iosSheetUp 220ms cubic-bezier(0.32, 0.72, 0, 1);
  }
  .timer-mobile-sheet-head {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 100%;
  }
  .timer-sheet-wrap.is-mobile-open .timer-ring-wrap {
    width: 184px;
    height: 184px;
    margin: 0 auto 2px;
  }
  .timer-ring-wrap.is-running::before {
    animation: none;
  }
}

@media (max-width: 960px) {
  .focus-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .tasks-card,
  .timer-card {
    min-width: 0;
    max-width: 100%;
  }
}

@media (max-width: 640px) {
  .quick-add-form {
    flex-wrap: wrap;
  }
  .quick-add-form input {
    flex: 1 1 180px;
  }
  .task-row {
    flex-wrap: wrap;
    align-items: flex-start;
  }
  .task-row-actions {
    width: 100%;
    justify-content: flex-end;
    padding-top: 4px;
  }
  .correct-link-btn {
    white-space: nowrap;
    flex-shrink: 0;
  }
  .task-detail-drawer {
    margin-left: 0;
    grid-template-columns: minmax(0, 1fr);
    padding: 14px;
  }
  .corr-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
