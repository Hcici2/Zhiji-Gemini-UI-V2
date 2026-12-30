<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import ZhIcon from '../components/ZhIcon.vue'
import ProjectActions from '../components/ProjectActions.vue'
import ProjectTimeline from '../components/ProjectTimeline.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { askConfirm } from '../composables/useConfirmDialog'
import type { KnowledgeNote, ProjectData, TodoHabitItem } from '../types'
import { duration } from '../utils/planTime'
import { isProject, projectFeed, type ProjectEvent, type ProjectNote } from '../utils/project'

const props = defineProps<{ project: KnowledgeNote }>()
const store = useZhijiStore()
const title = store.getNoteDisplayTitle
const members = computed(() => props.project.project!)
const parent = store.parentProject
const children = computed(() => store.knowledgeNotes.value.filter(isProject)
  .filter(n => n.project.parentId === props.project.id))
const includeChildren = ref(true)
const scope = computed(() => [props.project as ProjectNote, ...(includeChildren.value ? children.value : [])])
const feed = computed(() => projectFeed(scope.value, store.knowledgeNotes.value, store.todoHabits.value, store.focusSessions.value))
const latest = computed(() => feed.value.latest)
const step = computed(() => members.value.next)
const planned = computed(() => store.todoHabits.value.find(t => t.id === step.value?.taskId))
const hasContent = computed(() => !!(feed.value.timeline.length || members.value.folders?.length))
const hasAside = computed(() => !!(step.value || latest.value || children.value.length))
const view = ref<'timeline'|'materials'|'tasks'|'results'>(!feed.value.timeline.length && members.value.folders?.length ? 'materials' : 'timeline')
const actions = ref<InstanceType<typeof ProjectActions>>()
const timeline = ref<InstanceType<typeof ProjectTimeline>>()
type Kind = 'noteIds' | 'todoIds'
const undo = ref<{ kind: Kind; id: string; before: ProjectData }>()
async function remove(kind: Kind, id: string, label: string) {
  if (!await askConfirm({ title:'从项目移出？', message:'仅解除与「' + label + '」的关联，原件和记录都会保留。', confirmText:'移出' })) return
  const before = members.value
  if (store.changeProjectMember(props.project.id, kind, id, false)) undo.value = { kind, id, before }
  else store.showToast('移出失败，请检查可用空间或同步冲突','error')
}
function restore() {
  const item = undo.value
  if (!item) return
  if (store.changeProjectMember(props.project.id, item.kind, item.id, true, item.before)) undo.value = undefined
  else store.showToast('撤销失败，请检查资料是否仍在知识库中','error')
}
async function showSaved(view: 'timeline' | 'materials' | 'tasks', folderId?: string) {
  await nextTick()
  timeline.value?.reset(view, folderId)
}
function schedule(tomorrow: boolean) {
  if (store.scheduleProjectStep(props.project.id, tomorrow)) showSaved('timeline')
  else store.showToast('安排失败，下一步已保留。请检查空间后重试。','error')
}
function openTask(task: TodoHabitItem) {
  store.openPlanDay(store.isTodoHabitScheduledOnDate(task,store.todayStr.value) ? store.todayStr.value : task.startDate, task.id)
}
function openEntry(event: ProjectEvent) {
  if ('note' in event) store.openNoteDetail(event.note.id, false)
  else if (event.task) openTask(event.task)
  else store.showToast('原计划已删除，用时仍保留在项目中','info')
}
function setResult(id: string, selected: boolean) {
  const ok = store.setProjectResult(props.project.id, id, selected)
  if (!ok) store.showToast('操作未保存，请检查存储空间后重试','error')
  else store.showToast(selected ? '已选为项目成果' : '已取消成果标记，原件保留','success')
}
</script>

<template>
  <div class="folder-page">
    <header class="row trail">
      <button class="link back" @click="store.closeProject()"><ZhIcon name="chevron-left"/><span>{{ parent ? title(parent) : '知识库' }}</span></button>
      <button class="link" @click="store.openNoteDetail(project.id,false)"><ZhIcon name="file-text" :size="16"/>项目笔记</button>
      <button class="link more" aria-label="项目更多" title="项目更多" @click="actions?.open('more')"><ZhIcon name="more" :size="22"/></button>
    </header>
    <section class="summary">
      <div class="name"><ZhIcon name="folder" :size="24"/><h1>{{ title(project) }}</h1></div>
      <div class="tools">
        <button v-if="view !== 'materials' && (hasContent || hasAside)" class="zh-btn-soft attach" @click="actions?.open('noteIds')"><ZhIcon name="paperclip" :size="17"/>关联资料</button>
        <button class="zh-btn-primary" @click="actions?.open('capture')"><ZhIcon name="pen" :size="17"/>记一笔</button>
      </div>
      <p v-if="project.body.trim()">{{ project.excerpt }}</p>
      <div v-if="feed.total" class="stats"><span><ZhIcon name="timer" :size="15"/>已投入 {{ duration(feed.total) }}</span></div>
    </section>

    <div v-if="undo" class="row undo" role="status">已从项目移出，原件保留
      <button class="link" @click="restore"><ZhIcon name="undo"/>撤销</button>
    </div>
    <div class="columns" :class="{ split:hasAside && hasContent }">
      <aside v-if="hasAside" :class="{ duplicate:!children.length && !step && latest === feed.timeline[0] }">
        <section v-if="latest || step" class="zh-card resume" :class="{ repeated:latest === feed.timeline[0] }">
          <div class="row">
            <h2>接着做</h2>
            <button class="link" @click="actions?.open('step')"><ZhIcon name="pen" :size="15"/>{{ step ? '修改下一步' : '写下一步' }}</button>
          </div>
          <button v-if="latest" class="previous" @click="openEntry(latest)">
            <small>上次{{ latest.kind === '用时' ? '记录' : latest.kind }}{{ latest.sources[0].id !== project.id ? ' · ' + title(latest.sources[0]) : '' }}</small>
            <span>{{ 'note' in latest ? title(latest.note) : latest.kind === '用时' ? latest.log.outcome || latest.log.nextStep : latest.task.title }}</span>
          </button>
          <div v-if="step" class="next">
            <strong>{{ step.text }}</strong>
            <button v-if="planned" class="link" @click="openTask(planned)">
              {{ planned.completedDates[planned.startDate] ? '已完成' : planned.startDate }} · 查看计划 <ZhIcon name="chevron-right"/>
            </button>
            <div v-else class="tools">
              <button class="zh-btn-primary" @click="schedule(false)">加入今天</button>
              <button class="zh-btn-soft" @click="schedule(true)">安排明天</button>
            </div>
          </div>
        </section>
        <section v-if="children.length" class="directory">
          <div class="row"><h2>子项目</h2>
            <button class="link" @click="actions?.open('child')"><ZhIcon name="plus" :size="16"/>新建子项目</button>
          </div>
          <div class="children">
            <button class="link scope" :aria-pressed="includeChildren" @click="includeChildren = !includeChildren">
              <ZhIcon :name="includeChildren ? 'check-square' : 'folder'" :size="15"/>{{ includeChildren ? '含子项目' : '仅本项目' }}
            </button>
            <button v-for="child in children" :key="child.id" class="item" @click="store.openKnowledge(child.id)">
              <ZhIcon name="folder" :size="17"/><span>{{ title(child) }}</span><ZhIcon name="chevron-right" :size="15"/>
            </button>
          </div>
        </section>
      </aside>
      <ProjectTimeline v-if="hasContent" v-model:view="view" ref="timeline" :feed="feed" :project="project"
        @open="openEntry" @rename="actions?.rename($event)" @remove="remove" @result="setResult"
        @folder="actions?.editFolder($event)" @move="actions?.move($event)" @attach="actions?.attach($event)" @plan="actions?.open('todoIds')"/>
      <div v-else-if="!hasAside" class="start">
        <p>写下第一个想法，或添加已有资料。</p>
        <div class="tools">
          <button class="link" @click="actions?.open('noteIds')"><ZhIcon name="paperclip" :size="17"/>添加资料</button>
          <button class="link" @click="actions?.open('step')"><ZhIcon name="arrow-right" :size="17"/>写下一步</button>
        </div>
      </div>
    </div>
    <ProjectActions ref="actions" :project="project" :destination="timeline?.folder" @saved="showSaved" />
  </div>
</template>

<style scoped>
.folder-page { margin:auto; max-width:1120px; padding:0 0 36px; min-width:0; overflow-wrap:anywhere; }
.row,.name,.tools,.stats,.item,.link,.stats span { display:flex; align-items:center; gap:8px; }
.row { justify-content:space-between; }
.trail { margin-top:-6px; gap:14px; }
.link,.previous,.item { text-align:left; color:var(--zh-accent-deep); border:0; background:none; font-size:14px; font-weight:550; padding:0; min-height:36px; }
.link { flex:none; gap:4px; }
.back { flex:0 1 auto; min-width:0; margin-right:auto; }
.back span,.item span { overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
.more { justify-content:center; width:36px; border-radius:50%; }
.more:hover { background:var(--zh-accent-soft); }
.summary { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:4px 16px; margin:12px 0 20px; align-items:center; }
.summary p,.stats { grid-column:1/-1; }
.stats { font-size:13px; color:var(--zh-muted); gap:12px; flex-wrap:wrap; }
.scope { font-size:13px; }
.name { color:var(--zh-accent-deep); gap:10px; }
.name svg,button svg { flex:none; }
h1 { font-size:25px; color:var(--zh-ink); line-height:1.4; margin:0; }
h2 { font-size:17px; margin:0; }
.columns,aside { display:grid; grid-template-columns:minmax(0,1fr); gap:16px; align-items:start; }
aside section { min-width:0; padding:12px 20px 16px; }
.undo { font-size:14px; margin-bottom:12px; }
p,small { color:var(--zh-muted); font-size:14px; display:block; line-height:1.6; font-weight:400; }
.previous,.next { margin-top:10px; font-size:15px; color:var(--zh-ink); line-height:1.55; width:100%; }
.previous span,.summary p { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
.previous+.next { padding-top:12px; border-top:1px solid var(--zh-divider); }
.next .tools { margin-top:12px; flex-wrap:wrap; }
.item { border-top:1px solid var(--zh-divider); width:100%; color:var(--zh-ink); min-height:46px; }
.item span { flex:1; min-width:0; }
.item svg:first-child { color:var(--zh-accent-deep); }
.item:hover,.link:hover,.previous:hover { color:var(--zh-accent-deep); }
.start { text-align:center; padding:12vh 0; }
.start .tools { justify-content:center; gap:24px; margin-top:12px; }
@media(min-width:1001px) {
 .columns.split { grid-template-columns:minmax(0,1.95fr) minmax(284px,1fr); gap:20px; }
 .split aside { grid-column:2; grid-row:1; position:sticky; top:calc(var(--zh-topbar-height) + 18px); max-height:calc(100dvh - var(--zh-topbar-height) - 30px); overflow:auto; }
 .directory { background:var(--zh-panel); border:1px solid var(--zh-border); border-radius:var(--zh-radius-lg); box-shadow:var(--zh-shadow-card); }
}
@media(max-width:1000px) {
 .columns,aside { gap:12px; }
 .resume.repeated .previous,.resume.repeated:not(:has(.next)) { display:none; }
 .repeated .previous+.next { margin:0; border:0; padding:0; }
 .directory { padding:0; background:none; border:none; box-shadow:none; }
 .directory .row { display:none; }
 .children { display:flex; overflow:auto; gap:8px; align-items:center; }
 .scope { min-height:44px; padding-right:6px; }
 .item { background:var(--zh-panel); padding:0 12px; width:auto; max-width:85%; flex:none; border:none; border-radius:22px; font-size:14px; }
 aside.duplicate { display:none; }
}
@media(max-width:768px) {
 .trail { gap:10px; padding-top:env(safe-area-inset-top,0px); }
 .more { width:44px; }
 .summary { margin:8px 0 14px; gap:6px 8px; }
 .summary .zh-btn-primary { padding-inline:13px !important; font-size:14px; }
 .attach { display:none; }
 .resume { padding:6px 16px 12px; }
 .link { min-height:44px; }
 .stats { margin-top:4px; }
 h1 { font-size:21px; }
 .name { gap:7px; }
}
</style>
