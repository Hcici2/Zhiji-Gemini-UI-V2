<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import TodoGlyph from '../components/TodoGlyph.vue'
import ZhIcon from '../components/ZhIcon.vue'
import TodoCalendar from '../components/TodoCalendar.vue'
import TodoEditor from '../components/TodoEditor.vue'
import TodoStats from '../components/TodoStats.vue'
import PlanDetail from '../components/PlanDetail.vue'
import PlanStats from '../components/PlanStats.vue'
import { duration } from '../utils/planTime'
import { parseLocalDate } from '../utils/date'
import { useZhijiStore } from '../store/useZhijiStore'
import { triggerHaptic } from '../services/native/mobileBridge'
import { readStorageJson, writeStorageJson } from '../services/storageService'
import type { TodoHabitItem, TodoHabitStatus } from '../types'

const store = useZhijiStore()
const today = store.todayStr
const date = ref(today.value)
const page = ref<'day' | 'manage' | 'stats'>('day')
const statusNames = { active: '进行中', upcoming: '未开始', ended: '已结束' }
const status = ref<TodoHabitStatus>('active')
const preferencesOpen = ref(false)
const dayMenu = ref<HTMLDialogElement>()
const detail = ref<TodoHabitItem>()
const timeStats = ref(false)
watch(store.todoHabits, items => {
  if (detail.value && !items.includes(detail.value)) detail.value = undefined
}, { deep: true })
watch(detail, () => scroller.value?.scrollTo(0, 0))
const editing = ref<TodoHabitItem | null | undefined>()
watch(store.planRequest, request => {
  if (!request) return
  date.value = request.date
  page.value = 'day'
  detail.value = store.todoHabits.value.find(item => item.id === request.id)
  store.planRequest.value = null
}, { immediate:true })
watch(store.todoEditorRequest, request => {
  if (!request) return
  editing.value = request.id ? store.todoHabits.value.find(item => item.id === request.id) : null
  store.todoEditorRequest.value = null
}, { immediate: true })
const prefKey = 'zhiji-todo-calendar-v1'
const saved = readStorageJson<{ weekStart: number; lunar: boolean }>(prefKey).data
const prefs = ref<{ weekStart: 0 | 1; lunar: boolean }>({
  weekStart: saved?.weekStart === 0 ? 0 : 1,
  lunar: saved?.lunar !== false
})
watch(prefs, value => writeStorageJson(prefKey, value), { deep: true })
watch(today, (current, previous) => {
  if (date.value === previous) date.value = current
})
const scroller = ref<HTMLElement>()
watch(page, () => {
  scroller.value?.scrollTo(0, 0)
  if (store.activePage.value === 'focus') window.scrollTo(0, 0)
})
watch(store.activePage, next => {
  if (next !== 'focus') {
    editing.value = undefined
    detail.value = undefined
    preferencesOpen.value = false
    dayMenu.value?.close()
    page.value = 'day'
  }
})

const items = computed(() => page.value === 'manage'
  ? store.todoHabits.value.filter(item => store.getTodoHabitStatus(item) === status.value)
  : store.getTodoHabitsForDate(date.value).sort((a,b) => (a.reminderTime || '99').localeCompare(b.reminderTime || '99')))
const selectedDay = computed(() => parseLocalDate(date.value).toLocaleDateString('zh-CN', {
  month: 'long', day: 'numeric'
}))
const weekday = computed(() => parseLocalDate(date.value).toLocaleDateString('zh-CN', {weekday:'short'}))
const completed = computed(() => items.value.filter(item => item.completedDates[date.value]).length)
const reviews = computed(() => store.reviewsByDate.value.get(date.value) ?? [])
const notes = computed(() => store.knowledgeNotes.value.filter(n => n.archiveDate === date.value &&
  (n.title.trim() || n.body.trim() || n.sourceUrl || n.attachmentIds.length || n.marks?.length || n.project)))
const daySeconds = computed(() => items.value.reduce((n,item) => n + store.planSeconds(item.id, date.value), 0))

function subtitle(item: TodoHabitItem) {
  if (page.value === 'day') {
    const seconds = store.planSeconds(item.id, date.value)
    if (seconds) return (item.reminderTime ? item.reminderTime + '提醒 · ' : '') + '已用 ' + duration(seconds)
    if (item.reminderTime) return item.reminderTime + '提醒'
    return item.kind === 'todo' ? '单日待办' : '打卡 · 无提醒'
  }
  if (item.kind === 'todo') return item.startDate
  if (item.endedManually && item.endedAt) return item.endedAt + ' 已结束'
  return item.isLongTerm ? '长期目标' : item.startDate + ' 至 ' + item.endDate
}

function check(item: TodoHabitItem) {
  if (store.toggleTodoHabitCheckIn(item.id, date.value)) void triggerHaptic('success')
}
function savedItem(item: TodoHabitItem) {
  if (page.value === 'manage') status.value = store.getTodoHabitStatus(item)
  else if (!store.isTodoHabitScheduledOnDate(item, date.value)) date.value = item.startDate
  editing.value = undefined
}
</script>

<template>
  <div class="todo-view" :class="{ 'todo-sub': page !== 'day' || detail }">
    <header v-if="detail" class="todo-head">
      <button aria-label="返回" @click="detail = undefined"><ZhIcon name="chevron-left" :size="27"/></button>
      <h1>事项详情</h1>
      <button class="tools" @click="editing = detail">编辑</button>
    </header>
    <template v-else-if="page === 'day'">
      <header class="todo-head">
        <button aria-label="日历偏好" title="日历偏好" @click="preferencesOpen = true">
          <svg viewBox="0 0 24 24" class="symbol" aria-hidden="true">
            <path d="M8 2.6h8a2 2 0 0 1 1.74 1l4.25 7.4a2 2 0 0 1 0 2l-4.25 7.4a2 2 0 0 1-1.74 1H8a2 2 0 0 1-1.74-1L2 13a2 2 0 0 1 0-2l4.26-7.4A2 2 0 0 1 8 2.6Z"/>
            <circle cx="12" cy="12" r="4"/>
          </svg>
        </button>
        <h1>计划</h1>
        <div class="tools">
          <button class="desktop-timer" @click="store.openTimer()">
            <ZhIcon name="timer" :size="18"/>{{ store.isTimerActive.value ? '查看计时' : '专注计时' }}
          </button>
          <button aria-label="数据统计" title="数据统计" @click="page = 'stats'">
            <svg class="symbol" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 21v-5m6 5V10m6 11v-7m6 7V9M2 11l7-7 6 5 7-7m-4 0h4v4"/>
            </svg><span class="desktop-label">数据统计</span>
          </button>
          <button aria-label="全部事项管理" title="全部事项管理" @click="page = 'manage'; status = 'active'">
            <svg class="symbol" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M2 4h1m5 0h14M2 12h1m5 0h14M2 20h1m5 0h14"/>
            </svg><span class="desktop-label">全部事项</span>
          </button>
        </div>
      </header>
    </template>

    <header v-else class="todo-head">
      <button aria-label="返回计划" @click="page = 'day'"><ZhIcon name="chevron-left" :size="27"/></button>
      <template v-if="page === 'manage'">
        <nav aria-label="事项状态">
          <button v-for="(label, key) in statusNames" :key="key" :aria-pressed="status === key" @click="status = key">{{ label }}</button>
        </nav>
        <button class="tools" aria-label="新建待办或打卡" @click="editing = null"><ZhIcon name="plus" :size="28"/></button>
      </template>
      <h1 v-else>数据统计</h1>
    </header>
    <div ref="scroller" class="todo-scroll">
      <KeepAlive><TodoCalendar v-if="!detail && page === 'day'" v-model="date" v-bind="prefs"/></KeepAlive>
      <PlanDetail v-if="detail" :item="detail"/>
      <div v-show="!detail" v-if="page === 'stats'">
        <div class="todo-segment stats-switch">
          <button :aria-pressed="!timeStats" @click="timeStats = false">打卡统计</button>
          <button :aria-pressed="timeStats" @click="timeStats = true">时间统计</button>
        </div>
        <PlanStats v-if="timeStats" @select="detail = $event"/>
        <TodoStats v-else/>
      </div>
      <section v-else-if="!detail" class="entries" :aria-label="page === 'day' ? date + '的事项' : statusNames[status]">
        <div v-if="page === 'day'" class="agenda-head">
          <button class="day-title" :aria-label="selectedDay + weekday + '，查看足迹与更多'" aria-haspopup="dialog" @click="dayMenu?.showModal()">
            <span class="date-line">{{ selectedDay }} {{ weekday }} <ZhIcon name="chevron-down" :size="15"/></span>
            <small v-if="items.length">已完成 {{ completed }} / {{ items.length }}<template v-if="daySeconds"> · 计划用时 {{ duration(daySeconds) }}</template></small>
            <small v-else>暂无安排</small>
          </button>
          <button class="add-plan" aria-label="新建待办或打卡" @click="editing = null"><ZhIcon name="plus" :size="16"/>新建</button>
          <div v-if="items.length" class="progress"><i :style="{ width: completed / items.length * 100 + '%' }"/></div>
        </div>
        <article v-for="item in items" :key="item.id" class="entry zh-card">
          <button class="details" @click="detail = item">
            <span class="badge" :style="{ '--tint': item.color }"><TodoGlyph :icon="item.icon"/></span>
            <span class="copy"><b>{{ item.title }}</b><small>{{ subtitle(item) }}</small></span>
            <span v-if="page === 'manage'" class="count"><b>{{ Object.keys(item.completedDates).length }}天</b><small>已打卡</small></span>
          </button>
          <button v-if="page === 'day' && item.timing && !item.endedManually && date === today" class="time-btn"
            :aria-label="'计时 ' + item.title" :title="store.isTimerActive.value ? '查看当前计时' : '开始计时'" :class="{ live: store.activePlan.value === item }" @click="store.openTimer(item)">
            <ZhIcon :name="store.activePlan.value === item ? 'timer' : 'play'" :size="18"/>
          </button>
          <button v-if="page === 'day'" class="check" :aria-pressed="!!item.completedDates[date]"
            :aria-label="(item.completedDates[date] ? '取消打卡 ' : '打卡 ') + item.title" @click="check(item)">
            <ZhIcon name="check" :size="21"/>
          </button>
        </article>
        <p v-if="page === 'manage' && !items.length" class="empty">暂无{{ statusNames[status] }}的事项</p>
      </section>
    </div>

    <Teleport to="body">
      <dialog ref="dayMenu" class="todo-dialog day-menu" aria-labelledby="day-menu-title" @click.self="dayMenu?.close()">
        <div class="day-content">
          <div class="pref-row">
            <h2 id="day-menu-title">{{ selectedDay }} {{ weekday }}</h2>
            <button class="zh-icon-btn" aria-label="关闭日期菜单" @click="dayMenu?.close()"><ZhIcon name="close"/></button>
          </div>
          <button @click="dayMenu?.close(); store.openNewReviewModal({date})"><ZhIcon name="pen"/>写这天的复盘</button>
          <button @click="dayMenu?.close(); store.openLibrary('projects')"><ZhIcon name="folder"/>项目文件夹</button>
          <template v-if="reviews.length || notes.length">
            <h3>当日足迹</h3>
            <button v-for="r in reviews" :key="r.id" @click="dayMenu?.close(); store.openReviewDetail(r.id)">
              <ZhIcon name="history"/><span>{{ r.title }}</span>
            </button>
            <button v-for="n in notes" :key="n.id" @click="dayMenu?.close(); store.openKnowledge(n.id)">
              <ZhIcon :name="n.project ? 'folder' : 'file-text'"/><span>{{ n.title.trim() || n.body.trim().slice(0,60) || n.sourceUrl || '附件资料' }}</span>
            </button>
          </template>
        </div>
      </dialog>
      <div v-if="preferencesOpen" class="todo-shade" @click.self="preferencesOpen = false" @keydown.esc.stop="preferencesOpen = false">
        <section role="dialog" aria-modal="true" aria-label="日历偏好" class="todo-dialog">
          <div class="pref-row"><h2>日历偏好</h2><button aria-label="关闭" @click="preferencesOpen = false"><ZhIcon name="close"/></button></div>
          <div class="pref-row">每周起始日
            <div class="todo-segment" role="group" aria-label="每周起始日">
              <button :aria-pressed="prefs.weekStart === 1" @click="prefs.weekStart = 1">周一</button>
              <button :aria-pressed="prefs.weekStart === 0" @click="prefs.weekStart = 0">周日</button>
            </div>
          </div>
          <label class="pref-row">显示农历、节气与节日<input class="todo-toggle" type="checkbox" v-model="prefs.lunar"/></label>
        </section>
      </div>
      <TodoEditor v-if="editing !== undefined" :item="editing" :date="page === 'day' ? date : today"
        @close="editing = undefined" @saved="savedItem"/>
    </Teleport>
  </div>
</template>

<style>
.todo-view, .todo-shade {
  color: var(--zh-ink);
  accent-color: var(--zh-accent);
  font-variant-numeric: tabular-nums;
}
:where(.todo-view, .todo-shade) button:where(:not([class*="dp-"], [class*="ztp-"])) {
  border: 0;
  background: none;
  padding: 0;
  font-size: inherit;
}
.todo-shade {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
  z-index: var(--zh-z-modal);
  background: rgb(15 32 21 / 35%);
}
.todo-dialog {
  width: min(430px, 94vw);
  max-height: 90dvh;
  overflow: auto;
  overscroll-behavior: contain;
  background: var(--zh-panel);
  border-radius: var(--zh-radius-xl);
  padding: 22px;
  box-shadow: var(--zh-overlay-shadow);
}
.todo-dialog h2 { font-size: var(--zh-title-lg); }
.todo-segment {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 3px;
  padding: 4px;
  border-radius: 13px;
  background: var(--zh-field);
}
.todo-segment button { min-height: 36px; border-radius: 10px; font-size: 14px; color: var(--zh-muted); }
.todo-segment button[aria-pressed=true] {
  background: var(--zh-panel);
  color: var(--zh-accent-deep);
  font-weight: 650;
  box-shadow: 0 1px 4px rgb(15 32 21 / 12%);
}
@media (hover: hover) {
  .todo-segment button:hover { color: var(--zh-accent-deep); }
}
.todo-toggle {
  appearance: none;
  cursor: pointer;
  margin: 0;
  padding: 3px;
  width: 42px;
  height: 24px;
  border: none;
  border-radius: 999px;
  background: var(--zh-border);
}
.todo-toggle::before {
  content: '';
  display: block;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--zh-on-accent);
  box-shadow: 0 1px 3px rgb(15 32 21 / 18%);
}
.todo-toggle:checked { background: var(--zh-accent); }
.todo-toggle:checked::before { transform: translateX(18px); }
@media (prefers-reduced-motion: no-preference) {
  .todo-toggle { transition: background-color .16s; }
  .todo-toggle::before { transition: transform .16s; }
}
@media (max-width: 768px) {
  .zhiji-workspace.todo-workspace, .todo-workspace .workspace-inner { padding: 0 !important; }
  .zhiji-app-shell:has(.todo-workspace .todo-sub) .mobile-bottom-bar { display: none; }
  .zhiji-app-shell:has(.todo-workspace) .zh-toast {
    top: auto !important;
    bottom: calc(84px + env(safe-area-inset-bottom, 0px)) !important;
    max-width: calc(100vw - 136px);
    pointer-events: none;
  }
  .zhiji-app-shell:has(.todo-workspace .todo-sub) .zh-toast {
    bottom: calc(16px + env(safe-area-inset-bottom, 0px)) !important;
    max-width: calc(100vw - 32px);
  }
  .todo-shade { align-items: end; }
  .todo-dialog { width: 100%; border-radius: 24px 24px 0 0; padding: 16px 16px calc(20px + env(safe-area-inset-bottom, 0px)); }
}
</style>

<style scoped>
.todo-view {
  max-width: 1024px;
  margin: auto;
  padding-bottom: 54px;
  container-type: inline-size;
}
.todo-head {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  margin-bottom: 16px;
}
.todo-head h1 { font-size: var(--zh-title-lg); }
.todo-head button {
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  color: var(--zh-accent-deep);
  border-radius: var(--zh-radius-pill);
}
.todo-head > button, .todo-head > div.tools {
  background: var(--ios-glass-pill, var(--zh-panel));
  border: 1px solid var(--zh-border);
  box-shadow: var(--zh-shadow-pill);
}
.symbol { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.tools { justify-self: end; display: flex; border-radius: var(--zh-radius-pill); }
.tools button { height: 40px; }
.tools .desktop-timer, .desktop-label, .agenda-head { display:none; }
.agenda-head .day-title { display:grid;gap:3px;min-height:44px;text-align:left;align-content:center;color:var(--zh-ink) }
.date-line { display:flex;align-items:center;gap:5px;font-size:18px;font-weight:650;line-height:1.4 }
.date-line svg { color:var(--zh-muted) }
.day-menu { color:var(--zh-ink);border:0;padding:0;margin:auto;max-width:none; }
.day-menu::backdrop { background:rgb(15 32 21 / 32%) }
.day-content { padding:16px 20px }
.day-content h3 { color:var(--zh-muted);font-size:13px;font-weight:500;border-top:1px solid var(--zh-divider);padding:16px 0 4px;margin-top:6px }
.day-content > button { display:flex;align-items:center;gap:12px;min-height:48px;border:0;background:none;color:inherit;font-size:15px;text-align:left;padding:8px 4px;width:100%;border-radius:12px }
.day-content > button svg { flex:none;color:var(--zh-accent-deep) }
.day-content > button span { overflow:hidden;white-space:nowrap;text-overflow:ellipsis }
.day-content > button:hover { background:var(--zh-accent-soft) }
@media(max-width:768px) {
  .entries .agenda-head { display:flex; align-items:center; justify-content:space-between; }
  .date-line { font-size:17px }
  .day-menu { width:100%;margin:auto 0 0;border-radius:24px 24px 0 0 }
  .day-content { padding-bottom:calc(20px + env(safe-area-inset-bottom,0px)) }
  .agenda-head small { color:var(--zh-muted); font-size:13px; }
  .agenda-head .add-plan { display:flex; align-items:center; justify-content:center; gap:4px; min-height:44px; padding:0 14px; border-radius:999px; color:var(--zh-on-accent); font-size:14px; background:var(--zh-accent); }
  .agenda-head .progress { display:none; }
}
@media (min-width:769px) {
  .todo-view:not(.todo-sub) { max-width:1240px; }
  .todo-view:not(.todo-sub) .todo-head { display:flex; gap:12px; margin-bottom:22px; }
  .todo-view:not(.todo-sub) h1 { order:-1; font-size:24px; }
  .todo-head > div.tools { margin-left:auto; background:none; border:none; box-shadow:none; gap:8px; }
  .desktop-label { display:inline; }
  .todo-head .tools button {
    display:flex; align-items:center; gap:7px; width:auto; padding:0 15px;
    border-radius:12px; font-size:14px; font-weight:550; border:1px solid var(--zh-border);
    background:var(--zh-panel); color:var(--zh-ink-secondary);
  }
  .todo-head .tools .desktop-timer {
    color:var(--zh-accent-deep); background:var(--zh-accent-soft); border-color:var(--zh-accent-ring);
  }
  .todo-head .tools button:hover { border-color:var(--zh-accent); color:var(--zh-accent-deep); }
}
.todo-head nav { display: flex; gap: clamp(16px, 6vw, 44px); }
.todo-head nav button { position: relative; width: auto; font-size: 17px; font-weight: 600; color: var(--zh-muted); }
.todo-head nav button[aria-pressed=true] { color: var(--zh-accent-deep); }
nav button[aria-pressed=true]::after {
  content: '';
  position: absolute;
  bottom: 0;
  width: 75%;
  background: var(--zh-accent);
  border-radius: 4px;
  height: 3px;
}
.entries { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); }
.stats-switch { max-width: 360px; margin: 0 auto 16px; }
.time-btn { display:grid; place-items:center; flex:none; width:38px; height:38px; border-radius:50%; color:var(--zh-accent-deep); background:var(--zh-accent-soft); }
.time-btn.live, .time-btn:hover { color:var(--zh-on-accent); background:var(--zh-accent); }
.calendar + .entries { margin-top: 16px; }
@container (min-width: 720px) {
  .todo-sub .entries:has(.entry:nth-child(2)) { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
}
.entry { display: flex; align-items: center; padding: 0 18px; }
.details {
  display: flex;
  align-items: center;
  flex: 1;
  gap: 14px;
  min-width: 0;
  text-align: left;
  min-height: 78px;
  padding: 12px 0;
}
.badge {
  display: grid;
  place-items: center;
  border-radius: 50%;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  font-size: 22px;
  background: color-mix(in srgb, var(--tint) 13%, transparent);
}
.todo-sub .badge { background: color-mix(in srgb, var(--tint) 32%, var(--zh-panel)); }
.copy { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.count { text-align: right; }
.entry b { display: block; font-size: var(--zh-title-md); font-weight: 650; line-height: 1.4; }
.entry small { display: block; font-size: 13px; margin-top: 3px; color: var(--zh-muted); }
.check {
  margin-left: 8px;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  color: var(--zh-subtle);
  border-radius: 50%;
  position: relative;
}
.check::before {
  content: '';
  position: absolute;
  inset: 4px;
  border-radius: inherit;
  border: 2px solid var(--zh-border-strong);
}
.check :deep(svg) { position: relative; stroke-width: 2.8; }
.check[aria-pressed=true] { color: var(--zh-on-accent); }
.check[aria-pressed=true]::before { border-color: var(--zh-accent); background: var(--zh-accent); }
.check:active { transform: scale(.92); }
@media (min-width:769px) {
  .agenda-head { display:grid; grid-template-columns:1fr auto; gap:12px; align-items:center; padding:18px 20px 10px; }
  .agenda-head small { color:var(--zh-muted); font-size:13px; }
  .agenda-head .add-plan {
    display:flex; align-items:center; gap:4px; background:var(--zh-accent); color:var(--zh-on-accent);
    padding:9px 14px; border-radius:11px; font-size:14px; font-weight:600;
  }
  .agenda-head .add-plan:hover { background:var(--zh-accent-hover); }
  .progress { grid-column:1/-1; background:var(--zh-field); height:5px; border-radius:5px; }
  .progress i { display:block; background:var(--zh-accent); height:100%; border-radius:inherit; }
  .calendar + .entries {
    background:var(--zh-panel); border:1px solid var(--zh-border); border-radius:var(--zh-radius-lg);
    gap:0; align-content:start; padding-bottom:8px; box-shadow:var(--zh-shadow-sm);
  }
  .calendar + .entries .entry {
    border:0; box-shadow:none; border-radius:12px; background:transparent; margin:0 8px; padding:0 12px;
  }
  .calendar + .entries .entry + .entry { border-top:1px solid var(--zh-divider); }
  .calendar + .entries .entry:hover { background:var(--zh-field); }
  .calendar + .entries .details { gap:12px; min-height:80px; }
  .calendar + .entries .entry b { font-size:15px; }
  .calendar + .entries .check { flex:none; }
  @container (min-width: 786px) {
    .todo-scroll:has(.calendar) { display:grid; grid-template-columns:minmax(0,1.32fr) minmax(340px,1fr); align-items:start; gap:20px; }
    .calendar + .entries { margin:0; }
  }
}
.empty { color: var(--zh-muted); padding: 36px 0; text-align: center; }
.pref-row { display: flex; align-items: center; justify-content: space-between; min-height: 50px; font-size: 15px; }
.pref-row .todo-segment { width: 142px; }
@media (hover: hover) {
  .todo-head button:hover { background: var(--zh-accent-soft); }
  .details:hover b, .check[aria-pressed=false]:hover { color: var(--zh-accent-deep); }
  .check:hover::before { border-color: var(--zh-accent); }
}
@media (max-width: 768px) {
  .todo-view {
    display: flex;
    flex-direction: column;
    height: 100dvh;
    padding-bottom: calc(78px + env(safe-area-inset-bottom, 0px));
  }
  .todo-sub { padding-bottom: env(safe-area-inset-bottom, 0px); }
  .todo-head {
    background: var(--ios-glass-surface);
    border-bottom: 1px solid var(--zh-border);
    padding: calc(9px + env(safe-area-inset-top, 0px)) 16px 9px;
    margin: 0;
  }
  .todo-head h1 { font-size: 17px; }
  .todo-head button { color: var(--zh-accent); }
  .todo-head nav button { font-size: clamp(14px, 4vw, 17px); }
  .todo-head nav { gap: clamp(12px, 4.5vw, 24px); }
  .todo-scroll {
    overflow-y: auto;
    padding: 12px 16px 6px;
    overscroll-behavior: contain;
    scrollbar-width: none;
  }
  :global(body:has(.plan-mini) .todo-view:not(.todo-sub)) { padding-bottom:calc(140px + env(safe-area-inset-bottom, 0px)); }
  .calendar + .entries { margin-top: 12px; }
  .entries { gap: 8px; }
  .entry { padding: 0 12px 0 14px; border-radius: var(--m-r-16); box-shadow: var(--zh-shadow-sm); }
  .details { min-height: 62px; gap: 12px; padding: 8px 0; }
  .todo-sub .details { min-height: 74px; }
  .badge { width: 40px; height: 40px; font-size: 21px; }
  .count { padding-right: 4px; }
  .entry small { font-size: 12px; margin-top: 2px; }
}
</style>
