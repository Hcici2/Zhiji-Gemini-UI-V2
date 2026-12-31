<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { duration, summarize, periodRange } from '../utils/planTime'
import { shiftDateStr } from '../utils/date'
import type { TodoHabitItem } from '../types'
import ZhDatePicker from './ZhDatePicker.vue'
import TodoGlyph from './TodoGlyph.vue'
import TimeOverlapReview from './TimeOverlapReview.vue'

const emit = defineEmits<{ select: [item: TodoHabitItem] }>()
const store = useZhijiStore()
const today = store.todayStr
const filters = ['今日','本周','本月','本年','全部','自定义']
const filter = ref('本周')
const start = ref(shiftDateStr(today.value, -6))
const end = ref(today.value)
const free = ref(false)
const selected = ref('')
const range = computed(() => {
  const d = today.value
  if (filter.value === '自定义') return [start.value, end.value]
  if (filter.value === '全部') return ['', d]
  const period = filter.value === '本周' ? '周复盘' : filter.value === '本月' ? '月度总结' : filter.value === '本年' ? '年度复盘' : '日复盘'
  return [periodRange(period, d)[0], d]
})
watch([range, free], () => selected.value = '')
const logs = computed(() => store.liveSession.value ? [store.liveSession.value, ...store.focusSessions.value] : store.focusSessions.value)
const stats = computed(() => summarize(logs.value, range.value[0], range.value[1], free.value))
const from = computed(() => range.value[0] || Object.keys(stats.value.days).sort()[0] || today.value)
const days = computed(() => Math.max(1, 1 + (Date.parse(range.value[1]) - Date.parse(from.value)) / 86400000))
const bars = computed(() => {
  const step = days.value > 1096 ? 4 : days.value > 35 || filter.value === '本年' ? 7 : 10
  const map = new Map<string,number>()
  const to = range.value[1]
  for (let d = from.value; d <= to && map.size < 50;) {
    const key = d.slice(0,step)
    map.set(key, 0)
    if (step === 10) d = shiftDateStr(d, 1)
    else if (step === 7) d = shiftDateStr(key + '-28',4)
    else d = String(Number(key)+1) + '-01-01'
  }
  for (const [d, sec] of Object.entries(stats.value.days)) {
    const key = d.slice(0,step)
    map.set(key, (map.get(key) ?? 0) + sec)
  }
  const peak = Math.max(1, ...map.values())
  return [...map].map(([key, sec], i) => ({
    key, sec, height:sec / peak * 100, label:map.size > 12 && i % 5 ? '' : step === 4 ? key.slice(-2) + '年' : Number(key.slice(-2)) + (step === 7 ? '月' : '日')
  }))
})
const detail = computed(() => selected.value
  ? summarize(logs.value, [range.value[0],selected.value].sort()[1], [range.value[1],selected.value + '~'].sort()[0], free.value)
  : stats.value)
const rows = computed(() => detail.value.rows.map(r => {
  const item = store.todoHabits.value.find(h => h.id === r.id)
  return { ...r, item, color:item?.color ?? '#879caa', pct:r.seconds / detail.value.total * 100 }
}))
const donut = computed(() => {
  let at = 0
  return 'conic-gradient(' + rows.value.map(r => r.color + ' ' + at + '% ' + (at += r.pct) + '%').join(',') + ')'
})
const goals = computed(() => {
  let hit = 0
  let count = 0
  for (const plan of store.todoHabits.value) {
    const min = plan.timing?.goalMinutes
    if (!min) continue
    const totals = store.planDays.value.get(plan.id) ?? {}
    for (const d of Object.keys(totals)) {
      if (d < from.value || d > range.value[1]) continue
      count++
      if (totals[d] >= min * 60) hit++
    }
  }
  return count ? Math.round(100 * hit / count) + '%' : '—'
})
</script>

<template>
  <div class="plan-stats">
    <TimeOverlapReview/>
    <nav><button v-for="f in filters" :key="f" :aria-pressed="filter === f" @click="filter = f">{{ f }}</button></nav>
    <div v-if="filter === '自定义'" class="dates">
      <ZhDatePicker v-model="start" min-width="0" aria-label="起始日期" :clearable="false"/>至
      <ZhDatePicker v-model="end" min-width="0" aria-label="截止日期" :clearable="false" align="right"/>
    </div>
    <p v-if="range[0] > range[1]">截止日期不能早于起始日期</p>
    <template v-else>
      <section :class="stats.total ? 'zh-card summary' : 'idle'">
        <div class="line">{{ free ? '全部专注' : '计划总用时' }}
          <label>含其他专注 <input type="checkbox" class="todo-toggle" v-model="free"></label>
        </div>
        <h2 v-if="stats.total">{{ duration(stats.total) }}</h2>
        <div v-if="stats.total" class="metrics">
          <span><b>{{ stats.count }}</b>计时次数</span>
          <span><b>{{ duration(Math.round(stats.total / days)) }}</b>日均用时</span>
          <span v-if="stats.rows.some(r=>r.id)"><b>{{ stats.rows.filter(r=>r.id).length }}</b>计划数</span>
          <span v-if="goals!=='—'" title="已保存且有目标的计时日中达到目标的比例"><b>{{ goals }}</b>计时日达标</span>
        </div>
      </section>
      <section v-if="bars.length > 1 && stats.total" class="zh-card">
        <div class="line"><h3>投入趋势</h3><small>{{ selected ? selected + ' · ' + duration(detail.total) : '点击柱形查看分配' }}</small></div>
        <div class="bars">
          <button v-for="bar in bars" :key="bar.key" :title="bar.key + ' ' + duration(bar.sec)" :aria-label="bar.key + ' ' + duration(bar.sec)"
            :aria-pressed="selected === bar.key" @click="selected = selected === bar.key ? '' : bar.key">
            <i :style="{height:bar.height+'%'}"/><small>{{ bar.label }}</small>
          </button>
        </div>
      </section>
      <p v-if="!stats.total" class="zh-quiet-empty">这个时段还没有{{ free ? '' : '计划' }}用时记录</p>
      <section v-else class="zh-card">
        <div class="line"><h3>时间分配</h3><button v-if="selected" @click="selected = ''">查看全部</button></div>
        <p v-if="!rows.length">这个时段还没有{{ free ? '' : '计划' }}用时记录</p>
        <div v-else class="allocation">
          <div class="donut" :style="{background:donut}"><div><strong>{{ duration(detail.total) }}</strong><small>{{ selected || filter }}</small></div></div>
          <div class="ranking">
            <button v-for="r in rows" :key="r.id" :disabled="!r.item" @click="r.item && emit('select',r.item)">
              <i :style="{background:r.color}"/><TodoGlyph v-if="r.item" :icon="r.item.icon"/>
              <span class="plan-title">{{ r.item?.title || r.title }}</span><b>{{ duration(r.seconds) }}</b><small>{{ Math.round(r.pct) }}%</small>
            </button>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.plan-stats { max-width:860px; margin:auto; display:grid; gap:14px; font-size:14px; font-variant-numeric:tabular-nums; }
nav,.line,.dates,label,.metrics,.bars,.ranking button { display:flex; align-items:center; justify-content:space-between; }
nav button { min-height:38px; padding:0 clamp(5px,2vw,15px); border-radius:12px; color:var(--zh-muted); }
nav button[aria-pressed=true] { color:var(--zh-on-accent); background:var(--zh-accent); }
.dates { gap:6px; }
.dates > div { flex:1; }
section { min-width:0; padding:18px; }
.idle { padding:4px 8px; color:var(--zh-muted); }
.idle label { font-size:14px; }
@media (max-width:768px) {
  nav button, .line label { min-height:44px; }
  .metrics { flex-wrap:wrap; row-gap:12px; }
  .metrics > span { flex:1 0 86px; }
}
label,small,p,.metrics { font-size:12px; color:var(--zh-muted); gap:6px; }
.summary { background:linear-gradient(130deg,var(--zh-accent-soft),var(--zh-panel) 85%); }
h2 { font-size:30px; margin:6px 0 18px; color:var(--zh-accent-deep); }
h3 { font-size:16px; }
.metrics { text-align:center; border-top:1px solid var(--zh-divider); padding-top:16px; }
.metrics b { display:block; color:var(--zh-ink); font-size:15px; margin-bottom:5px; }
.bars { margin:20px 0 26px; height:130px; align-items:end; border-bottom:1px solid var(--zh-border); }
.bars button { flex:1; position:relative; height:100%; display:flex; align-items:end; justify-content:center; }
.bars i { width:65%; max-width:34px; background:var(--zh-accent); min-height:2px; border-radius:6px 6px 0 0; }
.bars button[aria-pressed=true] i,.bars button:hover i { background:var(--zh-accent-deep); }
.bars small { position:absolute; top:105%; white-space:nowrap; }
.allocation { display:grid; gap:16px; margin-top:18px; align-items:center; }
.donut,.donut div { display:grid; place-items:center; border-radius:50%; margin:auto; width:158px; height:158px; }
.donut div { width:124px; height:124px; background:var(--zh-panel); align-content:center; gap:4px; }
.ranking button { width:100%; gap:8px; text-align:left; min-height:48px; border-bottom:1px solid var(--zh-divider); opacity:1; }
.ranking .plan-title { flex:1; overflow-wrap:anywhere; }
.ranking small { width:34px; text-align:right; }
.ranking i { width:8px; height:8px; border-radius:50%; }
p { padding:28px 0; text-align:center; font-size:14px; }
@container(min-width:630px){ .allocation { grid-template-columns:1fr 2fr; } }
</style>
