import { ref, shallowRef, watch, type Ref } from 'vue'
import type { WorkspaceId } from '../types'
import { readStorageJson, removeStorageKey, writeStorageJson } from '../services/storageService'

// 首页与全局速记共用草稿。系统分享和项目各有自己的输入，不写入这份草稿。
export function createCaptureDraft(workspace:Ref<WorkspaceId>) {
  const key=()=> 'zhiji-capture-v1:'+workspace.value
  const empty=()=>({text:'',selected:[] as string[]})
  function load() {
    const saved=readStorageJson<ReturnType<typeof empty>>(key()).data
    return saved && typeof saved.text==='string' && Array.isArray(saved.selected) &&
      saved.selected.every(id=>typeof id==='string') ? saved : empty()
  }
  const draft=ref(load())
  const files=shallowRef<File[]>([])
  const failed=ref(false)
  const busy=ref(false)
  watch(draft,value=>{
    const outcome=value.text.trim() || value.selected.length
      ? writeStorageJson(key(),value) : removeStorageKey(key())
    failed.value=!outcome.ok
  },{deep:true,flush:'sync'})
  watch(workspace,()=>{
    draft.value=load()
    files.value=[]
  },{flush:'sync'})
  function reset() {
    draft.value=empty()
    files.value=[]
  }
  return {draft,files,failed,busy,reset}
}
