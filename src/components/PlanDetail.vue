<script setup lang="ts">
import { computed, ref } from 'vue'
import type { TodoHabitItem, FocusSessionLog } from '../types'
import { useZhijiStore } from '../store/useZhijiStore'
import { duration } from '../utils/planTime'
import { calculateStreaks, formatLocalDate, buildSixWeekMonthGrid, parseLocalDate } from '../utils/date'
import { askConfirm } from '../composables/useConfirmDialog'
import TodoGlyph from './TodoGlyph.vue'
import ZhDatePicker from './ZhDatePicker.vue'
import ZhTimePicker from './ZhTimePicker.vue'
import TimerActions from './TimerActions.vue'

const props = defineProps<{ item: TodoHabitItem }>()
const store = useZhijiStore()
const projects = computed(() => store.knowledgeNotes.value.filter(note => note.project?.todoIds.includes(props.item.id)))
const source = computed(() => props.item.sourceNote?.workspace === store.currentWorkspace.value
  ? store.knowledgeNotes.value.find(n => n.id === props.item.sourceNote?.id) : null)
const today = store.todayStr
const done = computed(() => Object.keys(props.item.completedDates).filter(d => d <= today.value))
const logs = computed(() => store.focusSessions.value.filter(s => s.todoId === props.item.id && !s.conflictPending))
const used = computed(() => store.planSeconds(props.item.id, today.value))
const goal = computed(() => (props.item.timing?.goalMinutes ?? 0) * 60)
const total = computed(() => logs.value.reduce((n, l) => n + l.effectiveSeconds, 0) + (store.activePlan.value === props.item ? store.timerElapsedSeconds.value : 0))
const month = computed(() => {
  const d = parseLocalDate(today.value)
  return buildSixWeekMonthGrid(d.getFullYear(), d.getMonth() + 1)
})
const more = ref(false)
const editing = ref<FocusSessionLog | null>()
const date = ref('')
const time = ref('')
const length = ref(30)
const error = ref('')
function hm(ms: number) {
  return new Date(ms).toTimeString().slice(0,5)
}
function edit(log?: FocusSessionLog) {
  const start = log?.startedAt ?? Date.now() - 1800000
  date.value = formatLocalDate(new Date(start))
  time.value = hm(start)
  length.value = log ? Number((log.effectiveSeconds / 60).toFixed(3)) : 30
  editing.value = log ?? null
  error.value = ''
}
function save() {
  const original = editing.value
  let start = new Date(date.value + 'T' + time.value).getTime()
  if (original && date.value === formatLocalDate(new Date(original.startedAt)) && time.value === hm(original.startedAt)) {
    start = original.startedAt
    if (Math.round(length.value * 60) === original.effectiveSeconds) { editing.value = undefined; return }
  }
  error.value = store.saveManualTime(props.item, start, start + Math.round(length.value * 60) * 1000, original?.id)
  if (!error.value) editing.value = undefined
}
async function remove() {
  const log = editing.value
  if (!log || !await askConfirm({title:'用时移入回收站？',message:'统计会扣除这次 ' + duration(log.effectiveSeconds) + ' 的用时，打卡状态保留。恢复后重新计入。',tone:'danger',confirmText:'移入回收站'})) return
  if (!store.focusSessions.value.includes(log)) {
    store.showToast('这条用时已变化，请重新打开核对', 'warning')
    editing.value = undefined
    return
  }
  if (store.deleteFocusSession(log.id)) editing.value = undefined
}
</script>
<template>
  <div class="detail">
    <section class="zh-card hero">
      <span class="glyph" :style="{background: item.color + '22'}"><TodoGlyph :icon="item.icon"/></span>
      <h2>{{ item.title }}</h2>
      <small>{{ item.kind === 'todo' ? '单日待办' : item.isLongTerm ? '长期目标' : item.startDate + ' 至 ' + item.endDate }}{{ item.reminderTime ? ' · ' + item.reminderTime + '提醒' : '' }}</small>
      <p v-if="item.note?.trim() && item.note.trim() !== item.title.trim()">{{ item.note }}</p>
      <button v-if="source && !projects.some(p => p.id === source?.id)" class="project-link" @click="store.openKnowledge(source.id)">来源 · {{ store.getNoteDisplayTitle(source) }} ›</button>
      <small v-else-if="item.sourceNote && !source">当前空间未找到来源笔记</small>
      <button v-for="project in projects" :key="project.id" class="project-link" @click="store.openKnowledge(project.id)">项目 · {{ store.getNoteDisplayTitle(project) }} ›</button>
      <div class="metrics">
        <div><b>{{ done.length }}天</b>累计打卡</div>
        <div><b>{{ duration(total) }}</b>累计用时</div>
        <div><b>{{ calculateStreaks(done, today).longest }}天</b>最长连续</div>
      </div>
      <template v-if="!item.endedManually && store.isTodoHabitScheduledOnDate(item, today)">
        <div class="line">今日已用 {{ duration(used) }} <small v-if="goal">目标 {{ duration(goal) }}</small></div>
        <div v-if="goal" class="track"><i :style="{width:Math.min(100,used/goal*100)+'%'}"/></div>
        <div class="plan-controls">
          <button class="primary" @click="store.openTimer(item)">{{ store.activePlan.value === item ? '查看计时' : '开始计时' }}</button>
          <TimerActions v-if="store.activePlan.value === item" class="inline-actions"/>
        </div>
      </template>
    </section>
    <section v-if="item.kind === 'habit'" class="zh-card">
      <h3>本月打卡</h3>
      <div class="month">
        <small v-for="d in '一二三四五六日'" :key="d">{{ d }}</small>
        <span v-for="d in month" :key="d.dateStr" :class="{ done:d.inCurrentMonth && item.completedDates[d.dateStr] }">{{ d.inCurrentMonth ? d.day : '' }}</span>
      </div>
    </section>
    <section class="zh-card records" v-if="item.timing || logs.length">
      <div class="line"><h3>用时记录</h3><button @click="edit()">＋ 补录</button></div>
      <button class="line log" v-for="l in logs.slice(0,more ? logs.length : 5)" :key="l.id" @click="edit(l)">
        <span>{{ l.date }}<small>{{ hm(l.startedAt) }} – {{ l.date !== formatLocalDate(new Date(l.endedAt)) ? '次日 ' : '' }}{{ hm(l.endedAt) }} · {{ l.correctionReason || (l.mode === 'stopwatch' ? '正计时' : '倒计时') }}</small></span>
        <b>{{ duration(l.effectiveSeconds) }} ›</b>
        <span v-if="l.outcome || l.nextStep" class="log-notes">
          <span v-if="l.outcome">成果 · {{ l.outcome }}</span>
          <span v-if="l.nextStep">下一步 · {{ l.nextStep }}</span>
        </span>
      </button>
      <button v-if="logs.length > 5" @click="more = !more">{{ more ? '收起' : '查看全部记录' }}</button>
      <p v-if="!logs.length">暂无用时记录</p>
    </section>
    <Teleport to="body">
      <div v-if="editing !== undefined" class="todo-shade" @click.self="editing = undefined">
        <section class="todo-dialog" role="dialog" aria-label="用时记录">
          <div class="line"><button @click="editing = undefined">取消</button><h3>{{ editing ? '修正用时' : '补录用时' }}</h3><button @click="save">保存</button></div>
          <div class="line">开始日期<ZhDatePicker v-model="date" align="right" :clearable="false"/></div>
          <div class="line">开始时间<div><ZhTimePicker v-model="time" title="开始时间" :clearable="false"/></div></div>
          <label class="line">有效用时（分钟）<input type="number" step="any" v-model.number="length" min="0" max="1440"></label>
          <p v-if="editing?.pausedSeconds">修改后将按连续用时计算。</p>
          <p v-if="error" class="danger" role="alert">{{ error }}</p>
          <button v-if="editing" class="danger" @click="remove">删除本次记录</button>
        </section>
      </div>
    </Teleport>
  </div>
</template>
<style scoped>
.line.log { flex-wrap:wrap; }
.log .log-notes { flex:1 0 100%; display:grid; gap:4px; white-space:pre-wrap; overflow-wrap:anywhere; font-size:14px; color:var(--zh-ink); }
.detail { max-width:760px; margin:auto; display:grid; gap:14px; }
.project-link { display:block; margin:4px auto; max-width:100%; overflow-wrap:anywhere; }
.detail section { padding:20px; min-width:0; }
.hero { text-align:center; overflow-wrap:anywhere; }
.glyph { display:grid; place-items:center; width:58px; height:58px; margin:0 auto 10px; border-radius:50%; font-size:28px; }
small,p,.metrics { color:var(--zh-muted); font-size:13px; }
p { margin:12px 0; }
h2 { font-size:20px; margin-bottom:4px; }
h3 { font-size:16px; }
.metrics { display:grid; grid-template-columns:1fr 1.5fr 1fr; margin:22px 0 8px; }
.metrics b { display:block; font-size:17px; color:var(--zh-ink); margin-bottom:6px; }
.track { height:6px; background:var(--zh-field); border-radius:6px; overflow:hidden; }
.track i { display:block; height:100%; background:var(--zh-accent); }
button { color:var(--zh-accent-deep); min-height:40px; }
.primary { background:var(--zh-accent); color:var(--zh-on-accent); border-radius:14px; margin-top:18px; width:100%; height:46px; }
.plan-controls .inline-actions { display:none; }
@media(min-width:769px) {
  .plan-controls { display:flex; align-items:center; justify-content:center; gap:10px; margin-top:18px; }
  .plan-controls .primary { width:148px; height:36px; min-height:36px; border-radius:11px; margin:0; font-size:14px; }
  .plan-controls .inline-actions { display:flex; }
}
.month { display:grid; grid-template-columns:repeat(7,1fr); justify-items:center; row-gap:5px; margin-top:14px; }
.month span { display:grid; place-items:center; font-size:14px; height:30px; width:30px; border-radius:50%; }
.done { background:var(--zh-accent); color:var(--zh-on-accent); }
.line { display:flex; align-items:center; justify-content:space-between; gap:8px; min-height:48px; font-size:15px; }
.log { width:100%; border-top:1px solid var(--zh-divider); text-align:left; padding:10px 0; color:var(--zh-ink); }
.log small { display:block; margin-top:4px; }
.log b { font-size:14px; }
input { background:var(--zh-field); padding:10px; border:0; border-radius:10px; width:110px; }
.danger { color:var(--zh-danger); }
@media(min-width:769px){.todo-dialog :deep(.zh-dp-popover.align-right){position:fixed;inset:50% auto auto 50%; transform:translate(-50%,-50%);}}
</style>
