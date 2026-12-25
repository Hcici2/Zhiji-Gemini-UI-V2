<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ZhIcon from '../components/ZhIcon.vue'
import EmptyState from '../components/EmptyState.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { countRealCharacters } from '../utils/date'

const store = useZhijiStore()

const note = computed(() => store.selectedNote.value)
const editing = ref(false)
const focusWriting = ref(false)
const showVersions = ref(false)
const showFindReplace = ref(false)

// 编辑态字段
const editTitle = ref('')
const editBody = ref('')
const editCategory = ref('收集箱')
const editTagsInput = ref('')
const editArchiveDate = ref(store.todayStr.value)
const editSourceUrl = ref('')
const isDirty = ref(false)

// 查找替换
const findText = ref('')
const replaceText = ref('')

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
    editing.value = false
    focusWriting.value = false
    showVersions.value = false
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

const relatedTasks = computed(() => {
  if (!note.value) return []
  return store.allActions.value.filter(a => a.linkedNoteId === note.value!.id)
})

function insertFormat(snippet: string) {
  editBody.value = `${editBody.value}${editBody.value.endsWith('\n') || !editBody.value ? '' : '\n'}${snippet}`
}

function runReplaceAll() {
  if (!findText.value) return
  const parts = editBody.value.split(findText.value)
  if (parts.length <= 1) {
    store.showToast(`未在正文中找到「${findText.value}」`, 'info')
    return
  }
  editBody.value = parts.join(replaceText.value)
  store.showToast(`已替换 ${parts.length - 1} 处匹配文本`, 'success')
}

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

function cancelEdit() {
  if (isDirty.value && !window.confirm('当前有未保存的编辑内容，确定放弃修改并返回阅读视图吗？')) {
    return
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
  store.addStandaloneTask(newTaskFromNote.value, {
    dueDate: newTaskDueDate.value || store.todayStr.value,
    priority: '重要',
    linkedNoteId: note.value.id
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

function handleMoveToTrash() {
  if (!note.value) return
  if (!window.confirm(`确定将「${store.getNoteDisplayTitle(note.value)}」移入回收站吗？可在回收站完整恢复。`)) return
  store.moveNoteToTrash(note.value.id)
  store.showToast('笔记已移入回收站', 'info')
  store.navigateTo('knowledge')
}

function handleRestoreVersion(versionId: string) {
  if (!note.value) return
  if (!window.confirm('确定恢复到此历史版本吗？当前正文会先自动保存为新历史快照。')) return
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
        <span>{{ store.noteNavTrail.value.length ? '回溯上一篇关联笔记' : '返回我的知识库' }}</span>
      </button>

      <div class="top-tools">
        <template v-if="!editing">
          <button type="button" class="zh-btn-primary" @click="editing = true">
            <ZhIcon name="pen" :size="14" /> 编辑正文
          </button>
          <button type="button" class="zh-btn-soft" @click="editing = true; focusWriting = true">
            <ZhIcon name="maximize" :size="14" /> 专注写作
          </button>
          <button type="button" class="zh-btn-soft" @click="showVersions = !showVersions">
            <ZhIcon name="history" :size="14" /> 历史版本 ({{ note.versions.length }})
          </button>
          <button type="button" class="zh-btn-soft" @click="handleDuplicate">创建副本</button>
          <button type="button" class="zh-btn-soft" @click="downloadNoteMd">
            <ZhIcon name="download" :size="14" /> 导出 .md
          </button>
          <button type="button" class="zh-icon-btn" title="移入回收站" @click="handleMoveToTrash">
            <ZhIcon name="trash" :size="15" />
          </button>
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

    <!-- 跨设备冲突裁决面板 -->
    <section v-if="note.conflict" class="zh-card conflict-card" role="alert">
      <div class="conflict-head">
        <div>
          <strong><ZhIcon name="git-merge" :size="15" /> 检测到跨设备并发编辑冲突</strong>
          <p>{{ note.conflict.summary }}（检测时间：{{ note.conflict.detectedAt }} · 对方设备：{{ note.conflict.remoteDevice }}）</p>
        </div>
        <div class="conflict-btns">
          <button type="button" class="zh-btn-soft sm-btn" @click="handleResolveConflict('keep-local')">保留本机版本</button>
          <button type="button" class="zh-btn-soft sm-btn" @click="handleResolveConflict('use-remote')">采纳远端版本</button>
          <button type="button" class="zh-btn-primary sm-btn" @click="handleResolveConflict('merge-both')">合并双方正文</button>
        </div>
      </div>
      <div class="conflict-compare">
        <div class="compare-col">
          <span class="col-tag">本机当前正文</span>
          <pre>{{ note.body }}</pre>
        </div>
        <div class="compare-col remote">
          <span class="col-tag">远端版本（{{ note.conflict.remoteTitle }}）</span>
          <pre>{{ note.conflict.remoteBody }}</pre>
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
          <pre class="note-prose">{{ note.body }}</pre>
        </template>

        <template v-else>
          <div class="editor-meta-grid">
            <input v-model="editTitle" type="text" class="zh-input title-input" placeholder="输入标题（可留空，系统将自动提取首句作为可辨摘要）…" />
            <div class="editor-sub-fields">
              <select v-model="editCategory" class="zh-input sm-field">
                <option v-for="c in store.knowledgeCategories.value" :key="c" :value="c">{{ c }}</option>
              </select>
              <input v-model="editArchiveDate" type="date" class="zh-input sm-field" title="归档日（决定日历归属）" />
              <input v-model="editTagsInput" type="text" class="zh-input sm-field" placeholder="标签（逗号分隔）…" />
            </div>
          </div>

          <div class="format-toolbar">
            <button type="button" class="fmt-btn" @click="insertFormat('## 小节标题\n')">H2 标题</button>
            <button type="button" class="fmt-btn" @click="insertFormat('> 核心摘录：')">引用</button>
            <button type="button" class="fmt-btn" @click="insertFormat('- 待办或要点')">列表</button>
            <button type="button" class="fmt-btn" @click="insertFormat('**重点内容**')">加粗</button>
            <button type="button" class="fmt-btn" @click="showFindReplace = !showFindReplace">查找替换</button>
          </div>

          <div v-if="showFindReplace" class="find-replace-bar">
            <input v-model="findText" type="text" class="zh-input sm-field" placeholder="查找文本…" />
            <input v-model="replaceText" type="text" class="zh-input sm-field" placeholder="替换为…" />
            <button type="button" class="zh-btn-primary sm-btn" @click="runReplaceAll">全部替换</button>
          </div>

          <textarea
            v-model="editBody"
            class="zh-input body-textarea"
            rows="16"
            placeholder="自由书写 Markdown 正文，支持连续中文输入与自动草稿暂存…"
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
                <pre class="ver-preview">{{ v.body.slice(0, 160) }}{{ v.body.length > 160 ? '…' : '' }}</pre>
              </div>
              <button type="button" class="zh-btn-soft sm-btn" @click="handleRestoreVersion(v.id)">恢复此版</button>
            </div>
          </div>
          <p v-else class="muted">保存修改后会自动生成历史版本快照。</p>
        </section>
      </article>

      <!-- 右侧知识关联、附件与来源任务栏（专注写作时隐藏） -->
      <aside v-if="!focusWriting" class="detail-side">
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
            <select v-model="linkTargetId" class="zh-input sm-field">
              <option value="">选择要关联的笔记…</option>
              <option v-for="cand in availableToLink" :key="cand.id" :value="cand.id">
                {{ store.getNoteDisplayTitle(cand) }}
              </option>
            </select>
            <button type="button" class="zh-btn-soft sm-btn" :disabled="!linkTargetId" @click="addLink">关联</button>
          </div>
        </section>

        <!-- 笔记附件 -->
        <section class="zh-card side-card">
          <h3>关联附件 ({{ attachedFiles.length }})</h3>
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
            <select v-model="attachTargetId" class="zh-input sm-field">
              <option value="">关联已有附件…</option>
              <option v-for="cand in availableAttachments" :key="cand.id" :value="cand.id">
                {{ cand.fileName }}
              </option>
            </select>
            <button type="button" class="zh-btn-soft sm-btn" :disabled="!attachTargetId" @click="addAttach">添加</button>
          </div>
        </section>

        <!-- 从笔记发起任务 -->
        <section class="zh-card side-card">
          <h3>关联任务 ({{ relatedTasks.length }})</h3>
          <div v-if="relatedTasks.length" class="side-list">
            <label v-for="t in relatedTasks" :key="t.id" class="task-mini-row">
              <input type="checkbox" :checked="t.done" @change="store.toggleActionItem(t.id, t.sourceReviewId)" />
              <span :class="{ done: t.done }">{{ t.text }}</span>
            </label>
          </div>
          <div class="side-task-form">
            <input v-model="newTaskFromNote" type="text" class="zh-input sm-field" placeholder="从本笔记发起新任务…" />
            <div style="display: flex; gap: 6px;">
              <input v-model="newTaskDueDate" type="date" class="zh-input sm-field" />
              <button type="button" class="zh-btn-primary sm-btn" @click="createTaskFromHere">创建</button>
            </div>
          </div>
        </section>
      </aside>
    </div>
  </div>
</template>

<style scoped>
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
.compare-col { padding: 12px; border-radius: 10px; background: var(--zh-panel); border: 1px solid var(--zh-border); }
.compare-col pre { margin-top: 6px; white-space: pre-wrap; font-family: inherit; font-size: 12.5px; line-height: 1.6; color: var(--zh-ink-secondary); max-height: 180px; overflow-y: auto; }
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
.fmt-btn { border: 1px solid var(--zh-border); background: var(--zh-panel-soft); color: var(--zh-ink-secondary); border-radius: 7px; padding: 4px 10px; font-size: 12px; }
.fmt-btn:hover { border-color: var(--zh-accent-border); color: var(--zh-accent-deep); }
.find-replace-bar { display: flex; gap: 8px; flex-wrap: wrap; }
.body-textarea { width: 100%; min-height: 320px; padding: 14px; font-family: inherit; font-size: var(--zh-body, 15.5px); line-height: 1.78; resize: vertical; }

.versions-box { margin-top: 10px; padding-top: 14px; border-top: 1px solid var(--zh-border); display: flex; flex-direction: column; gap: 10px; }
.versions-box h3 { font-size: 14px; font-weight: 700; }
.ver-list { display: flex; flex-direction: column; gap: 10px; }
.ver-item { padding: 12px; border-radius: 10px; background: var(--zh-panel-soft); border: 1px solid var(--zh-border); display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.ver-preview { margin-top: 6px; white-space: pre-wrap; font-family: inherit; font-size: 12px; color: var(--zh-ink-secondary); }

.detail-side { display: flex; flex-direction: column; gap: 14px; }
.side-card { padding: 16px; display: flex; flex-direction: column; gap: 10px; }
.side-card h3 { font-size: 14px; font-weight: 700; color: var(--zh-ink); }
.side-list { display: flex; flex-direction: column; gap: 6px; }
.rel-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 6px 8px; border-radius: 8px; background: var(--zh-panel-soft); }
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

@media (max-width: 1020px) {
  .detail-layout, .conflict-compare { grid-template-columns: 1fr; }
}
</style>
