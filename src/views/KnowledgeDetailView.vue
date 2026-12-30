<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ZhIcon from '../components/ZhIcon.vue'
import ZhSelect from '../components/ZhSelect.vue'
import ZhDatePicker from '../components/ZhDatePicker.vue'
import ZhMarkdownView from '../components/ZhMarkdownView.vue'
import ZhRichEditor from '../components/ZhRichEditor.vue'
import EmptyState from '../components/EmptyState.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { askConfirm } from '../composables/useConfirmDialog'
import { countRealCharacters } from '../utils/date'

const store = useZhijiStore()

const note = computed(() => store.selectedNote.value)
const editing = ref(false)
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

const organizeSuggestion = computed(() => {
  const txt = `${editTitle.value} ${editBody.value}`.toLowerCase()
  const suggestedTags: string[] = []
  let suggestedCategory = ''
  if (/镜头|曝光|夜空|观测|摄影|实验/.test(txt)) {
    suggestedCategory = '实验观察'
    suggestedTags.push('实验记录')
  } else if (/读书|书单|系统之美|反脆弱|摘录/.test(txt)) {
    suggestedCategory = '读书资料'
    suggestedTags.push('阅读摘录')
  } else if (/清单|检查表|工具/.test(txt)) {
    suggestedCategory = '资料清单'
    suggestedTags.push('检查清单')
  } else if (/架构|方法|原则|复盘|知识/.test(txt)) {
    suggestedCategory = '方法沉淀'
    suggestedTags.push('方法论')
  }
  if (!suggestedCategory || (editCategory.value === suggestedCategory && !suggestedTags.length)) {
    return null
  }
  return { category: suggestedCategory, tags: suggestedTags }
})

function applyOrganizeSuggestion() {
  if (!organizeSuggestion.value) return
  editCategory.value = organizeSuggestion.value.category
  const cur = editTagsInput.value.split(/[,，\s]+/).filter(Boolean)
  for (const t of organizeSuggestion.value.tags) {
    if (!cur.includes(t)) cur.push(t)
  }
  editTagsInput.value = cur.join('，')
  store.showToast(`已采纳整理建议：移至「${organizeSuggestion.value.category}」`, 'success')
}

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
  editTitle.value = note.value.title
  editBody.value = note.value.body
  editCategory.value = note.value.category
  editTagsInput.value = note.value.tags.join('，')
  editArchiveDate.value = note.value.archiveDate
  editSourceUrl.value = note.value.sourceUrl ?? ''
  isDirty.value = false
}

watch(
  () => note.value?.id,
  () => {
    syncFromNote()
    // 新建空白笔记自动进入编辑态，提笔即写
    editing.value = Boolean(note.value && !note.value.title.trim() && !note.value.body.trim())
    focusWriting.value = false
    showVersions.value = false
    showReadFind.value = false
    moreMenuOpen.value = false
  },
  { immediate: true }
)

watch([editTitle, editBody, editCategory, editTagsInput, editArchiveDate, editSourceUrl], () => {
  if (!editing.value || !note.value) return
  isDirty.value = true
  store.saveNoteDraft({
    editingId: note.value.id,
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

async function handleDirectUploadAttachment(e: Event) {
  if (!note.value) return
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  for (const f of files) {
    const kind = f.type.startsWith('image/')
      ? 'image'
      : f.type.startsWith('video/')
        ? 'video'
        : f.type === 'application/pdf' || f.name.endsWith('.pdf')
          ? 'pdf'
          : f.type.startsWith('text/') || /\.(md|txt)$/i.test(f.name)
            ? 'doc'
            : 'other'
    let previewDataUrl: string | undefined
    if (kind === 'image' && f.size < 2 * 1024 * 1024) {
      previewDataUrl = await new Promise<string | undefined>(resolve => {
        const reader = new FileReader()
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : undefined)
        reader.onerror = () => resolve(undefined)
        reader.readAsDataURL(f)
      })
    }
    store.addAttachmentFile({
      fileName: f.name,
      fileType: kind,
      mimeType: f.type || 'application/octet-stream',
      sizeBytes: f.size,
      linkedNoteIds: [note.value.id],
      previewDataUrl
    })
  }
  if (files.length) store.showToast(`已随笔记上传并关联 ${files.length} 个附件`, 'success')
  input.value = ''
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
  const prevCat = note.value.category
  const tags = editTagsInput.value
    .split(/[,，\s]+/)
    .map(t => t.trim())
    .filter(Boolean)
  store.saveKnowledgeNote({
    id: note.value.id,
    title: editTitle.value,
    body: editBody.value,
    category: editCategory.value,
    tags,
    archiveDate: editArchiveDate.value,
    sourceUrl: editSourceUrl.value.trim() || undefined,
    linkedNoteIds: note.value.linkedNoteIds,
    attachmentIds: note.value.attachmentIds
  })
  store.clearNoteDraft()
  isDirty.value = false
  editing.value = false
  focusWriting.value = false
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
  syncFromNote()
  store.clearNoteDraft()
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
  if (!note.value) return
  const ok = await askConfirm({
    title: '移入回收站',
    message: `确定将「${store.getNoteDisplayTitle(note.value)}」移入回收站吗？可在回收站完整恢复。`,
    confirmText: '移入回收站',
    tone: 'danger'
  })
  if (!ok) return
  store.moveNoteToTrash(note.value.id)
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

  <div v-else class="page-note-detail" :class="{ 'is-focus-mode': focusWriting }">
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
            title="在正文查找"
            aria-label="在正文查找"
            @click="showReadFind = !showReadFind"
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
          <span class="tnum char-count">{{ liveChars }} 字{{ isDirty ? ' · 草稿已暂存' : '' }}</span>
          <button type="button" class="zh-btn-soft" @click="focusWriting = !focusWriting">
            <ZhIcon :name="focusWriting ? 'minimize' : 'maximize'" :size="14" />
            <span>{{ focusWriting ? '退出专注' : '专注模式' }}</span>
          </button>
          <button type="button" class="zh-btn-soft" @click="cancelEdit">取消</button>
          <button type="button" class="zh-btn-primary" @click="saveChanges">保存更改</button>
        </template>
      </div>
    </header>

    <!-- 跨设备冲突裁决面板（支持并发编辑与删除对修改两类冲突） -->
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
          <div class="meta-row tnum">
            <span class="zh-pill zh-pill-green">{{ note.category }}</span>
            <span v-if="note.pinned" class="zh-pill zh-pill-neutral">已置顶</span>
            <span>归档日 {{ note.archiveDate }}</span>
            <span>更新于 {{ note.updatedAt }}</span>
            <span>{{ note.wordCount }} 字 · 约 {{ note.readMinutes }} 分钟</span>
          </div>
          <h1 class="note-h1">{{ store.getNoteDisplayTitle(note) }}</h1>
          <div v-if="note.tags.length" class="tag-row">
            <span v-for="t in note.tags" :key="t" class="zh-pill zh-pill-neutral">#{{ t }}</span>
          </div>

          <!-- 阅读态正文查找与命中切换条（点击顶栏查找图标展开） -->
          <div v-if="showReadFind" class="read-find-bar">
            <ZhIcon name="search" :size="13" />
            <input
              v-model="readFindQuery"
              type="search"
              placeholder="在当前正文查找并切换命中…"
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

          <ZhMarkdownView
            :content="note.body"
            :highlight-query="readFindQuery"
            :active-match-line="readMatchLines[readFindIndex] ?? -1"
          />

          <!-- 前后条知识切换 -->
          <nav v-if="prevNote || nextNote" class="note-pn-bar" aria-label="前后知识笔记">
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
            <input v-model="editTitle" type="text" class="zh-input title-input" placeholder="输入标题（可留空，系统将自动提取首句作为可辨摘要）…" />
            <div class="editor-sub-fields">
              <ZhSelect v-model="editCategory" :options="store.knowledgeCategories.value" size="sm" min-width="120px" />
              <ZhDatePicker v-model="editArchiveDate" size="sm" :clearable="false" min-width="132px" />
              <input v-model="editTagsInput" type="text" class="zh-input sm-field" placeholder="标签（逗号分隔）…" />
            </div>
          </div>

          <div v-if="organizeSuggestion" class="suggest-bar">
            <span>
              <ZhIcon name="sparkle" :size="13" />
              整理建议：推荐归类至 <strong>{{ organizeSuggestion.category }}</strong>
              <template v-if="organizeSuggestion.tags.length">并补充 #{{ organizeSuggestion.tags.join(' #') }}</template>
            </span>
            <button type="button" class="zh-btn-soft sm-btn" @click="applyOrganizeSuggestion">采纳</button>
          </div>

          <ZhRichEditor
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
      <aside v-if="!focusWriting" class="detail-side">
        <!-- 自动提取正文目录 TOC（点击直达对应小节） -->
        <section v-if="noteHeadings.length" class="zh-card side-card">
          <h3>文章目录 · TOC</h3>
          <div class="toc-list">
            <button
              v-for="h in noteHeadings"
              :key="h.id"
              type="button"
              class="toc-item"
              :class="`lv-${h.level}`"
              @click="scrollToHeading(h.id)"
            >
              {{ h.text }}
            </button>
          </div>
        </section>

        <!-- 双向关联笔记 -->
        <section class="zh-card side-card">
          <h3>双向关联笔记 ({{ linkedNotes.length }})</h3>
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
        </section>

        <!-- 笔记附件 -->
        <section class="zh-card side-card">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 6px;">
            <h3>关联附件 ({{ attachedFiles.length }})</h3>
            <div style="display: flex; gap: 4px;">
              <label class="mini-pill-btn">
                + 上传
                <input type="file" multiple hidden @change="handleDirectUploadAttachment" />
              </label>
              <button
                v-if="attachedFiles.length"
                type="button"
                class="mini-pill-btn"
                @click="downloadNoteAttachmentsBundle"
              >
                打包清单
              </button>
            </div>
          </div>
          <div v-if="attachedFiles.length" class="side-list">
            <div v-for="att in attachedFiles" :key="att.id" class="rel-row">
              <button type="button" class="rel-link" @click="store.navigateTo('attachments')">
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
        </section>

        <!-- 从笔记发起任务 -->
        <section class="zh-card side-card">
          <h3>关联计划 ({{ relatedTasks.length + linkedPlans.length }})</h3>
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
        </section>
      </aside>
    </div>

    <!-- 移动端底部大拇指操作栏（仅 <= 768px 展示，规则 4：只露核心 1-2 项，其余收进更多弹层） -->
    <div class="mobile-thumb-bar note-mobile-thumb-bar">
      <template v-if="!editing">
        <button type="button" class="zh-btn-primary thumb-primary" @click="editing = true; moreMenuOpen = false">
          <ZhIcon name="pen" :size="15" />
          <span>编辑笔记</span>
        </button>
        <button
          type="button"
          class="zh-btn-soft"
          :class="{ active: showReadFind }"
          aria-label="正文查找"
          @click="showReadFind = !showReadFind"
        >
          <ZhIcon name="search" :size="15" />
          <span>查找</span>
        </button>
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
          <span>保存笔记</span>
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
.note-plan { display:block; border:none; background:var(--zh-accent-soft); color:var(--zh-accent-deep); width:100%; border-radius:var(--zh-radius-md); padding:12px; text-align:left; overflow-wrap:anywhere; }
.page-note-detail { display: flex; flex-direction: column; gap: 16px; }
.detail-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.back-btn { display: inline-flex; align-items: center; gap: 6px; border: none; background: transparent; color: var(--zh-ink-secondary); font-size: 13.5px; font-weight: 600; }
.back-btn:hover { color: var(--zh-accent); }
.top-tools { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.char-count { font-size: 12px; color: var(--zh-muted); }

.conflict-card { padding: 16px; border-color: rgba(217, 119, 6, 0.45); background: rgba(245, 158, 11, 0.08); display: flex; flex-direction: column; gap: 12px; }
.conflict-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.conflict-head p { margin-top: 4px; font-size: 12.5px; color: var(--zh-ink-secondary); }
.conflict-btns { display: flex; gap: 6px; flex-wrap: wrap; }
.conflict-compare { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.compare-col { padding: 12px 16px; border-radius: 12px; background: var(--zh-panel); }
.compare-scroll { margin-top: 8px; max-height: 190px; overflow-y: auto; }
.col-tag { font-size: 11.5px; font-weight: 700; color: var(--zh-accent-deep); }

.detail-layout { display: grid; grid-template-columns: minmax(0, 1fr) 310px; gap: 18px; align-items: start; }
.is-focus-mode .detail-layout { grid-template-columns: minmax(0, 860px); justify-content: center; }

.main-canvas { padding: 26px 28px; display: flex; flex-direction: column; gap: 14px; }
.meta-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 12px; color: var(--zh-muted); }
.note-h1 { font-size: 24px; font-weight: 700; color: var(--zh-ink); line-height: 1.35; }
.tag-row { display: flex; gap: 6px; flex-wrap: wrap; }
.note-prose { white-space: pre-wrap; font-family: inherit; font-size: var(--zh-body, 15.5px); line-height: var(--zh-body-lh, 1.82); color: var(--zh-ink); }

.editor-meta-grid { display: flex; flex-direction: column; gap: 10px; }
.title-input { font-size: 18px; font-weight: 700; height: 44px; }
.editor-sub-fields { display: grid; grid-template-columns: 1fr 1fr 1.4fr; gap: 8px; }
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
.read-find-bar { display: flex; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 10px; background: var(--zh-field); border: 1px solid var(--zh-border); color: var(--zh-muted); }
.read-find-bar input { flex: 1; border: none; outline: none; background: transparent; font-size: 12.5px; color: var(--zh-ink); }
.note-prose-blocks { display: flex; flex-direction: column; gap: 6px; font-size: var(--zh-body, 15.5px); line-height: var(--zh-body-lh, 1.82); color: var(--zh-ink); }
.prose-h2 { font-size: 18px; font-weight: 700; margin-top: 12px; color: var(--zh-ink); }
.prose-h3 { font-size: 15.5px; font-weight: 700; margin-top: 8px; color: var(--zh-ink-secondary); }
.prose-line { margin: 0; white-space: pre-wrap; }
.is-match { background: rgba(245, 158, 11, 0.2); border-radius: 6px; padding: 2px 6px; }
.suggest-bar { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; padding: 8px 12px; border-radius: 10px; background: var(--zh-accent-soft); border: 1px solid var(--zh-accent-ring); font-size: 12.5px; color: var(--zh-accent-deep); }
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

@media (max-width: 1020px) {
  .detail-layout, .conflict-compare { grid-template-columns: minmax(0, 1fr); }
  .main-canvas, .detail-side, .side-card { min-width: 0; max-width: 100%; }
}

@media (max-width: 768px) {
  .top-tools { display: none !important; }
  .note-mobile-thumb-bar { display: flex !important; }
  .note-mobile-more-sheet { display: flex !important; }
}

@media (max-width: 640px) {
  .main-canvas { padding: 18px 16px; }
  .note-pn-bar { flex-direction: column; align-items: stretch; }
  .pn-btn { width: 100%; max-width: 100%; }
  .editor-meta-grid { grid-template-columns: minmax(0, 1fr); }
  .editor-sub-fields { grid-template-columns: minmax(0, 1fr); }
  .suggest-bar { flex-wrap: wrap; }
}
</style>
