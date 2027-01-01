<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import MaterialCover from './MaterialCover.vue'
import ZhIcon, { type ZhIconName } from './ZhIcon.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { formatDateTimeShort } from '../utils/date'
import { duration } from '../utils/planTime'
import { materialCaptions } from '../utils/materialCaptions'
import type { KnowledgeNote, ProjectFolderInfo } from '../types'
import type { ProjectEvent, projectFeed } from '../utils/project'

const props = defineProps<{ feed: ReturnType<typeof projectFeed>; project: KnowledgeNote }>()
const emit = defineEmits<{
  open: [event: ProjectEvent]
  result: [id: string, selected: boolean]
  rename: [note: KnowledgeNote]
  move: [note: KnowledgeNote]
  folder: [target?: ProjectFolderInfo]
  attach: [target?: ProjectFolderInfo]
  plan: []
  remove: [kind: 'noteIds' | 'todoIds', id: string, label: string]
}>()
const store = useZhijiStore()
const tabs = { timeline: '时间线', materials: '资料', tasks: '计划', results: '成果' }
const icons: Record<ProjectEvent['kind'], ZhIconName> = {
  进展:'pen', 问题:'alert', 想法:'lightbulb', 决定:'check', 复盘:'history',
  资料:'file-text', 计划:'check-square', 用时:'timer', 成果:'bookmark'
}
const empty = {
  timeline:'暂无记录',
  materials:'暂无资料',
  tasks:'暂无关联计划',
  results:'在时间线或资料中点击书签，把一份记录选为成果。'
}
const tab = defineModel<keyof typeof tabs>('view',{required:true})
const query = ref('')
const searching = ref(false)
const input = ref<HTMLInputElement>()
const type = ref<ProjectEvent['kind']>()
const actions = ref('')
const limit = ref(20)
const noteTitle = store.getNoteDisplayTitle
const folderId = ref('')
const folders = computed(() => props.project.project?.folders ?? [])
const folder = computed(() => folders.value.find(f => f.id === folderId.value))
const locations = computed(() => {
  const byId = new Map(folders.value.map(f => [f.id,f]))
  const location = new Map<string,ProjectFolderInfo>()
  const counts = new Map<string,number>()
  for (const event of props.feed.materials) {
    if (!('note' in event) || !local(event)) continue
    const id = props.project.project?.records?.[event.note.id]?.folderId
    const f = id && byId.get(id)
    if (!f) continue
    location.set(event.note.id,f)
    counts.set(f.id,(counts.get(f.id) ?? 0)+1)
  }
  return { location,counts }
})
const visibleFolders = computed(() => {
  if (tab.value !== 'materials' || folder.value) return []
  const q = query.value.trim().toLowerCase()
  return folders.value.filter(f => f.name.toLowerCase().includes(q))
})
const files = computed(() => new Map(store.attachments.value.map(file => [file.id, file])))
const captions = computed(()=>materialCaptions(store.attachments.value,store.positions.value))
function eventIcon(event:ProjectEvent):ZhIconName {
  if (event.kind==='资料' && 'note' in event && event.note.attachmentIds.length===1) {
    const kind = files.value.get(event.note.attachmentIds[0])?.fileType
    if (kind==='audio') return 'play'
    if (kind==='image' || kind==='video') return kind
    if (kind==='pdf') return 'book'
  }
  return icons[event.kind]
}
function preview(note: KnowledgeNote) {
  return note.attachmentIds.map(id => files.value.get(id)).find(f =>
    f?.fileType === 'image' && (f.hasCover || f.previewDataUrl?.startsWith('data:image/')))
}
function title(event: ProjectEvent) {
  if ('note' in event) return noteTitle(event.note)
  return event.kind === '用时' ? event.log.taskText : event.task.title
}
function marked(id: string) { return !!props.project.project?.records?.[id]?.resultAt }
function local(event: ProjectEvent) { return event.sources.some(p => p.id === props.project.id) }
function description(event: ProjectEvent) {
  if ('note' in event) {
    const n = event.note
    const body = n.body.trim()
    const rest = body.startsWith(n.title) ? body.slice(n.title.length).trim() : body
    if (rest) return rest.slice(0,180)
    if (n.attachmentIds.length===1) return captions.value.get(n.attachmentIds[0]) ?? ''
    return n.attachmentIds.length ? n.attachmentIds.length + ' 个附件' : ''
  }
  if (event.kind === '用时') return event.log.outcome
  const t = event.task
  const day = t.kind === 'todo' ? t.startDate : store.todayStr.value
  const state = t.completedDates[day] ? '已完成' : store.getTodoHabitStatus(t) === 'ended' ? '已结束' : t.kind === 'todo' ? '待完成' : '重复打卡'
  return t.startDate + ' · ' + state
}
const kinds = computed(() => [...new Set(props.feed.timeline.map(e => e.kind))])
const entries = computed(() => {
  const text = query.value.toLowerCase().trim()
  return props.feed[tab.value].filter((event,index,items) => {
    if (tab.value === 'materials' && 'note' in event) {
      const location = locations.value.location.get(event.note.id)
      if (folder.value ? location !== folder.value : !text && location) return false
    }
    // 刚保存就选为成果时合并相邻的相同原件，按类型筛选仍能查到原记录。
    const prior = items[index - 1]
    if (tab.value === 'timeline' && !type.value && !text && prior && 'note' in prior && 'note' in event
      && prior.note.id === event.note.id && prior.at - event.at < 60000) return false
    if (type.value && event.kind !== type.value) return false
    if (!text) return true
    const details = 'note' in event
      ? [event.note.body, event.note.sourceUrl, ...event.note.tags, ...event.note.marks?.map(m=>m.text) ?? [], ...event.note.attachmentIds.map(id => files.value.get(id)?.fileName)]
      : event.kind === '用时' ? [event.log.outcome,event.log.nextStep] : [event.task.note]
    return [title(event), event.kind, ...event.sources.map(noteTitle), ...details].join(' ').toLowerCase().includes(text)
  })
})
watch([tab, query, type, folderId, () => props.feed], () => { actions.value = ''; limit.value = 20 })
watch(kinds, values => { if (type.value && !values.includes(type.value)) type.value = undefined })
function selectTab(value: keyof typeof tabs) {
  tab.value = value
  type.value = undefined
  folderId.value = ''
}
function reset(view: keyof typeof tabs = 'timeline', target?:string) {
  selectTab(view)
  folderId.value = target ?? ''
  searching.value = false
  query.value = ''
}
defineExpose({reset,folder})
async function toggleSearch() {
  if (searching.value) {
    type.value = undefined
    query.value = ''
  }
  searching.value = !searching.value
  await nextTick()
  input.value?.focus()
}
</script>

<template>
  <section class="zh-card events">
    <div class="tabs" aria-label="项目内容" role="group">
      <button v-for="(label,key) in tabs" :key="key" :aria-pressed="tab === key" @click="selectTab(key)">
        {{ label }}<span v-if="key !== 'timeline' && feed[key].length">{{ feed[key].length }}</span>
      </button>
      <button class="action" aria-label="搜索与筛选项目记录" :aria-expanded="searching" @click="toggleSearch">
        <ZhIcon :name="searching ? 'close' : 'search'"/>
      </button>
    </div>
    <div v-if="searching" class="filters">
      <input ref="input" class="zh-input" type="search" v-model="query" placeholder="搜索内容、文件名或子项目" aria-label="搜索项目内容" @keydown.esc.stop="toggleSearch"/>
      <div v-if="tab === 'timeline'" class="choices">
        <button :aria-pressed="!type" @click="type = undefined">全部</button>
        <button v-for="k in kinds" :key="k" :aria-pressed="type === k" @click="type = k">{{ k }}</button>
      </div>
    </div>
    <div v-if="tab === 'materials'" class="file-tools">
      <button v-if="folder" class="path" aria-label="返回项目资料" @click="reset('materials')">
        <ZhIcon name="chevron-left" :size="17"/><span>{{ folder.name }}</span>
      </button>
      <button v-else @click="emit('folder')"><ZhIcon name="folder" :size="16"/>新建资料夹</button>
      <button class="add" @click="emit('attach',folder)"><ZhIcon name="plus" :size="17"/>添加资料</button>
      <button v-if="folder" class="action" aria-label="管理资料夹" title="管理资料夹" @click="emit('folder',folder)"><ZhIcon name="more"/></button>
    </div>
    <div v-else-if="tab === 'tasks'" class="file-tools">
      <button @click="emit('plan')"><ZhIcon name="plus" :size="17"/>关联计划</button>
    </div>
    <div v-if="visibleFolders.length" class="folders">
      <button v-for="f in visibleFolders" :key="f.id" @click="reset('materials',f.id)">
        <ZhIcon name="folder" :size="21"/><strong>{{ f.name }}</strong>
        <span v-if="locations.counts.has(f.id)">{{ locations.counts.get(f.id) }}</span><ZhIcon name="chevron-right" :size="15"/>
      </button>
    </div>
    <p v-if="!entries.length && !visibleFolders.length" class="empty">{{ query || type ? '未找到匹配的记录' : folder ? '资料夹为空' : empty[tab] }}</p>
    <div v-else class="list" :class="{ line:tab === 'timeline' }">
      <article v-for="e in entries.slice(0,limit)" :key="e.key" class="event">
        <span class="dot"><ZhIcon :name="eventIcon(e)" :size="16"/></span>
        <div class="content">
          <div class="meta">
            <b>{{ e.kind }}</b><span>{{ formatDateTimeShort(e.at).replace(store.todayStr.value,'今天') }}</span>
            <span v-if="e.kind === '用时'">{{ duration(e.log.effectiveSeconds) }}</span>
          </div>
          <button v-for="source in e.sources.filter(n => n.id !== project.id)" :key="source.id"
            class="source" @click="store.openKnowledge(source.id)"><ZhIcon name="folder" :size="14"/>{{ noteTitle(source) }} <ZhIcon name="chevron-right" :size="13"/></button>
          <button v-if="'note' in e && !folder && locations.location.has(e.note.id)" class="source"
            @click="reset('materials',locations.location.get(e.note.id)?.id)"><ZhIcon name="folder" :size="14"/>{{ locations.location.get(e.note.id)?.name }} <ZhIcon name="chevron-right" :size="13"/></button>
          <button class="entry" @click="emit('open',e)">
            <MaterialCover v-if="'note' in e && preview(e.note)" :file="preview(e.note)" icon="image"/>
            <strong>{{ title(e) }}</strong>
            <span v-if="description(e)">{{ description(e) }}</span>
            <span v-if="e.kind === '用时' && e.log.nextStep">下一步 · {{ e.log.nextStep }}</span>
            <span v-if="e.kind === '用时' && !e.task">原计划已删除</span>
          </button>
        </div>
        <div class="buttons" v-if="local(e) && e.kind !== '用时'">
          <button v-if="'note' in e" class="action mark" :aria-pressed="marked(e.note.id)"
            :title="marked(e.note.id) ? '取消成果标记' : '选为成果'"
            :aria-label="(marked(e.note.id) ? '取消成果标记 ' : '选为成果 ') + title(e)"
            @click="emit('result',e.note.id,!marked(e.note.id))"><ZhIcon name="bookmark"/></button>
          <button v-else-if="store.isTodoHabitScheduledOnDate(e.task,store.todayStr.value)"
            class="action" :aria-label="'计时 ' + title(e)" @click="store.openTimer(e.task)"><ZhIcon name="timer"/></button>
          <button class="action more" :aria-label="'更多操作 ' + title(e)" :aria-expanded="actions === e.key"
            @click="actions = actions === e.key ? '' : e.key"><ZhIcon name="more"/></button>
        </div>
        <div v-if="actions === e.key && e.kind !== '用时'" class="choices options">
          <button v-if="'note' in e" @click="emit('move',e.note); actions=''">移动资料</button>
          <button v-if="'note' in e" :aria-label="'修改名称 ' + title(e)" @click="emit('rename',e.note); actions=''">修改名称</button>
          <button :aria-label="'从项目移出 ' + title(e)" @click="emit('remove','note' in e ? 'noteIds' : 'todoIds','note' in e ? e.note.id : e.task.id,title(e))">从项目移出</button>
        </div>
      </article>
    </div>
    <button v-if="entries.length > limit" class="zh-btn-soft load" @click="limit += 20">再看 {{ Math.min(20,entries.length - limit) }} 条</button>
  </section>
</template>

<style scoped>
.events { padding:12px 20px 14px; min-width:0; overflow-wrap:anywhere; }
button { padding:0; color:var(--zh-muted); background:transparent; border:0; }
.tabs,.meta,.choices,.buttons,.source { display:flex; align-items:center; }
.tabs { gap:6px; padding-bottom:10px; border-bottom:1px solid var(--zh-divider); }
.tabs button,.choices button { padding:0 12px; border-radius:14px; min-height:40px; font-size:15px; font-weight:550; }
.tabs button span { font-size:12px; margin-left:4px; }
.tabs .action { margin-left:auto; padding:0; }
.tabs [aria-pressed=true],.choices [aria-pressed=true],.action[aria-expanded=true] { color:var(--zh-accent-deep); background:var(--zh-accent-soft); }
.action,.dot { display:grid; place-items:center; width:36px; height:36px; border-radius:50%; flex:none; }
.action:hover,.choices button:hover,.source:hover,.entry:hover strong { color:var(--zh-accent-deep); }
.action[aria-pressed=true] { color:var(--zh-accent-deep); }
.mark[aria-pressed=true] :deep(path) { fill:currentColor; }
.meta { flex-wrap:wrap; color:var(--zh-muted); font-size:13px; gap:4px 10px; line-height:20px; margin-block:4px 5px; }
.meta b { color:var(--zh-accent-deep); font-weight:600; }
.filters { padding:12px 0 2px; }
.filters input { width:100%; }
.choices { flex-wrap:wrap; gap:4px; margin-top:6px; }
.choices button { font-size:14px; padding-inline:10px; }
.event { display:grid; grid-template-columns:32px minmax(0,1fr) auto; gap:0 10px; position:relative; padding:17px 0; }
.event+.event { border-top:1px solid var(--zh-divider); }
.line .event { border:0; padding-bottom:12px; }
.line .event:not(:last-child)::before { content:''; position:absolute; left:15px; top:50px; bottom:-17px; width:1px; background:var(--zh-border-strong); }
.dot { width:32px; height:32px; background:var(--zh-accent-soft); color:var(--zh-accent-deep); }
.entry { display:block; width:100%; text-align:left; line-height:1.55; font-size:15px; }
.entry strong,.entry span { display:-webkit-box; -webkit-line-clamp:3; -webkit-box-orient:vertical; overflow:hidden; }
.entry strong { color:var(--zh-ink); font-size:16px; font-weight:600; }
.entry span { margin-top:4px; font-size:14px; white-space:pre-line; }
.entry .cover { width:66px; height:66px; float:left; border-radius:12px; margin-right:12px; }
.source { gap:4px; font-size:13px; color:var(--zh-accent-deep); min-height:32px; text-align:left; }
.buttons { align-self:start; }
.options { grid-column:2/-1; }
.options button { background:var(--zh-field); color:var(--zh-ink); }
.empty { color:var(--zh-muted); font-size:14px; padding:30px 8px; line-height:1.7; text-align:center; }
.load { display:block; margin:12px auto; }
.file-tools,.file-tools button,.folders button { display:flex; align-items:center; color:var(--zh-accent-deep); gap:5px; min-height:44px; font-size:14px; }
.file-tools { margin-top:5px; }
.file-tools .add { margin-left:auto; flex:none; }
.file-tools .action { justify-content:center; }
.path { min-width:0; font-weight:600; }
.path span { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.folders { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr)); gap:8px; padding:6px 0 10px; }
.folders button { padding:0 12px; min-height:54px; gap:9px; background:var(--zh-field); border-radius:14px; min-width:0; }
.folders button:hover { background:var(--zh-accent-soft); }
.folders strong { color:var(--zh-ink); flex:1; text-align:left; font-weight:550; }
.folders span { color:var(--zh-muted); font-size:13px; }
.folders svg,.path svg { flex:none; }
@media(max-width:768px) {
 .events { padding:10px 14px; }
 .tabs { gap:0; justify-content:space-between; padding-bottom:8px; }
 .tabs button { padding-inline:8px; font-size:14px; min-height:44px; }
 .tabs .action { margin:0; }
 .event { gap:0 8px; }
 .buttons { margin-right:-6px; }
 .action { width:44px; height:44px; }
 .choices button,.source,.entry { min-height:44px; }
 .meta { font-size:12px; gap:2px 6px; }
 .entry strong { font-size:15px; }
 .entry { min-width:0; }
}
@media(max-width:410px) {
 .tabs button span { display:none; }
 .tabs button { padding-inline:5px; min-width:44px; }
}
@media(max-width:359px) {
 .event { grid-template-columns:32px minmax(0,1fr); }
 .buttons { grid-column:2; }
}
</style>
