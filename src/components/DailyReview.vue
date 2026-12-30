<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import ZhIcon from './ZhIcon.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { duration, summarize } from '../utils/planTime'
import { hasNoteContent } from '../utils/today'

const props = defineProps<{ expanded?: boolean }>()
const store = useZhijiStore()
const text = defineModel<string>('draft',{ default:'' })
const input = ref<HTMLTextAreaElement>()
const writing = ref(false)
const failed = ref(false)
const today = store.todayStr
const completed = computed(() => store.getTodoHabitsForDate(today.value).filter(t => t.completedDates[today.value]))
const notes = computed(() => store.knowledgeNotes.value.filter(n => n.archiveDate === today.value && hasNoteContent(n)))
const recorded = computed(() => store.reviewsByDate.value.get(today.value) ?? [])
const time = computed(() => summarize(store.focusSessions.value, today.value, today.value))
const facts = computed(() => completed.value.length || notes.value.length || time.value.total)
const quiet = computed(() => !props.expanded && !writing.value && !facts.value && !recorded.value.length)
watch(store.currentWorkspace, () => {
  text.value = ''
  writing.value = failed.value = false
})
async function write() {
  writing.value = true
  await nextTick()
  input.value?.focus()
}
function save() {
  if (!text.value.trim()) return
  failed.value = !store.saveDayNote(text.value)
  if (!failed.value) {
    text.value = ''
    writing.value = false
  }
}
</script>

<template>
  <button v-if="quiet" class="review-link" @click="write">
    <ZhIcon name="pen" :size="16"/>{{ text ? '继续写复盘' : '写复盘' }}
  </button>
  <section v-else class="zh-card day-review" :class="{home:!expanded}" aria-label="今日复盘">
    <header>
      <h2>{{ expanded ? '今天的足迹' : '今日复盘' }}</h2>
      <button v-if="expanded || writing" class="write" @click="store.openNewReviewModal()"><ZhIcon name="file-text" :size="16"/>{{ expanded ? '写复盘' : '完整复盘' }}</button>
      <button v-else class="write" @click="write"><ZhIcon name="pen" :size="16"/>{{ text ? '继续写' : '写一句' }}</button>
    </header>
    <div v-if="facts" class="footprints">
      <button v-if="completed.length" @click="store.openPlanDay()">完成 <b>{{ completed.length }}</b> 项</button>
      <span v-if="time.total">计划用时 <b>{{ duration(time.total) }}</b></span>
      <button v-if="notes.length" @click="store.openLibrary()">记录 <b>{{ notes.length }}</b> 条</button>
    </div>
    <div v-if="expanded && (completed.length || notes.length)" class="footprint-items">
      <button v-for="item in completed" :key="item.id" class="zh-pill zh-pill-green" @click="store.openPlanDay(today,item.id)">
        <ZhIcon name="check" :size="14"/> {{ item.title }}
      </button>
      <button v-for="n in notes" :key="n.id" class="zh-pill zh-pill-neutral" @click="store.openKnowledge(n.id)">
        <ZhIcon :name="n.project ? 'folder' : 'book'" :size="14"/> {{ store.getNoteDisplayTitle(n) }}
      </button>
    </div>
    <form v-if="expanded || writing" @submit.prevent="save">
      <textarea ref="input" class="zh-input" rows="2" placeholder="今天最想记住的一件事…" aria-label="一句话复盘" maxlength="800"
        v-model="text" @keydown.ctrl.enter.prevent="!$event.isComposing && save()" @keydown.meta.enter.prevent="!$event.isComposing && save()"
        @keydown.esc="!$event.isComposing && (writing = false)"/>
      <p v-if="failed" role="alert">未能保存，内容已保留。请检查可用空间后重试。</p>
      <div class="actions">
        <button v-if="!expanded" class="write" type="button" @click="writing=false">收起</button>
        <button class="zh-btn-primary" :disabled="!text.trim()">{{ failed ? '重试' : '记下来' }}</button>
      </div>
    </form>
    <button v-for="review in recorded.slice(0,expanded ? 3 : 1)" class="record" :key="review.id" @click="store.openReviewDetail(review.id)">
      <ZhIcon name="history" :size="16"/><span>{{ review.title }}</span><ZhIcon name="chevron-right"/>
    </button>
  </section>
</template>

<style scoped>
.day-review { padding:var(--zh-content-pad); min-width:0; }
.home { padding-block:12px 14px; }
header,.footprints,.actions,.record,.write,.footprint-items,.review-link { display:flex; gap:8px; align-items:center; }
header { justify-content:space-between; }
h2 { font-size:18px; }
button:not([class]),.write,.record,.review-link { padding:0; border:0; background:none; color:inherit; font-size:inherit; }
.write,.review-link { color:var(--zh-accent-deep); font-size:14px; font-weight:550; min-height:40px; white-space:nowrap; }
.review-link { gap:5px; }
.footprints { color:var(--zh-muted); font-size:14px; gap:0 16px; flex-wrap:wrap; }
.footprints button,.footprints span { min-height:36px; display:flex; align-items:center; gap:5px; }
.footprints b { color:var(--zh-ink); font-weight:600; }
.footprint-items { flex-wrap:wrap; }
.footprint-items button { border:0; max-width:100%; white-space:normal; overflow-wrap:anywhere; min-height:36px; padding:6px 12px; }
form { margin-top:10px; }
form textarea.zh-input { display:block; min-height:72px; resize:vertical; width:100%; padding:12px; }
.actions { justify-content:flex-end; margin-top:10px; gap:18px; }
[role=alert] { color:var(--zh-danger); font-size:14px; margin-top:8px; }
.record { width:100%; min-height:44px; font-size:14px; }
.footprints~.record,form~.record,.record+.record { margin-top:8px; padding-top:8px; border-top:1px solid var(--zh-divider); }
.record span { flex:1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; text-align:left; }
.record:hover,.write:hover,.review-link:hover { color:var(--zh-accent); }
@media(max-width:768px) {
 .home { padding-block:6px 10px; }
 .footprints { gap:0 12px; font-size:13px; }
 .write,.review-link,.footprints button { min-height:44px; }
 .review-link { font-size:14px; }
}
</style>
