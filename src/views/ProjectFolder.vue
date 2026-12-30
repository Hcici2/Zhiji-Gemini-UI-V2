<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import MaterialImport from '../components/MaterialImport.vue'
import QuickCapture from '../components/QuickCapture.vue'
import ZhIcon from '../components/ZhIcon.vue'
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
const stepText = ref('')
const editingStep = ref(false)
const stepError = ref('')
const childName = ref('')
const creatingChild = ref(false)
const childError = ref(false)
const timeline = ref<InstanceType<typeof ProjectTimeline>>()
type Kind = 'noteIds' | 'todoIds'
const picker = ref<Kind>()
const search = ref('')
const recording = ref(false)
const error = ref('')
const editing = ref('')
const name = ref('')
const undo = ref<{ kind: Kind; id: string; before: ProjectData }>()
const options = computed(() => {
  const list = picker.value === 'noteIds'
    ? store.knowledgeNotes.value.filter(n => !n.project && !members.value.noteIds.includes(n.id))
      .map(n => ({ id:n.id, name:title(n), info:n.category, text:n.body + ' ' + n.tags.join(' ') }))
    : store.todoHabits.value.filter(t => !members.value.todoIds.includes(t.id))
      .map(t => ({ id:t.id, name:t.title, info:t.startDate, text:t.note ?? '' }))
  const q = search.value.toLowerCase().trim()
  return list.filter(o => [o.name, o.info, o.text].join(' ').toLowerCase().includes(q))
})
async function focusField(id: string) {
  await nextTick()
  const input = document.getElementById(id)
  input?.focus({ preventScroll:true })
  input?.scrollIntoView({ block:'center' })
}
function toggle(which: Kind) {
  picker.value = picker.value === which ? undefined : which
  recording.value = false
  search.value = error.value = ''
  if (picker.value) focusField('project-search')
}
function change(kind: Kind, id: string, add: boolean, previous?: ProjectData) {
  const before = members.value
  if (!store.changeProjectMember(props.project.id, kind, id, add, previous)) {
    error.value = '未保存，请检查存储空间和项目状态后重试。'
    store.showToast(error.value, 'error')
    return
  }
  error.value = ''
  picker.value = undefined
  undo.value = add ? undefined : { kind, id, before }
  if (add) timeline.value?.reset()
  else store.showToast('已移出，原件保留，可在项目内撤销', 'info')
}
async function remove(kind: Kind, id: string, label: string) {
  if (await askConfirm({title:'从项目移出？', message:'仅解除与「' + label + '」的关联，原件和记录都会保留。', confirmText:'移出'})) {
    change(kind, id, false)
  }
}
function rename(note: KnowledgeNote) {
  if (editing.value) return focusField('rename')
  name.value = title(note)
  editing.value = note.id
  error.value = ''
  focusField('rename')
}
function saveName() {
  const note = store.knowledgeNotes.value.find(n => n.id === editing.value)
  if (!note || !name.value.trim()) return
  if (!store.commitNote({ ...note, title:name.value.trim() })) {
    error.value = '名称未保存，输入已保留。请检查空间和笔记冲突后重试。'
    return
  }
  error.value = editing.value = ''
}
async function cancelRename() {
  const note = store.knowledgeNotes.value.find(n => n.id === editing.value)
  if (note && title(note) !== name.value && !await askConfirm({
    title:'放弃修改名称？', message:'原来的名称将保持不变。', confirmText:'放弃'
  })) return
  error.value = editing.value = ''
}
function createChild() {
  if (!childName.value.trim()) return
  const saved = store.createProject(childName.value, props.project.id)
  if (!saved) { childError.value = true; return }
  store.openKnowledge(saved.id)
}
function editStep() {
  stepText.value = step.value?.text ?? ''
  editingStep.value = true
  stepError.value = ''
  focusField('project-step')
}
function saveStep() {
  if (!store.setProjectStep(props.project.id, stepText.value)) {
    stepError.value = '保存失败，输入已保留。请检查存储空间。'
    return
  }
  stepError.value = ''
  editingStep.value = false
}
function schedule(tomorrow: boolean) {
  const saved = store.scheduleProjectStep(props.project.id, tomorrow)
  stepError.value = saved ? '' : '安排失败，下一步已保留。请检查空间后重试。'
  if (saved) timeline.value?.reset()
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
    <header class="row">
      <button class="link back" @click="store.closeProject()"><ZhIcon name="chevron-left"/><span>{{ parent ? title(parent) : '知识库' }}</span></button>
      <button class="link" @click="store.openNoteDetail(project.id,false)"><ZhIcon name="file-text" :size="16"/>项目笔记</button>
    </header>
    <section class="zh-card summary">
      <div class="row">
        <div class="name"><ZhIcon name="folder" :size="24"/><h1>{{ title(project) }}</h1></div>
        <button class="zh-icon-btn" aria-label="修改项目名称" :disabled="!!editing" @click="rename(project)"><ZhIcon name="pen"/></button>
      </div>
      <p v-if="project.body">{{ project.excerpt }}</p>
      <div class="stats">
          <span>{{ feed.materials.length }} 份资料</span><span v-if="feed.files">{{ feed.files }} 个附件</span><span>{{ feed.tasks.length }} 项计划</span>
        <span>{{ feed.results.length }} 份成果</span><span v-if="feed.total">已投入 {{ duration(feed.total) }}</span>
        <label v-if="children.length"><input type="checkbox" v-model="includeChildren"/>含子项目</label>
      </div>
      <div class="tools">
        <button class="zh-btn-primary" @click="recording = !recording; picker = undefined"><ZhIcon name="pen"/>{{ recording ? '收起记录' : '记进展' }}</button>
        <button class="zh-btn-soft" :aria-pressed="picker === 'noteIds'" @click="toggle('noteIds')">关联资料</button>
        <button class="zh-btn-soft" :aria-pressed="picker === 'todoIds'" @click="toggle('todoIds')">关联计划</button>
      </div>
      <QuickCapture v-show="recording" :project-id="project.id" @saved="recording = false; timeline?.reset()"/>
      <div v-if="picker" class="picker">
        <MaterialImport v-if="picker === 'noteIds'" :project-id="project.id" links @saved="timeline?.reset()"/>
        <div class="row">
          <input id="project-search" class="zh-input" v-model="search" type="search" :placeholder="picker === 'noteIds' ? '搜索知识库…' : '搜索待办或打卡…'" aria-label="搜索可关联内容"/>
          <button class="zh-icon-btn" aria-label="关闭关联" @click="picker = undefined"><ZhIcon name="close"/></button>
        </div>
        <div class="results">
          <button v-for="item in options" :key="item.id" class="item" @click="change(picker!,item.id,true)">
            <span>{{ item.name }}<small>{{ item.info }}</small></span><ZhIcon name="plus"/>
          </button>
          <p v-if="!options.length">没有可关联的{{ picker === 'noteIds' ? '资料' : '计划' }}，{{ picker === 'noteIds' ? '也可以直接导入文件或存链接。' : '可在计划页里新建。' }}</p>
        </div>
      </div>
      <form v-if="editing" class="rename" @submit.prevent="saveName" @keydown.esc.stop="cancelRename">
        <label for="rename">{{ editing === project.id ? '修改项目名称' : '修改名称会同步更新知识库原件' }}</label>
        <input id="rename" class="zh-input" v-model="name" maxlength="100" required/>
        <div class="tools"><button class="zh-btn-soft" type="button" @click="cancelRename">取消</button>
          <button class="zh-btn-primary" :disabled="!name.trim()">{{ error ? '重试' : '保存名称' }}</button></div>
      </form>
      <div v-if="undo" class="row" role="status">已从项目移出，原件保留
        <button class="zh-btn-soft" @click="change(undo.kind,undo.id,true,undo.before)"><ZhIcon name="undo"/>撤销</button>
      </div>
      <p v-if="error" role="alert">{{ error }}</p>
    </section>
    <div class="columns">
      <aside>
        <section class="zh-card resume">
          <div class="row">
            <h2>接着做</h2>
            <button class="link" v-if="!editingStep" @click="editStep"><ZhIcon name="pen" :size="16"/>{{ step ? '修改下一步' : '写下一步' }}</button>
          </div>
          <button v-if="latest" class="previous" @click="openEntry(latest)">
            <small>上次{{ latest.kind === '用时' ? '记录' : latest.kind }}{{ latest.sources[0].id !== project.id ? ' · ' + title(latest.sources[0]) : '' }}</small>
            <span>{{ 'note' in latest ? title(latest.note) : latest.kind === '用时' ? latest.log.outcome || latest.log.taskText : latest.task.title }}</span>
          </button>
          <p v-else-if="!step && !editingStep">从一句想法开始，或写下接下来要做的事。</p>
          <form v-if="editingStep" class="step-form" @submit.prevent="saveStep" @keydown.esc.stop="editingStep = false">
            <input id="project-step" class="zh-input" v-model="stepText" aria-label="下一步" maxlength="80" placeholder="下一步想做什么？"/>
            <small v-if="planned">修改或清空不会更改原计划。</small>
            <div class="tools">
              <button type="button" class="zh-btn-soft" @click="editingStep = false">取消</button>
              <button class="zh-btn-primary" :disabled="!stepText.trim() && !step">{{ stepText.trim() ? '保存' : '清空' }}</button>
            </div>
          </form>
          <div v-else-if="step" class="next">
            <small>下一步</small><strong>{{ step.text }}</strong>
            <button v-if="planned" class="link" @click="openTask(planned)">
              {{ planned.completedDates[planned.startDate] ? '已完成' : planned.startDate }} · 查看计划 <ZhIcon name="chevron-right"/>
            </button>
            <div v-else class="tools">
              <button class="zh-btn-primary" @click="schedule(false)">加入今天</button>
              <button class="zh-btn-soft" @click="schedule(true)">安排明天</button>
            </div>
          </div>
          <p v-if="stepError" role="alert">{{ stepError }}</p>
        </section>
        <section v-if="!parent" class="zh-card directory">
          <div class="row"><h2>子项目<span v-if="children.length"> · {{ children.length }}</span></h2>
            <button v-if="!members.parentId" class="link" @click="creatingChild = true; focusField('new-child')"><ZhIcon name="plus"/>新建子项目</button>
            <span v-else>上级项目暂不可用</span>
          </div>
          <form v-if="creatingChild" @submit.prevent="createChild" class="child-form" @keydown.esc.stop="creatingChild = false">
            <input id="new-child" v-model="childName" class="zh-input" aria-label="子项目名称" maxlength="80" placeholder="子项目名称"/>
            <div class="tools"><button type="button" class="zh-btn-soft" @click="creatingChild = false">取消</button>
              <button class="zh-btn-primary" :disabled="!childName.trim()">创建</button></div>
            <p v-if="childError" role="alert">无法保存，请检查可用空间。</p>
          </form>
          <button v-for="child in children" :key="child.id" class="item child" @click="store.openKnowledge(child.id)">
            <ZhIcon name="folder"/><span>{{ title(child) }}</span><ZhIcon name="chevron-right" :size="16"/>
          </button>
        </section>
      </aside>
      <ProjectTimeline ref="timeline" :feed="feed" :project="project"
        @open="openEntry" @rename="rename" @remove="remove" @result="setResult"/>
    </div>
  </div>
</template>

<style scoped>
.folder-page,.summary,.rename,.picker,aside,.step-form,.child-form { display:grid; grid-template-columns:minmax(0,1fr); gap:12px; min-width:0; overflow-wrap:anywhere; }
.folder-page { gap:16px; }
.folder-page section { min-width:0; padding:20px; }
.summary { background:linear-gradient(115deg,var(--zh-panel) 60%,color-mix(in srgb,var(--zh-accent-soft) 55%,var(--zh-panel))); }
.row,.name,.tools,.stats,.item,.link,.stats label { display:flex; align-items:center; gap:8px; }
.row { justify-content:space-between; }
.stats,.tools { flex-wrap:wrap; }
.stats { font-size:14px; color:var(--zh-muted); gap:5px 16px; }
.stats label { margin-left:auto; color:var(--zh-accent-deep); cursor:pointer; min-height:32px; }
.stats input { accent-color:var(--zh-accent-deep); width:17px; height:17px; }
.link,.previous,.item { text-align:left; color:var(--zh-accent-deep); border:0; background:none; font-size:14px; font-weight:550; padding:0; min-height:36px; }
.link { flex:none; gap:4px; }
.link.back { flex:0 1 auto; min-width:0; }
.back span { overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
.name { color:var(--zh-accent-deep); gap:10px; }
.name svg,.zh-icon-btn,button svg { flex:none; }
h1 { font-size:23px; color:var(--zh-ink); line-height:1.35; }
h2 { font-size:17px; margin:0; }
.columns { display:grid; grid-template-columns:minmax(0,1.75fr) minmax(292px,1fr); gap:18px; align-items:start; }
aside { grid-column:2; grid-row:1; gap:16px; }
p,small { color:var(--zh-muted); font-size:14px; display:block; line-height:1.6; font-weight:400; }
.previous,.next { margin-top:10px; font-size:15px; color:var(--zh-ink); line-height:1.55; width:100%; }
.previous span { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
.next,.step-form { margin-top:12px; padding-top:12px; border-top:1px solid var(--zh-divider); }
.next .tools,.child-form,.resume p { margin-top:10px; }
.item { border-top:1px solid var(--zh-divider); padding:12px 0; width:100%; color:var(--zh-ink); min-height:44px; }
.item span { flex:1; min-width:0; }
.item:first-of-type { margin-top:8px; }
.results { overflow:auto; max-height:min(32dvh,300px); overscroll-behavior:contain; }
.item:hover,.link:hover,.previous:hover { color:var(--zh-accent-deep); text-decoration:underline; text-underline-offset:4px; }
.zh-input { min-width:0; width:100%; }
[role=alert] { color:var(--zh-danger); }
@media(min-width:1001px) {
 .summary { grid-template-columns:minmax(0,1fr) auto; gap:8px 20px; }
 .summary > * { grid-column:1/-1; }
 .summary > .row:first-child { grid-column:1; justify-content:flex-start; }
 .summary > .stats { grid-column:1; gap:4px 12px; }
 .summary > .stats label { margin-left:0; }
 .summary > .tools { grid-column:2; grid-row:1/3; align-self:center; }
 .summary > p:first-of-type:not([role=alert]) { grid-column:1; }
}
@media(max-width:1000px) {
 .columns { grid-template-columns:minmax(0,1fr); gap:12px; }
 aside { grid-column:1; grid-row:auto; gap:12px; }
}
@media(max-width:768px) {
 .folder-page { gap:12px; }
 .folder-page section { padding:14px 16px; }
 .folder-page .directory { padding-block:8px; }
 .link,.stats label { min-height:44px; }
 .stats { gap:0 12px; font-size:13px; }
 .stats label { margin-left:auto; gap:6px; }
 .tools .zh-btn-soft,.tools .zh-btn-primary { padding-inline:12px !important; font-size:14px; }
 h1 { font-size:20px; }
 .summary { gap:8px; }
 .previous,.resume p { margin-top:0; }
 .folder-page .link:hover,.previous:hover,.item:hover { text-decoration:none; }
}
@media(max-width:375px) {
 .tools { gap:4px; }
 .tools .zh-btn-soft,.tools .zh-btn-primary { padding-inline:8px !important; font-size:13px; gap:4px; }
}
</style>
