<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { askConfirm } from '../composables/useConfirmDialog'
import { useZhijiStore } from '../store/useZhijiStore'
import { digestFile, fileKey, fileSize, kindLabels, markLabel, readOriginal, readableText } from '../services/localFiles'
import { readStorageJson, writeStorageJson } from '../services/storageService'
import { exportOriginal } from '../services/native/exportOriginal'
import type { AttachmentFile, KnowledgeNote, MaterialMark } from '../types'

const PdfPage = defineAsyncComponent(()=>import('./PdfPage.vue'))
const props = defineProps<{ file:AttachmentFile; note?:KnowledgeNote }>()
const store = useZhijiStore()
const workspace = store.currentWorkspace.value
const key = 'zhiji-position:' + fileKey(workspace,props.file.id)
const kind = props.file.fileType
const media = kind==='video' || kind==='audio'
const unit = kind==='pdf' ? 'page' : 'seconds'
const saved = readStorageJson<number>(key).data
const position = ref(saved && Number.isFinite(saved) && saved>0 ? saved : unit==='page'?1:0)
const reviewing = ref<number>()
const player = ref<HTMLMediaElement>()
const blob = shallowRef<Blob>()
const url = ref('')
const body = ref('')
const loading = ref(true)
const failed = ref(false)
const ready = ref(false)
const busy = ref(false)
const error = ref('')
const memo = ref('')
const anchor = ref<number>()
const marks = computed(()=>props.note?.marks?.filter(m=>m.fileId===props.file.id && m.checksum===props.file.checksum) ?? [])
let active = true
const maxText = 1024 * 1024
async function load(){
  loading.value=true
  try {
    const original=await readOriginal(workspace,props.file)
    if (!active || !original) return
    blob.value=original
    if (media || kind==='image') url.value=URL.createObjectURL(original)
    else if (readableText(props.file)) body.value=await original.slice(0,maxText).text()
  } catch { error.value='文件读取失败，请检查本机存储。' }
  finally { loading.value=false }
}
onMounted(load)
onBeforeUnmount(()=>{
  active=false
  player.value?.pause()
  if (url.value) URL.revokeObjectURL(url.value)
})

async function replace(e:Event) {
  const input=e.target as HTMLInputElement
  const file=input.files?.[0]
  input.value=''
  if (!file || busy.value) return
  error.value=''
  busy.value=true
  try {
    const checksum=await digestFile(file)
    if (checksum!==props.file.checksum) { error.value='与原件内容不符，请重新选择。'; return }
    if (!active) return
    await store.importMaterial(file,checksum,{},workspace,props.file.id)
    if (active) await load()
  } catch { error.value='补回失败，请检查可用空间。' }
  finally { busy.value=false }
}
async function download(){
  if (!blob.value || busy.value) return
  busy.value=true
  error.value=''
  try { await exportOriginal(props.file.fileName,blob.value) }
  catch { error.value='未能导出完整文件，请检查目标位置后重试。' }
  finally { busy.value=false }
}
function change(value:number) {
  if (!active || !Number.isFinite(value)) return
  const prev=position.value
  position.value=value
  if (reviewing.value===undefined && Math.floor(prev)!==Math.floor(value)) writeStorageJson(key,Math.floor(value))
}
function restore(){
  if (!player.value) return
  player.value.currentTime=Math.min(position.value,player.value.duration || position.value)
  ready.value=true
}
function jump(value?:number) {
  player.value?.pause()
  const previous=reviewing.value ?? position.value
  reviewing.value=value===undefined ? undefined : previous
  position.value=value ?? previous
  restore()
}
function updateMemo() {
  if (!memo.value.trim()) anchor.value=undefined
  else anchor.value ??= Math.floor(position.value)
}
async function removeMark(mark:MaterialMark){
  if (!await askConfirm({title:'删除标记',message:mark.text,confirmText:'删除',tone:'danger'}) || !active) return
  commit((props.note?.marks ?? []).filter(m=>m.id!==mark.id),false)
}
function commit(marks:MaterialMark[],clear=true) {
  if (!props.note || !store.commitNote({...props.note,marks})) {
    error.value='未能保存标记，请检查笔记冲突和可用空间。'
    return
  }
  error.value=''
  if (clear) { memo.value=''; anchor.value=undefined }
}
function addMark(){
  if (!props.note || !memo.value.trim()) return
  const {id,fileName,checksum}=props.file
  commit([{id:crypto.randomUUID(),fileId:id,fileName,checksum,unit,
    position:anchor.value ?? Math.floor(position.value),text:memo.value.trim(),createdAt:Date.now()},...props.note.marks ?? []])
}
</script>

<template>
  <section class="reader">
    <div class="line">
      <span>{{ kindLabels[kind] }} · {{ fileSize(file.sizeBytes) }}</span>
      <button v-if="blob" class="zh-btn-soft" :disabled="busy" @click="download">导出原件</button>
    </div>
    <p v-if="loading" role="status">正在打开…</p>
    <template v-else-if="!blob">
      <img v-if="file.previewDataUrl?.startsWith('data:image/')" :src="file.previewDataUrl" :alt="file.fileName"/>
      <pre v-if="file.previewText">{{ file.previewText }}</pre>
      <p>{{ file.localCopy ? '本机没有这份文件。选择原文件，校验一致后可补回副本。' : '旧版记录未保存完整原件。如需打开，请重新导入原文件。' }}</p>
      <label v-if="file.localCopy" class="zh-btn-soft">选择原件<input type="file" hidden :disabled="busy" @change="replace"/></label>
    </template>
    <p v-else-if="failed">当前设备无法预览此文件，可以导出原件后打开。</p>
    <img v-else-if="kind==='image'" :src="url" :alt="file.fileName" @error="failed=true"/>
    <component :is="kind" v-else-if="media" ref="player" controls playsinline preload="metadata" :src="url"
      @loadedmetadata="restore" @timeupdate="ready && player && change(player.currentTime)" @error="failed=true"/>
    <PdfPage v-else-if="kind==='pdf'" :file="blob" :page="position" @change="change" @ready="ready=true" @error="failed=true"/>
    <template v-else-if="readableText(file)">
      <pre>{{ body }}</pre>
      <p v-if="file.sizeBytes>maxText">只显示前 1 MB，导出可查看全文。</p>
    </template>
    <p v-else>此格式可保存和导出，暂不支持内置预览。</p>
    <template v-if="note && (kind==='pdf'||media)">
      <button v-if="reviewing!==undefined" class="zh-btn-soft resume" @click="jump()">回到上次进度 · {{ markLabel(unit,reviewing) }}</button>
      <form v-if="ready && !failed" @submit.prevent="addMark">
        <input class="zh-input" v-model="memo" maxlength="500" aria-label="标记想法" :placeholder="markLabel(unit,anchor??position)+' · 记下想法'" @input="updateMemo"/>
        <button class="zh-btn-soft" :disabled="!memo.trim()">标记</button>
      </form>
      <div class="line" v-for="m in marks" :key="m.id">
        <button class="mark" :disabled="!ready || failed" @click="jump(m.position)">
          <strong>{{ markLabel(m.unit,m.position) }}</strong>{{ m.text }}
        </button>
        <button class="remove" :aria-label="'删除标记 '+m.text" @click="removeMark(m)">×</button>
      </div>
    </template>
    <p v-if="error" role="alert">{{ error }}</p>
  </section>
</template>

<style scoped>
.reader { display:grid;grid-template-columns:minmax(0,1fr);gap:12px;min-width:0;padding:14px;background:var(--zh-field);border-radius:18px;overflow-wrap:anywhere }
.line,form,.mark { display:flex;align-items:center;gap:8px }
.line { justify-content:space-between }
.line,p { color:var(--zh-muted);font-size:14px }
form input { min-width:0;flex:1 }
img,video,audio { display:block;max-width:100%;max-height:62vh;margin:auto;object-fit:contain }
audio,video { width:100% }
pre { max-height:55vh;overflow:auto;font:inherit;white-space:pre-wrap;line-height:1.7 }
.remove { flex:none;border:0;background:none;color:var(--zh-muted);font-size:18px;width:40px;height:40px }
.mark { min-width:0;overflow-wrap:anywhere;color:var(--zh-ink);text-align:left;background:none;border:none;padding:8px 0;line-height:1.55 }
strong { white-space:nowrap;color:var(--zh-accent-deep) }
[role=alert] { color:var(--zh-danger) }
@media(max-width:768px) { .reader { padding:10px } }
</style>
