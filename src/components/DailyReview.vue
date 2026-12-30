<script setup lang="ts">
import { computed, ref } from 'vue'
import ZhIcon from './ZhIcon.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { duration, summarize } from '../utils/planTime'

defineProps<{ expanded?: boolean }>()
const store = useZhijiStore()
const text = ref('')
const today = store.todayStr
const plans = computed(() => store.getTodoHabitsForDate(today.value))
const completed = computed(() => plans.value.filter(t => t.completedDates[today.value]))
const notes = computed(() => store.knowledgeNotes.value.filter(n => n.archiveDate === today.value))
const recorded = computed(() => store.reviewsByDate.value.get(today.value) ?? [])
const time = computed(() => summarize(store.focusSessions.value, today.value, today.value))
function save() {
  if (store.saveDayNote(text.value)) text.value = ''
}
</script>

<template>
  <section class="zh-card day-review" aria-label="今日复盘">
    <header>
      <h2>{{ expanded ? '今天的足迹' : '今日复盘' }}</h2>
      <button class="write" @click="store.openNewReviewModal()"><ZhIcon name="pen" :size="16"/>写复盘</button>
    </header>
    <div class="footprints">
      <button @click="store.openPlanDay()">完成 <b>{{ completed.length }}</b> 项</button>
      <span>计划用时 <b>{{ duration(time.total) }}</b></span>
      <button @click="store.openLibrary()">记录 <b>{{ notes.length }}</b> 条</button>
    </div>
    <div v-if="expanded" class="footprint-items">
      <button v-for="item in completed" :key="item.id" class="zh-pill zh-pill-green" @click="store.openPlanDay(today,item.id)">
        <ZhIcon name="check" :size="14"/> {{ item.title }}
      </button>
      <button v-for="n in notes" :key="n.id" class="zh-pill zh-pill-neutral" @click="store.openKnowledge(n.id)">
        <ZhIcon :name="n.project ? 'folder' : 'book'" :size="14"/> {{ store.getNoteDisplayTitle(n) }}
      </button>
    </div>
    <form v-if="expanded" @submit.prevent="save">
      <textarea class="zh-input" rows="2" placeholder="今天最想记住的一件事…" aria-label="一句话复盘" maxlength="800" v-model="text"/>
      <button class="zh-btn-primary" :disabled="!text.trim()">记下来</button>
    </form>
    <button v-for="review in recorded.slice(0,expanded ? 3 : 1)" class="record" :key="review.id" @click="store.openReviewDetail(review.id)">
      <ZhIcon name="history" :size="16"/><span>{{ review.title }}</span><ZhIcon name="chevron-right"/>
    </button>
  </section>
</template>

<style scoped>
.day-review { padding:var(--zh-content-pad); min-width:0; }
header,.footprints,form,.record,.write,.footprint-items { display:flex; gap:8px; align-items:center; }
header { justify-content:space-between; }
h2 { font-size:18px; }
button:not([class]),.write,.record { padding:0; border:0; background:none; color:inherit; font-size:inherit; }
.write { color:var(--zh-accent-deep); font-size:14px; font-weight:600; min-height:38px; }
.footprints { color:var(--zh-muted); font-size:14px; gap:8px 20px; flex-wrap:wrap; margin:6px 0; }
.footprints b { color:var(--zh-ink); font-size:16px; }
.footprint-items { flex-wrap:wrap; }
.footprint-items button { border:0; max-width:100%; white-space:normal; overflow-wrap:anywhere; min-height:36px; padding:6px 12px; }
form { margin-top:16px; }
form textarea.zh-input { min-height:68px; resize:vertical; flex:1; min-width:0; padding:12px; }
.record { width:100%; margin-top:12px; padding-top:12px; border-top:1px solid var(--zh-divider); font-size:14px; }
.record span { flex:1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; text-align:left; }
@media(max-width:768px) {
 .footprints { gap:6px 12px; font-size:13px; }
 .write { min-height:44px; }
 form { align-items:stretch; flex-direction:column; }
}
</style>
