<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { triggerHaptic } from '../services/native/mobileBridge'
import { shareInbox, receivesShares, type SharedItem } from '../services/native/shareInbox'
import { isArchived } from '../utils/project'
import MaterialImport from './MaterialImport.vue'
import QuickCapture from './QuickCapture.vue'
import ZhIcon from './ZhIcon.vue'

const store=useZhijiStore()
const quickSheetOpen=store.quickSheetOpen
const quickTaskText=ref('')
const quick=ref<HTMLDialogElement>()
const share=ref<HTMLDialogElement>()
const incoming=shallowRef<SharedItem>()
const saving=ref(false)
const locked=()=>!!document.querySelector('.lock-overlay')
watch(quickSheetOpen,open=>{
  if (!open) return quick.value?.close()
  if (locked() || incoming.value) { quickSheetOpen.value=false;return }
  quick.value?.showModal()
  quick.value?.querySelector('textarea')?.focus()
})
watch(store.currentWorkspace,()=>{
  quickSheetOpen.value=false
  quickTaskText.value=''
})
function submitQuickTask() {
  const text = quickTaskText.value.trim()
  if (!text) return
  store.addTodoHabit({
    title: text,
    kind: 'todo',
    icon: '✅',
    color: '#52a366',
    repeatMode: 'once',
    startDate: store.todayStr.value,
    endDate: store.todayStr.value,
    isLongTerm: false
  })
  quickTaskText.value = ''
  quickSheetOpen.value = false
  void triggerHaptic('success')
}

function openNewReview() {
  quickSheetOpen.value = false
  store.openNewReviewModal()
}


// 新分享与正在编辑的草稿隔离。锁屏时等解锁，连续分享按收到的顺序确认。
let listener:Promise<{remove:()=>Promise<void>}>|undefined
let unlock:MutationObserver|undefined
let reading=false
let again=false
let disposed=false
const deferShare=()=>locked() || !!document.querySelector('.capture-tool[open]')
async function receive() {
  if (disposed || incoming.value) return
  if (reading) { again=true;return }
  if (deferShare()) {
    unlock ??= new MutationObserver(()=>{
      if (!deferShare()) { unlock?.disconnect();void receive() }
    })
    unlock.observe(document.body,{subtree:true,childList:true})
    return
  }
  reading=true
  try {
    const item=await shareInbox.peek()
    if (disposed || !item.id) return
    if (deferShare()) { again=true;return }
    // 分享结束后不要让底层的输入框自动唤回键盘、遮住底栏。
    if (document.activeElement instanceof HTMLElement &&
        document.activeElement.matches('textarea,input,[contenteditable=true]')) document.activeElement.blur()
    incoming.value=item
    await nextTick()
    share.value?.showModal()
  } catch { store.showToast('暂时无法读取分享，请从原应用重试','warning') }
  finally {
    reading=false
    if (again) { again=false;void receive() }
  }
}
let finishing=false
async function finishShare() {
  const item=incoming.value
  if (!item || finishing) return
  finishing=true
  share.value?.close()
  try {
    await shareInbox.finish({id:item.id})
    incoming.value=undefined
    await receive()
  } catch { store.showToast('未能关闭分享，请重新打开应用','warning') }
  finally { finishing=false }
}

const importer=ref<InstanceType<typeof MaterialImport>>()
const destination=ref<{projectId?:string;noteId?:string}>({})
const dragging=ref('')
let clearTimer=0
function clearDrag() {
  window.clearTimeout(clearTimer)
  dragging.value=''
}
function dropTarget(event:DragEvent) {
  if (locked() || incoming.value || store.captureDraft.busy.value) return
  if (quick.value?.open) return {label:'附到这条速记',quick:true}
  if (document.querySelector('dialog[open],.sc-overlay') || store.editorModalOpen.value) return
  if (event.target instanceof Element && event.target.closest('.today-page .capture')) {
    return {label:'附到这条速记',quick:true}
  }
  if (store.activePage.value==='knowledge' && store.currentProject.value) {
    const project=store.currentProject.value
    if (isArchived(project)) return
    return {label:'关联到「'+project.title+'」',projectId:project.id}
  }
  if (store.activePage.value==='note-detail') {
    if (!document.querySelector('.page-note-detail.is-reading') || !store.selectedNoteId.value) return
    return {label:'添加到当前笔记',noteId:store.selectedNoteId.value}
  }
  return {label:'导入知识库收集箱'}
}
function dragOver(event:DragEvent) {
  if (!event.dataTransfer?.types.includes('Files')) return
  event.preventDefault()
  const target=dropTarget(event)
  event.dataTransfer.dropEffect=target?'copy':'none'
  dragging.value=target?.label ?? ''
  window.clearTimeout(clearTimer)
  clearTimer=window.setTimeout(clearDrag,700)
}
function dragLeave(e:DragEvent) {
  if (!e.relatedTarget) clearDrag()
}
async function drop(event:DragEvent) {
  const transfer=event.dataTransfer
  if (!transfer?.types.includes('Files')) return
  event.preventDefault()
  clearDrag()
  const target=dropTarget(event)
  if (!target) {
    if (!locked()) store.showToast('请先结束当前操作，或切换到知识库后导入','info')
    return
  }
  if (Array.from(transfer.items).some(i=>i.webkitGetAsEntry?.()?.isDirectory)) {
    store.showToast('请拖入文件，暂不支持整个文件夹','info')
    return
  }
  const files=Array.from(transfer.files)
  if (!files.length) return
  if (target.quick) {
    store.captureDraft.files.value=[...store.captureDraft.files.value,...files]
    return
  }
  destination.value={noteId:target.noteId,projectId:target.projectId}
  await nextTick()
  importer.value?.show(files)
}
onMounted(()=>{
  window.addEventListener('dragover',dragOver)
  window.addEventListener('dragleave',dragLeave)
  window.addEventListener('drop',drop)
  window.addEventListener('blur',clearDrag)
  if (receivesShares) {
    listener=shareInbox.addListener('available',receive)
    void receive()
  }
})
onBeforeUnmount(()=>{
  disposed=true
  unlock?.disconnect()
  void listener?.then(handle=>handle.remove())
  clearDrag()
  window.removeEventListener('dragover',dragOver)
  window.removeEventListener('dragleave',dragLeave)
  window.removeEventListener('drop',drop)
  window.removeEventListener('blur',clearDrag)
})
</script>

<template>
  <MaterialImport ref="importer" v-bind="destination" style="display:none"/>
  <div v-if="dragging && !quickSheetOpen" class="drop-hint" role="status">
    <div><ZhIcon name="upload" :size="30"/><strong>{{ dragging }}</strong><span>松开后确认文件</span></div>
  </div>
  <dialog ref="quick" class="capture-dialog" aria-label="随时速记" @close="quickSheetOpen=false" @keydown.esc.stop
    @click.self="quickSheetOpen=false" @cancel.prevent="quickSheetOpen=false">
    <div class="inside">
      <header><h2>随时速记</h2><button class="zh-icon-btn" aria-label="收起速记" @click="quickSheetOpen=false"><ZhIcon name="close"/></button></header>
      <p v-if="dragging" class="hint">{{ dragging }}</p>
      <QuickCapture @saved="quickSheetOpen=false"/>
      <div class="quick-row">
        <input class="zh-input" v-model="quickTaskText" placeholder="加一条今日待办…" @keydown.enter="!$event.isComposing && submitQuickTask()"/>
        <button class="zh-btn-soft" :disabled="!quickTaskText.trim()" @click="submitQuickTask">添加</button>
        <button class="zh-btn-soft" @click="openNewReview">写复盘</button>
      </div>
    </div>
  </dialog>
  <dialog ref="share" class="share-dialog" aria-label="收集分享" @cancel.prevent="!saving && finishShare()" @keydown.esc.stop>
    <div v-if="incoming" class="inside">
      <header><h2 tabindex="-1" autofocus>收集分享</h2><button class="zh-icon-btn" aria-label="取消分享" :disabled="saving" @click="finishShare"><ZhIcon name="close"/></button></header>
      <QuickCapture :key="incoming.id" :incoming="incoming" @working="saving=$event" @saved="finishShare"/>
    </div>
  </dialog>
</template>

<style scoped>
dialog { width:min(480px,94vw);max-height:86dvh;overflow:auto;border:0;box-shadow:var(--zh-overlay-shadow);padding:0;margin:auto;border-radius:24px;color:var(--zh-ink);background:var(--zh-panel) }
dialog::backdrop { background:rgba(17,35,26,.32) }
.inside { padding:16px 20px 20px }
header,.quick-row { display:flex;align-items:center;gap:8px;justify-content:space-between }
header { margin-bottom:12px }
h2 { font-size:18px;font-weight:650 }
h2:focus { outline:0 }
.quick-row { display:none }
.drop-hint { pointer-events:none;position:fixed;inset:0;display:grid;place-items:center;background:rgba(23,52,37,.23);z-index:1600 }
.drop-hint>div { display:grid;justify-items:center;gap:10px;padding:34px 54px;background:var(--zh-panel);color:var(--zh-accent-deep);border-radius:26px;box-shadow:var(--zh-shadow-md);overflow-wrap:anywhere;max-width:min(90vw,530px) }
.drop-hint span,.hint { color:var(--zh-muted);font-size:14px }
@media(max-width:768px) {
  dialog { margin:auto 0 0;width:100%;max-width:none;border-radius:24px 24px 0 0 }
  .inside { padding:14px 16px calc(18px + env(safe-area-inset-bottom,0px)) }
  .quick-row { display:flex;margin-top:16px;border-top:1px solid var(--zh-border);padding-top:16px }
  .quick-row input { flex:1;min-width:0;font-size:16px }
  .quick-row button { flex:none;padding:0 12px;min-height:44px }
}
</style>
