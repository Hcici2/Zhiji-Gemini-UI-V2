<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import type { AttachmentFile, KnowledgeNote, MaterialMark } from '../types'
import { useZhijiStore } from '../store/useZhijiStore'
import { markLabel } from '../services/localFiles'
import ZhIcon from './ZhIcon.vue'

const props=defineProps<{
  note:KnowledgeNote
  file?:AttachmentFile
  position:number
  canJump:boolean
}>()
const emit=defineEmits<{ jump:[value:number] }>()
const store=useZhijiStore()
const media=window.matchMedia('(max-width:768px)')
const mobile=ref(media.matches)
const sheet=ref<HTMLDialogElement>()
const field=ref<HTMLTextAreaElement>()
const memo=ref('')
const pending=ref('')
const problem=ref('')
const anchor=ref<Pick<MaterialMark,'unit'|'position'>>()
const current=computed<Pick<MaterialMark,'unit'|'position'>>(()=>props.canJump
  ? {unit:props.file?.fileType==='pdf'?'page':'seconds',position:Math.floor(props.position)}
  : {unit:'note',position:0})
const point=computed(()=>anchor.value ?? current.value)
const marks=computed(()=>(props.note.marks ?? []).filter(m=>
  !m.fileId || (m.fileId===props.file?.id && m.checksum===props.file.checksum)))
function resize() {
  sheet.value?.close()
  mobile.value=media.matches
}
media.addEventListener('change',resize)
onBeforeUnmount(()=>media.removeEventListener('change',resize))
function open() {
  if (mobile.value) sheet.value?.showModal()
  pending.value=''
  if (!marks.value.length || memo.value) field.value?.focus()
}
defineExpose({open})
function update(e:Event) {
  const text=(e.target as HTMLTextAreaElement).value
  if (!text.trim()) anchor.value=undefined
  else anchor.value ??= current.value
  problem.value=''
}
function commit(records:MaterialMark[]) {
  const saved=store.commitNote({...props.note,marks:records})
  problem.value=saved ? '' : '未保存，请检查可用空间或资料冲突。输入已保留。'
  return !!saved
}
function save() {
  const text=memo.value.trim()
  if (!text) return
  const mark:MaterialMark={
    id:crypto.randomUUID(),fileId:props.file?.id ?? '',fileName:props.file?.fileName ?? '',
    checksum:props.file?.checksum ?? '',...point.value,text,createdAt:Date.now()
  }
  if (!commit([mark,...props.note.marks ?? []])) return
  memo.value=''
  anchor.value=undefined
  pending.value=''
  if (mobile.value) field.value?.blur()
  nextTick(()=>field.value?.closest('.notebook')?.querySelector('.marks')?.scrollTo(0,0))
}
function remove(id:string) {
  if (commit((props.note.marks ?? []).filter(m=>m.id!==id))) pending.value=''
}
function locate(value:number) {
  sheet.value?.close()
  emit('jump',value)
}
function date(value:number) {
  return new Date(value).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})
}
</script>

<template>
  <dialog ref="sheet" class="notebook-sheet" aria-label="阅读笔记" @click.self="sheet?.close()"/>
  <Teleport defer :to="sheet ?? 'body'" :disabled="!mobile || !sheet">
    <section class="notebook zh-card" aria-label="阅读笔记">
      <header>
        <h2>阅读笔记<span v-if="marks.length">{{ marks.length }}</span></h2>
        <button v-if="mobile" class="zh-icon-btn" aria-label="收起笔记" @click="sheet?.close()" autofocus><ZhIcon name="close"/></button>
      </header>
      <form @submit.prevent="save">
        <textarea ref="field" v-model="memo" maxlength="2000" :rows="mobile?3:4" @input="update"
          aria-label="笔记内容" placeholder="记下想法或摘录…" @keydown.ctrl.enter.prevent="!$event.isComposing && save()"
          @keydown.meta.enter.prevent="!$event.isComposing && save()"/>
        <footer>
          <span v-if="point.unit!=='note'" class="stamp">
            <ZhIcon :name="point.unit==='seconds'?'clock':'book'" :size="15"/>{{ markLabel(point.unit,point.position) }}
          </span>
          <button class="zh-btn-primary" :disabled="!memo.trim()">记下</button>
        </footer>
      </form>
      <p v-if="problem" role="alert">{{ problem }}</p>
      <div v-if="marks.length" class="marks">
        <article v-for="m in marks" :key="m.id">
          <div class="actions">
            <button v-if="m.unit!=='note'" class="stamp" :disabled="!canJump" :aria-label="'回看 '+markLabel(m.unit,m.position)" @click="locate(m.position)">
              <ZhIcon :name="m.unit==='seconds'?'play':'book'" :size="14"/>{{ markLabel(m.unit,m.position) }}
            </button>
            <time>{{ date(m.createdAt) }}</time>
            <button v-if="pending!==m.id" class="remove" aria-label="删除这条笔记" @click="pending=m.id"><ZhIcon name="trash" :size="15"/></button>
          </div>
          <p>{{ m.text }}</p>
          <div v-if="pending===m.id" class="decide">
            <button class="zh-btn-soft" @click="pending=''">取消</button>
            <button class="zh-btn-danger" @click="remove(m.id)">确认删除</button>
          </div>
        </article>
      </div>
    </section>
  </Teleport>
</template>

<style scoped>
.notebook { display:flex;flex-direction:column;gap:14px;min-width:0;padding:20px;max-height:calc(100dvh - 120px) }
header,footer,.actions,.stamp,.decide { display:flex;gap:8px;align-items:center }
header { justify-content:space-between }
h2 { font-size:17px;font-weight:650 }
h2 span,time { color:var(--zh-muted);font-size:12px;font-weight:400 }
h2 span { margin-left:8px }
form { border-radius:16px;background:var(--zh-field);padding:12px;min-width:0;border:1px solid transparent }
form:focus-within { border-color:var(--zh-accent-ring) }
textarea { display:block;width:100%;resize:vertical;max-height:23vh;background:transparent;border:none;outline:none;color:var(--zh-ink);font:inherit;line-height:1.65;font-size:15px }
textarea::placeholder { color:var(--zh-muted) }
footer { margin-top:8px }
footer button,.remove { margin-left:auto }
footer button { padding-inline:18px }
.stamp,.remove { background:none;border:0;color:var(--zh-accent-deep);font-size:13px;padding:0;gap:5px;font-variant-numeric:tabular-nums }
button.stamp { min-height:36px;font-weight:600 }
.marks { overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;min-height:0 }
article { padding:4px 0 12px }
article+article { border-top:1px solid var(--zh-divider) }
.remove { width:32px;height:36px;color:var(--zh-muted) }
.remove:hover,[role=alert] { color:var(--zh-danger) }
p { font-size:15px;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.7 }
.decide { justify-content:flex-end;margin-top:8px }
.notebook-sheet { border:0;max-width:none;margin:auto 0 0;padding:0;border-radius:24px 24px 0 0;width:100%;background:var(--zh-panel);color:var(--zh-ink);max-height:88dvh }
.notebook-sheet::backdrop { background:rgb(17 35 26 / 26%) }
@media(max-width:768px){
 .notebook { padding:12px 18px calc(22px + env(safe-area-inset-bottom,0px));gap:10px;max-height:85dvh;border:0;box-shadow:none }
 .notebook form { flex:none }
 .notebook textarea { resize:none;font-size:16px }
 .remove,button.stamp { min-height:44px }
 .remove { width:44px }
}
</style>
