<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'
import { webLink } from '../services/localFiles'
import { extractArticle, fetchImage, fetchPage, readPage, type Article, type CaptureAddition } from '../services/webClip'
import ZhIcon from './ZhIcon.vue'

const props=defineProps<{busy:boolean;destination:string;url:string;subject:string}>()
const emit=defineEmits<{save:[value:CaptureAddition];close:[]}>()
const address=ref(props.url)
const title=ref(props.subject)
const body=ref('')
const picker=ref<HTMLInputElement>()
const loading=ref('')
const error=ref('')
const discard=ref(false)
const files=shallowRef<File[]>([])
const urls=ref<string[]>([])
const imageHost=computed(()=>urls.value[0] ? new URL(urls.value[0]).hostname : '')
const skipped=ref(0)
const source=computed(()=>webLink(address.value))
const valid=computed(()=>body.value.trim() && body.value.length<=100000 && (!address.value.trim() || source.value))
const controller=new AbortController()
const previews=computed(()=>files.value.map(file=>URL.createObjectURL(file)))
function setFiles(next:File[]) {
  previews.value.forEach(url=>URL.revokeObjectURL(url))
  files.value=next
}
onBeforeUnmount(()=>{controller.abort();setFiles([])})
function apply(article:Article) {
  if (controller.signal.aborted) return
  address.value=article.source || address.value
  title.value=article.title || title.value
  body.value=article.body
  setFiles(article.images.flatMap(i=>i.file?[i.file]:[]))
  urls.value=article.images.flatMap(i=>i.url?[i.url]:[])
  skipped.value=article.skipped
}
async function load(file?:File) {
  if (loading.value || props.busy || body.value.trim()) return
  error.value=''
  loading.value=file?'正在读取文件…':'正在提取正文…'
  try {apply(file ? await readPage(file,source.value) : await fetchPage(address.value,controller.signal))}
  catch(e) {error.value=e instanceof Error?e.message:'读取失败，请粘贴正文。'}
  finally {loading.value=''}
}
function pick(e:Event) {
  const el=e.target as HTMLInputElement
  const file=el.files?.[0]
  el.value=''
  if (file) void load(file)
}
function paste(event:ClipboardEvent) {
  error.value=''
  const html=event.clipboardData?.getData('text/html')
  if (!html || body.value.trim()) return
  try {
    const article=extractArticle(html,source.value)
    event.preventDefault()
    apply(article)
  } catch { /* 保留浏览器原有的纯文本粘贴。 */ }
}
async function images() {
  if (loading.value || props.busy) return
  loading.value='正在读取配图…'
  const signal=controller.signal
  const downloaded=await Promise.all(urls.value.map((url,i)=>fetchImage(url,files.value.length+i+1,signal).catch(()=>undefined)))
  if (signal.aborted) return
  setFiles([...files.value,...downloaded.filter((f):f is File=>!!f)])
  skipped.value+=downloaded.filter(f=>!f).length
  loading.value=''
  urls.value=[]
}
function save() {
  if (!valid.value || props.busy || loading.value) return
  emit('save',{files:files.value,title:title.value.trim() || body.value.trim().split('\n')[0]!.slice(0,48),
    source:source.value,body:body.value.trim()})
}
function close() {
  if (body.value.trim()) discard.value=!discard.value
  else emit('close')
}
defineExpose({close})
</script>

<template>
  <section class="clip">
    <div class="url">
      <input class="zh-input" v-model="address" aria-label="网页地址" placeholder="粘贴网页地址（可选）" inputmode="url"
        :disabled="!!loading || busy" @keydown.enter.prevent="!$event.isComposing && load()" @input="urls=[];error=''"/>
      <button v-if="!body.trim()" class="zh-btn-soft" :disabled="!source || !!loading" @click="load()">提取正文</button>
    </div>
    <p v-if="address.trim() && !source" role="alert">请填写完整的 http 或 https 地址，或清空地址。</p>
    <template v-if="!body.trim()">
      <input hidden ref="picker" type="file" accept=".html,.htm,.mhtml,.mht,text/html,multipart/related" @change="pick"/>
      <button class="import zh-btn-soft" :disabled="!!loading" @click="picker?.click()"><ZhIcon name="upload" :size="16"/>导入 HTML / MHTML</button>
    </template>
    <p v-if="error" role="alert">{{ error }}</p>
    <input class="zh-input" aria-label="文章标题" placeholder="文章标题（可选）" v-model="title" maxlength="150" :disabled="busy || !!loading"/>
    <textarea class="zh-input" aria-label="网页正文" v-model="body" placeholder="也可以直接粘贴正文，保存后可离线阅读和搜索。" rows="7"
      :disabled="busy || !!loading" @paste="paste" @input="error=''" @keydown.ctrl.enter.prevent="!$event.isComposing && save()"/>
    <div v-if="files.length" class="photos">
      <button v-for="(url,i) in previews" :key="url" :disabled="busy || !!loading" :aria-label="'移除配图 '+(i+1)" @click="setFiles(files.filter((_,n)=>n!==i))">
        <img :src="url" alt=""/><ZhIcon name="close" :size="16"/>
      </button>
    </div>
    <button v-if="urls.length" class="zh-btn-soft" :disabled="busy || !!loading" @click="images">从 {{ imageHost }} 读取 {{ urls.length }} 张配图</button>
    <p v-if="skipped">{{ skipped }} 张配图无法收集或超出限制，正文仍可保存。</p>
    <p v-if="loading" role="status">{{ loading }}</p>
    <p v-if="body.length>100000" role="alert">正文超过 10 万字，请缩短后再保存。</p>
    <div v-if="discard" class="bottom">
      <button class="zh-btn-soft" @click="discard=false">继续编辑</button>
      <button class="zh-btn-danger" @click="emit('close')">放弃网页副本</button>
    </div>
    <div v-else class="bottom">
      <p>{{ body.trim().length }} 字{{ files.length?' · '+files.length+' 张图':'' }}</p>
      <button class="zh-btn-primary" :disabled="!valid || busy || !!loading" @click="save">{{ busy?'保存中…':destination }}</button>
    </div>
  </section>
</template>

<style scoped>
.clip { display:grid;gap:12px;grid-template-columns:minmax(0,1fr) }
.url,.bottom,.photos { display:flex;gap:10px;align-items:center;justify-content:space-between }
.import { display:flex;align-items:center;justify-content:center;gap:6px }
.clip button { min-height:44px;overflow-wrap:anywhere;white-space:normal }
.clip .zh-input { width:100%;min-width:0;min-height:44px;font-size:16px }
.url input { flex:1 }
.clip textarea.zh-input { resize:vertical;height:clamp(118px,25dvh,240px);line-height:1.65;font-family:inherit;padding:10px 12px }
p { font-size:14px;color:var(--zh-muted);line-height:1.55 }
[role=alert] { color:var(--zh-danger) }
.photos { justify-content:flex-start;overflow:auto }
.photos button { flex:none;position:relative;padding:0;border:0;background:none }
.photos img { width:76px;height:66px;border-radius:12px;object-fit:cover;display:block }
.photos svg { position:absolute;top:3px;right:3px;border-radius:50%;background:var(--zh-panel);color:var(--zh-ink) }
</style>
