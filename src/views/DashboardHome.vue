<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import DailyReview from '../components/DailyReview.vue'
import ReadingCover from '../components/ReadingCover.vue'
import QuickCapture from '../components/QuickCapture.vue'
import TimerActions from '../components/TimerActions.vue'
import ZhIcon from '../components/ZhIcon.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { readStorageJson, writeStorageJson, safeClone } from '../services/storageService'
import { getWeekStartStr, parseLocalDate, shiftDateStr } from '../utils/date'
import { getLunarDayInfo } from '../utils/lunarCalendar'
import { clock, duration } from '../utils/planTime'
import { projectCounts } from '../utils/project'
import type { KnowledgeNote } from '../types'

const store = useZhijiStore()
const captureText = ref('')
const captureFiles = ref<string[]>([])
watch(store.currentWorkspace, () => {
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
const time = computed(() => timer.value.mode === 'stopwatch' ? clock(store.timerElapsedSeconds.value)
  : store.timerOvertimeSeconds.value ? '+' + clock(store.timerOvertimeSeconds.value) : clock(store.timerRemainingSeconds.value))
// 旧库里可能有只有占位摘要的草稿。保留原记录，首页只推荐有内容的资料。
function excerpt(note: KnowledgeNote) {
  return note.excerpt?.trim() === '暂无正文摘要' ? '' : note.excerpt?.trim()
}
function readingTitle(note: KnowledgeNote) {
  return note.title?.trim() || excerpt(note) || note.body?.trim().split('\n',1)[0] ||
    (note.attachmentIds.length && store.attachments.value.find(a => note.attachmentIds.includes(a.id))?.fileName) ||
    note.sourceUrl?.trim() || (note.project ? '未命名项目' : '')
}
function readingSummary(note: KnowledgeNote) {
  const text = excerpt(note)
  if (text && text !== readingTitle(note)) return text
  return note.attachmentIds.length ? note.attachmentIds.length + ' 个附件' : note.archiveDate
}
const recent = computed(() => {
  const list = store.knowledgeNotes.value.filter(readingTitle).sort((a,b) => {
    if (a.progressAt || b.progressAt) return (b.progressAt ?? 0) - (a.progressAt ?? 0) || Number(!!b.project) - Number(!!a.project)
    return b.updatedAt.localeCompare(a.updatedAt)
  })
  const last = store.lastReadNote.value
  if (last && !list[0]?.progressAt && list.includes(last)) return [last, ...list.filter(n => n.id !== last.id)].slice(0,3)
  return list.slice(0,3)
})
function cover(note:KnowledgeNote) {
  return store.attachments.value.find(a => note.attachmentIds.includes(a.id) && a.fileType === 'image'
    && a.previewDataUrl?.startsWith('data:image/'))?.previewDataUrl
}
const recentSteps = computed(() => {
  const tasks = new Map(store.todoHabits.value.map(t => [t.id,t]))
  return store.focusSessions.value.filter(log => !log.conflictPending && log.nextStep)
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
  return saved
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
const columns = computed(() => {
  const visible = layout.value.order.filter(b => !layout.value.hidden.includes(b))
  return [visible.filter(b => !layout.value.side.includes(b)),visible.filter(b => layout.value.side.includes(b))].filter(c => c.length)
})
</script>

<template>
  <div class="today-page">
    <div class="phone-top">
      <span><ZhIcon name="leaf" :size="22"/>知己</span>
      <div class="phone-tools">
        <button aria-label="搜索" @click="store.commandSearchOpen.value = true"><ZhIcon name="search" :size="20"/></button>
        <button aria-label="调整首页" @click="edit"><ZhIcon name="sliders" :size="19"/></button>
        <button aria-label="快速记录" @click="store.quickSheetOpen.value = true"><ZhIcon name="plus" :size="22"/></button>
      </div>
    </div>
    <header class="date-line">
      <h1>今天</h1>
      <span>{{ date.getMonth()+1 }}月{{ date.getDate() }}日 · 周{{ '日一二三四五六'[date.getDay()] }}</span>
      <span class="lunar">{{ lunar.festival || lunar.solarTerm || lunar.lunarMonthText + lunar.lunarDayText }}</span>
      <button class="zh-btn-soft arrange" @click="edit"><ZhIcon name="sliders" :size="15"/>调整首页</button>
    </header>

    <div class="columns" :class="{ single:columns.length === 1 }">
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
        <template v-for="block in column" :key="block">
          <section v-if="block === 'plans'" class="zh-card agenda">
            <div class="bar">
              <h2>今日计划</h2>
              <span v-if="plans.length" class="stats tnum">{{ completed }} / {{ plans.length }}</span>
              <button class="zh-icon-btn plus" aria-label="添加今日计划" @click="store.openTodoEditor()"><ZhIcon name="plus" :size="20"/></button>
            </div>
            <div class="meter" v-if="plans.length"><i :style="{width:completed / plans.length * 100 + '%'}"/></div>
            <article class="task" v-for="task in plans" :key="task.id" :class="{done:task.completedDates[today]}">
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
            <button v-if="!plans.length" class="empty-link" @click="store.openTodoEditor()">今天还没有安排，添加一件事</button>
            <div class="bar bottom">
              <button class="link" @click="store.openPlanDay()"><ZhIcon name="calendar" :size="16"/>查看完整日历</button>
              <button class="link" v-if="!active" @click="store.openTimer()"><ZhIcon name="timer" :size="16"/>自由计时</button>
            </div>
          </section>
          <section v-else-if="block === 'capture'" class="zh-card quick" aria-label="随时速记">
            <QuickCapture compact v-model:text="captureText" v-model:selected="captureFiles"/>
          </section>
          <DailyReview v-else-if="block === 'review'"/>
          <section v-else class="zh-card recent">
            <div class="bar">
              <h2>继续上次</h2>
              <button class="link" @click="store.openLibrary()"><ZhIcon name="book" :size="16"/>知识库</button>
            </div>
            <div v-for="{log,task} in recentSteps" :key="log.id" class="follow">
              <small>{{ log.taskText }} · {{ duration(log.effectiveSeconds) }}</small>
              <p v-if="log.outcome">{{ log.outcome }}</p>
              <strong>下一步 · {{ log.nextStep }}</strong>
              <div v-if="!task" class="step-actions">
                <button class="zh-btn-soft" @click="store.scheduleFollowUp(log.id,false)">加入今天</button>
                <button class="zh-btn-soft" @click="store.scheduleFollowUp(log.id,true)">安排明天</button>
              </div>
              <button v-else class="link" @click="store.openPlanDay(task.startDate,task.id)">{{ task.startDate }} · 查看待办</button>
            </div>
            <button v-for="(note,index) in recent" :key="note.id" class="reading" :class="{lead:!index && !recentSteps.length}"
              @click="store.openKnowledge(note.id)">
              <img v-if="cover(note)" :src="cover(note)" alt=""/>
              <ReadingCover v-else-if="!index && !recentSteps.length" class="landscape"/>
              <span v-else class="cover"><ZhIcon :name="note.project ? 'folder' : note.sourceUrl ? 'link' : 'book'" :size="23"/></span>
              <span class="copy">
                <strong>{{ readingTitle(note) }}</strong>
                <small v-if="note.project">{{ note.project.next ? '下一步 · ' + note.project.next.text : projectCounts(note.project.noteIds.length, note.project.todoIds.length) || '项目文件夹' }}</small>
                <small v-else>{{ note.category }} · {{ readingSummary(note) }}</small>
                <span v-if="!index" class="read">{{ note.project ? '继续项目' : '继续阅读' }} <ZhIcon name="arrow-right" :size="15"/></span>
              </span>
              <ZhIcon v-if="index" name="chevron-right" :size="16"/>
            </button>
            <button v-if="!recent.length && !recentSteps.length" class="empty-link" @click="store.openLibrary()">去知识库添加资料</button>
            <div class="bar bottom">
              <button class="link" @click="store.openLibrary('inbox')"><ZhIcon name="inbox" :size="16"/>收集箱 · {{ store.inboxNotesCount.value }}</button>
              <button class="link" @click="store.openLibrary('projects')"><ZhIcon name="folder" :size="16"/>项目文件夹</button>
            </div>
          </section>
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
.today-page { --pad:var(--zh-content-pad); min-width:0; color:var(--zh-ink); }
.columns { display:grid; grid-template-columns:minmax(0,1.2fr) minmax(0,1fr); gap:24px; }
.columns.single { grid-template-columns:minmax(0,1fr); }
.column { display:flex; flex-direction:column; min-width:0; gap:18px; }
.bar,.date-line,.live,.option,.task,.task-title,.link,.reading,.step-actions { display:flex; align-items:center; gap:10px; }
.bar { justify-content:space-between; }
.date-line { margin:2px 0 20px; gap:14px; }
.date-line h1 { font-size:32px; line-height:1.3; }
.date-line span { color:var(--zh-ink-secondary); font-size:15px; }
.date-line .lunar { color:var(--zh-accent-deep); background:var(--zh-accent-soft); font-size:13px; border-radius:99px; padding:5px 11px; }
.arrange { margin-left:auto; }
.phone-top { display:none; }
.agenda,.recent,.live { padding:var(--pad); }
.agenda,.recent { padding-block:calc(var(--pad) - 6px) 10px; }
h2 { font-size:18px; line-height:1.5; }
.today-page button:not(.zh-btn-primary,.zh-btn-soft,.zh-icon-btn) { padding:0; border:0; color:inherit; background:none; text-align:left; }
.today-page button.link { color:var(--zh-accent-deep); gap:6px; font-size:14px; font-weight:550; min-height:38px; }
.week { display:grid; grid-template-columns:repeat(7,1fr); padding:12px 8px 8px; }
.week button { display:grid; place-items:center; gap:4px; min-width:0; border-radius:14px; }
.week b { display:grid; place-items:center; font-size:16px; font-weight:550; width:34px; height:34px; border-radius:50%; }
.week span,small,.stats,.faded { color:var(--zh-muted); font-size:14px; font-weight:400; }
.week .current b { background:var(--zh-accent); color:var(--zh-on-accent); box-shadow:var(--zh-accent-glow); }
.week .current span { color:var(--zh-accent-deep); font-weight:600; }
.week i { width:5px; height:5px; border-radius:50%; }
.week i.scheduled { background:var(--zh-accent); }
.stats { margin-left:auto; }
.plus { background:var(--zh-accent-soft); color:var(--zh-accent-deep); border:0; }
.meter { margin:12px 0 4px; height:4px; background:var(--zh-field); border-radius:8px; }
.meter i { display:block; background:var(--zh-accent); height:100%; border-radius:8px; }
.task { min-height:56px; gap:6px; }
.task+.task,.bottom,.reading+.reading { border-top:1px solid var(--zh-divider); }
.task-title { min-height:52px; flex:1; font-size:15px; font-weight:550; min-width:0; line-height:1.55; overflow-wrap:anywhere; }
.task-title small { width:48px; flex:none; }
.done .task-title span { color:var(--zh-muted); text-decoration:line-through; }
.check,.time-action { width:42px; height:44px; display:grid; place-items:center; flex:none; }
.check { margin-left:-10px; }
.check span { width:21px; height:21px; display:grid; place-items:center; border:1.5px solid var(--zh-muted); border-radius:50%; }
.done .check span { background:var(--zh-accent); border-color:var(--zh-accent); color:var(--zh-on-accent); }
.today-page .task button.time-action { color:var(--zh-accent-deep); margin-right:-6px; }
.time-action svg { box-sizing:content-box; padding:7px; border-radius:50%; background:var(--zh-accent-soft); }
.bottom { padding-top:6px; }
.quick { padding:8px 12px 8px 18px; background:linear-gradient(115deg,var(--zh-accent-soft),var(--zh-panel)); }
.reading { width:100%; padding-block:16px !important; gap:14px; }
.reading img,.cover,.landscape { width:68px; height:60px; flex:none; object-fit:cover; border-radius:var(--zh-radius-md); }
.cover { display:grid; place-items:center; background:var(--zh-accent-soft); color:var(--zh-accent-deep); }
.copy { min-width:0; flex:1; display:grid; gap:5px; font-size:15px; overflow-wrap:anywhere; }
.copy small,.copy strong { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow:hidden; line-height:1.55; }
.read { display:flex; gap:7px; align-items:center; font-size:14px; color:var(--zh-accent-deep); margin-top:4px; }
.follow { display:grid; gap:8px; font-size:15px; overflow-wrap:anywhere; padding:14px; margin-block:10px; border-radius:14px; background:var(--zh-accent-soft); }
.follow p { color:var(--zh-ink-secondary); line-height:1.6; }
.step-actions { flex-wrap:wrap; }
.step-actions button { flex:1; }
.today-page button.empty-link { display:block; color:var(--zh-muted); padding:20px 0; font-size:14px; }
.live { background:linear-gradient(125deg,var(--zh-accent-soft),var(--zh-panel)),var(--zh-panel); flex-wrap:wrap; }
.live-name { display:grid; gap:6px; flex:1; min-width:100px; font-size:16px; font-weight:600; overflow-wrap:anywhere; }
.live strong { font-size:24px; font-variant-numeric:tabular-nums; color:var(--zh-accent-deep); }
.layout-dialog { margin:auto; padding:18px; width:min(418px,94vw); color:var(--zh-ink); }
.layout-dialog::backdrop { background:rgba(15,33,20,.32); }
.layout-dialog footer { margin-top:16px; }
.option { border-bottom:1px solid var(--zh-divider); padding-block:10px; font-size:15px; }
.option span { flex:1; }
.option .up svg,.option .down svg { transform:rotate(90deg); }
.option [aria-pressed=true] { color:var(--zh-accent-deep); background:var(--zh-accent-soft); }
@media(hover:hover) {
 .week button:hover,.task:hover { background:var(--zh-accent-soft); }
 .reading:hover .copy strong,.today-page button.link:hover { color:var(--zh-accent); }
}
@media(min-width:981px) {
 .lead { flex-direction:column; align-items:stretch; }
 .lead img,.lead .landscape { width:100%; height:auto; aspect-ratio:2.1; border-radius:16px; }
 .lead .copy strong { font-size:18px; }
 .lead .cover { width:88px; height:104px; }
}
@media(max-width:980px) {
 .columns { grid-template-columns:minmax(0,1fr); gap:16px; }
}
@media(max-width:768px) {
 .phone-top,.phone-top span,.phone-tools { display:flex; align-items:center; color:var(--zh-accent-deep); }
 .phone-top { justify-content:space-between; margin-top:env(safe-area-inset-top,0px); }
 .phone-top span { gap:8px; font-size:20px; font-weight:700; }
 .phone-tools { background:var(--ios-glass-pill); border-radius:99px; border:1px solid var(--zh-border); box-shadow:var(--zh-shadow-sm); }
 .phone-tools button { display:grid; place-items:center; width:44px; height:44px; }
 .date-line { gap:9px; margin:14px 0; }
 .date-line .lunar { font-size:12px; padding:5px 9px; }
 .date-line span { font-size:14px; }
 .date-line h1 { font-size:28px; }
 .arrange { display:none; }
 .live { position:sticky; top:env(safe-area-inset-top,0px); z-index:3; }
 .column,.columns { gap:14px; }
 .quick { padding:4px 8px 4px 14px; }
 .week { padding:9px 4px 7px; }
 .week button { gap:2px; }
 .week b { width:32px; height:32px; }
 .week span { font-size:13px; }
 .task { gap:3px; }
 .task-title { gap:6px; }
 .task-title small { font-size:13px; width:41px; }
 .live :deep(.timer-actions) { width:100%; }
 .live :deep(.timer-actions button) { min-height:44px; }
 .today-page button.link { min-height:44px; }
 .reading { gap:12px; }
 .lead img,.lead .cover,.lead .landscape { width:90px; height:90px; }
 .reading:nth-of-type(n+3) { display:none; }
 .check,.time-action { width:44px; }
}
</style>
