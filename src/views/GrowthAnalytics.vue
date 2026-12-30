<script setup lang="ts">
import { computed, ref } from 'vue'
import ZhIcon from '../components/ZhIcon.vue'
import ZhMonthGrid from '../components/ZhMonthGrid.vue'
import GrowthBars from '../components/GrowthBars.vue'
import GrowthGroup from '../components/GrowthGroup.vue'
import GrowthYear from '../components/GrowthYear.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { useGrowth } from '../composables/useGrowth'
import { duration } from '../utils/planTime'
import { formatLocalDate, getWeekStartStr } from '../utils/date'

const store = useZhijiStore()
const view = store.growthView
const current = computed(()=>store.todayStr.value.slice(0,7))
const month = computed(()=>view.value.month || current.value)
const year = computed(()=>Number(month.value.slice(0,4)))
const number = computed(()=>Number(month.value.slice(5)))
const picker = ref<HTMLDialogElement>()
const picking = ref(false)
const report = useGrowth(month)
const columns = computed(()=>{
  const groups = report.value.groups
  if (groups.length < 2) return [groups]
  const left = groups.filter(g=>g.name==='计划用时' || g.name==='坚持与完成')
  const right = groups.filter(g=>!left.includes(g))
  return left.length && right.length ? [left,right] : [groups.slice(0,1),groups.slice(1)]
})
function pick(y:number,m:number) {
  const key = formatLocalDate(new Date(y,m-1,1)).slice(0,7)
  if (key > current.value) {
    store.showToast('请选择本月或过去的月份','info')
    return
  }
  view.value.month = key === current.value ? '' : key
  picker.value?.close()
}
const totals = computed(()=>{
  const today = store.todayStr.value
  const saved = Object.entries(store.focusSecondsByDate.value)
  function total(label:string,from:string) {
    const seconds = saved.reduce((sum,[day,n])=>day >= from && day <= today ? sum+n : sum,0)
    return seconds ? label + ' ' + duration(seconds) : ''
  }
  return [total('今天',today),total('本周',getWeekStartStr(today)),total('本月',current.value+'-01')].filter(Boolean).join(' · ')
})
</script>

<template>
  <div class="growth-space">
    <header>
      <h1>成长数据</h1>
      <div class="switch" role="group" aria-label="统计范围">
        <button :aria-pressed="!view.annual" @click="view.annual=false">月度回顾</button>
        <button :aria-pressed="view.annual" @click="view.annual=true">年度复盘</button>
      </div>
    </header>
    <GrowthYear v-if="view.annual" v-model:year="view.year" v-model:month="view.calendarMonth"/>
    <template v-else>
      <div class="period">
        <button aria-label="上个月" :disabled="month<='2000-01'" @click="pick(year,number-1)"><ZhIcon name="chevron-left"/></button>
        <button class="pick" aria-label="选择统计月份" @click="picking=true; picker?.showModal()">
          {{ year }}年{{ number }}月<ZhIcon name="chevron-down" :size="15"/>
        </button>
        <button aria-label="下个月" :disabled="month>=current" @click="pick(year,number+1)"><ZhIcon name="chevron-right"/></button>
        <button v-if="month!==current" class="today" @click="view.month=''">回到本月</button>
      </div>
      <section v-if="report.hasData" class="zh-card overview" :class="{charted:report.seconds}">
        <div class="summary">
          <template v-if="report.seconds">
            <p>已保存的计划用时</p>
            <strong class="tnum">{{ report.label }}</strong>
            <small>{{ report.activeDays }} 天 · {{ report.sessions }} 段计时</small>
          </template>
          <p v-if="report.free" class="free">自由计时 {{ duration(report.free) }}</p>
          <div class="facts" v-if="report.highlights.length">
            <span v-for="value in report.highlights" :key="value">{{ value }}</span>
          </div>
        </div>
        <GrowthBars :days="report.days"/>
      </section>
      <p v-else class="empty">{{ month===current ? '本月' : number + '月' }}还没有记录</p>
      <div class="columns" :key="month" :class="{single:columns.length===1}">
        <div v-for="(groups,index) in columns" :key="index" class="stack">
          <GrowthGroup v-for="group in groups" :key="group.name" :group="group" :total="report.seconds"/>
        </div>
      </div>
      <dialog ref="picker" aria-label="选择统计月份" class="zh-card" @close="picking=false">
        <ZhMonthGrid v-if="picking" :year="year" :month="number" :max-month="current" @close="picker?.close()" @select="pick"/>
      </dialog>
    </template>
    <details v-if="totals || store.reviews.value.length || store.allActions.value.length" class="overall">
      <summary>更多统计</summary>
      <p v-if="totals">已保存的专注（含自由计时） · {{ totals }}</p>
      <p v-if="store.reviews.value.length">累计 {{ store.reviews.value.length }} 篇复盘 · {{ store.totalWordCount.value.toLocaleString() }} 字 · 当前连续 {{ store.streaks.value.current }} 天 · 最长连续 {{ store.streaks.value.longest }} 天</p>
      <p v-if="store.allActions.value.length">复盘与独立行动项 · 已完成 {{ store.doneActionsCount.value }} / {{ store.allActions.value.length }} · {{ store.actionCompletionRate.value }}%</p>
    </details>
  </div>
</template>

<style scoped>
.growth-space { max-width:1080px; margin:auto; color:var(--zh-ink); }
header,.switch,.period,.period button,.facts { display:flex; align-items:center; }
header { justify-content:space-between; margin:2px 0 14px; }
h1 { font-size:32px; line-height:1.3; }
button { color:var(--zh-ink-secondary); font-size:14px; padding:0; border:0; background:transparent; }
.switch { background:var(--zh-field); border-radius:24px; padding:4px; }
.switch button { min-height:36px; padding:0 18px; border-radius:22px; font-weight:550; }
.switch button[aria-pressed=true] { color:var(--zh-accent-deep); background:var(--zh-panel); box-shadow:var(--zh-shadow-sm); }
.period { margin:0 0 12px -10px; }
.period button { min-width:40px; min-height:44px; justify-content:center; border-radius:16px; }
.period .pick { font-size:18px; font-weight:600; color:var(--zh-ink); gap:6px; }
.period .today { color:var(--zh-accent-deep); margin-left:auto; }
.period button:disabled { opacity:.3; }
.overview { display:grid; align-items:center; gap:22px; padding:var(--zh-content-pad); background:linear-gradient(116deg,var(--zh-accent-soft),transparent 65%),var(--zh-panel); }
.charted { grid-template-columns:minmax(0,1fr) minmax(0,1.25fr); --chart-height:94px; }
.summary { display:grid; gap:6px; font-size:14px; color:var(--zh-ink-secondary); }
.summary strong { font-size:30px; color:var(--zh-ink); line-height:1.3; }
.summary small,.free { font-size:14px; color:var(--zh-muted); }
.facts { gap:6px 16px; flex-wrap:wrap; font-size:15px; }
.charted .facts { margin-top:6px; }
.empty { padding:56px 0; text-align:center; font-size:15px; color:var(--zh-muted); }
.columns,.stack { display:grid; gap:20px; align-items:start; grid-template-columns:minmax(0,1fr); }
.columns { margin-top:20px; grid-template-columns:repeat(2,minmax(0,1fr)); }
.columns.single { grid-template-columns:minmax(0,1fr); }
.overall { color:var(--zh-muted); font-size:14px; margin:16px 4px; }
.overall summary { cursor:pointer; line-height:44px; }
.overall p { margin:4px 0; line-height:1.7; }
dialog { width:min(350px,94vw); margin:auto; padding:14px; }
dialog::backdrop { background:rgba(15,33,20,.32); }
@media(hover:hover) { .period button:enabled:hover { color:var(--zh-accent-deep); background:var(--zh-accent-soft); } }
@media(max-width:980px) { .columns { grid-template-columns:minmax(0,1fr); } }
@media(max-width:768px) {
 h1 { display:none; }
 header { margin:0 0 10px; }
 .switch { width:100%; }
 .switch button { min-height:42px; flex:1; }
 .period { margin-bottom:8px; }
 .columns,.stack { gap:14px; }
 .columns { margin-top:14px; }
 .charted { grid-template-columns:minmax(0,1fr); gap:16px; --chart-height:62px; }
 .summary strong { font-size:26px; }
 .facts { gap:5px 12px; font-size:14px; }
 .summary small { font-size:13px; }
}
</style>
