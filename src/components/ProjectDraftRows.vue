<script setup lang="ts">
import { ref } from 'vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { draftLabels, type ProjectDraft } from '../store/projectDrafts'
import { isArchived } from '../utils/project'
import ZhIcon from './ZhIcon.vue'

const emit = defineEmits<{ create:[]; close:[] }>()
const store = useZhijiStore()
const drafts = store.projectDrafts
const discard = ref<ProjectDraft>()
const error = ref('')
function needsReopen(d:ProjectDraft) {
  return (d.form === 'archive' || d.form === 'step') && isArchived(store.knowledgeNotes.value.find(n=>n.id===d.projectId))
}
function available(d:ProjectDraft) {
  if (d.form === 'project') return true
  if (needsReopen(d)) return false
  const p = store.knowledgeNotes.value.find(n=>n.id===d.projectId)?.project
  return p && (!d.folderId || p.folders?.some(f=>f.id===d.folderId)) &&
    (!d.noteId || d.noteId===d.projectId || (p.noteIds.includes(d.noteId) && store.knowledgeNotes.value.some(n=>n.id===d.noteId)))
}
function resume(d:ProjectDraft) {
  if (d.form === 'project') return emit('create')
  emit('close')
  drafts.pending.value=d
  store.openKnowledge(d.projectId)
}
function drop(d:ProjectDraft) {
  if (!drafts.clear(d)) {
    error.value='草稿清理失败，请检查本机存储。'
    return
  }
  discard.value=undefined
  if (!drafts.rows.value.length && !store.noteDrafts.value.length) emit('close')
}
function rescue(d:ProjectDraft) {
  if (!store.captureNote(d.text,d.attachmentIds)) {
    error.value='未能存入收集箱，请检查可用空间和附件，或复制文字。'
    return
  }
  drop(d)
  store.showToast('已另存到知识库收集箱','success')
}
</script>
<template>
  <section v-for="d in drafts.rows.value" :key="JSON.stringify([d.projectId,d.form,d.noteId,d.folderId])" class="project-draft">
    <div v-if="discard===d" class="discard">
      <span>放弃这份本机草稿？</span>
      <button class="zh-btn-soft" @click="discard=undefined">保留</button>
      <button class="zh-btn-danger" @click="drop(d)">放弃</button>
    </div>
    <template v-else>
      <div class="row">
        <button class="resume" :disabled="!available(d)" @click="resume(d)">
          <small>{{ d.projectTitle ? d.projectTitle+' · ' : '' }}{{ draftLabels[d.form] }}{{ drafts.failed(d) ? ' · 暂存失败' : '' }}</small>
          <span>{{ d.text.trim() || (d.attachmentIds?.length ? '已选附件' : '待清空') }}</span>
        </button>
        <button class="zh-icon-btn" aria-label="放弃这份草稿" @click="discard=d"><ZhIcon name="trash" :size="16"/></button>
      </div>
      <template v-if="!available(d)">
        <small v-if="needsReopen(d)">项目已归档。可先重开项目，或将内容另存为笔记。</small>
        <small v-else>原项目或资料已移除。可先恢复原件，或将内容另存为笔记。</small>
        <textarea v-if="d.text" readonly :value="d.text" aria-label="未提交的项目文字" class="zh-input"/>
        <button v-if="d.text || d.attachmentIds?.length" class="zh-btn-soft" @click="rescue(d)">另存到收集箱</button>
      </template>
    </template>
  </section>
  <p v-if="error" role="alert">{{ error }}</p>
</template>
<style scoped>
.project-draft { padding:6px 0; overflow-wrap:anywhere; }
.project-draft + .project-draft { border-top:1px solid var(--zh-divider); }
.row,.discard { display:flex; align-items:center; gap:8px; }
.discard { flex-wrap:wrap; font-size:14px; }
.resume { text-align:left; background:none; border:0; padding:6px; color:var(--zh-ink); flex:1; min-width:0; font-size:15px; }
.resume span,small { display:block; white-space:nowrap; text-overflow:ellipsis; overflow:hidden; }
small { color:var(--zh-ink-secondary); margin-bottom:5px; font-size:13px; white-space:normal; }
textarea.zh-input { display:block; width:100%; height:90px; margin:10px 0; }
</style>
