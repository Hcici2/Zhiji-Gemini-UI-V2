<script setup lang="ts">
import { computed, ref, nextTick, watch, onBeforeUnmount } from 'vue'
import ZhIcon, { type ZhIconName } from '../components/ZhIcon.vue'
import ZhMarkdownView from '../components/ZhMarkdownView.vue'
import MaterialCover from '../components/MaterialCover.vue'
import MaterialImport from '../components/MaterialImport.vue'
import { materialCaptions } from '../utils/materialCaptions'
import { useZhijiStore } from '../store/useZhijiStore'
import { askConfirm } from '../composables/useConfirmDialog'
import type { KnowledgeViewMode, KnowledgeNote } from '../types'
import { isArchived, isProject, projectCounts } from '../utils/project'
import ProjectDraftRows from '../components/ProjectDraftRows.vue'
import { newProjectTarget } from '../store/projectDrafts'
import { hasNoteContent } from '../utils/today'
import { readStorageJson, writeStorageJson } from '../services/storageService'

const store = useZhijiStore()


const tabs = { all:'资料', projects:'项目', results:'成果' }
const extra = { inbox:'收集箱', organized:'已整理', pinned:'已置顶', conflicts:'同步冲突', blank:'空白笔记' }
type Slice = keyof typeof tabs | keyof typeof extra
const activeSlice = ref<Slice>('all')
const filter = computed(() => activeSlice.value in extra ? extra[activeSlice.value as keyof typeof extra] : '')
const modal = ref<HTMLDialogElement>()
const importer = ref<InstanceType<typeof MaterialImport>>()
const panel = ref<'add'|'more'|'project'|'drafts'|'organize'>('add')
const panelTitle = computed(()=>({add:'新增',more:'更多',project:'新建项目',drafts:'本机草稿',organize:'归入项目'})[panel.value])
const collecting=computed(()=>activeSlice.value==='inbox' || activeSlice.value==='organized')
const pendingCount=computed(()=>store.knowledgeNotes.value.filter(n=>!n.project && n.category==='收集箱' && hasNoteContent(n)).length)
const projectQuery=ref('')
const organizeError=ref('')
const projectName = ref('')
const projectError = ref(false)
const drafts = store.projectDrafts
const draftCount = computed(()=>store.noteDrafts.value.length + drafts.rows.value.length)
function rememberName(event:Event) {
  const text = (event.target as HTMLInputElement).value
  if (!text.trim()) drafts.clear(newProjectTarget)
  else drafts.save({...newProjectTarget, projectTitle:'', base:'',text})
}
const nameInput = ref<HTMLInputElement>()
const search = ref<HTMLInputElement>()
const searching = ref(false)
const keyword = ref('')
const sortBy = ref<'latest'|'updated'|'title'>('latest')
const sorts = { latest:'最近归档', updated:'最近修改', title:'按标题' }
const layouts = { cards:'卡片', table:'列表', split:'分栏' }
const limit = ref(36)
const batch = ref(false)
const selectedIds = ref<string[]>([])
const previewId = ref('')
const sortKey = computed(()=>'zhiji-library-sort:'+store.currentWorkspace.value)
watch(sortKey,key=>{
  const saved=readStorageJson<string>(key).data
  sortBy.value=saved==='updated'||saved==='title' ? saved : 'latest'
},{immediate:true})
watch(sortBy,value=>{ writeStorageJson(sortKey.value,value) })
const projects = computed(() => store.knowledgeNotes.value.filter(isProject))
const available=computed(()=>projects.value.filter(p=>!isArchived(p) && !p.conflict))
const destinations=computed(()=>available.value.filter(p=>p.title.toLowerCase().includes(projectQuery.value.trim().toLowerCase())))
const archivedCount = computed(()=>projects.value.filter(isArchived).length)
const showArchived = ref(false)
watch(archivedCount, count=>{ if (!count) showArchived.value=false })
const index = computed(() => {
  const notes = new Map(store.knowledgeNotes.value.map(n => [n.id,n]))
  const children = new Map<string,KnowledgeNote[]>()
  const results = new Map<string,KnowledgeNote[]>()
  for (const n of projects.value) {
    const parentId = n.project.parentId
    if (parentId && notes.get(parentId)?.project) {
      children.set(parentId,[...children.get(parentId) ?? [],n])
    }
    for (const id of n.project.noteIds) {
      if (notes.has(id) && n.project.records?.[id]?.resultAt) results.set(id,[...results.get(id) ?? [],n])
    }
  }
  return { notes, children, results }
})
function projectCaption(n: KnowledgeNote) {
  const data = n.project
  if (!data) return ''
  const count = index.value.children.get(n.id)?.length
  const parent = data.parentId && index.value.notes.get(data.parentId)
  const counts = projectCounts(data.noteIds.filter(id => index.value.notes.has(id)).length,
    data.todoIds.filter(id => store.todoHabits.value.some(t => t.id === id)).length)
  return [parent && parent.title, count && count + ' 个子项目', counts && (count ? '本层 ' : '') + counts]
    .filter(Boolean).join(' · ') || n.body.trim()
}
const phone = window.matchMedia('(max-width:768px)')
const mobile = ref(phone.matches)
function resize() { mobile.value = phone.matches }
phone.addEventListener('change',resize)
onBeforeUnmount(() => phone.removeEventListener('change',resize))
const modeKey = computed(() => 'zhiji-library-mode:' + store.currentWorkspace.value + (mobile.value ? ':mobile' : ':desktop'))
const mode = ref<KnowledgeViewMode>('cards')
watch(modeKey, key => {
  const saved = readStorageJson<KnowledgeViewMode>(key).data
  mode.value = !mobile.value && (saved === 'table' || saved === 'split') ? saved : 'cards'
}, {immediate:true})
const viewMode = computed({
  get: () => mode.value,
  set: (value:KnowledgeViewMode) => {
    mode.value = value
    if (!writeStorageJson(modeKey.value, value).ok) store.showToast('本次已切换，浏览偏好未保存','info')
  }
})

const files = computed(() => new Map(store.attachments.value.map(a => [a.id,a])))
const captions = computed(()=>materialCaptions(store.attachments.value,store.positions.value))
function file(n: KnowledgeNote) {
  return files.value.get(n.attachmentIds[0])
}
function icon(n: KnowledgeNote): ZhIconName {
  if (n.project) return 'folder'
  if (n.sourceUrl) return 'globe'
  const kind = file(n)?.fileType
  if (kind === 'video' || kind === 'image') return kind
  if (kind === 'audio') return 'play'
  return kind === 'pdf' ? 'book' : kind ? 'paperclip' : 'file-text'
}
const query = computed(() => keyword.value.trim().toLowerCase())
function caption(n: KnowledgeNote) {
  if (n.project && isArchived(n)) return '已归档 · ' + (n.project.closures?.slice(-1)[0]?.summary || projectCaption(n) || '查看项目')
  if (n.project) return n.project.next?.text ? '下一步 · ' + n.project.next.text : projectCaption(n)
  const q = query.value
  if (q) {
    const match = n.marks?.find(m=>m.text.toLowerCase().includes(q))
    if (match) return match.text
    const i = n.body.toLowerCase().indexOf(q)
    if (i >= 0) return (i>16?'…':'') + n.body.slice(Math.max(0,i-16), i+90)
  }
  const att = file(n)
  return (n.body.trim() && n.excerpt) || n.sourceUrl || (att && captions.value.get(att.id)) || ''
}
const hasBlankNotes = computed(()=>store.knowledgeNotes.value.some(n=>!hasNoteContent(n)))
const filtered = computed(() => {
  const q = query.value
  const list = store.knowledgeNotes.value.filter(n => {
    switch (activeSlice.value) {
      case 'all': if ((n.project && !q) || !hasNoteContent(n)) return false; break
      case 'inbox': if (n.category !== '收集箱' || n.project || !hasNoteContent(n)) return false; break
      case 'organized': if (n.category !== '已整理' || n.project || !hasNoteContent(n)) return false; break
      case 'blank': if (hasNoteContent(n)) return false; break
      case 'projects':
        if (!n.project) return false
        if (!q) {
          if (isArchived(n)!==showArchived.value) return false
          const parent = n.project.parentId && index.value.notes.get(n.project.parentId)
          if (!showArchived.value && parent && parent.project && !isArchived(parent)) return false
        }
        break
      case 'results': if (!index.value.results.has(n.id)) return false; break
      case 'pinned': if (!n.pinned) return false; break
      case 'conflicts': if (!n.conflict) return false
    }
    return !q || [n.title,n.body,n.category,...n.tags,n.sourceUrl,n.project?.next?.text,...n.project?.folders?.map(f=>f.name) ?? [],
      ...n.attachmentIds.map(id=>files.value.get(id)?.fileName),...n.marks?.map(m=>m.text) ?? [],
      ...n.project?.closures?.map(c=>c.summary) ?? [], ...index.value.results.get(n.id)?.map(p=>p.title) ?? []].join(' ').toLowerCase().includes(q)
  })
  return list.sort((a,b) => Number(b.pinned) - Number(a.pinned) ||
    (sortBy.value === 'title' ? store.getNoteDisplayTitle(a).localeCompare(store.getNoteDisplayTitle(b),'zh-CN')
    : sortBy.value === 'updated' ? b.updatedAt.localeCompare(a.updatedAt)
    : b.archiveDate.localeCompare(a.archiveDate) || b.createdAt.localeCompare(a.createdAt)))
})
const displayed = computed(() => filtered.value.slice(0,limit.value))
const cards = computed(() => displayed.value.map(note=>{
  const title = store.getNoteDisplayTitle(note)
  const subtitle = caption(note)
  return { note, title, subtitle:subtitle === title ? '' : subtitle }
}))
const split = computed(() => viewMode.value === 'split' && !batch.value)
const preview = computed(() => displayed.value.find(n=>n.id===previewId.value) ?? displayed.value[0])
watch([activeSlice,query,sortBy,showArchived],()=>{
  limit.value=36
  selectedIds.value=[]
  if (store.activePage.value==='knowledge' && !store.currentProject.value) window.scrollTo(0,0)
})
function choose(tab:Slice) {
  activeSlice.value=tab
  showArchived.value=false
  keyword.value=''
  searching.value=batch.value=false
  selectedIds.value=[]
  if (store.activePage.value==='knowledge' && !store.currentProject.value) window.scrollTo(0,0)
  modal.value?.close()
}
function toggleSearch() {
  keyword.value=''
  searching.value=!searching.value
  if (searching.value) nextTick(()=>search.value?.focus())
}
watch(store.libraryRequest, tab=>{
  if (tab) {choose(tab);store.libraryRequest.value=null}
},{immediate:true})
watch(store.currentWorkspace,()=>choose('all'))
async function menu(which: typeof panel.value) {
  panel.value=which
  projectQuery.value=organizeError.value=''
  projectName.value=drafts.find(newProjectTarget)?.text ?? ''
  projectError.value=false
  await nextTick()
  if (!modal.value?.open) modal.value?.showModal()
  if (which === 'project') nameInput.value?.focus()
}
function createProject() {
  if (!projectName.value.trim()) return
  const created = store.createProject(projectName.value)
  if (!created) { projectError.value=true; return }
  drafts.clear(newProjectTarget)
  choose('projects')
  store.openKnowledge(created.id)
}
function newNote() {
  choose('all')
  store.openNoteDetail(null,false)
}
function select(n:KnowledgeNote) {
  if (batch.value) toggleSelect(n.id)
  else if (split.value) previewId.value=n.id
  else store.openKnowledge(n.id)
}
function toggleBatch(){
  modal.value?.close()
  batch.value=!batch.value
  selectedIds.value=[]
}
function toggleSelect(id: string) {
  if (selectedIds.value.includes(id)) {
    selectedIds.value = selectedIds.value.filter(x => x !== id)
  } else {
    selectedIds.value.push(id)
  }
}

function organize(project?:KnowledgeNote) {
  const restore=activeSlice.value==='organized'
  const selection=filtered.value.filter(n=>selectedIds.value.includes(n.id))
  if (!collecting.value || selection.length!==selectedIds.value.length ||
    !store.organizeInbox(selection,restore,project)) {
    const message='资料或项目有变动，或本机空间不足。请核对后重试。'
    if (modal.value?.open) organizeError.value=message
    else store.showToast(message,'warning')
    return
  }
  store.showToast(selection.length+' 份资料'+(restore?'已移回收集箱':project?'已关联「'+project.title+'」':'已整理，仍可在资料中查看'),'success')
  toggleBatch()
}

async function batchMoveToTrash() {
  if (!selectedIds.value.length) return
  const selection = store.knowledgeNotes.value.filter(n=>selectedIds.value.includes(n.id))
  const ok = await askConfirm({
    title: '批量移入回收站',
    message: `确定将选中的 ${selectedIds.value.length} 项移入回收站吗？移入后仍可在回收站恢复。`,
    confirmText: '移入回收站',
    tone: 'danger'
  })
  if (!ok) return
  if (selection.length !== selectedIds.value.length || !store.moveNotesToTrash(selection)) {
    store.showToast('未移入回收站，请核对内容和本机空间','warning')
    return
  }
  store.showToast(`已将 ${selectedIds.value.length} 项移入回收站`, 'info')
  toggleBatch()
}

</script>

<template>
  <div class="library">
    <header class="library-head zh-root-head">
      <h1>知识库</h1>
      <nav class="library-tabs" aria-label="知识库内容">
        <button v-for="(label,key) in tabs" :key="key" :aria-pressed="activeSlice===key || (key==='all' && !!filter)"
          @click="choose(key)">{{ label }}</button>
      </nav>
      <label v-if="!mobile || searching" class="lookup">
        <ZhIcon name="search" :size="17"/>
        <input type="search" ref="search" v-model="keyword" :placeholder="activeSlice==='projects'?'搜索项目':activeSlice==='results'?'搜索成果':filter?'搜索'+filter:'搜索资料、项目和标记'"
          aria-label="搜索知识库内容" @keydown.esc="mobile ? toggleSearch() : keyword=''"/>
      </label>
      <div class="actions zh-root-tools">
        <button v-if="mobile" :aria-label="searching?'关闭搜索':'搜索资料'" :aria-expanded="searching" @click="toggleSearch">
          <ZhIcon :name="searching?'close':'search'" :size="20"/>
        </button>
        <button :class="{'zh-icon-btn':!mobile}" class="more" aria-label="知识库更多" title="更多" @click="menu('more')"><ZhIcon name="more" :size="22"/></button>
        <button class="kb-create-btn" :class="{'zh-btn-primary':!mobile}" aria-label="新增" @click="menu('add')">
          <ZhIcon name="plus" :size="mobile?22:18"/><span v-if="!mobile">新增</span>
        </button>
      </div>
    </header>
    <MaterialImport ref="importer" style="display:none" @saved="choose('all')"/>
    <div v-if="activeSlice==='projects' && archivedCount && !query && !batch" class="project-state">
      <button :aria-pressed="!showArchived" @click="showArchived=false">进行中</button>
      <button :aria-pressed="showArchived" @click="showArchived=true">已归档 · {{ archivedCount }}</button>
    </div>
    <div v-if="collecting" class="inbox-bar">
      <template v-if="!batch">
        <button :aria-pressed="activeSlice==='inbox'" @click="choose('inbox')">收集箱{{ pendingCount?' · '+pendingCount:'' }}</button>
        <button :aria-pressed="activeSlice==='organized'" @click="choose('organized')">已整理</button>
        <button v-if="displayed.length" class="select-inbox" @click="toggleBatch"><ZhIcon name="check-square" :size="16"/>多选</button>
        <button aria-label="退出收集箱" @click="choose('all')"><ZhIcon name="close" :size="18"/></button>
      </template>
      <template v-else>
        <button aria-label="退出多选" @click="toggleBatch"><ZhIcon name="close" :size="16"/>{{ selectedIds.length?'已选 '+selectedIds.length:'取消' }}</button>
        <button aria-label="移入回收站" :disabled="!selectedIds.length" @click="batchMoveToTrash"><ZhIcon name="trash" :size="17"/></button>
        <button v-if="activeSlice==='inbox' && available.length" class="zh-btn-soft" :disabled="!selectedIds.length" @click="menu('organize')">归入项目</button>
        <button class="zh-btn-primary" :disabled="!selectedIds.length" @click="organize()">{{activeSlice==='organized'?'移回收集箱':'标为已整理'}}</button>
      </template>
    </div>
    <div v-else-if="filter || batch" class="context">
      <button v-if="filter" class="zh-btn-soft" @click="choose('all')">{{ filter }} <ZhIcon name="close" :size="14"/></button>
      <template v-if="batch">
        <span>已选 {{ selectedIds.length }}</span>
        <button class="zh-btn-soft" :disabled="!selectedIds.length" @click="batchMoveToTrash">移入回收站</button>
        <button class="zh-btn-soft" @click="toggleBatch">完成</button>
      </template>
    </div>
    <section v-if="!displayed.length" class="blank zh-quiet-empty">
      <ZhIcon :name="query?'search':activeSlice==='projects'?'folder':'book'" :size="34"/>
      <p>{{ query?'没有找到匹配的内容':filter?filter+'为空':activeSlice==='projects'?archivedCount?'没有进行中的项目':'还没有项目':activeSlice==='results'?'在项目里标为成果的资料会显示在这里':'还没有资料' }}</p>
      <button v-if="query" class="zh-btn-soft" @click="keyword=''">清空搜索</button>
      <button v-else-if="activeSlice==='projects'" class="zh-btn-soft" @click="menu('project')">新建项目</button>
      <button v-else-if="activeSlice==='all'" class="zh-btn-soft" @click="menu('add')">添加资料</button>
    </section>
    <div v-else class="layout" :class="{split}">
      <div class="entries" :class="{cards:viewMode==='cards', compact:viewMode==='table'}">
        <div v-for="{note:n,title,subtitle} in cards" :key="n.id" class="shelf">
          <button class="entry"
            :aria-pressed="batch?selectedIds.includes(n.id):split?preview.id===n.id:undefined" @click="select(n)">
            <span v-if="batch" class="tick"><ZhIcon v-if="selectedIds.includes(n.id)" name="check" :size="15"/></span>
            <MaterialCover v-else :file="file(n)" :icon="icon(n)"/>
            <span class="copy">
              <strong>{{ title }}</strong>
              <span v-if="subtitle" class="excerpt">{{ subtitle }}</span>
            </span>
            <span class="aside">
              <ZhIcon v-if="n.conflict" name="alert" aria-label="存在冲突" :size="15"/>
              <ZhIcon v-else-if="n.pinned" name="pin" aria-label="置顶" :size="14"/>
              <span v-if="!n.project">{{ n.archiveDate.startsWith(store.todayStr.value.slice(0,4))?n.archiveDate.slice(5):n.archiveDate }}</span>
              <ZhIcon v-else name="chevron-right" :size="16"/>
            </span>
          </button>
          <div v-if="activeSlice==='results' && !batch" class="sources">
            <button v-for="p in index.results.get(n.id)" :key="p.id" class="source" @click="store.openKnowledge(p.id)">
              <ZhIcon name="folder" :size="15"/><span>{{ p.title }}</span><ZhIcon name="chevron-right" :size="13"/>
            </button>
          </div>
        </div>
        <button class="zh-btn-soft more-entries" v-if="displayed.length < filtered.length" @click="limit+=36">显示更多</button>
      </div>
      <article v-if="split && preview" class="zh-card sample">
        <h2>{{ store.getNoteDisplayTitle(preview) }}</h2>
        <button class="zh-btn-soft" @click="store.openKnowledge(preview.id)">{{ preview.project?'进入项目':'打开资料' }}</button>
        <p v-if="preview.project || !preview.body">{{ caption(preview) }}</p>
        <ZhMarkdownView v-if="preview.body" :content="preview.body" compact/>
      </article>
    </div>

    <dialog ref="modal" class="library-dialog" :aria-label="panelTitle" @click.self="modal?.close()">
      <div class="sheet">
        <header>
          <h2>{{ panelTitle }}</h2>
          <button class="zh-icon-btn" aria-label="关闭" @click="modal?.close()"><ZhIcon name="close"/></button>
        </header>
        <form v-if="panel==='project'" class="project-create" @submit.prevent="createProject">
          <input class="zh-input" ref="nameInput" v-model="projectName" @input="rememberName" placeholder="项目名称" maxlength="120"/>
          <small v-if="drafts.failed(newProjectTarget)" role="alert">暂存失败，请先复制名称</small>
          <small v-else-if="drafts.find(newProjectTarget)">草稿已存本机</small>
          <p v-if="projectError" role="alert">无法保存，请检查本机可用空间。</p>
          <button class="zh-btn-primary" :disabled="!projectName.trim()">创建项目</button>
        </form>
        <template v-else-if="panel==='drafts'">
          <ProjectDraftRows @create="menu('project')" @close="modal?.close()"/>
          <button v-for="draft in store.noteDrafts.value" :key="draft.editingId ?? 'new'" class="draft-row"
            @click="modal?.close();store.openNoteDetail(draft.editingId,false)">
            <ZhIcon name="pen"/>
            <span>{{ draft.title.trim() || draft.body.trim().slice(0,50) || '未命名笔记' }}</span>
            <small v-if="draft.editingId && !store.knowledgeNotes.value.some(n=>n.id===draft.editingId)">原文已移除</small>
          </button>
        </template>
        <template v-else-if="panel==='organize'">
          <p class="organize-guide">将 {{ selectedIds.length }} 份资料标为已整理，并在项目中引用原件。</p>
          <input v-if="available.length>5" v-model="projectQuery" type="search" class="zh-input" aria-label="查找进行中的项目" placeholder="查找进行中的项目"/>
          <button v-for="p in destinations" :key="p.id" class="destination" @click="organize(p)">
            <ZhIcon name="folder"/><span>{{ p.project.parentId && index.notes.get(p.project.parentId)?.title ? index.notes.get(p.project.parentId)?.title+' / ' : '' }}{{ p.title }}</span>
          </button>
          <p v-if="!destinations.length" class="organize-guide">没有匹配的进行中项目</p>
          <p v-if="organizeError" role="alert">{{ organizeError }}</p>
        </template>
        <template v-else-if="panel==='add'">
          <button @click="modal?.close();store.quickSheetOpen.value=true"><ZhIcon name="pen"/>随时速记</button>
          <button @click="newNote"><ZhIcon name="pen"/>新建笔记</button>
          <button @click="modal?.close();importer?.show()"><ZhIcon name="link"/>存链接</button>
          <button @click="modal?.close();importer?.choose()"><ZhIcon name="upload"/>导入文件</button>
          <button @click="menu('project')"><ZhIcon name="folder"/>新建项目</button>
        </template>
        <template v-else>
          <div class="options" aria-label="排序">
            <button v-for="(label,key) in sorts" :key="key" :aria-pressed="sortBy===key" @click="sortBy=key;modal?.close()">{{ label }}</button>
          </div>
          <div v-if="!mobile" class="options" aria-label="布局">
            <button v-for="(label,key) in layouts" :key="key" :aria-pressed="viewMode===key" @click="viewMode=key;modal?.close()">{{ label }}</button>
          </div>
          <button v-if="draftCount" @click="panel='drafts'"><ZhIcon name="pen"/>本机草稿 · {{ draftCount }}</button>
          <button @click="choose('inbox')"><ZhIcon name="inbox"/>收集箱{{ pendingCount?' · '+pendingCount:'' }}</button>
          <button @click="choose('pinned')"><ZhIcon name="pin"/>已置顶</button>
          <button v-if="hasBlankNotes" @click="choose('blank')"><ZhIcon name="file-text"/>空白笔记</button>
          <button v-if="store.knowledgeNotes.value.some(n=>n.conflict)" @click="choose('conflicts')"><ZhIcon name="alert"/>同步冲突</button>
          <button v-if="displayed.length" @click="toggleBatch"><ZhIcon name="check-square"/>{{ batch?'退出多选':'多选' }}</button>
        </template>
      </div>
    </dialog>
  </div>
</template>

<style scoped>
.draft-row span { flex:1; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; text-align:left; }
.draft-row small { color:var(--zh-muted); }
.project-state { display:flex; gap:18px; margin:0 0 10px; }
.project-state button { min-height:40px; border:none; border-bottom:2px solid transparent; padding:0 2px; color:var(--zh-muted); background:none; font-size:14px; }
.project-state [aria-pressed=true] { color:var(--zh-accent-deep); border-color:var(--zh-accent); font-weight:600; }
.library { margin:auto;max-width:1120px;padding-bottom:40px; }
.library-head,.actions,.context,.lookup,.aside,.sheet header,.sheet>button { display:flex;align-items:center;gap:12px }
.library-head { position:sticky;top:var(--zh-topbar-height);z-index:5;background:var(--zh-bg);margin-bottom:0;padding-bottom:20px }
.actions { margin-left:0;gap:8px }
.library-tabs,.options { display:flex;align-items:center;gap:3px;border-radius:24px;background:var(--zh-accent-soft);padding:4px }
.library-tabs { margin-right:auto;flex:none }
.library-tabs button,.options button { flex:1;border-radius:21px;background:none;border:0;padding:8px 21px;color:var(--zh-muted);white-space:nowrap;font-weight:550;font-size:14px }
.library-tabs button[aria-pressed=true],.options button[aria-pressed=true] { background:var(--zh-panel);color:var(--zh-accent-deep);box-shadow:var(--zh-shadow-pill);font-weight:650 }
.lookup { color:var(--zh-muted);border:1px solid var(--zh-border);background:var(--zh-panel);padding:0 14px;height:40px;border-radius:24px;gap:8px;min-width:0 }
.lookup input { width:100%;min-width:0;outline:none;border:none;background:transparent;color:var(--zh-ink);font:inherit;font-size:14px }
.lookup:focus-within,.entry:focus-visible { outline:2px solid var(--zh-accent) }
.context { font-size:14px;flex-wrap:wrap;margin:12px 0 }
.context button:last-child { margin-left:auto }
.inbox-bar { display:flex;align-items:center;gap:6px;margin:0 0 12px;font-size:14px;flex-wrap:wrap }
.inbox-bar button { display:inline-flex;gap:5px;align-items:center;justify-content:center;min-height:44px;padding:0 11px;font-size:14px }
.inbox-bar button:not([class*="zh-btn"]) { border:0;background:none;color:var(--zh-muted) }
.inbox-bar button:not([class*="zh-btn"])[aria-pressed=true] { color:var(--zh-accent-deep);font-weight:650;box-shadow:inset 0 -2px var(--zh-accent);border-radius:0 }
.inbox-bar button[aria-label]:not(:first-child) { width:44px }
@media(max-width:370px) {
  .inbox-bar { gap:3px }
  .inbox-bar button { padding:0 7px;font-size:13px }
}
.inbox-bar button:first-child:not([aria-pressed]),.inbox-bar button:nth-child(2)[aria-pressed] { margin-right:auto }
.inbox-bar button:first-child { padding-left:0 }
.inbox-bar button:disabled { opacity:.54 }
.sheet .destination span { text-align:left;overflow-wrap:anywhere }
.organize-guide { margin:6px 0 14px;font-size:14px;color:var(--zh-muted);line-height:1.6 }
.layout.split { display:grid;grid-template-columns:minmax(265px,1fr) minmax(0,1.6fr);gap:18px;align-items:start }
.sample { position:sticky;top:calc(var(--zh-topbar-height) + 76px);padding:24px;overflow:auto;max-height:calc(100dvh - var(--zh-topbar-height) - 96px);overflow-wrap:anywhere }
.sample button { margin:12px 0 }
.entries { display:grid;align-content:start;grid-template-columns:minmax(0,1fr);border-radius:20px;background:var(--zh-panel);padding:0 16px }
.entry { display:flex;gap:13px;align-items:center;text-align:left;min-width:0;width:100%;border:0;background:transparent;color:var(--zh-ink);padding:15px 0 }
.shelf { min-width:0 }
.shelf + .shelf { border-top:1px solid var(--zh-divider) }
.sources { display:flex;gap:6px;flex-wrap:wrap;margin:-10px 0 8px 56px }
.source { display:flex;align-items:center;min-width:0;gap:5px;font-size:13px;padding:6px 0;text-align:left;color:var(--zh-accent-deep);background:none;border:none }
.source span { white-space:nowrap;overflow:hidden;text-overflow:ellipsis }
.source svg { flex:none }
.entry[aria-pressed=true] strong,.entry:hover strong { color:var(--zh-accent-deep) }
.tick { border:1px solid var(--zh-border-strong);width:22px;height:22px;display:grid;place-items:center;border-radius:50%;flex:none }
.entry[aria-pressed=true] .tick { background:var(--zh-accent);color:var(--zh-on-accent) }
.copy { min-width:0;flex:1 }
strong,.excerpt { display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis }
strong { font-weight:600;font-size:16px;line-height:1.5 }
.excerpt { margin-top:4px;font-size:14px;color:var(--zh-muted);line-height:1.5 }
.aside { font-size:12px;gap:6px;color:var(--zh-muted);font-variant-numeric:tabular-nums }
.aside :deep(svg) { color:var(--zh-accent) }
.more-entries { grid-column:1/-1;justify-self:center;margin:10px }
.library-dialog { margin:auto;padding:0;color:var(--zh-ink);background:var(--zh-panel);border:none;width:min(400px,96vw);border-radius:24px;box-shadow:var(--zh-overlay-shadow) }
.library-dialog::backdrop { background:rgba(17,35,26,.32) }
.sheet { padding:18px 20px 20px }
.sheet header { justify-content:space-between;margin-bottom:8px }
.sheet h2 { font-size:18px }
.sheet>button { background:none;border:none;color:inherit;font-size:16px;min-height:50px;width:100%;padding:0 8px;border-radius:12px }
.sheet>button:hover { background:var(--zh-accent-soft) }
.sheet>button :deep(svg) { color:var(--zh-accent) }
.options { margin-bottom:12px }
.options button { padding:9px 2px }
.project-create { display:grid;gap:14px }
@media (min-width:769px) {
 .cards { grid-template-columns:repeat(auto-fill,minmax(min(100%,285px),1fr));gap:16px;background:none;padding:0 }
 .cards .entry { display:grid;grid-template-columns:44px 1fr;padding:18px;gap:12px;align-content:start;border-radius:20px }
 .cards .shelf { border:1px solid var(--zh-border);border-radius:20px;background:var(--zh-panel) }
 .cards .sources { margin:-8px 18px 12px }
 .cards .shelf:hover { border-color:var(--zh-accent) }
 .cards .aside { grid-column:2;grid-row:1;justify-self:end }
 .cards .copy { grid-column:1/-1 }
 .cards .excerpt { white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;min-height:42px;overflow-wrap:anywhere }
 .compact .copy { display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.8fr);gap:16px;align-items:center }
 .compact .excerpt { margin:0 }
}
@media (max-width:768px) {
 .library-head { display:grid;grid-template-columns:1fr auto;gap:12px;margin:-16px -16px 0;top:0;padding:calc(16px + env(safe-area-inset-top,0px)) 16px 12px }
 .actions { grid-column:2;grid-row:1;justify-self:end;gap:0 }
 .library-tabs,.lookup { grid-column:1/-1;margin:0 }
 .library-tabs button { min-height:40px;padding:6px 0 }
 .lookup { height:46px }
 .lookup input { font-size:16px }
 .entries { padding:0 14px }
 .entry { gap:11px;padding:14px 0 }
 .excerpt { font-size:13px;margin-top:3px }
 .aside { flex-direction:column-reverse;align-items:flex-end;align-self:flex-start;padding-top:4px }
 .library-dialog { width:100%;max-width:none;margin:auto 0 0;border-radius:24px 24px 0 0 }
 .sheet { padding-bottom:calc(22px + env(safe-area-inset-bottom,0px)) }
}
</style>
