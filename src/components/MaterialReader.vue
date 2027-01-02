<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import ZhIcon from './ZhIcon.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { digestFile, positionKey, savedPosition, lastPosition, fileSize, kindLabels, markLabel, readOriginal, readableText } from '../services/localFiles'
import { getOrCreateDeviceId, writeStorageJson } from '../services/storageService'
import { fingerprint } from '../services/sync/records'
import { originalLimit, originalTransfer } from '../services/sync/originals'
import { supportsContinuity, syncState } from '../services/sync/autoSyncEngine'
import { askConfirm } from '../composables/useConfirmDialog'
import { exportOriginal } from '../services/native/exportOriginal'
import type { AttachmentFile } from '../types'

const PdfPage = defineAsyncComponent(()=>import('./PdfPage.vue'))
const props = defineProps<{ file:AttachmentFile; date?:string }>()
const store = useZhijiStore()
const workspace = store.currentWorkspace.value
const key = positionKey(workspace,props.file.id)
const kind = props.file.fileType
const media = kind==='video' || kind==='audio'
const unit = kind==='pdf' ? 'page' : 'seconds'
const latest = computed(()=>lastPosition(store.positions.value,props.file))
const position = ref(latest.value?.value ?? (savedPosition(workspace,props.file.id) || (unit==='page' ? 1 : 0)))
const seen = ref(latest.value?.updatedAt ?? 0)
const newer = computed(()=>latest.value && latest.value.updatedAt>seen.value && latest.value.value!==Math.floor(position.value) ? latest.value : null)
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
const cloudReady = ref(false)
const percent = ref(0)
const canTransfer = computed(()=>syncState.active.value && supportsContinuity.value && workspace==='local' && props.file.localCopy &&
  props.file.checksum.startsWith('sha256:') && props.file.sizeBytes>0 && props.file.sizeBytes<=originalLimit)
const canJump = computed(()=>ready.value && !failed.value && (media || kind==='pdf'))
defineExpose({ position, canJump, jump })
let active = true
const maxText = 1024 * 1024
function transfer() {
  const file=props.file
  return originalTransfer(file,()=>active && workspace===store.currentWorkspace.value &&
    store.attachments.value.some(row=>row.id===file.id && row.checksum===file.checksum),v=>percent.value=v)
}
const resumeBytes = ref(0)
const resumePercent = computed(()=>Math.floor(100*resumeBytes.value/props.file.sizeBytes))
watch([canTransfer,loading,busy,blob,()=>syncState.cloud.value?.user.id,()=>syncState.cloud.value?.serverUrl],async ([ok,opening,running],_,onCleanup)=>{
  if (running) return
  resumeBytes.value=0
  if (!ok || opening) { cloudReady.value=false; return }
  let cancelled=false
  onCleanup(()=>{ cancelled=true })
  try {
    const job=transfer()
    if (blob.value) {
      const info=await job.status()
      if (cancelled) return
      cloudReady.value=info.ready
      if (!info.ready) resumeBytes.value=info.size
    } else {
      const bytes=await job.cachedBytes()
      if (!cancelled) resumeBytes.value=bytes
    }
  } catch { /* 本地阅读无需联网 */ }
},{immediate:true})
async function exchange() {
  if (busy.value || !canTransfer.value) return
  const job=transfer()
  if (blob.value && !await askConfirm({title:'上传原件',message:'将「'+props.file.fileName+'」上传至 '+syncState.cloud.value?.user.email+'，同账号的设备可按需下载。',confirmText:'上传'})) return
  busy.value=true
  percent.value=resumePercent.value
  error.value=''
  try {
    job.check()
    if (blob.value) {
      await job.upload(blob.value)
      job.check()
      cloudReady.value=true
      store.showToast('原件已上传，可在其他设备下载','success')
    } else {
      const received=await job.download()
      job.check()
      await store.importMaterial(received.file,props.file.checksum,{},workspace,props.file.id)
      await received.clean()
      if (!active) return
      cloudReady.value=true
      if (latest.value) { position.value=latest.value.value; seen.value=latest.value.updatedAt }
      await load()
      store.showToast('已校验并保存到本机','success')
    }
  } catch (err) {
    error.value=err instanceof Error && !(err instanceof TypeError) ? err.message : '传输中断，请检查连接后重试'
  } finally { busy.value=false }
}
async function load(){
  loading.value=true
  try {
    const original=await readOriginal(workspace,props.file)
    if (!active) return
    if (props.file.localCopy) props.file.syncStatus = original ? 'ready' : 'missing'
    if (!original) return
    blob.value=original
    if (media || kind==='image') url.value=URL.createObjectURL(original)
    else if (readableText(props.file)) body.value=await original.slice(0,maxText).text()
  } catch { error.value='文件读取失败，请检查本机存储。' }
  finally { loading.value=false }
}
onMounted(()=>{
  void load()
  document.addEventListener('visibilitychange',flush)
})
onBeforeUnmount(()=>{
  document.removeEventListener('visibilitychange',flush)
  flush()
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
let pending: {value:number; at:number}|undefined
let lastFlush=0
function flush(){
  if (!pending || !active || workspace!==store.currentWorkspace.value) return
  const row={id:getOrCreateDeviceId()+':'+fingerprint({id:props.file.id,checksum:props.file.checksum}),fileId:props.file.id,
    checksum:props.file.checksum,value:pending.value,updatedAt:pending.at}
  const rows=store.positions.value
  const i=rows.findIndex(r=>r.id===row.id)
  if (i<0) rows.push(row)
  else rows[i]=row
  lastFlush=Date.now()
  pending=undefined
}
function change(value:number) {
  if (!active || !Number.isFinite(value)) return
  const prev=position.value
  position.value=value
  if (reviewing.value===undefined && Math.floor(prev)!==Math.floor(value)) {
    writeStorageJson(key,Math.floor(value))
    seen.value=Date.now()
    pending={value:Math.floor(value),at:seen.value}
    if (!media || player.value?.paused || Date.now()-lastFlush>=12000) flush()
  }
}
function resumeElsewhere() {
  const next=newer.value
  if (!next) return
  player.value?.pause()
  pending=undefined
  seen.value=next.updatedAt
  position.value=next.value
  writeStorageJson(key,position.value)
  restore()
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
</script>

<template>
  <section class="reader">
    <div class="line">
      <span><time v-if="date">{{ date }} · </time>{{ kindLabels[kind] }} · {{ fileSize(file.sizeBytes) }}</span>
      <button v-if="blob && canTransfer && !cloudReady" class="original cloud-file" :disabled="busy" @click="exchange">{{ busy ? '上传中 '+percent+'%' : resumeBytes ? '继续上传 · '+resumePercent+'%' : '上传原件' }}</button>
      <small v-else-if="blob && canTransfer && cloudReady">已上传</small>
      <button v-if="blob" class="original" :disabled="busy" @click="download"><ZhIcon name="download" :size="15"/>导出原件</button>
    </div>
    <p v-if="loading" role="status">正在打开…</p>
    <template v-else-if="!blob">
      <img v-if="file.previewDataUrl?.startsWith('data:image/')" :src="file.previewDataUrl" :alt="file.fileName"/>
      <pre v-if="file.previewText">{{ file.previewText }}</pre>
      <p v-if="resumeBytes && !busy">{{ resumeBytes===file.sizeBytes ? '已收齐分片，校验后即可打开。' : '已下载 '+fileSize(resumeBytes)+'，可以从这里继续。' }}</p>
      <p v-else-if="!busy">{{ file.localCopy ? '本机还没有这份原件。' : '旧版记录未保存完整原件。如需打开，请重新导入原文件。' }}</p>
      <button v-if="canTransfer" class="zh-btn-primary cloud-file" :disabled="busy" @click="exchange">{{ busy ? '正在下载 '+percent+'%' : resumeBytes===file.sizeBytes ? '校验并保存到本机' : resumeBytes ? '继续下载 · '+resumePercent+'%' : '下载原件到本机' }}</button>
      <p v-else-if="syncState.active.value && file.sizeBytes>originalLimit">超过 256 MB，请手动传输后选择原件。</p>
      <label v-if="file.localCopy" class="zh-btn-soft">选择原件<input type="file" hidden :disabled="busy" @change="replace"/></label>
    </template>
    <p v-else-if="failed">当前设备无法预览此文件，可以导出原件后打开。</p>
    <img v-else-if="kind==='image'" :src="url" :alt="file.fileName" @error="failed=true"/>
    <component :is="kind" v-else-if="media" ref="player" controls playsinline preload="metadata" :src="url"
      @loadedmetadata="restore" @timeupdate="ready && player && change(player.currentTime)" @pause="flush" @error="failed=true"/>
    <PdfPage v-else-if="kind==='pdf'" :file="blob" :page="position" @change="change" @ready="ready=true" @error="failed=true"/>
    <template v-else-if="readableText(file)">
      <pre>{{ body }}</pre>
      <p v-if="file.sizeBytes>maxText">只显示前 1 MB，导出可查看全文。</p>
    </template>
    <p v-else>此格式可保存和导出，暂不支持内置预览。</p>
    <button v-if="reviewing!==undefined" class="zh-btn-soft resume" @click="jump()">回到上次进度 · {{ markLabel(unit,reviewing) }}</button>
    <button v-else-if="newer && canJump" class="zh-btn-soft resume" @click="resumeElsewhere">接着另一端 · {{ markLabel(unit,newer.value) }}</button>
    <p v-if="error" role="alert">{{ error }}</p>
  </section>
</template>

<style scoped>
.reader { display:grid;grid-template-columns:minmax(0,1fr);gap:10px;min-width:0;overflow-wrap:anywhere }
.line,.original { display:flex;align-items:center;gap:6px }
.line { justify-content:space-between;flex-wrap:wrap }
.line span { margin-right:auto }
.line small { color:var(--zh-accent-deep) }
.line,p { color:var(--zh-muted);font-size:14px }
.original { color:var(--zh-accent-deep);background:transparent;border:0;padding:8px 0;font-size:14px;white-space:nowrap }
img,video,audio { display:block;max-width:100%;max-height:66vh;margin:auto;object-fit:contain;border-radius:14px }
video { background:#101712 }
audio,video { width:100% }
pre { max-height:60vh;overflow:auto;font:inherit;white-space:pre-wrap;line-height:1.8 }
[role=alert] { color:var(--zh-danger) }
@media(max-width:768px) {
 .original { min-height:42px;font-size:13px }
 .line { font-size:13px }
 .reader { gap:4px }
}
@media(max-width:365px) { time { display:none } }
</style>
