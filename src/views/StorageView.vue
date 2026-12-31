<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { clearTransferParts, inventoryFiles, fileKey, fileSize } from '../services/localFiles'
import { syncState } from '../services/sync/autoSyncEngine'
import { askConfirm } from '../composables/useConfirmDialog'
import ZhIcon from '../components/ZhIcon.vue'

const store=useZhijiStore()
const files=ref<Awaited<ReturnType<typeof inventoryFiles>>>([])
const busy=ref(true)
const error=ref('')
const ws=store.currentWorkspace
const transferPrefix=computed(()=>{
  const session=syncState.cloud.value
  return session && !syncState.blocked.value && ws.value==='local' ? 'transfer:'+session.serverUrl+':'+session.user.id+':' : ''
})
const parts=computed(()=>files.value.filter(f=>transferPrefix.value && f.key.startsWith(transferPrefix.value)))
const total=(rows:{size:number}[])=>rows.reduce((n,f)=>n+f.size,0)
const usage=computed(()=>{
  const active=new Map(store.attachments.value.map(a=>[fileKey(ws.value,a.id),a]))
  const deleted=new Set(store.trashItems.value.filter(t=>t.kind==='attachment').map(t=>fileKey(ws.value,t.originalId)))
  const largest:{name:string;size:number}[]=[]
  let live=0,bin=0,cover=0,other=0
  for (const file of files.value) {
    if (!file.key.startsWith(ws.value+':')) continue
    const att=active.get(file.key)
    if (att) {
      live+=file.size
      largest.push({name:att.fileName,size:file.size})
    } else if (file.key.endsWith(':cover')) cover+=file.size
    else if (deleted.has(file.key)) bin+=file.size
    else other+=file.size
  }
  const cached=total(parts.value)
  const rows=[
    {label:'在用原件',bytes:live,color:'var(--zh-accent)'},
    {label:'回收站原件',bytes:bin,color:'#668b82'},
    {label:'封面',bytes:cover,color:'#7497b3'},
    {label:'未完成下载',bytes:cached,color:'#9383b0'},
    {label:'其他本机副本',bytes:other,color:'var(--zh-muted)'}
  ].filter(r=>r.bytes)
  return {rows,bytes:live+bin+cover+other+cached,largest:largest.sort((a,b)=>b.size-a.size).slice(0,5)}
})
let revision=0
async function refresh(){
  const version=++revision
  busy.value=true
  error.value=''
  try {
    const next=await inventoryFiles()
    if (version===revision) files.value=next
  } catch { error.value='文件占用暂时无法读取，请稍后刷新。' }
  finally { if(version===revision) busy.value=false }
}
watch([ws,transferPrefix],refresh,{immediate:true})
async function clearParts() {
  const prefix=transferPrefix.value
  const keys=parts.value.map(r=>r.key)
  if (!keys.length || !prefix || busy.value) return
  if (!await askConfirm({title:'清理未完成的下载？',message:'清理后这些文件需从头下载。已保存的原件、笔记和阅读进度会保留。',confirmText:'清理分片'})) return
  if (prefix!==transferPrefix.value) return
  busy.value=true
  try {
    await clearTransferParts(keys)
    store.showToast('已清理未完成的下载')
    await refresh()
  } catch { error.value='清理失败，请刷新后重试。'; busy.value=false }
}
</script>

<template>
  <div class="storage-page">
    <header class="page-header">
      <h1 class="page-title">存储空间</h1>
      <button class="zh-btn-soft" :disabled="busy" @click="refresh">刷新</button>
    </header>
    <div class="columns">
      <section class="zh-card space-usage">
        <h2>{{ store.currentWorkspaceInfo.value.label }} · 本机文件</h2>
        <p v-if="error" role="alert">{{ error }}</p>
        <p v-else-if="busy" role="status">正在读取…</p>
        <template v-else>
          <strong class="tnum">{{ fileSize(usage.bytes) }}</strong>
          <div v-if="usage.bytes" class="bar" aria-hidden="true">
            <span v-for="row in usage.rows" :key="row.label" :style="{width:row.bytes/usage.bytes*100+'%',background:row.color}"></span>
          </div>
          <div v-for="row in usage.rows" :key="row.label" class="entry">
            <i :style="{background:row.color}"></i><span>{{ row.label }}</span><b class="tnum">{{ fileSize(row.bytes) }}</b>
          </div>
          <p>仅统计当前空间的本机文件和当前账号的下载分片，不含文字记录、应用程序及服务器文件。</p>
          <button v-if="parts.length" class="zh-btn-soft clear-parts" @click="clearParts">清理未完成的下载 · {{ fileSize(total(parts)) }}</button>
        </template>
      </section>
      <div class="files">
        <section v-if="usage.largest.length" class="zh-card largest">
          <h2>占用较大的文件</h2>
          <div v-for="(file,i) in usage.largest" :key="i" class="entry">
            <span :title="file.name">{{ file.name }}</span><b class="tnum">{{ fileSize(file.size) }}</b>
          </div>
        </section>
        <section class="zh-card links">
          <button @click="store.navigateTo('attachments')"><ZhIcon name="paperclip"/><span>附件管理</span><ZhIcon name="chevron-right"/></button>
          <button @click="store.navigateTo('trash')"><ZhIcon name="trash"/><span>回收站</span><ZhIcon name="chevron-right"/></button>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.storage-page { max-width:1040px; margin:0 auto; }
header { display:flex; justify-content:space-between; align-items:center; margin-bottom:16px; }
.columns { display:grid; gap:18px; grid-template-columns:minmax(0,1fr) minmax(0,1fr); align-items:start; }
.files { min-width:0; display:grid; gap:16px; }
section { min-width:0; padding:22px; }
h2 { margin:0 0 12px; font-weight:600; font-size:16px; }
strong { display:block; font-size:32px; color:var(--zh-accent-deep); }
.bar { display:flex; overflow:hidden; height:10px; border-radius:12px; margin:12px 0; }
.entry, .links button { display:flex; align-items:center; gap:10px; font-size:14px; min-height:42px; }
.entry i { width:9px; height:9px; border-radius:50%; }
.entry span,.links span { flex:1; min-width:0; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
b { font-weight:500; color:var(--zh-muted); }
p { font-size:13px; line-height:1.65; margin:12px 0 0; color:var(--zh-muted); }
.clear-parts { margin-top:16px; min-height:44px; }
.links { padding-block:6px; }
.links button { min-height:52px; width:100%; color:var(--zh-ink); border:none; background:transparent; text-align:left; padding:0; }
.links button+button { border-top:1px solid var(--zh-divider); }
.links button:hover { color:var(--zh-accent-deep); }
@media (max-width:768px) {
  .columns { grid-template-columns:minmax(0,1fr); gap:14px; }
  section { padding:18px; }
}
</style>
