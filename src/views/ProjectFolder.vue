<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import QuickCapture from '../components/QuickCapture.vue'
import ZhIcon from '../components/ZhIcon.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { askConfirm } from '../composables/useConfirmDialog'
import type { KnowledgeNote } from '../types'
import { duration } from '../utils/planTime'

const props = defineProps<{ project: KnowledgeNote }>()
const store = useZhijiStore()
type Kind = 'noteIds' | 'todoIds'
const picker = ref<Kind>()
const search = ref('')
const recording = ref(false)
const error = ref('')
const editing = ref('')
const name = ref('')
const undo = ref<{ kind: Kind; id: string }>()
const title = store.getNoteDisplayTitle
const notes = computed(() => store.knowledgeNotes.value.filter(n => !n.project))
const members = computed(() => props.project.project!)
const linkedNotes = computed(() => members.value.noteIds.map(id => notes.value.find(n => n.id === id)).filter(n => !!n))
const plans = computed(() => store.todoHabits.value.filter(p => members.value.todoIds.includes(p.id)))
const progress = computed(() => store.focusSessions.value.filter(s => s.todoId && members.value.todoIds.includes(s.todoId)
  && !s.conflictPending).sort((a,b) => b.startedAt - a.startedAt))
const total = computed(() => progress.value.reduce((sum, log) => sum + log.effectiveSeconds, 0))
const options = computed(() => {
  const list = picker.value === 'noteIds'
    ? notes.value.filter(n => !members.value.noteIds.includes(n.id))
      .map(n => ({ id:n.id, name:title(n), info:n.category, text:n.body + ' ' + n.tags.join(' ') }))
    : store.todoHabits.value.filter(t => !members.value.todoIds.includes(t.id))
      .map(t => ({ id:t.id, name:t.title, info:t.startDate, text:t.note ?? '' }))
  const q = search.value.toLowerCase().trim()
  return list.filter(o => [o.name, o.info, o.text].join(' ').toLowerCase().includes(q))
})
function toggle(which: Kind) {
  picker.value = picker.value === which ? undefined : which
  search.value = ''
  error.value = ''
}
function change(kind: Kind, id: string, add: boolean) {
  if (!store.changeProjectMember(props.project.id, kind, id, add)) {
    error.value = '未保存，请检查存储空间和项目状态后重试。'
    return
  }
  error.value = ''
  picker.value = undefined
  undo.value = add ? undefined : { kind, id }
}
async function remove(kind: Kind, id: string, label: string) {
  if (await askConfirm({title:'从项目移出？', message:'仅解除与「' + label + '」的关联，原件和记录都会保留。', confirmText:'移出'})) {
    change(kind, id, false)
  }
}
async function rename(note: KnowledgeNote) {
  name.value = title(note)
  editing.value = note.id
  error.value = ''
  await nextTick()
  document.getElementById('rename')?.focus()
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
</script>

<template>
  <div class="folder-page">
    <header class="row">
      <button class="zh-btn-soft" @click="store.closeProject()"><ZhIcon name="chevron-left"/>知识库</button>
      <button class="zh-btn-soft" @click="store.openNoteDetail(project.id, false)"><ZhIcon name="pen"/>项目笔记</button>
    </header>
    <section class="zh-card summary">
      <div class="row">
        <div class="name"><ZhIcon name="folder" :size="24"/><h1>{{ title(project) }}</h1></div>
        <button class="zh-icon-btn" aria-label="修改项目名称" :disabled="!!editing" @click="rename(project)"><ZhIcon name="pen"/></button>
      </div>
      <p v-if="project.body">{{ project.excerpt }}</p>
      <p>{{ linkedNotes.length }} 份资料 · {{ plans.length }} 项计划 · 已投入 {{ duration(total) }}</p>
      <div class="tools">
        <button class="zh-btn-primary" @click="recording = !recording"><ZhIcon name="pen"/>{{ recording ? '收起记录' : '记进展' }}</button>
        <button class="zh-btn-soft" :aria-pressed="picker === 'noteIds'" @click="toggle('noteIds')">关联资料</button>
        <button class="zh-btn-soft" :aria-pressed="picker === 'todoIds'" @click="toggle('todoIds')">关联计划</button>
      </div>
      <QuickCapture v-show="recording" :project-id="project.id" @saved="recording = false"/>
      <div v-if="picker" class="picker">
        <div class="row">
          <input class="zh-input" v-model="search" type="search" :placeholder="picker === 'noteIds' ? '搜索知识库…' : '搜索待办或打卡…'" aria-label="搜索可关联内容"/>
          <button class="zh-icon-btn" aria-label="关闭关联" @click="picker = undefined"><ZhIcon name="close"/></button>
        </div>
        <div class="results">
          <button v-for="item in options" :key="item.id" class="item" @click="change(picker!, item.id, true)">
            <span class="copy">{{ item.name }}<small>{{ item.info }}</small></span><ZhIcon name="plus"/>
          </button>
          <p v-if="!options.length">没有可关联的{{ picker === 'noteIds' ? '资料' : '计划' }}，可先在{{ picker === 'noteIds' ? '知识库' : '待办' }}里新建。</p>
        </div>
      </div>
      <form v-if="editing" class="rename" @submit.prevent="saveName" @keydown.esc.stop="cancelRename">
        <label for="rename">{{ editing === project.id ? '修改项目名称' : '修改名称会同步更新知识库原件' }}</label>
        <input id="rename" class="zh-input" v-model="name" maxlength="100" required/>
        <div class="tools"><button class="zh-btn-soft" type="button" @click="cancelRename">取消</button>
          <button class="zh-btn-primary" :disabled="!name.trim()">{{ error ? '重试' : '保存名称' }}</button></div>
      </form>
      <div v-if="undo" class="row" role="status">已从项目移出，原件保留
        <button class="zh-btn-soft" @click="change(undo.kind,undo.id,true)"><ZhIcon name="undo"/>撤销</button>
      </div>
      <p v-if="error" role="alert">{{ error }}</p>
    </section>
    <div class="columns">
      <section class="zh-card">
        <h2>项目资料</h2>
        <p v-if="!linkedNotes.length">记录想法，或从知识库关联已有资料。</p>
        <div v-for="note in linkedNotes" :key="note.id" class="item">
          <button class="copy" @click="store.openNoteDetail(note.id,false)">
            {{ title(note) }}<small>{{ note.archiveDate }} · {{ note.excerpt }}</small>
          </button>
          <button class="zh-icon-btn" :disabled="!!editing" :aria-label="'修改名称 ' + title(note)" @click="rename(note)"><ZhIcon name="pen"/></button>
          <button class="zh-icon-btn" :aria-label="'从项目移出 ' + title(note)" @click="remove('noteIds', note.id, title(note))"><ZhIcon name="close"/></button>
        </div>
      </section>
      <section class="zh-card">
        <h2>关联计划</h2>
        <p v-if="!plans.length">关联待办后，这里会汇总计划的用时和成果。</p>
        <div v-for="plan in plans" :key="plan.id" class="item">
          <button class="copy" @click="store.openPlanDay(store.isTodoHabitScheduledOnDate(plan,store.todayStr.value) ? store.todayStr.value : plan.startDate,plan.id)">
            {{ plan.title }}<small>{{ plan.startDate }} · {{ plan.kind === 'todo' ? '单日待办' : '重复打卡' }}</small>
          </button>
          <button v-if="plan.timing && store.isTodoHabitScheduledOnDate(plan,store.todayStr.value)" class="zh-icon-btn" :aria-label="'计时 ' + plan.title" @click="store.openTimer(plan)"><ZhIcon name="timer"/></button>
          <button class="zh-icon-btn" :aria-label="'从项目移出 ' + plan.title" @click="remove('todoIds', plan.id, plan.title)"><ZhIcon name="close"/></button>
        </div>
        <h2 v-if="progress.length">投入记录</h2>
        <div class="item" v-for="log in progress" :key="log.id">
          <div class="copy">{{ log.taskText }}<small>{{ log.date }} · {{ duration(log.effectiveSeconds) }}</small>
            <p v-if="log.outcome">{{ log.outcome }}</p>
            <p v-if="log.nextStep">下一步 · {{ log.nextStep }}</p>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.folder-page { display:grid; min-width:0; grid-template-columns:minmax(0,1fr); gap:16px; overflow-wrap:anywhere; }
.folder-page section { min-width:0; padding:20px; }
.summary,.rename,.picker { display:grid; grid-template-columns:minmax(0,1fr); gap:14px; }
.row,.name,.tools,.item { display:flex; align-items:center; gap:8px; }
.row { justify-content:space-between; }
.tools { flex-wrap:wrap; }
.name { color:var(--zh-accent-deep); }
.name svg,.zh-icon-btn { flex:none; }
h1 { font-size:22px; color:var(--zh-ink); }
h2 { font-size:17px; margin-bottom:8px; }
h2:not(:first-child) { margin-top:18px; }
.columns { display:grid; gap:16px; grid-template-columns:repeat(2,minmax(0,1fr)); align-items:start; }
p,small { color:var(--zh-muted); font-size:14px; display:block; line-height:1.6; }
small { margin-top:4px; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
.item { border-top:1px solid var(--zh-divider); padding:12px 0; width:100%; }
button.item,button.copy { border:0; background:transparent; text-align:left; color:var(--zh-ink); }
.copy { flex:1; min-width:0; font-weight:600; line-height:1.5; font-size:15px; overflow-wrap:anywhere; padding:0; }
.copy small,.copy p { font-weight:400; }
.results { overflow:auto; max-height:min(32dvh,300px); overscroll-behavior:contain; }
button.item:hover,.zh-btn-soft[aria-pressed=true] { background:var(--zh-accent-soft); border-radius:var(--zh-radius-md); }
button.copy:hover { color:var(--zh-accent-deep); }
.zh-input { min-width:0; width:100%; }
[role=alert] { color:var(--zh-danger); }
@media(max-width:900px) {
 .columns { grid-template-columns:minmax(0,1fr); }
 .folder-page section { padding:16px; }
 .tools .zh-btn-soft,.tools .zh-btn-primary { padding-inline:12px !important; }
}
</style>
