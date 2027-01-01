<script setup lang="ts">
import { onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { digestFile, fileSize, webLink, readOriginal } from '../services/localFiles'
import ZhIcon from './ZhIcon.vue'
import type { AttachmentFile, ProjectFolderInfo } from '../types'

const props = defineProps<{ noteId?:string; projectId?:string; folder?:ProjectFolderInfo; attachmentOnly?:boolean; links?:boolean }>()
const emit = defineEmits<{ saved:[id:string]; finished:[] }>()
const store = useZhijiStore()
const selector = ref<HTMLInputElement>()
const dialog = ref<HTMLDialogElement>()
const link = ref(false)
const address = ref('')
const name = ref('')
const memo = ref('')
const busy = ref(false)
const error = ref('')
const queue = shallowRef<File[]>([])
const found = shallowRef<AttachmentFile>()
const missingCopy = ref(false)
const saved = ref(0)
let checksum = ''
let session = 0
function reset() {
  session++
  queue.value = []
  saved.value = 0
  error.value = ''
  address.value = name.value = memo.value = ''
  busy.value = false
  found.value = undefined
  dialog.value?.close()
}
watch([store.currentWorkspace,()=>props.noteId,()=>props.projectId],reset)
onBeforeUnmount(reset)
function show(files:File[] = []) {
  if (busy.value || dialog.value?.open) return
  reset()
  queue.value = files
  link.value = !files.length
  dialog.value?.showModal()
}
function selected(e:Event) {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (files.length) show(files)
}
function saveWeb() {
  const url = webLink(address.value)
  if (!url) {error.value = '请输入完整的 http 或 https 网页地址。'; return}
  const note = store.commitNote({title:name.value.trim() || new URL(url).hostname, sourceUrl:url,
    body:memo.value.trim(), category:'收集箱', tags:[], archiveDate:store.todayStr.value},props.projectId,'资料',props.folder?.id)
  if (!note) { error.value='未保存，请检查可用空间后重试。';return }
  reset()
  emit('saved',note.id)
  emit('finished')
  store.showToast('已保存网址和备注，未下载网页','success')
}
async function run(action:'check' | 'copy' | 'reuse' | 'skip' = 'check') {
  if (busy.value) return
  const current = session
  const ws = store.currentWorkspace.value
  const target = {noteId:props.noteId, projectId:props.projectId, folderId:props.folder?.id, attachmentOnly:props.attachmentOnly}
  busy.value = true
  error.value = ''
  try {
    while (queue.value.length && current === session) {
      const file = queue.value[0]
      if (action === 'check') {
        found.value = undefined
        missingCopy.value = false
        checksum = await digestFile(file)
        if (current !== session) return
        let missing:AttachmentFile|undefined
        for (const candidate of store.attachments.value) {
          if (!candidate.localCopy || candidate.checksum !== checksum) continue
          const exists = await readOriginal(ws,candidate)
          if (current !== session) return
          if (exists) { found.value = candidate; return }
          missing ??= candidate
        }
        if (missing) { found.value=missing; missingCopy.value=true; return }
      }
      if (action !== 'skip') {
        if (action === 'reuse' && found.value && missingCopy.value) {
          await store.importMaterial(file,checksum,{},ws,found.value.id)
          if (current !== session) return
          missingCopy.value=false
        }
        const result = action === 'reuse' && found.value
          ? store.reuseMaterial(found.value.id,target)
          : await store.importMaterial(file,checksum,target,ws)
        if (current !== session) return
        if (!result) throw new Error('未能保存，请检查资料空间后重试。')
        saved.value++
        emit('saved',result.noteId)
      }
      found.value = undefined
      queue.value = queue.value.slice(1)
      action = 'check'
    }
    if (saved.value) {
      store.showToast('已保存 ' + saved.value + ' 份资料 · 原件保存在本机','success')
      emit('finished')
    }
    reset()
  } catch (e) {
    if (current === session) error.value = e instanceof DOMException ? '文件读取或写入失败，请检查权限和可用空间。' :
      e instanceof Error ? e.message : '导入失败，请重试。'
  } finally { if (current === session) busy.value = false }
}
defineExpose({ show, choose: () => selector.value?.click() })
</script>

<template>
  <div class="material-import">
    <input ref="selector" type="file" multiple hidden @change="selected"/>
    <button type="button" class="zh-btn-soft import-files" @click="selector?.click()"><ZhIcon name="upload" :size="16"/>{{ noteId ? '添加附件' : '导入文件' }}</button>
    <button type="button" v-if="links" class="zh-btn-soft save-link" @click="show()"><ZhIcon name="link" :size="16"/>存链接</button>
    <Teleport to="body">
      <dialog ref="dialog" class="material-dialog" :aria-label="link ? '保存网页' : '导入文件'" @cancel.prevent="!busy && reset()">
        <div class="line"><h2>{{ link ? '保存网页' : found ? '已有相同文件' : '导入本机副本' }}</h2>
          <button class="zh-icon-btn" type="button" aria-label="关闭导入" :disabled="busy" @click="reset"><ZhIcon name="close"/></button>
        </div>
        <form v-if="link" @submit.prevent="saveWeb">
          <input class="zh-input" v-model="address" inputmode="url" placeholder="https://" aria-label="网页地址" required/>
          <input class="zh-input" v-model="name" placeholder="标题（可选）" aria-label="网页标题" maxlength="160"/>
          <textarea class="zh-input" v-model="memo" rows="3" placeholder="为什么想留下它？" aria-label="网页备注"/>
          <p>仅存网址与备注，不下载网页内容。</p>
          <button class="zh-btn-primary" :disabled="!address.trim()">保存链接</button>
        </form>
        <template v-else-if="queue.length">
          <p v-if="saved">已完成 {{ saved }} 份，剩余 {{ queue.length }} 份。</p>
          <div class="file-list">
            <div v-for="(file,i) in found ? queue.slice(0,1) : queue" :key="i" class="line">
              <strong>{{ file.name }}</strong><small>{{ fileSize(file.size) }}</small>
            </div>
          </div>
          <template v-if="found">
            <p v-if="missingCopy">「{{ found.fileName }}」已在知识库中。补回本机原件可沿用原有笔记和进度。</p>
            <p v-else>与「{{ found.fileName }}」的内容相同。使用已有文件可节省空间。</p>
            <p v-if="folder">使用已有文件会将本项目里的这份资料移到「{{ folder.name }}」。</p>
            <div class="choices">
              <button class="zh-btn-primary reuse" :disabled="busy" @click="run('reuse')">{{ missingCopy ? '补回并使用' : '使用已有文件' }}</button>
              <button class="zh-btn-soft" :disabled="busy" @click="run('copy')">另存一份</button>
              <button class="zh-btn-soft" :disabled="busy" @click="run('skip')">跳过</button>
            </div>
          </template>
          <template v-else>
            <p>保存到{{ projectId ? '项目与收集箱' : noteId ? '当前笔记' : attachmentOnly ? '附件管理' : '知识库收集箱' }}。副本仅在本机，清除应用数据会移除副本。请保留原文件。</p>
            <div class="choices">
              <button class="zh-btn-primary confirm-import" :disabled="busy" @click="run()">{{ busy ? '正在校验并保存…' : error ? '重试' : '导入 ' + queue.length + ' 份' }}</button>
              <button v-if="error" class="zh-btn-soft" :disabled="busy" @click="run('skip')">跳过当前文件</button>
            </div>
          </template>
        </template>
        <p v-if="error" role="alert">{{ error }}</p>
      </dialog>
    </Teleport>
  </div>
</template>

<style scoped>
.material-import,.choices,.line { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
.material-dialog { color:var(--zh-ink); background:var(--zh-panel); width:min(440px,calc(100% - 28px)); padding:20px; border:1px solid var(--zh-border); border-radius:22px; box-shadow:var(--zh-shadow-md); margin:auto; overflow-wrap:anywhere; max-height:84dvh; }
.material-dialog::backdrop { background:rgba(12,30,19,.38); }
.line { justify-content:space-between; }
h2 { font-size:19px; }
form,.file-list { display:grid; grid-template-columns:minmax(0,1fr); gap:12px; margin-top:14px; }
.file-list { overflow:auto; max-height:34dvh; padding:14px; background:var(--zh-field); border-radius:14px; }
strong { flex:1; font-size:14px; min-width:0; }
p,small { font-size:14px; color:var(--zh-muted); line-height:1.65; }
p { margin:12px 0; }
form p { margin:0; }
[role=alert] { color:var(--zh-danger); }
.zh-input { width:100%; min-width:0; }
textarea { padding:12px; resize:vertical; }
@media(max-width:768px) { .material-import button { font-size:14px; padding-inline:12px !important; } }
</style>
