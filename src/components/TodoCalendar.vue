<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { formatLocalDate, parseLocalDate, shiftDateStr } from '../utils/date'
import { buildComprehensiveMonthGrid, buildWeekDates, getLunarDayInfo } from '../utils/lunarCalendar'
import { useZhijiStore } from '../store/useZhijiStore'
import ZhIcon from './ZhIcon.vue'

const props = defineProps<{ weekStart: 0 | 1; lunar: boolean }>()
const selected = defineModel<string>({ required: true })
const store = useZhijiStore()
const today = store.todayStr
const modes = { month: '月', week: '周', year: '年' }
const mode = ref<keyof typeof modes>('month')
const anchor = computed(() => parseLocalDate(selected.value))
const year = computed(() => anchor.value.getFullYear())
const month = computed(() => anchor.value.getMonth() + 1)
const names = computed(() => props.weekStart ? '一二三四五六日' : '日一二三四五六')
const picker = ref<HTMLDialogElement>()
const pickerYear = ref(year.value)
const yearPage = ref<number | null>(null)
const firstYear = computed(() => Math.min(2000, year.value))
const lastYear = computed(() => Math.max(2099, year.value))
const pageSize = 12
const pageEnd = computed(() => (yearPage.value ?? pickerYear.value) + pageSize - 1)

function openPicker() {
  pickerYear.value = year.value
  yearPage.value = null
  picker.value?.showModal()
}

function showYears(start: number) {
  yearPage.value = Math.max(firstYear.value, Math.min(start, lastYear.value - pageSize + 1))
}

function movePicker(direction: number) {
  if (yearPage.value === null) pickerYear.value += direction
  else showYears(yearPage.value + direction * pageSize)
}

function pickYear(value: number) {
  pickerYear.value = value
  yearPage.value = null
}

watch(store.activePage, () => picker.value?.close())

function jump(y: number, m: number) {
  const day = Math.min(anchor.value.getDate(), new Date(y, m, 0).getDate())
  selected.value = formatLocalDate(new Date(y, m - 1, day, 12))
}
function step(delta: number) {
  if (mode.value === 'week') selected.value = shiftDateStr(selected.value, delta * 7)
  else if (mode.value === 'year') jump(year.value + delta, month.value)
  else jump(year.value, month.value + delta)
}
function openMonth(y: number, m: number) {
  jump(y, m)
  mode.value = 'month'
  picker.value?.close()
}

function progress(date: string) {
  const items = store.getTodoHabitsForDate(date)
  const done = items.filter(item => item.completedDates[date]).length
  return { total: items.length, done, percent: items.length ? done / items.length * 100 : 0 }
}
const cells = computed(() => {
  const days = mode.value === 'week'
    ? buildWeekDates(selected.value, props.weekStart).map(dateStr => ({
        dateStr, day: Number(dateStr.slice(-2)), inCurrentMonth: true
      }))
    : buildComprehensiveMonthGrid(year.value, month.value, props.weekStart)
  return days.map(cell => {
    const info = getLunarDayInfo(cell.dateStr)
    const record = progress(cell.dateStr)
    const label = [cell.dateStr, info.fullText, record.total ? '已完成 ' + record.done + '/' + record.total : ''].filter(Boolean).join(' · ')
    return { ...cell, info, record, label }
  })
})
const overview = computed(() => Array.from({ length: 12 }, (_, i) =>
  buildComprehensiveMonthGrid(year.value, i + 1, props.weekStart).map(cell => ({
    ...cell, record: cell.inCurrentMonth ? progress(cell.dateStr) : null
  }))
))
</script>

<template>
  <section aria-label="待办日历" class="calendar zh-card">
    <div class="toolbar">
      <div class="jump">
        <button aria-label="上一期" @click="step(-1)"><ZhIcon name="chevron-left" :size="17"/></button>
        <button class="heading" title="快速选择年月" aria-haspopup="dialog" @click="openPicker">
          {{ year }}年{{ mode === 'year' ? '' : month + '月' }}<ZhIcon name="chevron-down" :size="13"/>
        </button>
        <button aria-label="下一期" @click="step(1)"><ZhIcon name="chevron-right" :size="17"/></button>
      </div>
      <button class="today-link" @click="selected = today; mode = mode === 'year' ? 'month' : mode">今天</button>
      <div class="switch">
        <button v-for="(name, key) in modes" :key="key" :aria-label="name + '历'" :aria-pressed="mode === key" @click="mode = key">{{ name }}</button>
      </div>
    </div>
    <div v-if="mode === 'year'" class="overview">
      <button v-for="(days, i) in overview" :key="i" :aria-label="year + '年' + (i + 1) + '月'" @click="openMonth(year, i + 1)">
        <strong>{{ i + 1 }}月</strong>
        <span class="grid">
          <span v-for="name in names" :key="name" :class="{ weekend: '六日'.includes(name) }">{{ name }}</span>
          <span v-for="d in days" :key="d.dateStr">
            <i v-if="d.inCurrentMonth" :class="{ marked: d.dateStr === today, chosen: d.dateStr === selected, complete: d.record?.percent === 100 }">{{ d.day }}</i>
          </span>
        </span>
      </button>
    </div>
    <div v-else class="grid days">
      <span v-for="name in names" :key="name" :class="{ weekend: '六日'.includes(name) }">{{ name }}</span>
      <button v-for="d in cells" :key="d.dateStr" class="day" :class="{ outside: !d.inCurrentMonth }"
        :aria-label="d.label" :title="d.label" :aria-pressed="d.dateStr === selected" @click="selected = d.dateStr">
        <b :class="{ marked: d.dateStr === today, chosen: d.dateStr === selected }">{{ d.dateStr === today ? '今' : d.day }}</b>
        <small v-if="lunar" :class="{ special: d.info.isFestival || d.info.isSolarTerm }">{{ d.info.shortLabel }}</small>
        <i :class="{ dot: d.record.total }" :style="{ '--amount': d.record.percent + '%' }"/>
      </button>
    </div>
    <dialog ref="picker" class="picker" aria-label="选择年月" @click.self="picker?.close()">
      <div class="picker-body">
        <div class="picker-head">
          <button class="picker-title" :aria-label="yearPage === null ? '选择年份' : '返回月份'"
            @click="yearPage === null ? showYears(pickerYear - 5) : yearPage = null">
            <span aria-live="polite">{{ yearPage === null ? pickerYear + '年' : yearPage + ' – ' + pageEnd }}</span>
            <ZhIcon name="chevron-down" :class="{ flipped: yearPage !== null }" :size="16"/>
          </button>
          <button :aria-label="yearPage === null ? '上一年' : '上一组年份'"
            :disabled="(yearPage ?? pickerYear) <= firstYear" @click="movePicker(-1)">
            <ZhIcon name="chevron-left" :size="18"/>
          </button>
          <button :aria-label="yearPage === null ? '下一年' : '下一组年份'"
            :disabled="(yearPage === null ? pickerYear : pageEnd) >= lastYear" @click="movePicker(1)">
            <ZhIcon name="chevron-right" :size="18"/>
          </button>
          <button aria-label="关闭" @click="picker?.close()"><ZhIcon name="close" :size="18"/></button>
        </div>
        <div v-if="yearPage !== null" class="picker-grid" role="group" aria-label="年份">
          <button v-for="n in pageSize" :key="n" :aria-pressed="pickerYear === yearPage + n - 1"
            @click="pickYear(yearPage + n - 1)">{{ yearPage + n - 1 }}</button>
        </div>
        <div v-else class="picker-grid" role="group" aria-label="月份">
          <button v-for="m in 12" :key="m" :aria-pressed="year === pickerYear && m === month"
            @click="openMonth(pickerYear, m)">{{ m }}月</button>
        </div>
      </div>
    </dialog>
  </section>
</template>

<style scoped>
.calendar { padding: 16px 22px 14px; container-type:inline-size; }
.toolbar, .jump, .switch, .heading { display: flex; align-items: center; }
.toolbar { gap: 14px; margin: 0 0 10px; }
.jump { margin: 0 auto 0 -8px; }
.jump button { height: 38px; min-width: 30px; display: grid; place-items: center; }
.jump .heading { display: flex; font-weight: 700; gap: 4px; font-size: 17px; }
.today-link { color: var(--zh-accent-deep); font-weight: 600; font-size: 14px; height: 38px; }
.switch { padding: 3px; border-radius: var(--zh-radius-pill); background: var(--zh-field); }
.switch button { width: 44px; height: 29px; border-radius: var(--zh-radius-pill); color: var(--zh-muted); font-size: 14px; }
.switch button[aria-pressed=true] { background: var(--zh-accent); color: var(--zh-on-accent); font-weight: 700; box-shadow: var(--zh-shadow-xs); }
.grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); text-align: center; }
.days > span { font-size: 14px; color: var(--zh-muted); padding: 4px 0 8px; }
.grid .weekend, .special, .complete:not(.marked) { color: var(--zh-accent-deep); }
.day { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 44px; border-radius: 12px; padding: 2px 0; gap: 1px; }
.day b, .overview i { display: grid; place-items: center; width: 27px; aspect-ratio: 1; font-size: 16px; border-radius: 50%; line-height: 1; }
.day small { font-size: 11px; line-height: 14px; min-height: 14px; white-space: nowrap; }
.day small:not(.special) { color: var(--zh-muted); }
.outside { opacity: .38; }
.outside:has(.marked) { opacity: 1; }
.chosen { background: var(--zh-accent-soft); color: var(--zh-accent-deep); box-shadow: inset 0 0 0 1.5px var(--zh-accent); }
.marked { background: var(--zh-accent); color: var(--zh-on-accent); }
.day i { width: 6px; height: 6px; border-radius: 50%; }
.dot { background: conic-gradient(var(--zh-accent) var(--amount), var(--zh-border-strong) 0); }
@media (min-width:769px) {
  .day { min-height:clamp(54px,7.2dvh,76px); }
  .day:has(.chosen) { background:color-mix(in srgb, var(--zh-accent-soft) 65%, transparent); }
  .toolbar { margin-bottom:16px; }
  .days > span { padding-bottom:12px; }
}
.overview { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
@container (min-width: 740px) {
  .overview { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
.overview button { border-radius: 12px; padding: 8px; background: var(--zh-panel); }
.overview strong { display: block; margin: 0 0 6px; text-align: left; padding-left: 5px; }
.overview span { font-size: 11px; }
.overview i { width: min(100%, 21px); margin: auto; font-style: normal; font-size: inherit; }
.picker {
  width: min(348px, calc(100vw - 32px));
  max-height: calc(100dvh - 24px);
  margin: auto;
  padding: 0;
  background: var(--zh-panel);
  color: var(--zh-ink);
  border: 1px solid var(--zh-border);
  border-radius: var(--zh-radius-xl);
  box-shadow: var(--zh-overlay-shadow);
}
.picker::backdrop { background: rgb(15 32 21 / 28%); }
.picker-body { padding: 12px 14px 16px; }
.picker-head { display: flex; align-items: center; padding-bottom: 9px; border-bottom: 1px solid var(--zh-divider); }
.picker-head button { display: flex; align-items: center; justify-content: center; width: 38px; height: 38px; border-radius: 50%; color: var(--zh-muted); }
.picker-head .picker-title {
  gap: 5px;
  width: auto;
  padding: 0 8px;
  margin-right: auto;
  border-radius: 12px;
  font-size: 16px;
  font-weight: 650;
  color: var(--zh-accent-deep);
}
.flipped { transform: rotate(180deg); }
.picker-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px; margin-top: 10px; }
.picker-grid button { height: 40px; border-radius: 12px; font-size: 14px; font-weight: 500; }
.picker-grid button[aria-pressed=true] { background: var(--zh-accent); color: var(--zh-on-accent); font-weight: 650; }
.picker button:active:not(:disabled) { transform: scale(.95); }
.picker button:disabled { opacity: .28; }
@media (hover: hover) {
  .day:hover, .overview button:hover, .picker button:enabled:not([aria-pressed=true]):hover { background: var(--zh-accent-soft); }
  .jump button:hover { color: var(--zh-accent-deep); }
}
@media (max-width: 768px) {
  .picker-grid button { height: 44px; font-size: 15px; }
  .calendar { padding: 8px 12px; box-shadow: var(--zh-shadow-sm); }
  .toolbar { gap: clamp(7px, 3vw, 16px); margin: 0 0 4px; }
  .days { margin: 0 -8px; }
  .days > span { padding: 4px 0; font-size: 13px; }
  .jump .heading { font-size: 15px; gap: 2px; }
  .switch button { width: clamp(26px, 8vw, 40px); }
  .day { padding: 0; gap: 0; }
  .day small { line-height: 13px; min-height: 13px; }
  .day b { width: 25px; }
  .day i { width: 5px; height: 5px; }
  .overview { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  @media (max-width: 375px) {
    .jump button { min-width: 23px; }
    .toolbar { gap: 5px; }
    .today-link { font-size: 13px; }
    .calendar { padding-inline: 9px; }
    .jump .heading { font-size: 14px; }
  }
  .overview button { padding: 6px 3px; }
}
</style>
