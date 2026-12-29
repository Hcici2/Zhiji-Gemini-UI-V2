<script setup lang="ts">
import { computed } from 'vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { byDay, duration } from '../utils/planTime'
import { shiftDateStr } from '../utils/date'
import ZhIcon from './ZhIcon.vue'

const store = useZhijiStore()
const { activePlan, todayStr: today, liveSession } = store
const records = computed(() => store.focusSessions.value
  .filter(log => !log.conflictPending && (!activePlan.value || log.todoId === activePlan.value.id))
  .sort((a,b) => b.startedAt - a.startedAt))
const days = computed(() => {
  const plan = activePlan.value
  const saved = plan ? store.planDays.value.get(plan.id) : store.focusSecondsByDate.value
  const running = liveSession.value ? byDay(liveSession.value) : {}
  return Array.from({ length:7 }, (_, i) => {
    const day = shiftDateStr(today.value, i - 6)
    return { day, seconds:(saved?.[day] ?? 0) + (running[day] ?? 0) }
  })
})
const peak = computed(() => Math.max(1, ...days.value.map(d => d.seconds)))
const spent = computed(() => days.value[6].seconds)
const goal = computed(() => (activePlan.value?.timing?.goalMinutes ?? 0) * 60)
const weekTotal = computed(() => days.value.reduce((n,d) => n + d.seconds, 0))
function time(ms: number) {
  return new Date(ms).toTimeString().slice(0,5)
}
</script>

<template>
  <aside class="timer-overview" aria-label="计时概览">
    <div class="line">
      <h3>{{ activePlan ? '今日计划用时' : '今日全部专注' }}</h3>
      <span v-if="goal">目标 {{ duration(goal) }}</span>
    </div>
    <strong>{{ duration(spent) }}</strong>
    <div v-if="goal" class="track"><i :style="{width: Math.min(100, spent / goal * 100) + '%'}"/></div>
    <div class="line trend"><h3>近 7 天</h3><span>共 {{ duration(weekTotal) }}</span></div>
    <div class="chart">
      <div v-for="d in days" :key="d.day" :title="d.day + ' · ' + duration(d.seconds)">
        <i :style="{height:d.seconds / peak * 100 + '%'}"/>
        <span>{{ d.day === today ? '今天' : Number(d.day.slice(-2)) + '日' }}</span>
      </div>
    </div>
    <h3 class="history"><ZhIcon name="history" :size="16"/>最近记录</h3>
    <div v-for="log in records.slice(0,3)" :key="log.id" class="line record">
      <div>
        <b>{{ activePlan ? log.date : log.taskText }}</b>
        <span>{{ time(log.startedAt) }} – {{ time(log.endedAt) }} · {{ log.mode === 'stopwatch' ? '正计时' : '倒计时' }}</span>
      </div>
      <b>{{ duration(log.effectiveSeconds) }}</b>
    </div>
    <p v-if="!records.length">保存后可在这里查看最近三次计时。</p>
  </aside>
</template>

<style scoped>
.timer-overview { text-align:left; min-width:0; }
h3 { margin:0; display:flex; align-items:center; gap:7px; font-size:14px; font-weight:600; }
span, p { font-size:12px; color:var(--zh-muted); }
p { margin-top:14px; }
.line { display:flex; justify-content:space-between; align-items:center; gap:10px; }
strong { display:block; font-size:24px; color:var(--zh-accent-deep); margin:6px 0; }
.track { height:5px; border-radius:5px; background:var(--zh-field); overflow:hidden; }
i { display:block; min-height:3px; height:100%; background:var(--zh-accent); }
.trend,.history { margin-top:22px; }
.chart { height:66px; display:flex; justify-content:space-between; margin:14px 0 46px; }
.chart div { position:relative; width:12%; display:flex; align-items:end; justify-content:center; }
.chart i { width:64%; border-radius:5px 5px 2px 2px; }
.chart div:not(:last-child) i { background:color-mix(in srgb,var(--zh-accent) 45%,var(--zh-panel)); }
.chart span { position:absolute; top:calc(100% + 6px); white-space:nowrap; }
.record { padding:9px 0; border-bottom:1px solid var(--zh-divider); }
.record:last-child { border:none; }
.record div { min-width:0; }
.record b { display:block; white-space:nowrap; font-size:13px; font-weight:550; overflow:hidden; text-overflow:ellipsis; }
.record > b { flex-shrink:0; }
</style>
