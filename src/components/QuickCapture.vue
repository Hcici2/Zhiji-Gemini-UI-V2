<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ZhIcon from './ZhIcon.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { triggerHaptic } from '../services/native/mobileBridge'
import type { ProjectRecordKind } from '../types'

const props = defineProps<{ projectId?: string; compact?: boolean }>()
const emit = defineEmits<{ saved: [] }>()
const store = useZhijiStore()
const text = defineModel<string>('text', {default:''})
const selected = defineModel<string[]>('selected', {default:() => []})
const failed = ref(false)
const expanded = ref(false)
const kinds: ProjectRecordKind[] = ['进展', '想法', '问题', '决定', '复盘']
const kind = ref<ProjectRecordKind>('进展')
const count = computed(() => selected.value.length)
const drafts = store.projectDrafts
const target = props.projectId ? {projectId:props.projectId, form:'capture' as const} : null
const draft = target && drafts.find(target)
if (draft) {
  text.value = draft.text
  selected.value = [...(draft.attachmentIds ?? [])]
  kind.value = draft.kind ?? '进展'
}
const missingFiles = computed(() => selected.value.filter(id=>!store.attachments.value.some(file=>file.id===id)))
const workspace = store.currentWorkspace.value
watch([text,selected,kind], () => {
  if (!target || workspace !== store.currentWorkspace.value) return
  if (!text.value.trim() && !count.value) {
    drafts.clear(target)
    return
  }
  drafts.save({...target, projectTitle:store.currentProject.value?.title ?? '', base:'',
    text:text.value, attachmentIds:selected.value, kind:kind.value})
}, {flush:'sync',deep:true})
watch([store.currentWorkspace, () => props.projectId], reset)
function reset() {
  kind.value = '进展'
  selected.value = []
  text.value = ''
  expanded.value = failed.value = false
}
function submit() {
  if (!text.value.trim() && !count.value) return
  if (!store.captureNote(text.value, selected.value, props.projectId, kind.value)) {
    failed.value = true
    return
  }
  reset()
  void triggerHaptic('success')
  store.showToast(props.projectId ? '已存入收集箱并关联项目' : '已存入知识库收集箱', 'success')
  emit('saved')
}
</script>

<template>
  <form class="capture" :class="{compact}" @submit.prevent="submit">
    <div v-if="projectId" class="kinds" role="group" aria-label="记录类型">
      <button type="button" v-for="k in kinds" :key="k" :aria-pressed="k === kind" @click="kind = k">{{ k }}</button>
    </div>
    <ZhIcon v-if="compact" name="pen"/>
    <textarea v-model="text" aria-label="速记内容" class="zh-input" :rows="compact ? 1 : 2"
      :placeholder="projectId ? kind === '决定' ? '决定怎么做？为什么？' : '写下这次的' + kind + '…' : compact ? '记下此刻的想法…' : '记下想法、摘抄或链接…'"
      @keydown.ctrl.enter.prevent="!$event.isComposing && submit()" @keydown.meta.enter.prevent="!$event.isComposing && submit()"/>
    <p v-if="target && drafts.find(target)" :role="drafts.failed(target)?'alert':'status'">
      {{ drafts.failed(target) ? '暂存失败，离开前请先复制文字' : '草稿已存本机' }}
    </p>
    <p v-if="target && missingFiles.length" role="alert">
      部分附件已移除，请先恢复附件或
      <button type="button" class="zh-btn-soft" @click="selected=selected.filter(id=>!missingFiles.includes(id))">取消缺失的引用</button>
    </p>
    <div v-if="!compact" class="capture-tools">
      <button type="button" class="zh-btn-soft" :aria-expanded="expanded" @click="expanded = !expanded">
        <ZhIcon name="paperclip" :size="15"/>已有附件{{ count ? ' · ' + count : '' }}
      </button>
      <button class="zh-btn-primary" :disabled="!text.trim() && !count">{{ failed ? '重试' : '存入' }}</button>
    </div>
    <template v-else>
      <button type="button" class="zh-icon-btn" aria-label="关联已有附件" :aria-expanded="expanded" @click="expanded = !expanded">
        <ZhIcon name="paperclip"/>{{ count || '' }}
      </button>
      <button class="zh-icon-btn send" aria-label="存入收集箱" :disabled="!text.trim() && !count"><ZhIcon name="arrow-right"/></button>
    </template>
    <div v-if="expanded" class="files">
      <label v-for="file in store.attachments.value" :key="file.id">
        <input type="checkbox" :value="file.id" v-model="selected"/>
        <span>{{ file.fileName }}{{ file.syncStatus === 'missing' ? '（原件缺失）' : '' }}</span>
      </label>
      <p v-if="!store.attachments.value.length">暂无已有附件，可在附件管理中添加。</p>
    </div>
    <p v-if="failed" role="alert">未保存，输入已保留。请检查可用空间和资料状态后重试。</p>
  </form>
</template>

<style scoped>
.kinds { display:grid; grid-template-columns:repeat(5, minmax(0,1fr)); gap:3px; }
.kinds button { color:var(--zh-muted); font-size:14px; border:0; background:none; min-height:44px; padding:0; border-radius:14px; }
.kinds [aria-pressed=true] { background:var(--zh-accent-soft); color:var(--zh-accent-deep); font-weight:600; }
.capture { display:grid; gap:10px; min-width:0; }
.capture .zh-input { resize:vertical; width:100%; min-height:78px; font:inherit; font-size:14px; padding:12px; }
.capture-tools { display:flex; align-items:center; justify-content:space-between; gap:8px; }
.files { max-height:min(28dvh,220px); overflow:auto; overscroll-behavior:contain; }
.files label { display:flex; align-items:center; min-height:44px; gap:10px; cursor:pointer; font-size:14px; overflow-wrap:anywhere; }
.files input { flex:none; accent-color:var(--zh-accent); width:18px; height:18px; }
p { font-size:14px; color:var(--zh-muted); }
[role=alert] { color:var(--zh-danger); }
.capture.compact { grid-template-columns:auto minmax(0,1fr) auto auto; gap:4px; align-items:center; color:var(--zh-accent-deep); }
.compact .files,.compact [role=alert] { grid-column:1/-1; color:var(--zh-ink); }
.compact textarea.zh-input { field-sizing:content; min-height:42px; max-height:160px; height:auto; padding:10px 6px; resize:none; background:transparent; border:0; font-size:15px; }
.compact .zh-icon-btn { background:transparent; border:0; color:var(--zh-accent-deep); }
.compact .send:not(:disabled) { background:var(--zh-accent); color:var(--zh-on-accent); }
@media(max-width:380px) { .compact > svg { display:none; } .capture.compact { grid-template-columns:minmax(0,1fr) auto auto; } }
</style>
