<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import ZhIcon from './ZhIcon.vue'

const props = defineProps<{ file:Blob; page:number }>()
const emit = defineEmits<{ change:[page:number]; ready:[]; error:[] }>()
const canvas = ref<HTMLCanvasElement>()
const count = ref(0)
const zoomed = ref(false)
const paper = ref<HTMLElement>()
const loaded = ref(false)
let document:PDFDocumentProxy | undefined
let task:PDFDocumentLoadingTask | undefined
let rendering:RenderTask | undefined
let revision=0
let closed=false

async function paint(){
  if (!document || !canvas.value || closed) return
  const version=++revision
  const current=Math.min(count.value, Math.max(1,Math.floor(props.page)))
  if (current !== props.page) return emit('change',current)
  rendering?.cancel()
  paper.value?.scrollTo(0,0)
  const surface=canvas.value
  loaded.value=false
  try {
    const page=await document.getPage(current)
    if (version!==revision || closed) return
    const {width,height}=page.getViewport({scale:1})
    const scale=Math.min(1600/width,2400/height)
    const viewport=page.getViewport({scale})
    surface.width=Math.ceil(viewport.width)
    surface.height=Math.ceil(viewport.height)
    rendering=page.render({canvas:surface,viewport})
    await rendering.promise
    page.cleanup()
    if (version===revision && !closed) {loaded.value=true;emit('ready')}
  } catch { if (!closed && version===revision) emit('error') }
}
onMounted(async()=>{
  try {
    const pdf=await import('pdfjs-dist')
    pdf.GlobalWorkerOptions.workerSrc=worker
    const root=import.meta.env.DEV?'/node_modules/pdfjs-dist/':'/pdf-resources/'
    const data=new Uint8Array(await props.file.arrayBuffer())
    if (closed) return
    task=pdf.getDocument({data,disableWorkerRendering:true,cMapUrl:root+'cmaps/',cMapPacked:true,
      standardFontDataUrl:root+'standard_fonts/',wasmUrl:root+'wasm/',iccUrl:root+'iccs/'})
    document=await task.promise
    count.value=document.numPages
    await paint()
  } catch(e){ if (!closed) { console.warn('PDF 预览失败', e);emit('error') } }
})
watch(()=>props.page,paint)
onBeforeUnmount(()=>{closed=true;rendering?.cancel();void task?.destroy()})
function jump(e: Event) {
  const input=e.target as HTMLInputElement
  const value=Math.min(count.value,Math.max(1,Math.floor(Number(input.value)||props.page)))
  input.value=String(value)
  emit('change',value)
}
</script>

<template>
  <div class="pdf-view">
    <nav v-if="count" aria-label="PDF 翻页">
      <button class="zh-icon-btn" aria-label="上一页" :disabled="page<=1" @click="emit('change',page-1)"><ZhIcon name="chevron-left"/></button>
      <input type="number" aria-label="页码" :value="page" min="1" :max="count" @change="jump" @keydown.enter="($event.target as HTMLInputElement).blur()"/>
      <span>/ {{ count }}</span>
      <button class="zh-icon-btn" aria-label="下一页" :disabled="page>=count" @click="emit('change',page+1)"><ZhIcon name="chevron-right"/></button>
      <button class="zh-icon-btn" :aria-label="zoomed?'适合宽度':'放大页面'" :title="zoomed?'适合宽度':'放大页面'" :aria-pressed="zoomed" @click="zoomed=!zoomed">
        <ZhIcon :name="zoomed?'minimize':'maximize'" :size="16"/>
      </button>
    </nav>
    <p v-if="!loaded" role="status">正在打开文档…</p>
    <div ref="paper" class="paper" :class="{ zoomed }">
      <canvas ref="canvas" v-show="loaded" :aria-label="'PDF 第 '+page+' 页'"/>
    </div>
  </div>
</template>

<style scoped>
.pdf-view { text-align:center }
nav { display:flex;justify-content:center;align-items:center;gap:clamp(4px,1vw,10px);margin:0 0 10px }
nav span { font-size:14px;white-space:nowrap }
nav button { flex:none }
nav button:last-child { margin-left:6px }
.paper { overflow:auto;max-width:100%;box-shadow:var(--zh-shadow-pill);scrollbar-width:thin }
.zoomed { max-height:65dvh }
.zoomed canvas { width:200%;max-width:none }
@media(max-width:420px) { nav input { width:46px } nav button:last-child { margin-left:0 } }
input { width:64px;border:1px solid var(--zh-border);border-radius:10px;text-align:center;background:var(--zh-panel);color:inherit;font-size:16px;min-height:36px }
canvas { display:block;width:100%;height:auto;box-shadow:var(--zh-shadow-pill) }
</style>
