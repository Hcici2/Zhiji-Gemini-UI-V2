<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import type { ProjectTarget } from '../store/projectDrafts'
import type { KnowledgeNote, ProjectFolderInfo } from '../types'
import { useZhijiStore } from '../store/useZhijiStore'
import MaterialImport from './MaterialImport.vue'
import QuickCapture from './QuickCapture.vue'
import ProjectBrief from './ProjectBrief.vue'
import { briefItems } from '../utils/projectBrief'
import { closeoutLabel, isArchived, isProject, projectFeed } from '../utils/project'
import { hasNoteContent } from '../utils/today'
import ZhIcon from './ZhIcon.vue'

const props = defineProps<{ project: KnowledgeNote; destination?:ProjectFolderInfo }>()
const emit = defineEmits<{ saved:[view:'timeline'|'materials'|'tasks',folderId?:string] }>()
const store = useZhijiStore()
const title = store.getNoteDisplayTitle
const data = computed(() => props.project.project!)
const dialog = ref<HTMLDialogElement>()
const panel = ref<'more'|'capture'|'noteIds'|'todoIds'|'child'|'step'|'rename'|'folder'|'move'|'delete'|'brief'|'archive'|'trash'>('more')
const items = computed(() => isProject(props.project) ? briefItems(props.project,
  store.knowledgeNotes.value,store.todoHabits.value,store.focusSessions.value) : [])
const value = ref('')
const error = ref('')
const noteId = ref('')
const folder = ref<ProjectFolderInfo>()
const folders = computed(() => data.value.folders ?? [])
const movingFrom = computed(() => data.value.records?.[noteId.value]?.folderId)
const heading = computed(() => ({
  archive:'归档项目', trash:'项目移入回收站？',
  more:'项目操作', capture:'记一笔', noteIds:folder.value ? '添加到「' + folder.value.name + '」' : '关联资料',
  todoIds:'关联计划', child:'新建子项目', step:'下一步', rename:noteId.value === props.project.id ? '修改项目名称' : '修改资料名称',
  folder:folder.value ? '管理资料夹' : '新建资料夹', move:'移动资料', delete:'删除资料夹？', brief:'整理交接'
})[panel.value])
const options = computed(() => {
  const list = panel.value === 'noteIds'
    ? store.knowledgeNotes.value.filter(n => !n.project && hasNoteContent(n) && (!data.value.noteIds.includes(n.id)
      || (folder.value && !data.value.records?.[n.id]?.folderId)))
      .map(n => ({ id:n.id, name:title(n), info:data.value.noteIds.includes(n.id) ? '本项目' : n.category, text:n.body + ' ' + n.tags.join(' ') }))
    : store.todoHabits.value.filter(t => !data.value.todoIds.includes(t.id))
      .map(t => ({ id:t.id, name:t.title, info:t.startDate, text:t.note ?? '' }))
  const q = value.value.toLowerCase().trim()
  return list.filter(o => [o.name, o.info, o.text].join(' ').toLowerCase().includes(q))
})
const drafts = store.projectDrafts
const target = ref<ProjectTarget>()
const base = ref('')
const archived = computed(()=>isArchived(props.project))
const totals = computed(()=>{
  if (!isProject(props.project)) return undefined
  const feed = projectFeed([props.project],store.knowledgeNotes.value,store.todoHabits.value,store.focusSessions.value)
  return {materials:feed.materials.length, plans:feed.tasks.length, results:feed.results.length, seconds:feed.total}
})
const current = computed(() => {
  const t = target.value
  if (!t) return ''
  if (t.form === 'step') return archived.value ? undefined : data.value.next?.text ?? ''
  if (t.noteId && t.noteId !== props.project.id && !data.value.noteIds.includes(t.noteId)) return undefined
  if (t.form === 'rename') {
    const n = store.knowledgeNotes.value.find(n=>n.id===t.noteId)
    return n && title(n)
  }
  if (t.form === 'folder' && t.folderId) return folders.value.find(f=>f.id===t.folderId)?.name
  if (t.form === 'archive' && archived.value) return undefined
  return ''
})
const changed = computed(()=>!!target.value && current.value!==base.value)
const pendingDelete = ref<KnowledgeNote>()
const currentDraft = computed(()=>target.value && drafts.find(target.value))

function remember() {
  const t = target.value
  if (!t) return
  if (value.value === base.value && !changed.value) drafts.clear(t)
  else drafts.save({...t, projectTitle:title(props.project), text:value.value,base:base.value})
}
watch(value,remember,{flush:'sync'})
function acceptCurrent() {
  if (current.value === undefined || !target.value) return
  base.value = current.value
  value.value = current.value
  drafts.clear(target.value)
}
function keepMine() {
  if (current.value === undefined) return
  base.value = current.value
  remember()
}

async function open(which:typeof panel.value, dest?:ProjectFolderInfo, note?:KnowledgeNote) {
  target.value = undefined
  panel.value = which
  noteId.value = note?.id ?? ''
  folder.value = dest
  pendingDelete.value = (which === 'trash' || which === 'delete') ? props.project : undefined
  error.value = ''
  value.value = ''
  if (which === 'rename' || which === 'step' || which === 'folder' || which === 'child' || which === 'archive') {
    target.value = {projectId:props.project.id, form:which, noteId:note?.id, folderId:dest?.id}
    const d = drafts.find(target.value)
    base.value = d?.base ?? current.value ?? ''
    value.value = d?.text ?? base.value
  }
  await nextTick()
  const el = dialog.value
  if (!el) return
  if (!el.open) el.showModal()
  el.scrollTop = 0
  el.querySelector<HTMLElement>(which === 'capture' || which === 'archive' ? 'textarea' : 'form:not(.capture) input')?.focus()
}

watch(drafts.pending, draft=>{
  if (!draft || draft.projectId !== props.project.id || draft.form === 'project') return
  drafts.pending.value = undefined
  const dest = folders.value.find(f=>f.id===draft.folderId)
  const n = store.knowledgeNotes.value.find(row=>row.id===draft.noteId)
  if ((draft.folderId && !dest) || (draft.noteId && !n)) {
    store.showToast('原件已移除，草稿仍在知识库中','warning')
    return
  }
  open(draft.form,dest,n)
},{immediate:true})
function attach(target?:ProjectFolderInfo) { open('noteIds',target) }
function editFolder(target?:ProjectFolderInfo) { open('folder',target) }
function rename(note: KnowledgeNote) { open('rename',undefined,note) }
function move(note: KnowledgeNote) { open('move',undefined,note) }
defineExpose({open, attach, editFolder, rename, move})

function close() { dialog.value?.close() }
function failed() { error.value = '未保存，输入已保留。请检查存储空间和项目状态后重试。' }
function saved(view:'timeline'|'materials'|'tasks',id?:string) {
  close()
  emit('saved',view,id)
}
function link(id:string) {
  const key = panel.value
  if (key !== 'noteIds' && key !== 'todoIds') return
  if (!store.changeProjectMember(props.project.id,key,id,true,undefined,folder.value?.id)) return failed()
  saved(key === 'noteIds' ? 'materials' : 'tasks',folder.value?.id)
}
function relocate(id?:string) {
  if (!store.moveProjectMaterial(props.project.id,noteId.value,id)) return failed()
  saved('materials',id)
}
function submit() {
  if (changed.value || !target.value) return
  const text = value.value.trim()
  if (panel.value === 'archive') {
    if (!store.closeProjectCycle(props.project,text,totals.value)) return failed()
    drafts.clear(target.value)
    store.showToast('已归档，可在知识库的项目页重新打开','success')
    return close()
  }
  if (!text && panel.value !== 'step') return
  if (panel.value === 'folder') {
    if (folders.value.some(f => f.id !== folder.value?.id && f.name.toLowerCase() === text.toLowerCase())) {
      error.value = '这个资料夹名称已使用，请换一个。'
      return
    }
    const result = store.saveProjectFolder(props.project.id,text,folder.value?.id,noteId.value)
    if (!result) return failed()
    drafts.clear(target.value)
    return saved('materials',result.id)
  }
  if (panel.value === 'rename') {
    const note = store.knowledgeNotes.value.find(n => n.id === noteId.value)
    if (!note || !store.commitNote({ ...note,title:text })) return failed()
  }
  if (panel.value === 'step' && !store.setProjectStep(props.project.id,text)) return failed()
  if (panel.value === 'child') {
    const child = store.createProject(text,props.project.id)
    if (!child) return failed()
    drafts.clear(target.value)
    close()
    return store.openKnowledge(child.id)
  }
  drafts.clear(target.value)
  close()
}
function removeFolder() {
  if (pendingDelete.value !== props.project || !folder.value ||
      !store.removeProjectFolder(props.project.id,folder.value.id)) return failed()
  drafts.clear({projectId:props.project.id,form:'folder',folderId:folder.value.id})
  saved('materials')
}
function recycleProject() {
  if (pendingDelete.value !== props.project || !store.moveNotesToTrash([props.project])) {
    error.value = '未移入回收站，请核对项目最新内容和本机空间'
    return
  }
  close()
  store.openLibrary('projects')
  store.showToast('已移入回收站，关联资料和计划已保留','info')
}
</script>

<template>
  <dialog ref="dialog" class="project-actions" :aria-label="heading" @click.self="close" @close="panel='more'">
    <div class="sheet">
      <header><h2>{{ heading }}</h2><button class="zh-icon-btn" aria-label="关闭项目操作" @click="close"><ZhIcon name="close"/></button></header>
      <QuickCapture v-if="panel === 'capture'" :project-id="project.id" @saved="saved('timeline')"/>
      <div v-if="panel === 'more'" class="choices">
        <button @click="attach(destination)"><ZhIcon name="paperclip"/>{{ destination ? '添加到当前资料夹' : '关联资料' }}</button>
        <button @click="open('todoIds')"><ZhIcon name="check-square"/>关联计划</button>
        <button v-if="!archived" @click="open('step')"><ZhIcon name="arrow-right"/>{{ data.next ? '修改下一步' : '写下一步' }}</button>
        <button @click="editFolder()"><ZhIcon name="folder"/>新建资料夹</button>
        <button v-if="!data.parentId" @click="open('child')"><ZhIcon name="plus"/>新建子项目</button>
        <button v-if="items.length" @click="open('brief')"><ZhIcon name="file-text"/>整理交接</button>
        <button @click="rename(project)"><ZhIcon name="pen"/>修改项目名称</button>
        <button v-if="!archived" @click="open('archive')"><ZhIcon name="archive"/>归档项目</button>
        <button class="recycle" @click="open('trash')"><ZhIcon name="trash"/>移入回收站</button>
      </div>
      <ProjectBrief v-else-if="panel === 'brief'" :title="title(project)" :items="items"/>
      <template v-else-if="panel === 'noteIds' || panel === 'todoIds'">
        <MaterialImport v-if="panel === 'noteIds'" :project-id="project.id" :folder="folder" links @saved="emit('saved','materials',folder?.id)" @finished="close"/>
        <input class="zh-input search" type="search" v-model="value" :placeholder="panel === 'noteIds' ? '搜索知识库…' : '搜索待办或打卡…'" aria-label="搜索可关联内容"/>
        <div class="choices results">
          <button v-for="item in options" :key="item.id" @click="link(item.id)">
            <span>{{ item.name }}<small>{{ item.info }}</small></span><ZhIcon name="plus"/>
          </button>
          <p v-if="!options.length">{{ value ? '没有匹配的内容' : panel === 'noteIds' ? '可直接导入文件或存链接' : '暂无可关联的计划' }}</p>
        </div>
      </template>
      <div v-else-if="panel === 'move'" class="choices">
        <button v-if="movingFrom" @click="relocate()"><ZhIcon name="arrow-left"/>移回资料列表</button>
        <button v-for="f in folders" :key="f.id" :disabled="movingFrom === f.id" @click="relocate(f.id)">
          <ZhIcon name="folder"/><span>{{ f.name }}</span><ZhIcon v-if="movingFrom === f.id" name="check"/>
        </button>
        <button @click="open('folder',undefined,store.knowledgeNotes.value.find(n => n.id === noteId))"><ZhIcon name="plus"/>新建资料夹并移入</button>
      </div>
      <div v-else-if="panel === 'trash'">
        <p>只移走「{{ title(project) }}」。资料、计划和子项目会保留，恢复项目后重新关联。</p>
        <footer>
          <button type="button" class="zh-btn-soft" @click="close">取消</button>
          <button type="button" class="zh-btn-danger" @click="recycleProject">确认移入</button>
        </footer>
      </div>
      <div v-else-if="panel === 'delete'">
        <p>删除「{{ folder?.name }}」后，里面的资料会回到项目的资料列表。原件、进展和成果标记都会保留。</p>
        <footer>
          <button type="button" class="zh-btn-soft" @click="editFolder(folder)">取消</button>
          <button type="button" class="zh-btn-danger" @click="removeFolder">确认删除资料夹</button>
        </footer>
      </div>
      <form v-else-if="panel !== 'capture'" @submit.prevent="submit">
        <div v-if="changed" class="version" role="status">
          <template v-if="current!==undefined">
            <strong>内容已更新</strong>
            <p>当前版本 · {{ current || '已清空' }}</p>
            <p>下方是本机输入，核对后再保存。</p>
            <button type="button" class="zh-btn-soft" @click="acceptCurrent">采用新版</button>
            <button type="button" class="zh-btn-soft" @click="keepMine">保留我的输入</button>
          </template>
          <p v-else>原内容已移除或项目已归档。请在知识库的本机草稿中查看。</p>
        </div>
        <template v-if="panel==='archive'">
          <div v-if="closeoutLabel(totals)" class="version">
            <strong>本项目 · {{ closeoutLabel(totals) }}</strong>
            <small>保留归档当时的统计，不含子项目和未结算用时。</small>
          </div>
          <textarea v-model="value" rows="4" maxlength="4000" class="zh-input" aria-label="结项回顾" placeholder="这次做成了什么？下次想怎样改进？（选填）"/>
          <p>归档后可重开。计划、资料和子项目不受影响。</p>
        </template>
        <input v-else v-model="value" class="zh-input" :aria-label="heading"
          :maxlength="panel === 'folder' ? 60 : panel === 'rename' ? 160 : 80"
          :placeholder="panel === 'step' ? '接下来想做什么？' : panel === 'child' ? '子项目名称' : panel === 'folder' ? '资料夹名称' : '名称'"/>
        <p v-if="panel === 'folder' && !folder">只整理资料，无需单独跟踪进度。</p>
        <p v-if="panel === 'child'">子项目有自己的时间线、下一步和成果。</p>
        <p v-if="panel === 'rename' && noteId !== project.id">名称会同步更新到知识库原件。</p>
        <p v-if="panel === 'step'">{{ data.next && data.todoIds.includes(data.next.taskId) ? '修改或清空不会更改原计划。' : '先记在项目里，之后可以加入计划。' }}</p>
        <small v-if="currentDraft" :role="drafts.failed(currentDraft)?'alert':'status'">
          {{ drafts.failed(currentDraft) ? '暂存失败，请先复制文字' : '草稿已存本机' }}
        </small>
        <footer>
          <button v-if="panel === 'folder' && folder && !changed" class="danger" type="button" @click="open('delete',folder)">删除资料夹</button>
          <button class="zh-btn-soft" type="button" @click="close">{{ currentDraft ? '稍后继续' : '取消' }}</button>
          <button class="zh-btn-primary" :disabled="changed || (!value.trim() && panel!=='archive' && !(panel === 'step' && data.next))">
            {{ panel==='archive' ? '确认归档' : !value.trim() && panel === 'step' && data.next ? '清空' : panel === 'child' || (panel === 'folder' && !folder) ? '创建' : '保存' }}
          </button>
        </footer>
      </form>
      <p v-if="error" role="alert">{{ error }}</p>
    </div>
  </dialog>
</template>

<style scoped>
.project-actions { margin:auto; padding:0; border:0; width:min(460px,94vw); max-height:84dvh; background:var(--zh-panel); color:var(--zh-ink); border-radius:24px; box-shadow:var(--zh-overlay-shadow); overflow:auto; overscroll-behavior:contain; }
.project-actions::backdrop { background:rgba(17,35,26,.32); }
.sheet { padding:18px 22px 24px; overflow-wrap:anywhere; }
header,footer,.choices button { display:flex; align-items:center; gap:10px; }
header { justify-content:space-between; margin-bottom:12px; }
h2 { font-size:18px; }
.choices button,.danger { color:inherit; border:0; background:none; padding:0 8px; min-height:48px; border-radius:12px; text-align:left; }
.choices button { width:100%; font-size:15px; gap:14px; }
.choices button:hover { background:var(--zh-accent-soft); }
.choices button svg { color:var(--zh-accent-deep); flex:none; }
.choices button.recycle,.choices button.recycle svg { color:var(--zh-danger); }
.version { padding:14px; border-radius:16px; background:var(--zh-accent-soft); margin-bottom:12px; font-size:14px; }
.version p { color:var(--zh-ink-secondary); white-space:pre-wrap; }
.version button { margin:10px 6px 0 0; font-size:13px; }
textarea.zh-input { height:auto; min-height:122px; line-height:1.65; padding:12px; resize:vertical; }
.choices span { flex:1; }
.zh-input { width:100%; min-width:0; }
.material-import { margin-bottom:12px; }
.results { max-height:min(40dvh,340px); overflow:auto; margin-top:8px; }
.results button { padding-block:10px; }
.results button+button { border-top:1px solid var(--zh-divider); }
p,small { display:block; font-size:14px; color:var(--zh-muted); line-height:1.5; margin-top:10px; }
small { font-size:13px; margin-top:3px; }
footer { justify-content:flex-end; margin-top:18px; flex-wrap:wrap; }
.danger,[role=alert] { color:var(--zh-danger); }
.danger { margin-right:auto; font-size:14px; padding:0; }
@media(max-width:768px) {
 .project-actions { width:100%; max-width:none; margin:auto 0 0; border-radius:24px 24px 0 0; }
 .sheet { padding:14px 16px calc(20px + env(safe-area-inset-bottom,0px)); }
 .choices button { min-height:50px; font-size:16px; }
}
</style>
