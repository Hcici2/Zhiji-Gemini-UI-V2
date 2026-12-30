<script setup lang="ts">
import { computed } from 'vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { buildFullYearHeatmapGrid, buildSixWeekMonthGrid, calculateStreaks } from '../utils/date'
import ZhSelect from './ZhSelect.vue'
import ZhIcon from './ZhIcon.vue'
import type { ReviewTopic } from '../types'

const store = useZhijiStore()
const year = defineModel<number>('year',{required:true})
const month = defineModel<number>('month',{required:true})
const years = computed(()=>store.availableYears.value.map(y=>({value:y,label:y+'年'})))
const reviews = computed(()=>store.reviews.value.filter(r=>r.date.startsWith(year.value+'-')))
const dates = computed(()=>[...new Set(reviews.value.map(r=>r.date))])
const words = computed(()=>reviews.value.reduce((n,r)=>n+r.wordCount,0))
const longest = computed(()=>calculateStreaks(dates.value,store.todayStr.value).longest)
const grid = computed(()=>buildFullYearHeatmapGrid(year.value))
const calendar = computed(()=>{
  const days = buildSixWeekMonthGrid(year.value,month.value)
  while (days.length && !days[days.length-7].inCurrentMonth) days.splice(-7)
  return days
})
const months = computed(()=>Array.from({length:12},(_,i)=>({
  month:i+1, count:reviews.value.filter(r=>Number(r.date.slice(5,7))===i+1).length
})))
const categories = computed(()=>{
  const topics = new Map<ReviewTopic,number>()
  const tags = new Map<string,number>()
  for (const r of reviews.value) {
    topics.set(r.topic,(topics.get(r.topic) ?? 0)+1)
    for (const tag of new Set(r.tags)) tags.set(tag,(tags.get(tag) ?? 0)+1)
  }
  return { topics:[...topics].sort((a,b)=>b[1]-a[1]), tags:[...tags].sort((a,b)=>b[1]-a[1]).slice(0,14) }
})
function label(day:string) {
  const list = store.reviewsByDate.value.get(day)
  return day + (list?.length ? ' · ' + list.length + ' 篇 · ' + list[0].title : ' · 补写复盘')
}
function open(day:string) {
  const entry = store.reviewsByDate.value.get(day)?.[0]
  if (entry) store.openReviewDetail(entry.id)
  else store.openNewReviewModal({date:day})
}
</script>

<template>
  <section class="year-report">
    <div class="year-head">
      <ZhSelect v-model="year" :options="years" aria-label="选择统计年份"/>
      <button v-if="reviews.length" class="archive" @click="store.openReviewHistory(year)">
        查看 {{ reviews.length }} 篇复盘<ZhIcon name="chevron-right" :size="15"/>
      </button>
    </div>
    <template v-if="reviews.length">
      <div class="zh-card yearly">
        <h2>复盘足迹</h2>
        <p class="summary">{{ dates.length }} 天有记录 · {{ words.toLocaleString() }} 字<span v-if="longest>1"> · 最长连续 {{ longest }} 天</span></p>
        <div class="heat">
          <div class="axis"><span v-for="m in 12" :key="m">{{ m }}月</span></div>
          <div class="weeks">
            <div v-for="(week,i) in grid.weeks" :key="i" class="week">
              <button v-for="cell in week" :key="cell.date" :disabled="!cell.inYear || cell.date>store.todayStr.value"
                :class="{outside:!cell.inYear}" :style="{background:'var(--zh-heat-'+store.getDateActivityLevel(cell.date)+')'}"
                :title="label(cell.date)" :aria-label="label(cell.date)" @click="open(cell.date)"/>
            </div>
          </div>
        </div>
        <div class="touch-year">
          <div class="months">
            <button v-for="m in months" :key="m.month" :aria-pressed="month===m.month"
              :class="{ marked:m.count }" @click="month=m.month">{{ m.month }}月</button>
          </div>
          <div class="days">
            <small v-for="s in '一二三四五六日'" :key="s">{{ s }}</small>
            <button v-for="c in calendar" :key="c.dateStr" :aria-label="label(c.dateStr)"
              :disabled="!c.inCurrentMonth || c.dateStr>store.todayStr.value"
              :class="{ outside:!c.inCurrentMonth,marked:store.reviewsByDate.value.has(c.dateStr) }"
              @click="open(c.dateStr)">{{ c.day }}</button>
          </div>
        </div>
        <small class="hint">点日期可阅读或补写复盘</small>
      </div>

      <div class="fields">
        <section class="zh-card">
          <h2>主题分布</h2>
          <button class="topic" v-for="[name,count] in categories.topics" :key="name"
            @click="store.openReviewHistory(year,name)">
            <span>{{ name }}</span>
            <i><b :style="{width:count/reviews.length*100+'%'}"/></i>
            <span>{{ count }} 篇</span>
            <small>{{ Math.round(count/reviews.length*100) }}%</small>
          </button>
        </section>
        <section v-if="categories.tags.length" class="zh-card">
          <h2>常用标签</h2>
          <div class="tags">
            <button v-for="[tag,n] in categories.tags" :key="tag" @click="store.openReviewHistory(year,'全部',tag)">
              {{ tag }} <small>{{ n }}</small>
            </button>
          </div>
        </section>
      </div>
    </template>
    <p v-else class="empty">{{ year }} 年还没有复盘</p>
  </section>
</template>

<style scoped>
.year-report { display:grid; gap:16px; grid-template-columns:minmax(0,1fr); }
.year-head,.archive,.weeks,.axis,.topic,.tags { display:flex; align-items:center; }
.year-head { justify-content:space-between; }
button { border:0; background:none; padding:0; color:var(--zh-accent-deep); font:inherit; font-size:14px; }
.archive { gap:6px; min-height:44px; }
.zh-card { padding:var(--zh-content-pad); min-width:0; }
h2 { font-size:18px; margin-bottom:12px; }
.summary,.empty,small { color:var(--zh-muted); font-size:14px; }
.empty { text-align:center; margin:58px 0; }
.summary { line-height:1.7; }
.hint { display:block; margin-top:14px; }
.heat { margin:18px 0; }
.axis { font-size:13px; color:var(--zh-muted); margin-bottom:8px; }
.axis span { flex:1; }
.weeks { gap:4px; }
.week { display:grid; flex:1; gap:4px; }
.week button { width:100%; height:15px; border-radius:4px; }
.week button:enabled:hover { outline:2px solid var(--zh-accent); }
.outside { visibility:hidden; }
.touch-year { display:none; }
.fields { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(360px,100%),1fr)); gap:18px; }
.topic { width:100%; gap:12px; min-height:44px; color:var(--zh-ink); }
.topic i { flex:1; height:8px; background:var(--zh-field); border-radius:12px; }
.topic b { display:block; height:100%; background:var(--zh-accent); border-radius:inherit; }
.topic small { width:42px; text-align:right; }
.tags { flex-wrap:wrap; gap:8px; }
.tags button { padding:10px 14px; background:var(--zh-accent-soft); border-radius:22px; overflow-wrap:anywhere; }
.tags small { margin-left:5px; }
@media(max-width:1050px),(pointer:coarse) {
 .heat { display:none; }
 .touch-year { display:block; }
 .months,.days { display:grid; grid-template-columns:repeat(6,1fr); }
 .months { border-bottom:1px solid var(--zh-divider); margin:10px 0; padding-bottom:10px; }
 .days { grid-template-columns:repeat(7,1fr); text-align:center; }
 .days small { padding:4px 0; }
 .touch-year button { min-height:42px; margin:1px; border-radius:12px; color:var(--zh-ink); }
 .touch-year .marked { color:var(--zh-accent-deep); background:var(--zh-accent-soft); font-weight:600; }
 .months button[aria-pressed=true] { background:var(--zh-accent); color:var(--zh-on-accent); }
 .touch-year button:disabled { opacity:.35; }
}
</style>
