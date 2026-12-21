<script setup lang="ts">
import { computed, ref } from 'vue'
import ZhIcon from '../components/ZhIcon.vue'
import { useZhijiStore } from '../store/useZhijiStore'

const store = useZhijiStore()

const newTaskText = ref('')
const taskTab = ref<'pending' | 'done' | 'all'>('pending')
const presetMinutes = [15, 25, 45, 60]

const filteredTasks = computed(() => {
  if (taskTab.value === 'pending') return store.allActions.value.filter(t => !t.done)
  if (taskTab.value === 'done') return store.allActions.value.filter(t => t.done)
  return store.allActions.value
})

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

const recentSessions = computed(() => store.focusSessions.value.slice(0, 5))

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  if (m === 0) return `${s} 秒`
  return s === 0 ? `${m} 分钟` : `${m} 分 ${s} 秒`
}

function submitTask() {
  if (!newTaskText.value.trim()) return
  store.addStandaloneTask(newTaskText.value, store.todayStr.value)
  newTaskText.value = ''
}

function bindTaskToFocus(id: string, text: string) {
  if (store.isTimerActive.value) {
    store.showToast('当前已有活动计时，请先结束本次计时再切换目标任务', 'warning')
    return
  }
  store.activeTimer.value.activeTaskId = id
  store.activeTimer.value.activeTaskText = text
  store.showToast('已设为当前聚焦任务', 'info')
}
</script>

<template>
  <div class="page-focus">
    <header class="page-header">
      <div>
        <h1 class="page-title">待办与专注</h1>
        <p class="page-subtitle">
          聚合复盘行动项与日常待办，严格区分“结束本次计时”与“完成整个任务”，切页或刷新不丢失状态
        </p>
      </div>
    </header>

    <div class="focus-grid">
      <!-- 左 62%：行动项与待办列表 -->
      <section class="zh-card tasks-panel">
        <div class="tasks-top">
          <div class="tab-pills">
            <button type="button" class="zh-filter-chip" :class="{ active: taskTab === 'pending' }" @click="taskTab = 'pending'">
              待完成 <span class="chip-count">{{ store.pendingActionsCount.value }}</span>
            </button>
            <button type="button" class="zh-filter-chip" :class="{ active: taskTab === 'done' }" @click="taskTab = 'done'">
              已完成 <span class="chip-count">{{ store.doneActionsCount.value }}</span>
            </button>
            <button type="button" class="zh-filter-chip" :class="{ active: taskTab === 'all' }" @click="taskTab = 'all'">
              全部 <span class="chip-count">{{ store.allActions.value.length }}</span>
            </button>
          </div>
          <span class="completion-badge tnum">
            {{ store.actionCompletionRate.value !== null ? `达成率 ${store.actionCompletionRate.value}%` : '暂无任务' }}
          </span>
        </div>

        <form class="quick-add-form" @submit.prevent="submitTask">
          <input
            v-model="newTaskText"
            type="text"
            placeholder="快速添加一条今日行动项，按回车保存…"
          />
          <button type="submit" class="zh-btn-primary">添加</button>
        </form>

        <div class="task-list">
          <div
            v-for="task in filteredTasks"
            :key="task.id"
            class="task-row"
            :class="{ done: task.done }"
          >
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

            <div class="task-body">
              <div class="task-text">{{ task.text }}</div>
              <div class="task-meta">
                <button
                  v-if="task.sourceReviewId"
                  type="button"
                  class="task-source-link"
                  @click="store.openReviewDetail(task.sourceReviewId)"
                >
                  来自复盘：{{ task.sourceTitle }}
                </button>
                <span v-else class="task-source-plain">日常待办</span>
                <span v-if="task.dueDate" class="task-due tnum">截止 {{ task.dueDate }}</span>
              </div>
            </div>

            <div class="task-row-actions">
              <button
                v-if="!task.done"
                type="button"
                class="mini-action-btn"
                title="设为当前专注目标"
                @click="bindTaskToFocus(task.id, task.text)"
              >
                <ZhIcon name="timer" :size="14" />
                <span>计时</span>
              </button>
              <button
                v-if="!task.sourceReviewId"
                type="button"
                class="mini-del-btn"
                title="删除待办"
                @click="store.removeStandaloneTask(task.id)"
              >
                <ZhIcon name="trash" :size="14" />
              </button>
            </div>
          </div>

          <div v-if="filteredTasks.length === 0" class="tasks-empty">
            <ZhIcon name="sparkle" :size="20" />
            <span>{{ taskTab === 'pending' ? '当前没有待完成任务，轻松一下或新增一条计划。' : '这一分组下暂无记录。' }}</span>
          </div>
        </div>
      </section>

      <!-- 右 38%：持久化计时器 + 最近执行履历 -->
      <aside class="focus-side">
        <section class="zh-card timer-card">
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

          <div class="timer-ring-wrap">
            <svg viewBox="0 0 160 160" class="timer-svg">
              <circle cx="80" cy="80" r="66" fill="none" stroke="var(--zh-border-strong)" stroke-width="8" />
              <circle
                v-if="store.activeTimer.value.mode === 'countdown'"
                cx="80"
                cy="80"
                r="66"
                fill="none"
                stroke="var(--zh-accent)"
                stroke-width="8"
                stroke-linecap="round"
                :stroke-dasharray="ringCircumference"
                :stroke-dashoffset="ringDashOffset"
                transform="rotate(-90 80 80)"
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
            class="complete-task-link"
            @click="store.finishTimerSession(true)"
          >
            结束本次计时并同时标记任务已完成
          </button>
        </section>

        <!-- 真实执行历史（替代静态空话提示） -->
        <section class="zh-card history-card">
          <div class="history-head">
            <h3>近期有效计时记录</h3>
            <span class="tnum">{{ store.focusSessions.value.length }} 条</span>
          </div>
          <div v-if="recentSessions.length" class="history-list">
            <div v-for="log in recentSessions" :key="log.id" class="history-row">
              <div class="history-main">
                <div class="history-task">{{ log.taskText }}</div>
                <div class="history-sub tnum">{{ log.date }} · {{ log.mode === 'countdown' ? '倒计时' : '正计时' }}</div>
              </div>
              <span class="zh-pill zh-pill-neutral tnum">{{ formatDuration(log.effectiveSeconds) }}</span>
            </div>
          </div>
          <p v-else class="history-empty">尚未记录有效专注时长，点击上方“开始计时”体验。</p>
        </section>
      </aside>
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
  width: 164px;
  height: 164px;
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
  font-size: 31px;
  font-weight: 700;
  color: var(--zh-ink);
  letter-spacing: -0.02em;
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

@media (max-width: 960px) {
  .focus-grid {
    grid-template-columns: 1fr;
  }
}
</style>
