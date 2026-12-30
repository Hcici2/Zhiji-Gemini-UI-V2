<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import DailyReview from '../components/DailyReview.vue'
import TodayRecent from '../components/TodayRecent.vue'
import QuickCapture from '../components/QuickCapture.vue'
import TimerActions from '../components/TimerActions.vue'
import ZhIcon from '../components/ZhIcon.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { readStorageJson, writeStorageJson, safeClone } from '../services/storageService'
import { getWeekStartStr, parseLocalDate, shiftDateStr } from '../utils/date'
import { getLunarDayInfo } from '../utils/lunarCalendar'
import { clock } from '../utils/planTime'
import { planPreview, recentNotes } from '../utils/today'

const store = useZhijiStore()
const expandedPlans = ref(false)
const reviewDraft = ref('')
const captureText = ref('')
const captureFiles = ref<string[]>([])
watch(store.currentWorkspace, () => {
  reviewDraft.value = ''
  captureText.value = ''
  captureFiles.value = []
})
const { todayStr: today, activeTimer: timer, isTimerActive: active } = store
const date = computed(() => parseLocalDate(today.value))
const lunar = computed(() => getLunarDayInfo(today.value))
const week = computed(() => Array.from({length:7}, (_,i) => {
  const day = shiftDateStr(getWeekStartStr(today.value),i)
  return { day, label:'一二三四五六日'[i], count:store.getTodoHabitsForDate(day).length }
}))
const plans = computed(() => store.getTodoHabitsForDate(today.value).slice().sort((a,b) =>
  (a.reminderTime || '99').localeCompare(b.reminderTime || '99')))
const completed = computed(() => plans.value.filter(t => t.completedDates[today.value]).length)
watch([today,store.currentWorkspace], () => { expandedPlans.value = false })
const preview = computed(() => planPreview(plans.value,today.value,expandedPlans.value))
const time = computed(() => timer.value.mode === 'stopwatch' ? clock(store.timerElapsedSeconds.value)
  : store.timerOvertimeSeconds.value ? '+' + clock(store.timerOvertimeSeconds.value) : clock(store.timerRemainingSeconds.value))
const recent = computed(() => recentNotes(store.knowledgeNotes.value,store.lastReadNote.value))
const recentSteps = computed(() => {
  const tasks = new Map(store.todoHabits.value.map(t => [t.id,t]))
  const onScreen = new Set(layout.value.hidden.includes('plans') ? [] : preview.value.map(t => t.id))
  return store.focusSessions.value.filter(log => !log.conflictPending && log.nextStep?.trim() && !onScreen.has(log.followUpId ?? ''))
    .map(log => ({ log, task:tasks.get(log.followUpId ?? '') }))
    .filter(({task}) => !task || (!task.completedDates[today.value] && store.getTodoHabitStatus(task) !== 'ended'))
    .sort((a,b) => b.log.endedAt - a.log.endedAt).slice(0,3)
})
const labels = { plans:'今日计划', capture:'随时速记', recent:'继续上次', review:'今日复盘' }
type Block = keyof typeof labels
type Layout = { order: Block[]; hidden: Block[]; side: Block[]; week:boolean }
const mobileQuery = window.matchMedia('(max-width:768px)')
const mobile = ref(mobileQuery.matches)
const resize = () => { mobile.value = mobileQuery.matches }
onMounted(() => mobileQuery.addEventListener('change',resize))
onBeforeUnmount(() => mobileQuery.removeEventListener('change',resize))
const key = computed(() => 'zhiji-today-v1-' + (mobile.value ? 'mobile' : 'desktop'))
function defaults(): Layout {
  return { order: mobile.value ? ['capture','plans','recent','review'] : ['plans','capture','review','recent'],
    hidden:[], side:mobile.value ? [] : ['recent'], week:true }
}
function read(): Layout {
  const saved = readStorageJson<Layout>(key.value).data
  if (!saved || !Array.isArray(saved.order) || !Array.isArray(saved.hidden) || !Array.isArray(saved.side)
    || saved.order.length !== 4 || !Object.keys(labels).every(k => saved.order.includes(k as Block))) return defaults()
  const hidden = saved.order.filter(b => saved.hidden.includes(b))
  if (hidden.length === saved.order.length) return defaults()
  return { order:saved.order, hidden, side:mobile.value ? [] : saved.side, week:saved.week !== false }
}
const layout = ref(read())
const draft = ref(defaults())
const dialog = ref<HTMLDialogElement>()
watch(key, () => { dialog.value?.close(); layout.value = read() })
function edit() {
  draft.value = safeClone(layout.value)
  dialog.value?.showModal()
}
function save() {
  if (!writeStorageJson(key.value,draft.value).ok) { store.showToast('首页偏好保存失败，请检查存储空间','error'); return }
  layout.value = safeClone(draft.value)
  dialog.value?.close()
}
function move(i:number, delta:number) {
  const order = draft.value.order
  const [block] = order.splice(i,1)
  order.splice(i + delta,0,block)
}
function toggle(items: Block[], block:Block) {
  const i = items.indexOf(block)
  if (i === -1) items.push(block)
  else items.splice(i,1)
}
const canResume = computed(() => !!(recent.value.length || recentSteps.value.length))
const columns = computed(() => {
  const visible = layout.value.order.filter(b => !layout.value.hidden.includes(b) && (b !== 'recent' || canResume.value))
  const main = visible.filter(b => !layout.value.side.includes(b))
  const side = visible.filter(b => layout.value.side.includes(b))
  // 默认桌面布局没有计划时，把三个轻操作排在速记框下方。自定义排序与分栏保持不变。
  if (!mobile.value && !plans.value.length && !layout.value.hidden.length &&
    layout.value.order.join() === defaults().order.join() && layout.value.side.join() === 'recent') {
    main.splice(0,2,'capture','plans')
  }
  // 有效内容为空时，仍给计时和周日期保留一栏。
  return main.length && side.length ? [main,side] : [main.length ? main : side]
})
</script>

<template>
  <div class="today-page" :class="{ focused:columns.length === 1 }">
    <header class="date-line">
      <h1>今天</h1>
      <div class="date">
        <span>{{ date.getMonth()+1 }}月{{ date.getDate() }}日 · 周{{ '日一二三四五六'[date.getDay()] }}</span>
        <span class="lunar">{{ lunar.festival || lunar.solarTerm || lunar.lunarMonthText + lunar.lunarDayText }}</span>
      </div>
      <div class="phone-tools">
        <button aria-label="搜索" @click="store.commandSearchOpen.value = true"><ZhIcon name="search" :size="20"/></button>
        <button aria-label="调整首页" @click="edit"><ZhIcon name="sliders" :size="19"/></button>
        <button aria-label="快速记录" @click="store.quickSheetOpen.value = true"><ZhIcon name="plus" :size="22"/></button>
      </div>
      <button class="zh-btn-soft arrange" @click="edit"><ZhIcon name="sliders" :size="15"/>调整首页</button>
    </header>

    <div class="columns">
      <div v-for="(column,i) in columns" :key="i" class="column">
        <section v-if="!i && active" class="zh-card live" aria-label="当前计时">
          <button class="live-name" @click="store.openTimer()">
            <span>{{ timer.activeTaskText }}</span>
            <small>{{ timer.mode === 'countdown' ? '倒计时' : '正计时' }} · {{ timer.running ? '进行中' : '已暂停' }}</small>
          </button>
          <strong class="tnum">{{ time }}</strong>
          <TimerActions/>
        </section>
        <div v-else-if="!i && layout.week" class="week zh-card">
          <button v-for="d in week" :key="d.day" :class="{ current:d.day === today }"
            :aria-label="d.day + '，' + d.count + ' 项计划'" :aria-current="d.day === today ? 'date' : undefined"
            @click="store.openPlanDay(d.day)">
            <span>{{ d.label }}</span><b>{{ Number(d.day.slice(-2)) }}</b><i :class="{ scheduled:d.count }"/>
          </button>
        </div>
        <button v-if="!column.length && !active" class="link fallback" @click="store.openLibrary()"><ZhIcon name="book" :size="17"/>打开知识库</button>
        <template v-for="block in column" :key="block">
          <div v-if="block === 'plans' && !plans.length" class="empty-actions">
            <button class="link" aria-label="添加今日计划" @click="store.openTodoEditor()"><ZhIcon name="plus" :size="17"/>添加计划</button>
            <button v-if="!active" class="link" @click="store.openTimer()"><ZhIcon name="timer" :size="16"/>自由计时</button>
          </div>
          <section v-else-if="block === 'plans'" class="zh-card agenda">
            <div class="bar">
              <h2><button class="open-day" aria-label="查看完整日历" @click="store.openPlanDay()">今日计划<ZhIcon name="chevron-right" :size="16"/></button></h2>
              <span class="stats tnum">{{ completed === plans.length ? '全部完成' : completed + ' / ' + plans.length }}</span>
              <button v-if="!active" class="zh-icon-btn free" aria-label="自由计时" title="自由计时" @click="store.openTimer()"><ZhIcon name="timer" :size="18"/></button>
              <button class="zh-icon-btn plus" aria-label="添加今日计划" @click="store.openTodoEditor()"><ZhIcon name="plus" :size="20"/></button>
            </div>
            <div class="meter"><i :style="{width:completed / plans.length * 100 + '%'}"/></div>
            <article class="task" v-for="task in preview" :key="task.id" :class="{done:task.completedDates[today]}">
              <button class="check" :aria-label="'完成 ' + task.title" :aria-pressed="!!task.completedDates[today]"
                @click="store.toggleTodoHabitCheckIn(task.id,today)">
                <span><ZhIcon v-if="task.completedDates[today]" name="check" :size="15"/></span>
              </button>
              <button class="task-title" @click="store.openPlanDay(today,task.id)">
                <small class="tnum">{{ task.reminderTime || '全天' }}</small>
                <span>{{ task.title }}</span>
              </button>
              <button v-if="!task.endedManually && (!task.completedDates[today] || timer.todoId === task.id)" class="time-action"
                :aria-label="'计时 ' + task.title" @click="store.openTimer(task)">
                <ZhIcon :name="timer.todoId === task.id ? 'timer' : 'play'" :size="17"/>
              </button>
            </article>
            <button v-if="plans.length > 4" class="link expand" :aria-expanded="expandedPlans" @click="expandedPlans=!expandedPlans">
              {{ expandedPlans ? '收起' : completed === plans.length ? '查看已完成的 ' + plans.length + ' 项' : '查看全部 ' + plans.length + ' 项' }}
              <ZhIcon name="chevron-down" :size="15"/>
            </button>
          </section>
          <section v-else-if="block === 'capture'" class="zh-card quick" aria-label="随时速记">
            <QuickCapture compact v-model:text="captureText" v-model:selected="captureFiles"/>
          </section>
          <DailyReview v-else-if="block === 'review'" v-model:draft="reviewDraft"/>
          <TodayRecent v-else :notes="recent" :steps="recentSteps"/>
        </template>
      </div>
    </div>
    <dialog ref="dialog" class="zh-card layout-dialog" aria-label="调整首页">
      <header class="bar"><h2>调整首页</h2><button class="zh-icon-btn" aria-label="取消" @click="dialog?.close()"><ZhIcon name="close"/></button></header>
      <label class="bar option">一周日期<input type="checkbox" class="todo-toggle" v-model="draft.week"/></label>
      <div class="option" v-for="(block,i) in draft.order" :key="block">
        <button class="zh-icon-btn" :aria-label="'显示' + labels[block]" :aria-pressed="!draft.hidden.includes(block)"
          :disabled="draft.hidden.length === 3 && !draft.hidden.includes(block)" @click="toggle(draft.hidden,block)">
          <ZhIcon :name="draft.hidden.includes(block) ? 'plus' : 'check'"/>
        </button>
        <span :class="{ faded:draft.hidden.includes(block) }">{{ labels[block] }}</span>
        <button class="link" v-if="!mobile" @click="toggle(draft.side,block)">{{ draft.side.includes(block) ? '移到主栏' : '移到右栏' }}</button>
        <button class="zh-icon-btn up" :disabled="!i" :aria-label="'上移' + labels[block]" @click="move(i,-1)"><ZhIcon name="chevron-left"/></button>
        <button class="zh-icon-btn down" :disabled="i===3" :aria-label="'下移' + labels[block]" @click="move(i,1)"><ZhIcon name="chevron-right"/></button>
      </div>
      <footer class="bar"><button class="link" @click="draft = defaults()">恢复默认</button>
        <button class="zh-btn-primary" @click="save">完成</button></footer>
    </dialog>
  </div>
</template>

<style scoped>
.today-page { --pad:var(--zh-content-pad); min-width:0; max-width:1120px; margin:0 auto; color:var(--zh-ink); }
.today-page.focused { max-width:740px; }
.columns { display:grid; grid-template-columns:minmax(0,1.22fr) minmax(0,1fr); gap:22px; }
.focused .columns { grid-template-columns:minmax(0,1fr); }
.column { display:flex; flex-wrap:wrap; align-content:flex-start; align-items:center; min-width:0; gap:16px 22px; }
.column > * { flex:1 0 100%; min-width:0; }
.column > .empty-actions,.column > .review-link { flex:0 1 auto; }
.column > .empty-actions + .review-link { margin-left:auto; }
.bar,.date-line,.date,.live,.option,.task,.task-title,.link,.empty-actions,.open-day { display:flex; align-items:center; gap:10px; }
.bar { justify-content:space-between; }
.date-line { margin:2px 0 20px; gap:16px; }
.date-line h1 { font-size:32px; line-height:1.3; }
.date { color:var(--zh-ink-secondary); font-size:15px; }
.lunar { color:var(--zh-accent-deep); background:var(--zh-accent-soft); font-size:13px; border-radius:99px; padding:4px 10px; }
.arrange { margin-left:auto; }
.phone-tools { display:none; }
.agenda,.live { padding:var(--pad); }
.agenda { padding-block:12px 10px; }
h2 { font-size:18px; line-height:1.5; }
button:is(.link,.open-day,.task-title,.check,.time-action,.live-name),.phone-tools button,.week button { padding:0; border:0; color:inherit; background:none; text-align:left; }
button.link { color:var(--zh-accent-deep); gap:5px; font-size:14px; font-weight:550; min-height:40px; }
.open-day { gap:4px; font:inherit; min-height:38px; }
.open-day svg { color:var(--zh-muted); }
.empty-actions { gap:22px; }
.expand { width:100%; justify-content:center; border-top:1px solid var(--zh-divider) !important; }
.expand[aria-expanded=true] svg { transform:rotate(180deg); }
.week { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); padding:12px 8px 8px; }
.week button { display:grid; place-items:center; gap:4px; min-width:0; border-radius:14px; }
.week b { display:grid; place-items:center; font-size:16px; font-weight:550; width:34px; height:34px; border-radius:50%; }
.week span,small,.stats,.faded { color:var(--zh-muted); font-size:14px; font-weight:400; }
.week .current b { background:var(--zh-accent); color:var(--zh-on-accent); box-shadow:var(--zh-accent-glow); }
.week .current span { color:var(--zh-accent-deep); font-weight:600; }
.week i { width:5px; height:5px; border-radius:50%; }
.week i.scheduled { background:var(--zh-accent); }
.stats { margin-left:auto; }
.plus,.free { color:var(--zh-accent-deep); border:0; border-radius:50%; box-shadow:none; }
.plus { background:var(--zh-accent-soft); }
.meter { margin:10px 0 4px; height:4px; background:var(--zh-field); border-radius:8px; }
.meter i { display:block; background:var(--zh-accent); height:100%; border-radius:8px; }
.task { min-height:56px; gap:6px; }
.task+.task { border-top:1px solid var(--zh-divider); }
.task-title { min-height:52px; flex:1; font-size:15px; font-weight:550; min-width:0; line-height:1.55; overflow-wrap:anywhere; }
.task-title small { width:48px; flex:none; }
.done .task-title span { color:var(--zh-muted); text-decoration:line-through; }
.check,.time-action { width:44px; height:44px; display:grid; place-items:center; flex:none; }
.check { margin-left:-10px; }
.check span { width:21px; height:21px; display:grid; place-items:center; border:1.5px solid var(--zh-muted); border-radius:50%; }
.done .check span { background:var(--zh-accent); border-color:var(--zh-accent); color:var(--zh-on-accent); }
.task button.time-action { color:var(--zh-accent-deep); margin-right:-6px; }
.time-action svg { box-sizing:content-box; padding:7px; border-radius:50%; background:var(--zh-accent-soft); }
.quick { padding:8px 12px 8px 18px; background:linear-gradient(115deg,var(--zh-accent-soft),var(--zh-panel)); }
.quick :deep(textarea.zh-input) { background:transparent !important; border:0 !important; box-shadow:none !important; }
.quick:focus-within { border-color:var(--zh-accent); box-shadow:var(--zh-accent-glow); }
.live { background:linear-gradient(125deg,var(--zh-accent-soft),var(--zh-panel)),var(--zh-panel); flex-wrap:wrap; position:sticky; top:calc(var(--zh-topbar-height) + 10px); z-index:3; }
.live-name { display:grid; gap:6px; flex:1; min-width:100px; font-size:16px; font-weight:600; overflow-wrap:anywhere; }
.live-name span { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow:hidden; }
.live strong { font-size:24px; font-variant-numeric:tabular-nums; color:var(--zh-accent-deep); }
.layout-dialog { margin:auto; padding:18px; width:min(418px,94vw); color:var(--zh-ink); max-height:90dvh; }
.layout-dialog::backdrop { background:rgba(15,33,20,.32); }
.layout-dialog footer { margin-top:16px; }
.option { border-bottom:1px solid var(--zh-divider); padding-block:10px; font-size:15px; }
.option span { flex:1; }
.option .up svg,.option .down svg { transform:rotate(90deg); }
.option [aria-pressed=true] { color:var(--zh-accent-deep); background:var(--zh-accent-soft); }
@media(hover:hover) {
 .week button:hover,.task:hover { background:var(--zh-accent-soft); }
 button.link:hover,.open-day:hover { color:var(--zh-accent); }
}
@media(max-width:980px) {
 .columns { grid-template-columns:minmax(0,1fr); gap:16px; }
}
@media(max-width:768px) {
 .date-line { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:4px 8px; margin:env(safe-area-inset-top,0px) 0 12px; }
 .phone-tools { grid-column:2; grid-row:1/3; display:flex; align-items:center; color:var(--zh-accent-deep); background:var(--ios-glass-pill); border-radius:99px; border:1px solid var(--zh-border); box-shadow:var(--zh-shadow-sm); }
 .phone-tools button { display:grid; place-items:center; width:44px; height:44px; }
 .date-line h1 { font-size:28px; }
 .date { gap:8px; font-size:14px; flex-wrap:wrap; }
 .lunar { font-size:12px; padding:3px 8px; }
 .arrange { display:none; }
 .live { top:env(safe-area-inset-top,0px); }
 .column,.columns { gap:12px 16px; }
 .quick { padding:4px 8px 4px 14px; }
 .week { padding:9px 4px 7px; }
 .week button { gap:2px; }
 .week b { width:32px; height:32px; }
 .week span { font-size:13px; }
 .agenda { padding-block:8px; }
 .agenda .bar { gap:6px; }
 .meter { margin-block:6px 2px; }
 .task { gap:3px; min-height:52px; }
 .task-title { gap:6px; }
 .task-title small { font-size:13px; width:41px; }
 .live :deep(.timer-actions) { width:100%; }
 .live :deep(.timer-actions button),button.link,.open-day { min-height:44px; }
 .empty-actions { gap:16px; }
}
@media(max-width:365px) {
 .date { grid-column:1/-1; }
 .phone-tools { grid-row:1; }
 .agenda .bar { gap:3px; }
 .agenda h2 { font-size:16px; }
 .stats { font-size:13px; }
}
</style>
