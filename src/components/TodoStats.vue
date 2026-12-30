<script setup lang="ts">
import { computed } from 'vue'
import TodoGlyph from './TodoGlyph.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { calculateStreaks, shiftDateStr } from '../utils/date'
import { getWeekdayChineseLabel } from '../utils/lunarCalendar'

const store = useZhijiStore()
const days = computed(() => Array.from({ length: 7 }, (_, i) => {
  const date = shiftDateStr(store.todayStr.value, i - 6)
  const items = store.getTodoHabitsForDate(date)
  const done = items.filter(item => item.completedDates[date]).length
  return { date, done, total: items.length, rate: items.length ? done / items.length : 0 }
}))
const rate = computed(() => {
  const total = days.value.reduce((sum, d) => sum + d.total, 0)
  const done = days.value.reduce((sum, d) => sum + d.done, 0)
  return total ? Math.round(done / total * 100) + '%' : '—'
})
const ranking = computed(() => store.todoHabits.value.map(item => ({
  item, dates: Object.keys(item.completedDates).filter(date => item.completedDates[date] && date <= store.todayStr.value)
})).filter(row=>row.dates.length).sort((a, b) => b.dates.length - a.dates.length))
const streak = computed(() => calculateStreaks(ranking.value.flatMap(row => row.dates), store.todayStr.value))
</script>

<template>
  <p v-if="!ranking.length" class="zh-quiet-empty">还没有打卡记录</p>
  <div v-else class="stats">
    <section class="summary zh-card">
      <div v-if="rate !== '—'"><b>{{ rate }}</b>近7天完成率</div>
      <div><b>{{ streak.current }}天</b>连续打卡</div>
      <div><b>{{ streak.longest }}天</b>最长连续</div>
    </section>
    <section v-if="rate !== '—'" class="zh-card">
      <h2>近7天趋势</h2>
      <div class="trend">
        <div v-for="day in days" :key="day.date" :title="day.date">
          {{ day.total ? day.done + '/' + day.total : '—' }}
          <span><i :style="{ height: day.rate * 100 + '%' }"/></span>
          {{ day.date === store.todayStr.value ? '今天' : getWeekdayChineseLabel(day.date) }}
        </div>
      </div>
    </section>
    <section class="zh-card" :class="{ wide:rate === '—' }">
      <h2>累计打卡排行</h2>
      <div v-for="({item, dates}, i) in ranking" :key="item.id" class="rank">
        <span>{{ i + 1 }}</span><span><TodoGlyph :icon="item.icon"/></span><strong>{{ item.title }}</strong>{{ dates.length }}天
      </div>
    </section>
  </div>
</template>

<style scoped>
.stats { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
section { padding: 20px 16px; }
@container (min-width: 720px) {
  .stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .summary,.wide { grid-column: 1 / -1; }
  .trend span { height: 170px; }
}
.summary, .trend { display: flex; text-align: center; font-size: 13px; color: var(--zh-muted); }
.summary div, .trend div, strong { flex: 1; }
b { display: block; font-size: 24px; color: var(--zh-accent-deep); }
h2 { font-size: 16px; margin-bottom: 14px; }
.trend span { display: flex; align-items: end; height: 120px; width: 18px; margin: 8px auto; background: var(--zh-field); border-radius: 6px; }
.trend i { width: 100%; border-radius: inherit; background: var(--zh-accent); }
.rank { display: flex; align-items: center; padding: 10px 0; gap: 12px; }
.rank + .rank { border-top: 1px solid var(--zh-divider); }
.rank span:first-child, p { color: var(--zh-muted); }
.rank span + span { font-size: 20px; }
strong { overflow-wrap: anywhere; }
</style>
