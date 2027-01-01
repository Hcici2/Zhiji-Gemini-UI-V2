<script setup lang="ts">
import { computed, ref, watch, nextTick } from 'vue'
import type { AttachmentFile, KnowledgeNote } from '../types'
import ReadingNotes from '../components/ReadingNotes.vue'
import MaterialReader from '../components/MaterialReader.vue'
import MaterialImport from '../components/MaterialImport.vue'
import { webLink, markLabel } from '../services/localFiles'
import ZhIcon from '../components/ZhIcon.vue'
import ZhSelect from '../components/ZhSelect.vue'
import ZhDatePicker from '../components/ZhDatePicker.vue'
import ZhMarkdownView from '../components/ZhMarkdownView.vue'
import ZhRichEditor from '../components/ZhRichEditor.vue'
import EmptyState from '../components/EmptyState.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { askConfirm } from '../composables/useConfirmDialog'
import { countRealCharacters } from '../utils/date'
import { fingerprint } from '../services/sync/records'

const store = useZhijiStore()

const creating = computed(() => !store.selectedNoteId.value)
const currentDraft = computed(()=>store.readNoteDraft(store.selectedNoteId.value || null))
const missingOriginal = computed(()=>!creating.value && !store.selectedNote.value)
const note = computed<KnowledgeNote|null>(() => {
  if (store.selectedNote.value) return store.selectedNote.value
  const draft = currentDraft.value
  if (!creating.value && !draft) return null
  return {
    id:store.selectedNoteId.value, title:'', body:'', excerpt:'', category:'收集箱', tags:[],
    archiveDate:store.todayStr.value,createdAt:'',updatedAt:'',wordCount:0,readMinutes:0,pinned:false,
    linkedNoteIds:draft?.linkedNoteIds ?? [],attachmentIds:draft?.attachmentIds ?? [],versions:[]
  }
})
// 只比较编辑表单包含的字段。阅读、置顶或添加标记不会使草稿过期。
const currentDigest = computed(()=>{
  const n=store.selectedNote.value
  return n ? fingerprint({id:n.id,title:n.title,body:n.body,tags:n.tags,category:n.category,
    archiveDate:n.archiveDate,sourceUrl:n.sourceUrl ?? ''}) : ''
})
const baseDigest = ref('')
const draftSaved = ref(true)
const editing = ref(false)
const changed = computed(()=>editing.value && !creating.value && (missingOriginal.value || baseDigest.value!==currentDigest.value))
const focusWriting = ref(false)
const showVersions = ref(false)
const showReadFind = ref(false)
const moreMenuOpen = ref(false)

// 编辑态字段
const editTitle = ref('')
const editBody = ref('')
const editCategory = ref('收集箱')
const editTagsInput = ref('')
const editArchiveDate = ref(store.todayStr.value)
const editSourceUrl = ref('')
const isDirty = ref(false)

// 阅读态正文查找
const readFindQuery = ref('')
const readFindIndex = ref(0)

const renderedBlocks = computed(() => {
  if (!note.value) return []
  let hIdx = 0
  return note.value.body.split('\n').map((line, i) => {
    const trimmed = line.trim()
    if (/^#{1,3}\s+/.test(trimmed)) {
      const id = `heading-${hIdx++}`
      const level = trimmed.startsWith('###') ? 3 : trimmed.startsWith('##') ? 2 : 1
      return { key: `b-${i}`, type: 'heading' as const, id, level, text: trimmed.replace(/^#{1,3}\s+/, '') }
    }
    return { key: `b-${i}`, type: 'line' as const, id: '', level: 0, text: line }
  })
})

const readMatchLines = computed(() => {
  const q = readFindQuery.value.trim().toLowerCase()
  if (!q) return []
  return renderedBlocks.value
    .map((b, idx) => (b.text.toLowerCase().includes(q) ? idx : -1))
    .filter(idx => idx >= 0)
})

function stepReadMatch(delta: -1 | 1) {
  const total = readMatchLines.value.length
  if (!total) return
  readFindIndex.value = (readFindIndex.value + delta + total) % total
  const targetLineIdx = readMatchLines.value[readFindIndex.value]
  const el = document.getElementById(`prose-line-${targetLineIdx}`)
  el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

function scrollToHeading(id: string) {
  const el = document.getElementById(id)
  el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

// 关联 / 附件 / 发起任务
const linkTargetId = ref('')
const attachTargetId = ref('')
const newTaskFromNote = ref('')
const newTaskDueDate = ref(store.todayStr.value)

function syncFromNote() {
  if (!note.value) return
  baseDigest.value = currentDigest.value
  editTitle.value = note.value.title
  editBody.value = note.value.body
  editCategory.value = note.value.category
  editTagsInput.value = note.value.tags.join('，')
  editArchiveDate.value = note.value.archiveDate
  editSourceUrl.value = note.value.sourceUrl ?? ''
  isDirty.value = false
}

watch(
  [store.selectedNoteId,store.currentWorkspace],
  () => {
    syncFromNote()
    const draft = currentDraft.value
    if (draft) {
      baseDigest.value=draft.baseDigest ?? ''
      editTitle.value=draft.title
      editBody.value=draft.body
      editCategory.value=draft.category
      editArchiveDate.value=draft.archiveDate
      editTagsInput.value=draft.tagsInput
      editSourceUrl.value=draft.sourceUrl ?? ''
      isDirty.value=true
    }
    draftSaved.value=true
    editing.value = Boolean(creating.value || draft || (note.value && !note.value.title.trim() && !note.value.body.trim() && !note.value.attachmentIds.length && !note.value.sourceUrl))
    focusWriting.value = false
    showVersions.value = false
    showReadFind.value = false
    moreMenuOpen.value = false
    newTaskFromNote.value=''
    attachTargetId.value=''
    linkTargetId.value=''
  },
  { immediate: true }
)

watch(currentDigest,()=>{
  // 输入法仍在组词时可能尚未触发 input，编辑中不替换表单内容。
  if (!editing.value) syncFromNote()
})
watch([editTitle, editBody, editCategory, editTagsInput, editArchiveDate, editSourceUrl], () => {
  if (!editing.value || !note.value) return
  const n=note.value
  isDirty.value=missingOriginal.value || editTitle.value!==n.title || editBody.value!==n.body ||
    editCategory.value!==n.category || editArchiveDate.value!==n.archiveDate ||
    editTagsInput.value!==n.tags.join('，') || editSourceUrl.value!==(n.sourceUrl ?? '')
  if (!isDirty.value) { store.clearNoteDraft(n.id || null); return }
  draftSaved.value=store.saveNoteDraft({
    editingId: n.id || null, baseDigest:baseDigest.value,
    title: editTitle.value,
    body: editBody.value,
    category: editCategory.value,
    tagsInput: editTagsInput.value,
    archiveDate: editArchiveDate.value,
    pinned: note.value.pinned,
    sourceUrl: editSourceUrl.value,
    linkedNoteIds: [...note.value.linkedNoteIds],
    attachmentIds: [...note.value.attachmentIds],
    savedAt: Date.now()
  })
  if (!draftSaved.value) store.showToast('草稿暂存失败，请保留当前页面','warning')
})

const liveChars = computed(() => countRealCharacters(`${editTitle.value}${editBody.value}`))

const noteHeadings = computed(() => {
  if (!note.value) return []
  return note.value.body
    .split('\n')
    .filter(line => /^#{1,3}\s+/.test(line.trim()))
    .map((line, idx) => ({
      id: `heading-${idx}`,
      level: line.trim().startsWith('###') ? 3 : line.trim().startsWith('##') ? 2 : 1,
      text: line.trim().replace(/^#{1,3}\s+/, '')
    }))
})

const currentNoteIndex = computed(() =>
  note.value ? store.knowledgeNotes.value.findIndex(n => n.id === note.value!.id) : -1
)
const prevNote = computed(() =>
  currentNoteIndex.value > 0 ? store.knowledgeNotes.value[currentNoteIndex.value - 1] : null
)
const nextNote = computed(() =>
  currentNoteIndex.value >= 0 && currentNoteIndex.value < store.knowledgeNotes.value.length - 1
    ? store.knowledgeNotes.value[currentNoteIndex.value + 1]
    : null
)

async function copyNoteText(mode: 'markdown' | 'plain') {
  if (!note.value) return
  const raw = `# ${store.getNoteDisplayTitle(note.value)}\n\n${note.value.body}`
  const text = mode === 'plain' ? raw.replace(/[#>*`]/g, '') : raw
  try {
    await navigator.clipboard.writeText(text)
    store.showToast(mode === 'plain' ? '已复制纯文本到剪贴板' : '已复制 Markdown 原文', 'success')
  } catch {
    store.showToast('剪贴板受限，可使用导出功能保存', 'warning')
  }
}

function downloadNoteTxt() {
  if (!note.value) return
  const plain = `${store.getNoteDisplayTitle(note.value)}\n归档日：${note.value.archiveDate}\n\n${note.value.body.replace(/[#>*`]/g, '')}`
  const blob = new Blob([plain], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${note.value.archiveDate}-${note.value.id}.txt`
  a.click()
  URL.revokeObjectURL(url)
  store.showToast('已导出纯文本 .txt', 'success')
}

const notebook=ref<InstanceType<typeof ReadingNotes>>()
const reader=ref<InstanceType<typeof MaterialReader>>()
const related=ref<HTMLDetailsElement>()
const searchInput=ref<HTMLInputElement>()
const selectedFile = ref('')
const source=computed(()=>webLink(note.value?.sourceUrl))
const sourceHost=computed(()=>source.value ? new URL(source.value).hostname : '')
function locate(position:number) {
  reader.value?.jump(position)
  fileAnchor.value?.scrollIntoView({block:'start'})
}
function showRelated(){
  moreMenuOpen.value=false
  if (!related.value) return
  related.value.open=true
  nextTick(()=>related.value?.scrollIntoView({block:'start'}))
}
function toggleFind(){
  moreMenuOpen.value=false
  showReadFind.value=!showReadFind.value
  nextTick(()=>searchInput.value?.focus())
}
const fileAnchor = ref<HTMLElement>()
const markCount=computed(()=>note.value?.marks?.filter(m=>!m.fileId || m.fileId===displayedFile.value?.id).length ?? 0)
const displayedFile = computed(() => attachedFiles.value.find(a=>a.id===selectedFile.value) ?? attachedFiles.value[0])
watch(()=>note.value?.id,()=>{ selectedFile.value='';readFindQuery.value='';readFindIndex.value=0 })
function showFile(id:string) {
  selectedFile.value=id
  if (editing.value) { store.showToast('保存笔记后可预览附件','info');return }
  nextTick(()=>fileAnchor.value?.scrollIntoView({block:'start'}))
}

function downloadNoteAttachmentsBundle() {
  if (!note.value || !attachedFiles.value.length) return
  const manifest = [
    `# 笔记附件清单：${store.getNoteDisplayTitle(note.value)}`,
    `导出时间：${store.todayStr.value}`,
    '',
    ...attachedFiles.value.map(
      (a, i) => `${i + 1}. ${a.fileName} (${Math.max(1, Math.round(a.sizeBytes / 1024))} KB · ${a.syncStatus} · ${a.checksum})`
    )
  ].join('\n')
  const blob = new Blob([manifest], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${note.value.archiveDate}-attachments-bundle.txt`
  a.click()
  URL.revokeObjectURL(url)
  store.showToast(`已打包导出本笔记 ${attachedFiles.value.length} 个附件清单`, 'success')
}

const linkedNotes = computed(() => {
  if (!note.value) return []
  return store.knowledgeNotes.value.filter(n => note.value!.linkedNoteIds.includes(n.id))
})

const availableToLink = computed(() => {
  if (!note.value) return []
  return store.knowledgeNotes.value.filter(
    n => n.id !== note.value!.id && !note.value!.linkedNoteIds.includes(n.id)
  )
})

const attachedFiles = computed(() => {
  if (!note.value) return []
  return store.attachments.value.filter(a => note.value!.attachmentIds.includes(a.id))
})
const recycledFiles = computed(() => {
  const id = note.value?.id
  if (!id) return []
  return store.trashItems.value.filter(t=>t.kind==='attachment' &&
    (t.payload as AttachmentFile).linkedNoteIds?.includes(id) &&
    !store.attachments.value.some(a=>a.id===t.originalId))
})

const detachedMarks = computed(() => note.value?.marks?.filter(m=>m.fileId &&
  !attachedFiles.value.some(a=>a.id===m.fileId && a.checksum===m.checksum)))
const availableAttachments = computed(() => {
  if (!note.value) return []
  return store.attachments.value.filter(a => !note.value!.attachmentIds.includes(a.id))
})

const linkCandidateOptions = computed(() =>
  availableToLink.value.map(cand => ({ value: cand.id, label: store.getNoteDisplayTitle(cand) }))
)
const attachCandidateOptions = computed(() =>
  availableAttachments.value.map(cand => ({ value: cand.id, label: cand.fileName }))
)

const relatedTasks = computed(() => {
  if (!note.value) return []
  return store.allActions.value.filter(a => a.linkedNoteId === note.value!.id)
})
const linkedPlans = computed(() => store.todoHabits.value.filter(t =>
  t.sourceNote?.workspace === store.currentWorkspace.value && t.sourceNote.id === note.value?.id))

function saveChanges() {
  if (!note.value) return
  const asCopy=changed.value
  const originalId=note.value.id
  if (!editTitle.value.trim() && !editBody.value.trim() && !editSourceUrl.value.trim() && !note.value.attachmentIds.length && !note.value.marks?.length) {
    store.showToast('先写点内容或填个标题再保存','info')
    return
  }
  const prevCat = note.value.category
  const tags = editTagsInput.value
    .split(/[,，\s]+/)
    .map(t => t.trim())
    .filter(Boolean)
  if (editSourceUrl.value !== (note.value.sourceUrl ?? '') && editSourceUrl.value.trim() && !webLink(editSourceUrl.value)) {
    store.showToast('请使用完整的 http 或 https 网页地址','warning')
    return
  }
  const saved = store.commitNote({
    id: asCopy ? null : originalId,
    title: asCopy ? (editTitle.value.trim() || '未命名笔记') + '（副本）' : editTitle.value,
    body: editBody.value,
    category: editCategory.value,
    tags,
    archiveDate: editArchiveDate.value,
    sourceUrl: editSourceUrl.value.trim(),
    linkedNoteIds: asCopy ? note.value.linkedNoteIds.filter(id=>store.knowledgeNotes.value.some(n=>n.id===id)) : note.value.linkedNoteIds,
    attachmentIds: asCopy ? note.value.attachmentIds.filter(id=>store.attachments.value.some(a=>a.id===id)) : note.value.attachmentIds
  })
  if (!saved) { store.showToast('未保存，请检查存储空间或笔记冲突','warning');return }
  store.clearNoteDraft(originalId || null)
  if (!originalId || asCopy) store.markLastReadNote(saved.id)
  isDirty.value = false
  editing.value = false
  focusWriting.value = false
  if (asCopy) {store.showToast('已另存副本，原记录保持不变','success');return}
  if (!originalId) {store.showToast('笔记已保存','success');return}
  if (prevCat !== editCategory.value) {
    store.showToast(`已保存并移至分类「${editCategory.value}」（旧版本已自动归档）`, 'success')
  } else {
    store.showToast('笔记已保存（旧版本已自动保留至历史）', 'success')
  }
}

async function cancelEdit() {
  if (isDirty.value) {
    const ok = await askConfirm({
      title: '放弃未保存修改',
      message: '当前有未保存的编辑内容，确定放弃修改并返回阅读视图吗？',
      confirmText: '放弃修改',
      tone: 'danger'
    })
    if (!ok) return
  }
  const leave=creating.value || missingOriginal.value
  store.clearNoteDraft(store.selectedNoteId.value || null)
  if (leave) {store.goBackNoteHistory();return}
  syncFromNote()
  editing.value = false
  focusWriting.value = false
}

function addLink() {
  if (!note.value || !linkTargetId.value) return
  store.linkNotesBidirectional(note.value.id, linkTargetId.value)
  linkTargetId.value = ''
  store.showToast('已建立双向知识关联', 'success')
}

function addAttach() {
  if (!note.value || !attachTargetId.value) return
  store.linkAttachmentToNote(attachTargetId.value, note.value.id)
  attachTargetId.value = ''
  store.showToast('已关联附件到此笔记', 'success')
}

function createTaskFromHere() {
  if (!note.value || !newTaskFromNote.value.trim()) return
  const day = newTaskDueDate.value || store.todayStr.value
  store.addTodoHabit({
    title:newTaskFromNote.value.trim(), sourceNote:{ id:note.value.id, workspace:store.currentWorkspace.value },
    startDate:day, endDate:day, kind:'todo', icon:'📖', color:'#52a366', repeatMode:'once', isLongTerm:false,
    timing:{ mode:'stopwatch', goalMinutes:0, autoCheck:false }
  })
  newTaskFromNote.value = ''
}

function handleDuplicate() {
  if (!note.value) return
  const copy = store.duplicateKnowledgeNote(note.value.id)
  if (copy) {
    store.showToast('已创建独立副本并切换至副本', 'success')
  }
}

async function handleMoveToTrash() {
  const original = store.selectedNote.value
  if (!original) return
  const ok = await askConfirm({
    title: '移入回收站',
    message: `确定将「${store.getNoteDisplayTitle(original)}」移入回收站吗？` +
      (original.project ? '关联资料、计划和子项目会保留。' : '可在回收站恢复。'),
    confirmText: '移入回收站',
    tone: 'danger'
  })
  if (!ok) return
  if (!store.moveNotesToTrash([original])) {
    store.showToast('未移入回收站，请核对最新内容和存储空间', 'warning')
    return
  }
  store.showToast('笔记已移入回收站', 'info')
  store.navigateTo('knowledge')
}

async function handleRestoreVersion(versionId: string) {
  if (!note.value) return
  const ok = await askConfirm({
    title: '恢复历史版本',
    message: '确定恢复到此历史版本吗？当前正文会先自动保存为新历史快照。',
    confirmText: '确认恢复'
  })
  if (!ok) return
  store.restoreNoteVersion(note.value.id, versionId)
  syncFromNote()
  store.showToast('已恢复历史版本', 'success')
}

function handleResolveConflict(strategy: 'keep-local' | 'use-remote' | 'merge-both') {
  if (!note.value) return
  store.resolveNoteConflict(note.value.id, strategy)
  syncFromNote()
  store.showToast('冲突已裁决并更新正文', 'success')
}

function downloadNoteMd() {
  if (!note.value) return
  const md = `# ${store.getNoteDisplayTitle(note.value)}\n\n> 分类：${note.value.category} | 归档日：${note.value.archiveDate}\n\n${note.value.body}\n`
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${note.value.archiveDate}-${note.value.id}.md`
  a.click()
  URL.revokeObjectURL(url)
  store.showToast('已导出 Markdown 文件', 'success')
}
</script>

<template>
  <EmptyState
    v-if="!note"
    icon="library"
    title="未选中知识笔记"
    description="该笔记可能已移入回收站或切换了资料空间。"
  >
    <template #actions>
      <button type="button" class="zh-btn-primary" @click="store.navigateTo('knowledge')">返回我的知识库</button>
    </template>
  </EmptyState>

  <div v-else class="page-note-detail" :class="{ 'is-focus-mode': focusWriting || creating, 'is-reading': !editing }">
    <!-- 顶部上下文栏 -->
    <header class="detail-top">
      <button type="button" class="back-btn" @click="store.goBackNoteHistory()">
        <ZhIcon name="arrow-left" :size="15" />
        <span>{{ store.noteNavTrail.value.length ? '回溯上一篇关联笔记' : '返回上一级' }}</span>
      </button>

      <div class="top-tools">
        <template v-if="!editing">
          <button type="button" class="zh-btn-primary" @click="editing = true; moreMenuOpen = false">
            <ZhIcon name="pen" :size="14" /> 编辑
          </button>
          <button
            type="button"
            class="zh-icon-btn"
            title="专注写作模式"
            aria-label="专注写作模式"
            @click="editing = true; focusWriting = true; moreMenuOpen = false"
          >
            <ZhIcon name="maximize" :size="15" />
          </button>
          <button
            type="button"
            class="zh-icon-btn"
            :class="{ active: showReadFind }"
            v-if="note.body.trim()"
            title="在正文查找"
            aria-label="在正文查找"
            @click="toggleFind"
          >
            <ZhIcon name="search" :size="15" />
          </button>

          <div class="more-menu-wrap">
            <button
              type="button"
              class="zh-icon-btn"
              :class="{ active: moreMenuOpen }"
              title="更多操作（历史版本、导出、字号、副本、删除）"
              aria-label="更多操作"
              @click="moreMenuOpen = !moreMenuOpen"
            >
              <ZhIcon name="more" :size="16" />
            </button>
            <div v-if="moreMenuOpen" class="zh-dropdown-menu" role="menu">
              <button type="button" class="zh-dropdown-item" @click="showVersions = !showVersions; moreMenuOpen = false">
                <ZhIcon name="history" :size="14" /> 历史版本 ({{ note.versions.length }})
              </button>
              <button type="button" class="zh-dropdown-item" @click="handleDuplicate(); moreMenuOpen = false">
                <ZhIcon name="copy" :size="14" /> 创建独立副本
              </button>
              <div class="zh-dropdown-sep" />
              <div class="font-size-menu-row">
                <span>阅读字号</span>
                <div style="display: flex; gap: 4px;">
                  <button
                    type="button"
                    class="mini-pill-btn"
                    @click="store.preferences.value.readingFontSize = Math.max(14, store.preferences.value.readingFontSize - 0.5)"
                  >A-</button>
                  <button
                    type="button"
                    class="mini-pill-btn"
                    @click="store.preferences.value.readingFontSize = Math.min(20, store.preferences.value.readingFontSize + 0.5)"
                  >A+</button>
                </div>
              </div>
              <div class="zh-dropdown-sep" />
              <button type="button" class="zh-dropdown-item" @click="copyNoteText('markdown'); moreMenuOpen = false">
                <ZhIcon name="copy" :size="14" /> 复制 Markdown
              </button>
              <button type="button" class="zh-dropdown-item" @click="copyNoteText('plain'); moreMenuOpen = false">
                <ZhIcon name="file-text" :size="14" /> 复制纯文本
              </button>
              <button type="button" class="zh-dropdown-item" @click="downloadNoteMd(); moreMenuOpen = false">
                <ZhIcon name="download" :size="14" /> 导出 .md 文件
              </button>
              <button type="button" class="zh-dropdown-item" @click="downloadNoteTxt(); moreMenuOpen = false">
                <ZhIcon name="download" :size="14" /> 导出 .txt 纯文本
              </button>
              <div class="zh-dropdown-sep" />
              <button type="button" class="zh-dropdown-item danger" @click="moreMenuOpen = false; handleMoveToTrash()">
                <ZhIcon name="trash" :size="14" /> 移入回收站
              </button>
            </div>
          </div>
        </template>
        <template v-else>
          <span class="tnum char-count">{{ liveChars }} 字{{ isDirty ? draftSaved ? ' · 草稿已暂存' : ' · 暂存失败' : '' }}</span>
          <button type="button" class="zh-btn-soft" @click="focusWriting = !focusWriting">
            <ZhIcon :name="focusWriting ? 'minimize' : 'maximize'" :size="14" />
            <span>{{ focusWriting ? '退出专注' : '专注模式' }}</span>
          </button>
          <button type="button" class="zh-btn-soft" @click="cancelEdit">取消</button>
          <button type="button" class="zh-btn-primary" @click="saveChanges">{{ changed ? '另存副本' : '保存更改' }}</button>
        </template>
      </div>
    </header>

    <section v-if="changed" class="draft-change zh-card" role="status">
      <strong>{{ missingOriginal ? '原笔记已移除，草稿仍在本机' : '原笔记已更新，草稿仍在本机' }}</strong>
      <p>继续编辑后可另存副本。取消编辑会放弃这份草稿。</p>
      <details v-if="!missingOriginal">
        <summary>查看新版原文</summary>
        <div class="draft-original">
          <b>{{ note.title || '未命名笔记' }}</b>
          <p>{{ note.archiveDate }} · {{ note.category }} {{ note.tags.join('、') }}</p>
          <p v-if="note.sourceUrl">{{ note.sourceUrl }}</p>
          <div>{{ note.body }}</div>
        </div>
      </details>
    </section>
    <section v-if="note.conflict" class="zh-card conflict-card" role="alert">
      <div class="conflict-head">
        <div>
          <strong>
            <ZhIcon name="git-merge" :size="15" />
            {{ note.conflict.conflictType === 'delete-vs-edit' ? '检测到跨设备“删除对修改”冲突' : '检测到跨设备并发编辑冲突' }}
          </strong>
          <p>{{ note.conflict.summary }}（检测时间：{{ note.conflict.detectedAt }} · 对方设备：{{ note.conflict.remoteDevice }}）</p>
        </div>
        <div class="conflict-btns">
          <template v-if="note.conflict.conflictType === 'delete-vs-edit'">
            <button type="button" class="zh-btn-primary sm-btn" @click="handleResolveConflict('keep-local')">保留本机并恢复</button>
            <button type="button" class="zh-btn-danger sm-btn" @click="handleMoveToTrash">同意移入回收站</button>
          </template>
          <template v-else>
            <button type="button" class="zh-btn-soft sm-btn" @click="handleResolveConflict('keep-local')">保留本机版本</button>
            <button type="button" class="zh-btn-soft sm-btn" @click="handleResolveConflict('use-remote')">采纳远端版本</button>
            <button type="button" class="zh-btn-primary sm-btn" @click="handleResolveConflict('merge-both')">合并双方正文</button>
          </template>
        </div>
      </div>
      <div v-if="note.conflict.conflictType !== 'delete-vs-edit'" class="conflict-compare">
        <div class="compare-col">
          <span class="col-tag">本机当前正文</span>
          <div class="compare-scroll"><ZhMarkdownView :content="note.body" compact /></div>
        </div>
        <div class="compare-col remote">
          <span class="col-tag">远端版本（{{ note.conflict.remoteTitle }}）</span>
          <div class="compare-scroll"><ZhMarkdownView :content="note.conflict.remoteBody" compact /></div>
        </div>
      </div>
    </section>

    <div class="detail-layout">
      <!-- 左侧主阅读/编辑卡 -->
      <article class="zh-card main-canvas">
        <template v-if="!editing">
          <h1 class="note-h1">{{ store.getNoteDisplayTitle(note) }}</h1>
          <div v-if="!displayedFile || source" class="meta-row tnum">
            <span v-if="note.pinned">已置顶</span>
            <span>{{ note.archiveDate }}</span>
            <a v-if="source" class="source-link" :href="source" target="_blank" rel="noopener noreferrer" :title="source">
              <ZhIcon name="globe" :size="15"/>{{ sourceHost }} <ZhIcon name="external-link" :size="13"/>
            </a>
          </div>
          <details v-if="noteHeadings.length > 1" class="organize">
            <summary>目录</summary>
            <div class="toc-list">
              <button v-for="h in noteHeadings" :key="h.id" type="button" class="toc-item" :class="'lv-'+h.level"
                @click="scrollToHeading(h.id)">{{ h.text }}</button>
            </div>
          </details>
          <div v-if="displayedFile" ref="fileAnchor" class="reader-anchor">
            <nav v-if="attachedFiles.length>1" class="files" aria-label="切换附件">
              <button v-for="a in attachedFiles" :key="a.id" @click="showFile(a.id)" :aria-pressed="displayedFile.id===a.id">{{ a.fileName }}</button>
            </nav>
            <MaterialReader ref="reader" :file="displayedFile" :key="note.id + displayedFile.id" :date="source ? undefined : note.archiveDate"/>
          </div>
          <div v-for="item in recycledFiles" :key="item.id" class="recycled-file">
            <ZhIcon name="paperclip" :size="17"/>
            <span>{{ item.title }} 已移入回收站</span>
            <button class="zh-btn-soft" @click="store.restoreTrashEntry(item.id) && showFile(item.originalId)">恢复附件</button>
          </div>
          <!-- 阅读态正文查找与命中切换条（点击顶栏查找图标展开） -->
          <details v-if="detachedMarks?.length" class="organize">
            <summary>已移出文件的标记 · {{ detachedMarks.length }}</summary>
            <p v-for="m in detachedMarks" :key="m.id">{{ m.fileName }} · {{ markLabel(m.unit,m.position) }}　{{ m.text }}</p>
          </details>
          <div v-if="showReadFind" class="read-find-bar">
            <ZhIcon name="search" :size="13" />
            <input
              ref="searchInput" v-model="readFindQuery"
              type="search"
              placeholder="查找正文"
              @input="readFindIndex = 0"
              @keydown.enter.prevent="stepReadMatch(1)"
            />
            <template v-if="readFindQuery.trim()">
              <span class="tnum muted">
                {{ readMatchLines.length ? `${readFindIndex + 1} / ${readMatchLines.length} 处` : '0 处命中' }}
              </span>
              <button type="button" class="mini-pill-btn" :disabled="!readMatchLines.length" @click="stepReadMatch(-1)">上一处</button>
              <button type="button" class="mini-pill-btn" :disabled="!readMatchLines.length" @click="stepReadMatch(1)">下一处</button>
            </template>
          </div>

          <ZhMarkdownView v-if="note.body.trim()"
            :content="note.body"
            :highlight-query="readFindQuery"
            :active-match-line="readMatchLines[readFindIndex] ?? -1"
          />

          <!-- 前后条知识切换 -->
          <nav v-if="!displayedFile && (prevNote || nextNote)" class="note-pn-bar" aria-label="前后知识笔记">
            <button v-if="prevNote" type="button" class="pn-btn" @click="store.openNoteDetail(prevNote.id, false)">
              <ZhIcon name="chevron-left" :size="14" />
              <span>上一条：{{ store.getNoteDisplayTitle(prevNote) }}</span>
            </button>
            <span v-else />
            <button v-if="nextNote" type="button" class="pn-btn" @click="store.openNoteDetail(nextNote.id, false)">
              <span>下一条：{{ store.getNoteDisplayTitle(nextNote) }}</span>
              <ZhIcon name="chevron-right" :size="14" />
            </button>
          </nav>
        </template>

        <template v-else>
          <div class="editor-meta-grid">
            <small v-if="isDirty" class="draft-status">{{ draftSaved ? '草稿已暂存' : '暂存失败，请保留当前页面' }}</small>
            <input v-model="editTitle" type="text" class="zh-input title-input" placeholder="标题（可选）" aria-label="笔记标题" />
            <details class="organize">
              <summary>更多信息</summary>
              <div class="editor-sub-fields">
                <ZhSelect v-model="editCategory" :options="store.knowledgeCategories.value" size="sm" min-width="120px" />
                <ZhDatePicker v-model="editArchiveDate" size="sm" :clearable="false" min-width="132px" />
                <input v-model="editTagsInput" type="text" class="zh-input sm-field" placeholder="标签（逗号分隔）…" />
                <input v-model="editSourceUrl" inputmode="url" class="zh-input sm-field" aria-label="来源网址" placeholder="来源网址（可选）"/>
              </div>
            </details>
          </div>

          <ZhRichEditor :key="note.id"
            v-model="editBody"
            placeholder="开始记录你的思考、摘录或观察…"
          />
        </template>

        <!-- 历史版本面板 -->
        <section v-if="showVersions" class="versions-box">
          <h3>历史版本记录（恢复前可预览，不丢失当前内容）</h3>
          <div v-if="note.versions.length" class="ver-list">
            <div v-for="v in note.versions" :key="v.id" class="ver-item">
              <div>
                <strong>{{ v.savedAt }} · {{ v.deviceLabel }}</strong>
                <p class="muted">{{ v.summary }} · {{ v.wordCount }} 字</p>
                <div class="ver-preview"><ZhMarkdownView :content="v.body.slice(0, 200)" compact /></div>
              </div>
              <button type="button" class="zh-btn-soft sm-btn" @click="handleRestoreVersion(v.id)">恢复此版</button>
            </div>
          </div>
          <p v-else class="muted">保存修改后会自动生成历史版本快照。</p>
        </section>
      </article>

      <!-- 右侧知识关联、附件与来源任务栏（专注写作时隐藏） -->
      <aside v-if="!focusWriting && !creating" class="detail-side" aria-label="笔记与关联">
        <ReadingNotes v-if="!editing" :key="note.id + ':' + (displayedFile?.id ?? '')" ref="notebook" :note="note"
          :file="displayedFile" :can-jump="reader?.canJump ?? false" :position="reader?.position ?? 0" @jump="locate"/>
        <details class="related zh-card" ref="related" :key="note.id" :open="editing || !!(linkedPlans.length || linkedNotes.length || relatedTasks.length)">
          <summary><ZhIcon name="link" :size="16"/>关联与附件 <ZhIcon name="chevron-down" :size="16"/></summary>
          <!-- 双向关联笔记 -->
          <details class="connections" :open="!!linkedNotes.length">
            <summary>关联笔记<span v-if="linkedNotes.length"> · {{ linkedNotes.length }}</span></summary>
            <div v-if="linkedNotes.length" class="side-list">
              <div v-for="rel in linkedNotes" :key="rel.id" class="rel-row">
                <button type="button" class="rel-link" @click="store.openNoteDetail(rel.id, true)">
                  <ZhIcon name="link" :size="13" />
                  <span>{{ store.getNoteDisplayTitle(rel) }}</span>
                </button>
                <button
                  type="button"
                  class="unlink-btn"
                  title="解除关联（不删除任何笔记）"
                  @click="store.unlinkNotesBidirectional(note.id, rel.id)"
                >
                  ×
                </button>
              </div>
            </div>
            <p v-else class="muted">暂无关联笔记，可从下方建立双向链接。</p>
            <div class="side-add-row">
              <ZhSelect v-model="linkTargetId" :options="linkCandidateOptions" placeholder="选择要关联的笔记…" size="sm" min-width="180px" style="flex: 1;" />
              <button type="button" class="zh-btn-soft sm-btn" :disabled="!linkTargetId" @click="addLink">关联</button>
            </div>
          </details>

          <details class="connections" :open="attachedFiles.length>1">
            <summary>附件<span v-if="attachedFiles.length"> · {{ attachedFiles.length }}</span></summary>
            <div class="file-tools">
                <MaterialImport :note-id="note.id"/>
                <button
                  v-if="attachedFiles.length"
                  type="button"
                  class="mini-pill-btn"
                  @click="downloadNoteAttachmentsBundle"
                >
                  打包清单
                </button>
            </div>
            <div v-if="attachedFiles.length" class="side-list">
              <div v-for="att in attachedFiles" :key="att.id" class="rel-row">
                <button type="button" class="rel-link" @click="showFile(att.id)">
                  <ZhIcon name="paperclip" :size="13" />
                  <span>{{ att.fileName }}</span>
                </button>
                <button
                  type="button"
                  class="unlink-btn"
                  title="仅移除笔记中的引用（保留原件）"
                  @click="store.unlinkAttachmentFromNote(att.id, note.id)"
                >
                  ×
                </button>
              </div>
            </div>
            <p v-else class="muted">当前笔记未引用附件。</p>
            <div class="side-add-row">
              <ZhSelect v-model="attachTargetId" :options="attachCandidateOptions" placeholder="关联已有附件…" size="sm" min-width="180px" style="flex: 1;" />
              <button type="button" class="zh-btn-soft sm-btn" :disabled="!attachTargetId" @click="addAttach">添加</button>
            </div>
          </details>

          <details class="connections" :open="!!(relatedTasks.length+linkedPlans.length)">
            <summary>关联计划<span v-if="relatedTasks.length+linkedPlans.length"> · {{ relatedTasks.length + linkedPlans.length }}</span></summary>
            <button v-for="t in linkedPlans" :key="t.id" class="note-plan" @click="store.openPlanDay(t.startDate,t.id)">
              <ZhIcon :name="t.completedDates[t.startDate] ? 'check' : 'calendar'" :size="15"/>
              {{ t.startDate }} · {{ t.title }}
            </button>
            <div v-if="relatedTasks.length" class="side-list">
              <label v-for="t in relatedTasks" :key="t.id" class="task-mini-row">
                <input type="checkbox" :checked="t.done" @change="store.toggleActionItem(t.id, t.sourceReviewId)" />
                <span :class="{ done: t.done }">{{ t.text }}</span>
              </label>
            </div>
            <div class="side-task-form">
              <input v-model="newTaskFromNote" type="text" class="zh-input sm-field" maxlength="80" placeholder="从笔记安排计划…" />
              <div class="side-task-row">
                <ZhDatePicker v-model="newTaskDueDate" size="sm" align="right" placeholder="截止日期" min-width="0" style="flex: 1;" />
                <button type="button" class="zh-btn-primary sm-btn" style="flex-shrink: 0;" @click="createTaskFromHere">创建</button>
              </div>
            </div>
          </details>
        </details>
      </aside>
    </div>

    <!-- 移动端底部大拇指操作栏（仅 <= 768px 展示，规则 4：只露核心 1-2 项，其余收进更多弹层） -->
    <div class="mobile-thumb-bar note-mobile-thumb-bar">
      <template v-if="!editing">
        <button type="button" class="zh-btn-primary thumb-primary" @click="notebook?.open()">
          <ZhIcon name="pen" :size="16"/>
          <span>{{ markCount ? '笔记 · ' + markCount : '记想法' }}</span>
        </button>
        <button type="button" class="zh-btn-soft" @click="editing = true; moreMenuOpen = false">编辑</button>
        <button
          type="button"
          class="zh-btn-soft"
          aria-label="更多操作"
          @click="moreMenuOpen = true"
        >
          <ZhIcon name="more" :size="16" />
          <span>更多</span>
        </button>
      </template>
      <template v-else>
        <button type="button" class="zh-btn-soft" @click="cancelEdit">取消</button>
        <button type="button" class="zh-btn-primary thumb-primary" @click="saveChanges">
          <ZhIcon name="check" :size="15" />
          <span>{{ changed ? '另存副本' : '保存笔记' }}</span>
        </button>
      </template>
    </div>

    <!-- 移动端「更多」底部操作弹层 -->
    <div v-if="moreMenuOpen" class="mobile-sheet-overlay note-mobile-more-sheet" @click.self="moreMenuOpen = false">
      <div class="mobile-sheet-panel">
        <div class="mobile-sheet-grabber" />
        <div class="mobile-sheet-header">
          <h3>更多操作</h3>
          <button type="button" class="sheet-close-btn" aria-label="关闭" @click="moreMenuOpen = false">
            <ZhIcon name="close" :size="16" />
          </button>
        </div>
        <div class="mobile-action-sheet-list">
          <button type="button" class="mobile-action-sheet-item" @click="showRelated">
            <ZhIcon name="link" :size="16"/>关联与附件
          </button>
          <button v-if="note.body.trim()" type="button" class="mobile-action-sheet-item" @click="toggleFind">
            <ZhIcon name="search" :size="16"/>查找正文
          </button>
          <button type="button" class="mobile-action-sheet-item" @click="editing = true; focusWriting = true; moreMenuOpen = false">
            <ZhIcon name="maximize" :size="16" /> 专注写作模式
          </button>
          <button type="button" class="mobile-action-sheet-item" @click="showVersions = !showVersions; moreMenuOpen = false">
            <ZhIcon name="history" :size="16" /> 历史版本 ({{ note.versions.length }})
          </button>
          <button type="button" class="mobile-action-sheet-item" @click="handleDuplicate(); moreMenuOpen = false">
            <ZhIcon name="copy" :size="16" /> 创建独立副本
          </button>
          <div class="mobile-action-sheet-item" style="justify-content: space-between;">
            <span>阅读字号 ({{ store.preferences.value.readingFontSize }}px)</span>
            <div style="display: flex; gap: 8px;">
              <button
                type="button"
                class="zh-btn-soft sm-btn"
                @click="store.preferences.value.readingFontSize = Math.max(14, store.preferences.value.readingFontSize - 0.5)"
              >A-</button>
              <button
                type="button"
                class="zh-btn-soft sm-btn"
                @click="store.preferences.value.readingFontSize = Math.min(20, store.preferences.value.readingFontSize + 0.5)"
              >A+</button>
            </div>
          </div>
          <button type="button" class="mobile-action-sheet-item" @click="copyNoteText('markdown'); moreMenuOpen = false">
            <ZhIcon name="copy" :size="16" /> 复制 Markdown
          </button>
          <button type="button" class="mobile-action-sheet-item" @click="downloadNoteMd(); moreMenuOpen = false">
            <ZhIcon name="download" :size="16" /> 导出 .md 文件
          </button>
          <button type="button" class="mobile-action-sheet-item danger" @click="moreMenuOpen = false; handleMoveToTrash()">
            <ZhIcon name="trash" :size="16" /> 移入回收站
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.connections { min-width:0;padding:0 16px }
.connections summary { cursor:pointer;font-size:15px;padding:15px 0;font-weight:600 }
.connections > :not(summary) { margin-bottom:12px }
.file-tools { display:flex;align-items:center;gap:8px;flex-wrap:wrap }
.connections .side-add-row { flex-wrap:wrap }
.reader-anchor { scroll-margin-top:90px;min-width:0 }
.recycled-file { display:flex; align-items:center; gap:10px; margin-block:12px; font-size:14px; color:var(--zh-muted) }
.recycled-file span { flex:1; min-width:0; overflow-wrap:anywhere }
.recycled-file button { flex:none; min-height:42px; white-space:nowrap }
.draft-status { display:none;color:var(--zh-muted) }
.files { display:flex;gap:6px;overflow-x:auto }
.files button { padding:10px 14px;max-width:200px;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;flex:none;border-radius:16px;font-size:14px;border:0;color:var(--zh-muted);background:var(--zh-field) }
.files button[aria-pressed=true] { background:var(--zh-accent-soft);color:var(--zh-accent-deep) }
.related { min-width:0;scroll-margin-top:100px }
.related > summary { display:flex;align-items:center;gap:8px;font-weight:550;padding:16px;color:var(--zh-ink-secondary);font-size:14px;cursor:pointer }
.related > summary svg:last-child { margin-left:auto }
.related[open] > summary svg:last-child { transform:rotate(180deg) }
.connections { border-top:1px solid var(--zh-divider) }
.connections summary { font-size:14px;font-weight:500 }

.organize summary { cursor:pointer;font-size:14px;color:var(--zh-muted);padding:10px 0 }
.source-link { overflow-wrap:anywhere;color:var(--zh-accent-deep);font-size:14px }
.source-link svg { vertical-align:middle;margin-right:6px }
.note-plan { display:block; border:none; background:var(--zh-accent-soft); color:var(--zh-accent-deep); width:100%; border-radius:var(--zh-radius-md); padding:12px; text-align:left; overflow-wrap:anywhere; }
.page-note-detail { display: flex; flex-direction: column; gap: 16px; }
.detail-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.back-btn { display: inline-flex; align-items: center; gap: 6px; border: none; background: transparent; color: var(--zh-ink-secondary); font-size: 13.5px; font-weight: 600; }
.back-btn:hover { color: var(--zh-accent); }
.top-tools { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.char-count { font-size: 12px; color: var(--zh-muted); }

.conflict-card { padding: 16px; border-color: rgba(217, 119, 6, 0.45); background: rgba(245, 158, 11, 0.08); display: flex; flex-direction: column; gap: 12px; }
.draft-change { padding:14px 18px; font-size:14px; line-height:1.7; overflow-wrap:anywhere; }
.draft-change p { margin:2px 0; color:var(--zh-muted); }
.draft-change summary { cursor:pointer; padding:6px 0; color:var(--zh-accent-deep); }
.draft-original { max-height:28dvh; overflow:auto; background:var(--zh-field); padding:12px; border-radius:12px; white-space:pre-wrap; }
.conflict-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.conflict-head p { margin-top: 4px; font-size: 12.5px; color: var(--zh-ink-secondary); }
.conflict-btns { display: flex; gap: 6px; flex-wrap: wrap; }
.conflict-compare { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.compare-col { padding: 12px 16px; border-radius: 12px; background: var(--zh-panel); }
.compare-scroll { margin-top: 8px; max-height: 190px; overflow-y: auto; }
.col-tag { font-size: 11.5px; font-weight: 700; color: var(--zh-accent-deep); }

.detail-layout { display: grid; grid-template-columns: minmax(0, 1fr) clamp(290px,30vw,370px); gap: 18px; align-items: start; }
.is-focus-mode .detail-layout { grid-template-columns: minmax(0, 860px); justify-content: center; }

.main-canvas { min-width:0;overflow-wrap:anywhere;padding: 26px 28px; display: flex; flex-direction: column; gap: 14px; }
.meta-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 12px; color: var(--zh-muted); }
.note-h1 { font-size: 24px; font-weight: 700; color: var(--zh-ink); line-height: 1.35; }
.note-prose { white-space: pre-wrap; font-family: inherit; font-size: var(--zh-body, 15.5px); line-height: var(--zh-body-lh, 1.82); color: var(--zh-ink); }

.editor-meta-grid { display: flex; flex-direction: column; gap: 10px; }
.title-input { font-size: 18px; font-weight: 700; height: 44px; }
.editor-sub-fields { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 8px; }
.format-toolbar { display: flex; gap: 6px; flex-wrap: wrap; padding: 6px 0; border-top: 1px solid var(--zh-border); border-bottom: 1px solid var(--zh-border); }
.fmt-btn { border: 1px solid var(--zh-border); background: var(--zh-field); color: var(--zh-ink-secondary); border-radius: 7px; padding: 4px 10px; font-size: 12px; }
.fmt-btn:hover { border-color: var(--zh-accent-ring); color: var(--zh-accent-deep); }
.fmt-btn.active { background: var(--zh-accent-soft); border-color: var(--zh-accent-ring); color: var(--zh-accent-deep); font-weight: 600; }
.preview-toggle { margin-left: auto; display: inline-flex; align-items: center; gap: 4px; }
.editor-body-wrap { display: grid; grid-template-columns: 1fr; gap: 12px; }
.editor-body-wrap.split-preview-on { grid-template-columns: 1fr 1fr; }
.live-preview-pane { padding: 14px 16px; border-radius: var(--zh-radius-md); background: var(--zh-field); border: 1px solid var(--zh-border); min-height: 320px; max-height: 540px; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; }
.live-preview-label { font-size: 11px; font-weight: 600; color: var(--zh-muted); letter-spacing: 0.04em; text-transform: uppercase; }
.side-task-row { display: flex; align-items: center; gap: 8px; width: 100%; }
.find-replace-bar { display: flex; gap: 8px; flex-wrap: wrap; }
.body-textarea { width: 100%; min-height: 320px; padding: 14px; font-family: inherit; font-size: var(--zh-body, 15.5px); line-height: 1.78; resize: vertical; }

.versions-box { margin-top: 10px; padding-top: 14px; border-top: 1px solid var(--zh-border); display: flex; flex-direction: column; gap: 10px; }
.versions-box h3 { font-size: 14px; font-weight: 700; }
.ver-list { display: flex; flex-direction: column; gap: 10px; }
.ver-item { padding: 12px 16px; border-radius: 12px; background: var(--zh-field); display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.ver-preview { margin-top: 6px; white-space: pre-wrap; font-family: inherit; font-size: 12px; color: var(--zh-ink-secondary); }

.detail-side { display: flex; flex-direction: column; gap: 14px; }
.side-card { padding: 16px; display: flex; flex-direction: column; gap: 10px; }
.side-card h3 { font-size: 14px; font-weight: 700; color: var(--zh-ink); }
.side-list { display: flex; flex-direction: column; gap: 6px; }
.rel-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 6px 8px; border-radius: 8px; background: var(--zh-field); }
.rel-link { flex: 1; min-width: 0; display: inline-flex; align-items: center; gap: 6px; border: none; background: transparent; color: var(--zh-ink); font-size: 12.5px; text-align: left; }
.rel-link span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.unlink-btn { border: none; background: transparent; color: var(--zh-muted); cursor: pointer; }
.side-add-row { display: flex; gap: 6px; }
.side-task-form { display: flex; flex-direction: column; gap: 6px; }
.task-mini-row { display: flex; align-items: flex-start; gap: 7px; font-size: 12.5px; color: var(--zh-ink); }
.task-mini-row .done { text-decoration: line-through; color: var(--zh-muted); }

.sm-field { height: 32px; font-size: 12px; padding: 0 8px; flex: 1; }
.sm-btn { height: 32px; padding: 0 11px; font-size: 12px; white-space: nowrap; }
.muted { font-size: 12px; color: var(--zh-muted); }

.more-menu-wrap { position: relative; }
.font-size-menu-row { display: flex; align-items: center; justify-content: space-between; padding: 6px 10px; font-size: 12.5px; color: var(--zh-ink-secondary); }
.read-find-bar { display: flex;flex-wrap:wrap; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 10px; background: var(--zh-field); border: 1px solid var(--zh-border); color: var(--zh-muted); }
.read-find-bar input { flex: 1;min-width:100px; border: none; outline: none; background: transparent; font-size: 12.5px; color: var(--zh-ink); }
.note-prose-blocks { display: flex; flex-direction: column; gap: 6px; font-size: var(--zh-body, 15.5px); line-height: var(--zh-body-lh, 1.82); color: var(--zh-ink); }
.prose-h2 { font-size: 18px; font-weight: 700; margin-top: 12px; color: var(--zh-ink); }
.prose-h3 { font-size: 15.5px; font-weight: 700; margin-top: 8px; color: var(--zh-ink-secondary); }
.prose-line { margin: 0; white-space: pre-wrap; }
.is-match { background: rgba(245, 158, 11, 0.2); border-radius: 6px; padding: 2px 6px; }
.toc-list { display: flex; flex-direction: column; gap: 5px; }
.toc-item { text-align: left; border: none; background: transparent; font-size: 12.5px; color: var(--zh-ink-secondary); padding: 4px 8px; border-left: 2px solid var(--zh-accent-ring); cursor: pointer; }
.toc-item:hover { color: var(--zh-accent-deep); background: var(--zh-accent-soft); border-radius: 0 6px 6px 0; }
.toc-item.lv-3 { margin-left: 12px; font-size: 12px; color: var(--zh-muted); }
.mini-pill-btn { font-size: 11px; padding: 2px 8px; border-radius: 999px; border: 1px solid var(--zh-border); background: var(--zh-field); color: var(--zh-ink-secondary); cursor: pointer; }
.mini-pill-btn:hover { border-color: var(--zh-accent-ring); color: var(--zh-accent-deep); }
.note-pn-bar { margin-top: 16px; padding-top: 14px; border-top: 1px solid var(--zh-border); display: flex; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.pn-btn { display: inline-flex; align-items: center; gap: 6px; padding: 8px 12px; border-radius: 10px; border: none; background: var(--zh-field); color: var(--zh-ink); font-size: 12.5px; max-width: 48%; transition: background-color 140ms ease; }
.pn-btn span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pn-btn:hover { background: var(--zh-field-hover); }

.note-mobile-thumb-bar,
.note-mobile-more-sheet {
  display: none;
}

@media(min-width:769px) {
  .is-reading .detail-side { position:sticky;top:calc(var(--zh-topbar-height) + 20px);min-width:0 }
  .is-reading .detail-side:has(.related[open]) { position:static }
  .is-reading .main-canvas { gap:10px }
  .is-reading .main-canvas:has(video) { position:sticky;top:calc(var(--zh-topbar-height) + 16px) }
  .is-reading .main-canvas:has(video) video { max-height:55dvh }
}
@media (max-width: 1020px) {
  .conflict-compare { grid-template-columns: minmax(0, 1fr); }
  .main-canvas, .detail-side, .side-card { min-width: 0; max-width: 100%; }
}

@media (max-width: 768px) {
  .detail-layout { grid-template-columns:minmax(0,1fr);gap:12px }
  .detail-top { display:none }
  .page-note-detail { padding-bottom:40px }
  .is-reading .related:not([open]) { display:none }
  .draft-status { display:block }
  .is-reading .main-canvas { padding:18px 16px !important;gap:10px !important }
  .is-reading .main-canvas:has(.reader-anchor) { padding:16px 12px !important }
  .reader-anchor { scroll-margin-top:calc(70px + env(safe-area-inset-top,0px)) }
  .is-reading .note-h1 { font-size:21px }
  .note-mobile-thumb-bar button { font-size:14px;min-width:0;white-space:nowrap;padding-inline:14px }
  .note-mobile-more-sheet .mobile-sheet-panel { max-height:82dvh;overflow-y:auto }
  .note-pn-bar { gap:6px }
  .note-mobile-thumb-bar:has(+.note-mobile-more-sheet) { pointer-events:none }
  .top-tools { display: none !important; }
  .note-mobile-thumb-bar { display: flex !important; }
  .note-mobile-more-sheet { display: flex !important; }
}

@media (max-width: 640px) {
  .main-canvas { padding: 18px 16px; }
  .pn-btn { max-width:48%;min-width:0 }
  .editor-meta-grid { grid-template-columns: minmax(0, 1fr); }
  .editor-sub-fields { grid-template-columns: minmax(0, 1fr); }
}
</style>
