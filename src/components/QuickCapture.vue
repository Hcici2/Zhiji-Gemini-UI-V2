<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, ref, watch } from 'vue'
import ZhIcon from './ZhIcon.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { triggerHaptic } from '../services/native/mobileBridge'
import type { ProjectRecordKind } from '../types'

import { readSharedFiles, type SharedItem } from '../services/native/shareInbox'
import { fileSize, firstLink, webLink } from '../services/localFiles'
import type { CaptureAddition } from '../services/webClip'

const VoiceRecorder=defineAsyncComponent(()=>import('./VoiceRecorder.vue'))
const WebClip=defineAsyncComponent(()=>import('./WebClip.vue'))

const props = defineProps<{ projectId?: string; compact?: boolean; incoming?: SharedItem }>()
const emit = defineEmits<{ saved: []; working:[value:boolean] }>()
const store = useZhijiStore()
const common=store.captureDraft
const ordinary=!props.projectId && !props.incoming
const local=ref({text:props.incoming?.text || '',selected:[] as string[]})
const fields=ordinary ? common.draft : local
const text=computed({get:()=>fields.value.text,set:v=>{fields.value.text=v}})
const selected=computed({get:()=>fields.value.selected,set:v=>{fields.value.selected=v}})
const title=ref(props.incoming?.title || '')
const sharedFiles=ref(props.incoming?.files.slice() ?? [])
const busy=ordinary ? common.busy : ref(false)
const picker=ref<HTMLInputElement>()
function addFiles(e:Event) {
  const input=e.target as HTMLInputElement
  common.files.value=[...common.files.value,...Array.from(input.files ?? [])]
  input.value=''
}
const staged=computed(()=>ordinary ? common.files.value : sharedFiles.value)
function removeFile(index:number) {
  if (ordinary) common.files.value=common.files.value.filter((_,i)=>i!==index)
  else sharedFiles.value.splice(index,1)
}
const failed = ref(false)
const expanded = ref(false)
const tool=ref<'voice'|'clip'>()
const dialog=ref<HTMLDialogElement>()
const editor=ref<{close:()=>void}>()
const link=computed(()=>firstLink(text.value))
const urlOnly=computed(()=>!!link.value && webLink(text.value)===link.value)
async function openTool(mode:'voice'|'clip') {
  if (busy.value || tool.value) return
  failed.value=false
  tool.value=mode
  await nextTick()
  dialog.value?.showModal()
}
function requestClose() {
  if (busy.value) return
  if (editor.value) editor.value.close()
  else closeTool()
}
function closeTool() {
  dialog.value?.close()
  tool.value=undefined
  failed.value=false
}
const kinds: ProjectRecordKind[] = ['进展', '想法', '问题', '决定', '复盘']
const kind = ref<ProjectRecordKind>('进展')
const count = computed(() => selected.value.length + staged.value.length)
const summary=computed(()=>[tool.value==='clip' && urlOnly.value?'':text.value.trim(),count.value?count.value+' 个附件':''].filter(Boolean).join(' · '))
const drafts = store.projectDrafts
const target = props.projectId ? {projectId:props.projectId, form:'capture' as const} : null
const draft = target && drafts.find(target)
if (draft) {
  text.value = draft.text
  selected.value = [...(draft.attachmentIds ?? [])]
  kind.value = draft.kind ?? '进展'
}
const missingFiles = computed(() => selected.value.filter(id=>!store.attachments.value.some(file=>file.id===id)))
const canSave=computed(()=>!busy.value && !!(text.value.trim() || count.value) && !missingFiles.value.length)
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
watch(store.currentWorkspace,()=>{ expanded.value=false;closeTool() })
async function submit(addition?:CaptureAddition) {
  if (busy.value || missingFiles.value.length || (!addition && !canSave.value)) return
  const ws=store.currentWorkspace.value
  busy.value=true
  emit('working',true)
  failed.value=false
  try {
    const stagedFiles=ordinary ? common.files.value : sharedFiles.value.length ? await readSharedFiles(sharedFiles.value) : []
    const files=[...stagedFiles,...(addition?.files ?? [])]
    if (ws!==store.currentWorkspace.value) return
    const subject=addition?.title || title.value
    const intro=addition?.body && urlOnly.value ? '' : text.value.trim()
    const body=addition?.body ? [intro,addition.body].filter(Boolean).join('\n\n---\n\n') : text.value
    const note=files.length ? await store.captureFiles(body,selected.value,files,subject,props.projectId,kind.value,addition?.source) :
      store.captureNote(body,selected.value,props.projectId,kind.value,subject,addition?.source)
    if (!note) { failed.value=true; return }
    if (ordinary) common.reset()
    else if (target) drafts.clear(target)
    expanded.value=false
    closeTool()
    void triggerHaptic('success')
    store.showToast(props.projectId ? '已存入收集箱并关联项目' : '已存入知识库收集箱', 'success')
    emit('saved')
  } catch { failed.value=true }
  finally { busy.value=false;emit('working',false) }
}
</script>

<template>
  <form class="capture" :class="{compact,'tool-open':tool}" @submit.prevent="submit()">
    <div v-if="projectId" class="kinds" role="group" aria-label="记录类型">
      <button type="button" v-for="k in kinds" :key="k" :aria-pressed="k === kind" @click="kind = k">{{ k }}</button>
    </div>
    <input v-if="incoming?.title" class="zh-input subject" v-model="title" aria-label="分享标题" :disabled="busy"/>
    <ZhIcon v-if="compact" name="pen"/>
    <textarea v-model="text" aria-label="速记内容" class="zh-input" :rows="compact ? 1 : 3" :disabled="busy"
      :placeholder="projectId ? kind === '决定' ? '决定怎么做？为什么？' : '写下这次的' + kind + '…' : compact ? '记下此刻的想法…' : '记下想法、摘抄或链接…'"
      @keydown.ctrl.enter.prevent="!$event.isComposing && submit()" @keydown.meta.enter.prevent="!$event.isComposing && submit()"/>
    <p v-if="target && drafts.find(target)" :role="drafts.failed(target)?'alert':'status'">
      {{ drafts.failed(target) ? '暂存失败，离开前请先复制文字' : '草稿已存本机' }}
    </p>
    <template v-if="compact">
      <button type="button" class="zh-icon-btn" aria-label="添加附件" :disabled="busy" :aria-expanded="expanded" @click="expanded = !expanded">
        <ZhIcon name="paperclip"/>{{ count || '' }}
      </button>
      <button class="zh-icon-btn send" aria-label="存入收集箱" :disabled="!canSave"><ZhIcon name="arrow-right"/></button>
    </template>
    <div v-if="staged.length" class="staged">
      <div v-for="(file,i) in staged" :key="i">
        <ZhIcon name="file-text" :size="17"/><span>{{ file.name }}</span>
        <small v-if="file.size>=0">{{ fileSize(file.size) }}</small>
        <button type="button" class="zh-icon-btn" :aria-label="'移除 '+file.name" :disabled="busy" @click="removeFile(i)"><ZhIcon name="close" :size="16"/></button>
      </div>
      <p v-if="ordinary">新选的文件仅在本次打开时有效，请在退出前存入收集箱。</p>
    </div>
    <p v-if="incoming?.invalid" role="alert">有文件无法读取，未加入本次分享。可回到原应用重新分享。</p>
    <p v-if="ordinary && common.failed.value" role="alert">速记暂存失败，请先复制文字。</p>
    <p v-if="missingFiles.length" role="alert">
      部分附件已移除，请先恢复附件或
      <button type="button" class="zh-btn-soft" @click="selected=selected.filter(id=>!missingFiles.includes(id))">取消缺失的引用</button>
    </p>
    <div v-if="incoming ? link : !compact || expanded || link" class="more-tools">
      <button v-if="!incoming && (!compact || expanded)" type="button" :disabled="busy || !!missingFiles.length" @click="openTool('voice')"><ZhIcon name="mic" :size="17"/>录音</button>
      <button type="button" :disabled="busy || !!missingFiles.length" @click="openTool('clip')"><ZhIcon name="globe" :size="17"/>网页离线收藏</button>
    </div>
    <div v-if="expanded" class="files">
      <button v-if="ordinary" class="zh-btn-soft" type="button" :disabled="busy" @click="picker?.click()"><ZhIcon name="upload" :size="16"/>从设备选择</button>
      <label v-for="file in store.attachments.value" :key="file.id">
        <input type="checkbox" :value="file.id" v-model="selected" :disabled="busy"/>
        <span>{{ file.fileName }}{{ file.syncStatus === 'missing' ? '（原件缺失）' : '' }}</span>
      </label>
      <p v-if="!ordinary && !store.attachments.value.length">暂无已有附件</p>
    </div>
    <input v-if="ordinary" ref="picker" type="file" hidden multiple @change="addFiles"/>
    <div v-if="!compact" class="capture-tools">
      <button v-if="!incoming" type="button" class="zh-btn-soft" :disabled="busy" :aria-expanded="expanded" @click="expanded = !expanded">
        <ZhIcon name="paperclip" :size="15"/>{{ projectId?'已有附件':'附件' }}{{ count ? ' · ' + count : '' }}
      </button>
      <p v-else>{{ store.currentWorkspaceInfo.value.label }}</p>
      <button class="zh-btn-primary" :disabled="!canSave">{{ busy?'保存中…':failed?'重试':projectId?'存入':'存入收集箱' }}</button>
    </div>
    <p v-if="failed && !tool" role="alert">未保存，请检查文件权限和可用空间后重试。</p>
  </form>
  <Teleport to="body">
    <dialog v-if="tool" ref="dialog" class="capture-tool" :aria-label="tool==='voice'?'快速录音':'网页离线收藏'"
      @keydown.esc.stop @cancel.prevent="requestClose">
      <header>
        <h2 tabindex="-1" autofocus>{{ tool==='voice'?'快速录音':'网页离线收藏' }}</h2>
        <button class="zh-icon-btn" aria-label="关闭收集工具" :disabled="busy" @click="requestClose"><ZhIcon name="close"/></button>
      </header>
      <div v-if="summary" class="summary">{{ summary }}</div>
      <VoiceRecorder v-if="tool==='voice'" ref="editor" :destination="projectId?'存入项目':'存入收集箱'" :busy="busy" @close="closeTool" @save="submit"/>
      <WebClip v-else ref="editor" :url="link" :subject="title" :destination="projectId?'存入项目':'存入收集箱'" :busy="busy" @close="closeTool" @save="submit"/>
      <p v-if="failed || missingFiles.length" role="alert">保存失败，内容仍在。请检查附件及可用空间后重试。</p>
    </dialog>
  </Teleport>
</template>

<style scoped>
.capture .subject.zh-input { min-height:46px;height:46px;font-weight:550 }
:global(dialog:has(.capture.tool-open)) { visibility:hidden }
:global(dialog:has(.capture.tool-open)::backdrop) { background:transparent }
.more-tools { grid-column:1/-1;display:flex;align-items:center;gap:12px;flex-wrap:wrap }
.more-tools button { min-height:44px;border:none;background:none;padding:0 5px;color:var(--zh-accent-deep);display:inline-flex;align-items:center;gap:6px;font-size:14px }
.more-tools button:hover { background:var(--zh-accent-soft);border-radius:12px }
.capture-tool { width:min(480px,94vw);max-height:90dvh;overflow:auto;overscroll-behavior:contain;border:0;padding:16px 20px 22px;margin:auto;
  border-radius:24px;color:var(--zh-ink);background:var(--zh-panel);box-shadow:var(--zh-overlay-shadow) }
.capture-tool::backdrop { background:rgba(17,35,26,.32) }
.capture-tool header { display:flex;align-items:center;justify-content:space-between;margin-bottom:12px }
.capture-tool h2 { font-size:18px;font-weight:650;outline:0 }
.capture-tool .summary { margin-bottom:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--zh-muted);font-size:14px }
.capture-tool [role=alert] { margin-top:12px }
@media(max-width:768px) {
  .capture-tool { margin:auto 0 0;width:100%;max-width:none;border-radius:24px 24px 0 0;padding:14px 16px calc(18px + env(safe-area-inset-bottom,0px)) }
}
.staged,.capture>p { grid-column:1/-1;min-width:0 }
.staged { max-height:26dvh;overflow:auto }
.staged>div { display:flex;align-items:center;gap:8px;color:var(--zh-ink-secondary) }
.staged span { min-width:0;flex:1;overflow-wrap:anywhere;font-size:14px }
.staged small { color:var(--zh-muted) }
.staged .zh-icon-btn { width:44px;height:44px;flex:none;background:none;border:0;box-shadow:none;color:var(--zh-muted) }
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
