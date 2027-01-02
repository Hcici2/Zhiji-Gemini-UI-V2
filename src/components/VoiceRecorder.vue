<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import ZhIcon from './ZhIcon.vue'
import { fileSize } from '../services/localFiles'

defineProps<{ busy:boolean; destination:string }>()
const emit=defineEmits<{save:[value:{files:File[];title:string}]; close:[]}>()
const state=ref<'idle'|'request'|'recording'|'paused'|'stopping'|'ready'>('idle')
const warning=ref('')
const discard=ref<'close'|'restart'>()
const title=ref('')
const recorded=shallowRef<Blob>()
const preview=ref('')
const elapsed=ref(0)
const live=computed(()=>state.value==='recording'||state.value==='paused')
const label=computed(()=>({idle:'准备录音',request:'等待麦克风权限',recording:'录音中',paused:'已暂停',stopping:'正在生成录音',ready:'试听录音'})[state.value])
const two=(n:number)=>String(n).padStart(2,'0')
const clock=computed(()=>two(Math.floor(elapsed.value/60000))+':'+two(Math.floor(elapsed.value/1000)%60))
let stream:MediaStream|undefined
let recorder:MediaRecorder|undefined
let timer=0
let previous=0
let started=0
let active=true
const limit=30*60000
function release() {
  window.clearInterval(timer)
  stream?.getTracks().forEach(t=>t.stop())
  stream=undefined
}
function reset() {
  const old=recorder
  recorder=undefined
  if (old && old.state!=='inactive') old.stop()
  release()
  if (preview.value) URL.revokeObjectURL(preview.value)
  preview.value=''
  recorded.value=undefined
  elapsed.value=previous=0
  state.value='idle'
}
function update() {
  if (state.value==='recording') elapsed.value=previous+performance.now()-started
}
function stop(message='') {
  if (!live.value || !recorder) return
  update()
  state.value='stopping'
  if (message) warning.value=message
  if (recorder.state!=='inactive') recorder.stop()
  release()
}
function toggle() {
  if (!recorder || recorder.state==='inactive') return
  if (state.value==='recording') {
    update()
    previous=elapsed.value
    recorder.pause()
    stream?.getAudioTracks().forEach(t=>t.enabled=false)
    state.value='paused'
  } else {
    stream?.getAudioTracks().forEach(t=>t.enabled=true)
    recorder.resume()
    started=performance.now()
    state.value='recording'
  }
}
async function start() {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder==='undefined') {
    warning.value='当前环境无法录音，请用支持录音的浏览器打开安全页面，或从附件导入音频。'
    return
  }
  state.value='request'
  warning.value=''
  try {
    const input=await navigator.mediaDevices.getUserMedia({audio:true})
    if (!active || document.hidden) {
      input.getTracks().forEach(t=>t.stop())
      state.value='idle'
      return
    }
    stream=input
    const mimeType=['audio/mp4;codecs=mp4a.40.2','audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/mp4']
      .find(type=>MediaRecorder.isTypeSupported(type))
    const current=new MediaRecorder(input,mimeType ? {mimeType} : {})
    recorder=current
    const chunks:Blob[]=[]
    current.ondataavailable=e=>{if (e.data.size) chunks.push(e.data)}
    current.onerror=()=>{if (recorder===current) stop('录音中断，请试听后确认是否保留。')}
    current.onstop=()=>{
      if (recorder!==current) return
      update()
      release()
      recorder=undefined
      if (!chunks.length) {
        state.value='idle'
        warning.value='没有收到音频，请检查麦克风后重试。'
        return
      }
      recorded.value=new Blob(chunks,{type:chunks[0]!.type || current.mimeType})
      preview.value=URL.createObjectURL(recorded.value)
      state.value='ready'
    }
    input.getAudioTracks()[0]?.addEventListener('ended',()=>stop('麦克风已断开，请试听后保存。'))
    current.start(1000)
    const now=new Date()
    title.value='录音 · '+(now.getMonth()+1)+'月'+now.getDate()+'日 '+two(now.getHours())+':'+two(now.getMinutes())
    started=performance.now()
    state.value='recording'
    timer=window.setInterval(()=>{
      update()
      if (elapsed.value>=limit) stop('已录满 30 分钟，请先保存这段录音。')
    },200)
  } catch(e) {
    reset()
    warning.value=e instanceof DOMException && e.name==='NotAllowedError'
      ? '没有麦克风权限。请在设备或浏览器设置中允许使用麦克风后重试。'
      : '无法使用麦克风，请检查设备或关闭其他录音应用后重试。'
  }
}
function save() {
  if (!recorded.value) return
  const blob=recorded.value
  const ext=blob.type.includes('mp4')?'m4a':blob.type.includes('ogg')?'ogg':'webm'
  const name=title.value.trim() || '录音'
  const safe=name.replace(/[\\/:*?"<>|\p{Cc}]/gu,'-').slice(0,80)
  emit('save',{title:name,files:[new File([blob],safe+'.'+ext,{type:blob.type})]})
}
function close() {
  if (discard.value) {discard.value=undefined;return}
  if (state.value==='idle'||state.value==='request') return emit('close')
  if (state.value==='recording') toggle()
  discard.value='close'
}
function confirm() {
  if (discard.value==='close') return emit('close')
  discard.value=undefined
  reset()
  void start()
}
function hide() {
  if (document.hidden) stop('离开页面时录音已结束，请试听后保存。')
}
defineExpose({close})
onMounted(()=>document.addEventListener('visibilitychange',hide))
onBeforeUnmount(()=>{
  active=false
  document.removeEventListener('visibilitychange',hide)
  reset()
})
</script>

<template>
  <section class="voice">
    <div class="status" role="status"><i :class="state"/>{{ label }}</div>
    <strong class="clock">{{ clock }}</strong>
    <p v-if="state==='idle'">开始后使用麦克风，最长 30 分钟。切到后台会结束录音。</p>
    <template v-if="recorded">
      <audio :src="preview" controls preload="metadata" aria-label="试听录音"/>
      <input class="zh-input" aria-label="录音标题" placeholder="录音标题" v-model="title" maxlength="80" :disabled="busy"/>
      <p>{{ fileSize(recorded.size) }} · 与速记内容一起保存</p>
    </template>
    <p v-if="warning" role="alert">{{ warning }}</p>
    <template v-if="discard">
      <p>这段录音还没有保存，确定丢弃吗？</p>
      <div class="actions">
        <button class="zh-btn-soft" @click="discard=undefined">保留录音</button>
        <button class="zh-btn-danger" @click="confirm">{{ discard==='restart'?'丢弃并重录':'丢弃录音' }}</button>
      </div>
    </template>
    <div v-else class="actions">
      <button v-if="state==='idle'" class="zh-btn-primary" @click="start"><ZhIcon name="mic" :size="18"/>开始录音</button>
      <template v-if="live">
        <button class="zh-btn-soft" @click="toggle"><ZhIcon :name="state==='paused'?'play':'pause'" :size="17"/>{{ state==='paused'?'继续':'暂停' }}</button>
        <button class="zh-btn-primary" @click="stop()"><ZhIcon name="stop" :size="17"/>结束录音</button>
      </template>
      <template v-if="recorded">
        <button class="zh-btn-soft" :disabled="busy" @click="discard='restart'">重录</button>
        <button class="zh-btn-primary" :disabled="busy" @click="save">{{ busy?'保存中…':destination }}</button>
      </template>
    </div>
  </section>
</template>

<style scoped>
.voice { display:grid;justify-items:center;text-align:center;gap:14px;min-width:0 }
.status,.actions { display:flex;align-items:center;gap:10px }
.status { font-size:14px;color:var(--zh-ink-secondary) }
.status i { width:9px;height:9px;border-radius:50%;background:var(--zh-muted) }
.status .recording { background:var(--zh-danger) }
.status .ready { background:var(--zh-accent) }
.clock { font-size:clamp(40px,11vw,56px);font-weight:550;font-variant-numeric:tabular-nums;line-height:1.15;letter-spacing:.02em }
audio,input.zh-input { width:100%;min-width:0 }
input.zh-input { font-size:16px;min-height:44px }
p { font-size:14px;color:var(--zh-muted);line-height:1.6 }
[role=alert] { color:var(--zh-danger) }
.actions button { min-height:44px;display:flex;align-items:center;gap:6px }
</style>
