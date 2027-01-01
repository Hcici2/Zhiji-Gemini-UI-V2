<script setup lang="ts">
import { computed, ref, nextTick } from 'vue'
import type { TodoHabitItem } from '../types'
import { useZhijiStore } from '../store/useZhijiStore'
import { askConfirm } from '../composables/useConfirmDialog'
import { getWeekdayIso } from '../utils/lunarCalendar'
import { shiftDateStr } from '../utils/date'
import ZhDatePicker from './ZhDatePicker.vue'
import ZhTimePicker from './ZhTimePicker.vue'
import TodoGlyph from './TodoGlyph.vue'
import TimeOptions from './TimeOptions.vue'
import ZhIcon from './ZhIcon.vue'

const props = defineProps<{ item: TodoHabitItem | null; date: string }>()
const emit = defineEmits<{ close: []; saved: [item: TodoHabitItem] }>()
const store = useZhijiStore()
const source = props.item
const timed = ref(!!source?.timing)
async function revealOptions(event: Event) {
  const input = event.target as HTMLInputElement
  await nextTick()
  if (input.checked) input.closest('label')?.scrollIntoView({block:'center'})
}
const timing = ref({ mode: source?.timing?.mode ?? 'stopwatch', goalMinutes: source?.timing?.goalMinutes ?? 0, autoCheck: source?.timing?.autoCheck ?? false })
const busy = computed(() => !!source && source.id === store.activePlan.value?.id)
const ended = computed(() => source && store.getTodoHabitStatus(source) === 'ended')
const icons = ['⏰', '📖', '💧', '📝', '🏃', '✅', '🌱', '🎯', '💪', '🌙', '🎨', '🍎']
const colors = ['#52a366', '#42bca9', '#4ea3f1', '#9b7ef5', '#d87f9d', '#ef6c57', '#b8a35a', '#7e92a4']
const repeatModes = { daily: '每天', weekdays: '周一至周五', weekends: '周末', custom: '自定义' }
const draft = ref({
  title: source?.title ?? '',
  kind: source?.kind ?? 'todo',
  icon: source?.icon ?? icons[0],
  color: source?.color ?? colors[0],
  repeatMode: source?.repeatMode && source.repeatMode !== 'once' ? source.repeatMode : 'daily' as const,
  repeatDays: source?.repeatDays?.length ? [...source.repeatDays] : [getWeekdayIso(source?.startDate ?? props.date)],
  startDate: source?.startDate ?? props.date,
  endDate: source?.endDate ?? shiftDateStr(source?.startDate ?? props.date, 29),
  isLongTerm: source?.isLongTerm ?? true,
  reminderTime: source?.reminderTime ?? '',
  note: source?.note ?? ''
})
function snapshot() {
  return JSON.stringify([draft.value, timed.value, timing.value])
}
const initial = snapshot()
async function closeEditor() {
  if (snapshot() === initial || await askConfirm({
    title: '放弃未保存的修改？', message: '已填写的内容将不会保存。', confirmText: '放弃修改', cancelText: '继续编辑'
  })) emit('close')
}
const firstDate = computed(() => {
  const d = draft.value
  if (d.kind !== 'habit' || d.repeatMode === 'daily') return d.startDate
  const days = d.repeatMode === 'custom' ? d.repeatDays : d.repeatMode === 'weekdays' ? [1,2,3,4,5] : [6,7]
  if (!days.length) return ''
  const start = getWeekdayIso(d.startDate)
  return shiftDateStr(d.startDate, Math.min(...days.map(day => (day + 7 - start) % 7)))
})
const error = computed(() => {
  const d = draft.value
  if (!d.title.trim()) return '请填写事项名称'
  const { goalMinutes: n, mode } = timing.value
  if (busy.value) return '请先结束本次计时，再编辑事项'
  if (timed.value && (!Number.isInteger(n) || n < 0 || n > 1440 || (!n && mode === 'countdown'))) return '请设置有效时长，倒计时为 1 至 1440 分钟'
  if (d.kind === 'habit') {
    if (!d.isLongTerm && d.endDate < d.startDate) return '结束日期不能早于开始日期'
    if (d.repeatMode === 'custom' && !d.repeatDays.length) return '请至少选择一天'
    if (!d.isLongTerm && firstDate.value > d.endDate) return '所选日期范围内没有符合重复周期的日期'
  }
  return ''
})

function save() {
  if (error.value) return
  const d = draft.value
  const once = d.kind === 'todo'
  const input = {
    timing: timed.value ? { ...timing.value, autoCheck: timing.value.goalMinutes > 0 && timing.value.autoCheck } : undefined,
    ...d, title: d.title.trim(), note: d.note.trim(),
    repeatMode: once ? 'once' as const : d.repeatMode,
    repeatDays: !once && d.repeatMode === 'custom' ? d.repeatDays : [],
    isLongTerm: !once && d.isLongTerm,
    endDate: once ? d.startDate : d.isLongTerm ? null : d.endDate
  }
  if (source) {
    store.updateTodoHabit(source.id, input)
    emit('saved', source)
  } else emit('saved', store.addTodoHabit(input))
}

async function remove() {
  if (!source || !await askConfirm({
    title: '移入回收站？', message: '「' + source.title + '」和打卡可一起恢复。已保存的用时会继续计入统计。',
    tone: 'danger', confirmText: '移入回收站'
  })) return
  if (!store.todoHabits.value.includes(source)) {
    store.showToast('计划已变化，请重新打开核对', 'warning')
    return
  }
  if (store.deleteTodoHabit(source.id)) emit('close')
}
function toggleEnded() {
  if (!source) return
  store.toggleTodoHabitEnded(source.id)
  if (ended.value) emit('close')
  else emit('saved', source)
}
function escape() {
  if (!document.querySelector('.ztp-backdrop, .zh-dp-popover, .zh-confirm-backdrop')) void closeEditor()
}
</script>

<template>
  <div class="todo-shade" @click.self="closeEditor" @keydown.esc="escape">
    <section class="todo-dialog editor" role="dialog" aria-modal="true" aria-labelledby="editor-title">
      <header>
        <button @click="closeEditor">取消</button>
        <h2 id="editor-title">{{ source ? '编辑事项' : '新建事项' }}</h2>
        <button class="save" :disabled="!!error" @click="save">保存</button>
      </header>
      <div class="todo-segment choices" role="group" aria-label="事项类型">
        <button :aria-pressed="draft.kind === 'habit'" @click="draft.kind = 'habit'">重复打卡</button>
        <button :aria-pressed="draft.kind === 'todo'" @click="draft.kind = 'todo'">单日待办</button>
      </div>
      <div class="name">
        <span :style="{ background: draft.color }"><TodoGlyph :icon="draft.icon"/></span>
        <textarea v-model="draft.title" rows="1" placeholder="事项名称" aria-label="事项名称" maxlength="80"
          @keydown.enter.exact="!$event.isComposing && ($event.preventDefault(), save())"/>
      </div>
      <div class="icons">
        <button v-for="icon in icons" :key="icon" :aria-pressed="draft.icon === icon" @click="draft.icon = icon" :aria-label="icon"><TodoGlyph :icon="icon"/></button>
      </div>
      <div class="colors">
        <button v-for="color in colors" :key="color" :style="{ background: color }" :aria-label="'配色 ' + color"
          :aria-pressed="draft.color === color" @click="draft.color = color"><ZhIcon v-if="draft.color === color" name="check" :size="18"/></button>
      </div>
      <div class="row">
        {{ draft.kind === 'habit' ? '开始日期' : '待办日期' }}
        <ZhDatePicker v-model="draft.startDate" :clearable="false" aria-label="开始日期" align="right"/>
      </div>
      <template v-if="draft.kind === 'habit'">
        <div class="repeat">
          <span id="repeat-label">重复周期</span>
          <div class="todo-segment" role="group" aria-labelledby="repeat-label">
            <button v-for="(name, key) in repeatModes" :key="key" :aria-pressed="draft.repeatMode === key"
              @click="draft.repeatMode = key">{{ name }}</button>
          </div>
        </div>
        <div v-if="draft.repeatMode === 'custom'" class="week" role="group" aria-label="选择重复日">
          <label v-for="(name, index) in '一二三四五六日'" :key="name">
            <input v-model="draft.repeatDays" type="checkbox" :value="index + 1"/><span>{{ name }}</span>
          </label>
        </div>
        <label class="row">长期目标<input class="todo-toggle" type="checkbox" v-model="draft.isLongTerm"/></label>
        <small v-if="firstDate && firstDate !== draft.startDate && (draft.isLongTerm || firstDate <= draft.endDate)" class="first-date">
          首次安排在 {{ firstDate }} · 周{{ '一二三四五六日'[getWeekdayIso(firstDate) - 1] }}
        </small>
        <div v-if="!draft.isLongTerm" class="row">
          结束日期<ZhDatePicker v-model="draft.endDate" :clearable="false" aria-label="结束日期" align="right"/>
        </div>
      </template>
      <div class="row">提醒时间<div><ZhTimePicker v-model="draft.reminderTime" placeholder="不提醒" title="提醒时间" clearable/></div></div>
      <label class="row">启用计时<input class="todo-toggle" type="checkbox" v-model="timed" @change="revealOptions"/></label>
      <template v-if="timed">
        <TimeOptions v-model:mode="timing.mode" v-model:minutes="timing.goalMinutes"
          @update:mode="mode => { if (mode === 'countdown' && !timing.goalMinutes) timing.goalMinutes = 30 }"/>
        <label v-if="timing.goalMinutes > 0" class="row">保存时达标自动{{ draft.kind === 'habit' ? '打卡' : '完成' }}
          <input class="todo-toggle" type="checkbox" v-model="timing.autoCheck"/>
        </label>
      </template>
      <textarea v-model="draft.note" rows="2" aria-label="备注" placeholder="备注（选填）"/>
      <p v-if="error && draft.title" role="alert">{{ error }}</p>
      <footer v-if="source && !busy">
        <button @click="toggleEnded">{{ ended ? '重新开启' : '结束事项' }}</button>
        <button class="danger" @click="remove">删除事项</button>
      </footer>
    </section>
  </div>
</template>

<style scoped>
.editor { width: min(100vw, 460px); font-size: 15px; }
header { position: sticky; top: -22px; background: var(--zh-panel); padding: 6px 0; z-index: 2; }
@media (max-width: 768px) { header { top: -16px; } }
header, footer, .row, .colors, .name, .week { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
header button, footer button { height: 40px; }
.save { color: var(--zh-accent-deep); font-weight: 700; }
.choices, .icons { margin: 12px 0; }
.icons [aria-pressed=true] { background: var(--zh-accent-soft); color: var(--zh-accent-deep); box-shadow: inset 0 0 0 1.5px var(--zh-accent); }
.editor textarea { font:inherit; font-size:15px; line-height:1.55; color:var(--zh-ink); background:var(--zh-field); border:none; width:100%; padding:11px 12px; border-radius:var(--zh-radius-md); field-sizing:content; resize:vertical; max-height:28dvh; }
.name textarea { min-width:0; font-weight:600; resize:none; min-height:46px; }
.first-date { display:block; color:var(--zh-accent-deep); margin:0 0 10px; }
.name span { font-size: 23px; border-radius: 50%; display: grid; place-items: center; min-width: 44px; height: 44px; }
.icons { display: grid; grid-template-columns: repeat(6,1fr); gap: 4px; }
.icons button { display: grid; place-items: center; height: 38px; border-radius: 9px; font-size: 22px; }
.colors { margin: 0 0 12px; padding: 0 5px; }
.colors button { width: min(8vw, 32px); aspect-ratio: 1; display: grid; place-items: center; border-radius: 50%; color: var(--zh-on-accent); }
.row { min-height: 52px; border-top: 1px solid var(--zh-divider); }
.row > div { width: 150px; }
.repeat { padding: 12px 0; border-top: 1px solid var(--zh-divider); }
.repeat .todo-segment { margin-top: 8px; grid-template-columns: 1fr 1.6fr 1fr 1.2fr; }
.week { gap: 3px; margin-bottom: 12px; }
.week label { position: relative; cursor: pointer; }
.week input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.week span { display: grid; width: min(10vw, 38px); aspect-ratio: 1; place-items: center; border-radius: 50%; background: var(--zh-field); }
.week input:checked + span { background: var(--zh-accent); color: var(--zh-on-accent); }
.week input:focus-visible + span { outline: 2px solid; }
.editor > textarea { margin:6px 0 10px; min-height:68px; }
@media(max-width:768px) {
  .icons button,header button,footer button,.week label { min-height:var(--m-touch); }
  .week label { display:grid; align-items:center; }
  .editor .todo-segment button { min-height:var(--m-touch); }
}
.danger, p { color: var(--zh-danger); }
@media (min-width: 769px) {
  .editor :deep(.zh-dp-popover.align-right) { position: fixed; inset: 50% auto auto 50%; transform: translate(-50%, -50%); box-shadow: 0 0 0 100vmax #0003, var(--zh-overlay-shadow); }
}
</style>
