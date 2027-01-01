<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, ref, watch } from 'vue'
import ZhIcon from '../components/ZhIcon.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { askConfirm } from '../composables/useConfirmDialog'
import { readStorageJson, removeStorageKey, writeStorageJson } from '../services/storageService'
import { parseLocalDate } from '../utils/date'
import { duration } from '../utils/planTime'
import { footprintText, reviewClock, reviewDay, type Footprint, type FootprintGroup } from '../utils/reviewDay'

const ReviewArchive = defineAsyncComponent(() => import('./ReviewArchive.vue'))
const store = useZhijiStore()
const { todayStr: today, reviewArchiveOpen: archive } = store
const day = ref(today.value)
const dateLabel = computed(() => {
  const d = parseLocalDate(day.value)
  return (d.getMonth()+1) + '月' + d.getDate() + '日 · 周' + '日一二三四五六'[d.getDay()]
})
const summary = computed(() => reviewDay(day.value,store.todoHabits.value,store.focusSessions.value,
  store.knowledgeNotes.value,store.attachments.value))
const entries = computed(() => store.reviewsByDate.value.get(day.value) ?? [])
const expanded = ref<string[]>([])
const text = ref('')
const question = ref('')
const tomorrow = ref('')
const showQuestion = ref(false)
const showTomorrow = ref(false)
const writing = ref<HTMLTextAreaElement>()
const problemField = ref<HTMLTextAreaElement>()
const nextField = ref<HTMLTextAreaElement>()
const failed = ref(false)
const draftFailed = ref(false)
// 选中时保存可读的文字副本，后续更名、移动或删除原件不会改变已选内容。
const quotes = ref(new Map<string,string>())
const hasDraft = computed(() => !!(text.value.trim() || question.value.trim() ||
  tomorrow.value.trim() || quotes.value.size))
const icons = { '计划':'check-square', '项目进展':'folder', '阅读与记录':'book' } as const

function reset() {
  text.value = question.value = tomorrow.value = ''
  showQuestion.value = showTomorrow.value = failed.value = false
  quotes.value.clear()
  if (day.value !== today.value) expanded.value = []
  day.value = today.value
}
interface Draft {
  date:string
  text:string
  question:string
  tomorrow:string
  quotes:[string,string][]
}
function restoreDraft() {
  reset()
  draftFailed.value = false
  expanded.value = []
  const draft = readStorageJson<Draft>(store.dayDraftKey.value).data
  if (!draft || !/^\d{4}-\d{2}-\d{2}$/.test(draft.date) ||
    ![draft.text,draft.question,draft.tomorrow].every(s => typeof s === 'string') ||
    !Array.isArray(draft.quotes) || !draft.quotes.every(row => Array.isArray(row) &&
      row.length === 2 && row.every(s => typeof s === 'string'))) return
  text.value = draft.text
  question.value = draft.question
  tomorrow.value = draft.tomorrow
  showQuestion.value = !!draft.question
  showTomorrow.value = !!draft.tomorrow
  quotes.value = new Map(draft.quotes)
  if (hasDraft.value) day.value = draft.date
}
restoreDraft()
watch([store.dayDraftKey,store.dayDraftReset], () => {
  archive.value = false
  restoreDraft()
}, { flush:'sync' })
watch([text,question,tomorrow,() => [...quotes.value]], () => {
  const key = store.dayDraftKey.value
  const result = hasDraft.value ? writeStorageJson(key,{
    date:day.value, text:text.value, question:question.value, tomorrow:tomorrow.value, quotes:[...quotes.value]
  } satisfies Draft) : removeStorageKey(key)
  draftFailed.value = !result.ok
})
async function discard() {
  if (await askConfirm({title:'放弃这份草稿？',message:'将清除本次输入和引用，原计划、资料和已保存的复盘都会保留。',
    confirmText:'放弃草稿',tone:'danger'})) reset()
}
// 跨过午夜时，已有内容仍记在动笔当天。
watch([today,hasDraft], () => { if (!hasDraft.value && day.value !== today.value) reset() })
async function focusExtra(kind:'question'|'tomorrow') {
  if (kind === 'question') showQuestion.value = true
  else showTomorrow.value = true
  await nextTick()
  const field = kind === 'question' ? problemField.value : nextField.value
  field?.focus()
}
function select(group:FootprintGroup,row:Footprint) {
  if (quotes.value.has(row.key)) quotes.value.delete(row.key)
  else quotes.value.set(row.key,footprintText(group,row))
}
function toggle(group:string) {
  expanded.value = expanded.value.includes(group) ? expanded.value.filter(g => g !== group) : [...expanded.value,group]
}
function open(item:Footprint) {
  if (item.source?.kind === 'plan') store.openPlanDay(day.value,item.source.id)
  if (item.source?.kind === 'note') store.openKnowledge(item.source.id)
}
function save() {
  if (!hasDraft.value) return
  failed.value = !store.saveDayNote(text.value,{
    date:day.value, question:question.value, tomorrow:tomorrow.value, quotes:[...quotes.value.values()]
  })
  if (!failed.value) {
    reset()
    writing.value?.blur()
    window.scrollTo(0,0)
  }
}
</script>

<template>
  <ReviewArchive v-if="archive"/>
  <div v-else class="review-day" :class="{single:!summary.groups.length}">
    <header class="day-head zh-root-head">
      <h1>复盘</h1>
      <time :datetime="day">{{ dateLabel }}</time>
      <button v-if="store.reviews.value.length" class="zh-btn-soft history" @click="store.showReviewArchive(true)">
        <ZhIcon name="history" :size="17"/>历史复盘
      </button>
    </header>

    <div class="day-columns">
      <div class="journal">
        <details v-if="store.editorDrafts.value.length" class="long-drafts">
          <summary>本机长文草稿 · {{ store.editorDrafts.value.length }}</summary>
          <button v-for="draft in store.editorDrafts.value" :key="draft.editingId ?? 'new'" type="button"
            @click="draft.editingId ? store.openEditReviewModal(draft.editingId) : store.openNewReviewModal()">
            <span>{{ draft.title || draft.sections.find(s => s.content)?.content.slice(0,36) || '未命名复盘' }}</span>
            <small>{{ draft.date }}</small>
            <ZhIcon name="chevron-right" :size="16"/>
          </button>
        </details>
        <form class="zh-card paper" @submit.prevent="save"
          @keydown.ctrl.enter.prevent="!$event.isComposing && save()" @keydown.meta.enter.prevent="!$event.isComposing && save()">
          <div class="line">
            <h2><ZhIcon name="pen" :size="18"/>{{ day === today ? '写下今天' : '继续写 ' + day }}</h2>
            <button v-if="!hasDraft" type="button" class="plain long" @click="store.openNewReviewModal({ date:day })">
              {{ store.editorDrafts.value.some(d => !d.editingId) ? '继续长文' : '写长文' }}<ZhIcon name="chevron-right" :size="15"/>
            </button>
            <button v-else type="button" class="plain discard" aria-label="放弃草稿" title="放弃草稿" @click="discard">
              <ZhIcon name="trash" :size="16"/>
            </button>
          </div>
          <textarea ref="writing" class="reflection" v-model="text" maxlength="2000" rows="4"
            aria-label="今天的记录" placeholder="今天最想记住的一件事…"/>
          <label v-if="showQuestion" class="extra">遇到的问题
            <textarea ref="problemField" v-model="question" placeholder="哪里不太顺利？" rows="2" maxlength="800"/>
          </label>
          <label v-if="showTomorrow" class="extra">明天想做
            <textarea ref="nextField" v-model="tomorrow" placeholder="明天想从哪一步开始？" rows="2" maxlength="800"/>
          </label>
          <details v-if="quotes.size" class="included">
            <summary>已选 {{ quotes.size }} 条足迹</summary>
            <div v-for="[key,value] in quotes" :key="key" class="quote">
              <span>{{ value }}</span>
              <button class="plain" type="button" :aria-label="'移除 ' + value" @click="quotes.delete(key)"><ZhIcon name="close" :size="16"/></button>
            </div>
          </details>
          <p v-if="failed" role="alert">保存失败，输入和已选足迹已保留。请检查存储空间后重试。</p>
          <p v-else-if="draftFailed" role="alert">本机草稿未能更新，请检查存储空间。离开前请先保存或复制内容。</p>
          <footer class="tools">
            <button type="button" v-if="!showQuestion" class="plain" @click="focusExtra('question')"><ZhIcon name="plus" :size="15"/>问题</button>
            <button type="button" v-if="!showTomorrow" class="plain" @click="focusExtra('tomorrow')"><ZhIcon name="plus" :size="15"/>明天</button>
            <button class="zh-btn-primary save" :disabled="!hasDraft">{{ failed ? '重试' : '记下来' }}</button>
          </footer>
        </form>

        <section v-if="entries.length" class="written" aria-label="当日复盘">
          <h2>{{ day === today ? '今天写过的' : '当天写过的' }}</h2>
          <button v-for="entry in entries" :key="entry.id" class="entry" @click="store.openReviewDetail(entry.id)">
            <ZhIcon :name="entry.pinned ? 'pin' : 'file-text'" :size="17"/>
            <span>{{ entry.title }}</span><small>{{ reviewClock(entry.createdAt) || entry.period }}</small>
            <ZhIcon name="chevron-right" :size="15"/>
          </button>
        </section>
      </div>
      <section v-if="summary.groups.length" class="zh-card traces">
        <div class="line">
          <h2>{{ day === today ? '今日足迹' : '当天足迹' }}</h2>
          <button type="button" class="plain select-all" v-if="quotes.size" @click="writing?.focus()">回到书写 · {{ quotes.size }}</button>
          <small v-else>点 ＋ 引用</small>
        </div>
        <section v-for="group in summary.groups" :key="group.name" class="group">
          <header>
            <ZhIcon :name="icons[group.name]" :size="17"/><h3>{{ group.name }}</h3>
            <template v-if="group.name === '计划'">
              <small v-if="summary.completed">完成 {{ summary.completed }} 项</small>
              <small v-if="summary.total">{{ duration(summary.total) }}</small>
            </template>
          </header>
          <div class="trace" v-for="item in group.rows.slice(0,expanded.includes(group.name) ? undefined : 3)" :key="item.key">
            <button class="source" :disabled="!item.source" @click="open(item)">
              <strong>{{ item.title }}</strong>
              <small>{{ item.detail }}</small>
            </button>
            <button class="pick" :aria-pressed="quotes.has(item.key)" :aria-label="'引用 ' + item.title"
              @click="select(group,item)">
              <ZhIcon :name="quotes.has(item.key) ? 'check' : 'plus'" :size="16"/>
            </button>
          </div>
          <button v-if="group.rows.length > 3" class="plain more" :aria-expanded="expanded.includes(group.name)"
            @click="toggle(group.name)">{{ expanded.includes(group.name) ? '收起' : '查看全部 ' + group.rows.length + ' 条' }}
            <ZhIcon name="chevron-down" :size="14"/>
          </button>
        </section>
      </section>
    </div>
  </div>
</template>

<style scoped>
.review-day { max-width:1120px; margin:auto; color:var(--zh-ink); --gutter:var(--zh-content-pad); }
.review-day.single { max-width:740px; }
.day-head,.line,h2,.plain,.entry,.tools,.quote,.group header,.trace { display:flex; align-items:center; gap:12px; }
.day-head { gap:16px; }
time { font-size:15px; color:var(--zh-ink-secondary); }
.history,.save,.line>small,.line>.plain { margin-left:auto; }
.day-columns { display:grid; grid-template-columns:minmax(0,1.22fr) minmax(0,1fr); gap:22px; align-items:start; }
.single .day-columns { grid-template-columns:minmax(0,1fr); }
.paper,.traces { padding:12px var(--gutter) 16px; min-width:0; }
.journal { min-width:0; }
.long-drafts { margin-bottom:12px; padding:0 var(--gutter); background:var(--zh-accent-soft); border-radius:16px; font-size:14px; }
.long-drafts summary { line-height:44px; color:var(--zh-accent-deep); cursor:pointer; }
.long-drafts button { display:flex; align-items:center; gap:8px; width:100%; min-height:44px; border:0; border-top:1px solid var(--zh-divider); background:none; color:var(--zh-ink); text-align:left; }
.long-drafts span { flex:1; white-space:nowrap; text-overflow:ellipsis; overflow:hidden; }
.long-drafts small { color:var(--zh-ink-secondary); }
.paper { background:linear-gradient(160deg,var(--zh-accent-soft),transparent 122px),var(--zh-panel); }
.paper:focus-within { border-color:var(--zh-accent); }
.line { min-height:44px; }
h2 { font-size:18px; gap:8px; }
h2 svg,.entry>svg:first-child { color:var(--zh-accent-deep); }
.plain,.entry,.source,.pick { border:0; background:none; padding:0; text-align:left; min-height:40px; }
.plain { color:var(--zh-accent-deep); font-size:14px; gap:4px; font-weight:550; }
.plain.discard { color:var(--zh-muted); width:44px; justify-content:center; margin-right:-6px; }
.tools { border-top:1px solid var(--zh-divider); padding-top:12px; gap:18px; }
.save { min-width:90px; }
textarea { display:block; width:100%; field-sizing:content; max-height:42dvh; padding:8px 0; margin-bottom:8px; color:var(--zh-ink); background:transparent; border:none; outline:none; resize:vertical; font:inherit; font-size:16px; line-height:1.85; }
textarea::placeholder { color:var(--zh-muted); }
.reflection { min-height:152px; }
.extra { display:block; font-size:14px; color:var(--zh-accent-deep); border-top:1px solid var(--zh-divider); padding-top:14px; }
.extra:focus-within { border-color:var(--zh-accent); }
.extra textarea { min-height:72px; }
.included { margin:0 0 12px; background:var(--zh-accent-soft); border-radius:14px; font-size:14px; padding:0 12px; }
summary { color:var(--zh-accent-deep); cursor:pointer; line-height:44px; }
.quote { padding:6px 0; line-height:1.7; border-top:1px solid var(--zh-divider); overflow-wrap:anywhere; }
.quote span,.entry span { flex:1; min-width:0; }
.quote button { width:40px; justify-content:center; }
[role=alert] { color:var(--zh-danger); font-size:14px; margin:8px 0; }
.written { margin:26px 6px 0; }
.written h2 { margin-bottom:8px; }
.entry { color:var(--zh-ink); width:100%; font-size:15px; min-height:54px; }
.entry+.entry { border-top:1px solid var(--zh-divider); }
.entry span { white-space:nowrap; text-overflow:ellipsis; overflow:hidden; }
small,.entry svg:last-child { color:var(--zh-muted); font-size:14px; }
.group header { gap:8px; color:var(--zh-accent-deep); margin:14px 0 4px; }
h3 { font-size:15px; margin-right:auto; }
.group+.group { margin-top:12px; padding-top:4px; border-top:1px solid var(--zh-divider); }
.source { display:grid; flex:1; gap:3px; padding:10px 0; color:var(--zh-ink); min-width:0; overflow-wrap:anywhere; line-height:1.55; }
.source strong,.source small { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
.source strong { font-size:15px; font-weight:550; }
.source:disabled { opacity:1; cursor:default; }
.pick { display:grid; place-items:center; flex:none; width:44px; height:44px; color:var(--zh-accent-deep); margin-right:-4px; }
.pick svg { padding:7px; box-sizing:content-box; background:var(--zh-accent-soft); border-radius:50%; }
.pick[aria-pressed=true] svg { background:var(--zh-accent); color:var(--zh-on-accent); }
.more { margin:auto; }
.more[aria-expanded=true] svg { transform:rotate(180deg); }
@media(hover:hover) {
 .source:enabled:hover strong,.entry:hover span,.plain:hover { color:var(--zh-accent-deep); text-decoration:underline; text-underline-offset:4px; }
 .pick:hover svg { box-shadow:var(--zh-accent-glow); }
}
@media(max-width:980px) {
 .day-columns { grid-template-columns:minmax(0,1fr); gap:16px; }
}
@media(max-width:768px) {
 .day-head { gap:12px; }
 time { font-size:14px; }
 .history,.plain,.tools button { min-height:44px; }
 .paper,.traces { padding-block:8px 12px; }
 .reflection { min-height:110px; }
 textarea { resize:none; }
 small { font-size:13px; }
 .written { margin:18px 4px 8px; }
 .group header { margin-top:8px; }
 .tools { padding-top:10px; }
}
@media(max-width:370px) {
 .day-head { gap:8px; }
 .history { font-size:13px; padding:0 10px; }
 .history svg { display:none; }
 .group header { flex-wrap:wrap; }
 .tools { gap:12px; }
}
</style>
