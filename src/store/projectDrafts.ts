import { ref, watch, type Ref } from 'vue'
import type { ProjectRecordKind, WorkspaceId } from '../types'
import { activeStorageAdapter, readStorageJson, removeStorageKey, safeClone, writeStorageJson } from '../services/storageService'

export const draftLabels = {
  project:'新建项目', capture:'记一笔', step:'下一步', child:'新建子项目',
  rename:'改名', folder:'资料夹', archive:'结项回顾'
}
export type ProjectForm = keyof typeof draftLabels
export interface ProjectTarget {
  projectId: string
  form: ProjectForm
  noteId?: string
  folderId?: string
}
export interface ProjectDraft extends ProjectTarget {
  projectTitle: string
  text: string
  base: string
  kind?: ProjectRecordKind
  attachmentIds?: string[]
  savedAt: number
}
export const newProjectTarget: ProjectTarget = { projectId:'', form:'project' }
function draftId(target: ProjectTarget) {
  return JSON.stringify([target.projectId,target.form,target.noteId || '',target.folderId || ''])
}

// 草稿独立于知识库与同步队列，避免以项目更新的形式发送正在输入的内容。
export function createProjectDrafts(workspace: Ref<WorkspaceId>) {
  const prefix = () => 'zhiji-project-draft-v1:' + workspace.value + ':'
  const rows = ref<ProjectDraft[]>([])
  const pending = ref<ProjectDraft>()
  const unwritten = ref(new Set<string>())
  function load() {
    pending.value = undefined
    unwritten.value.clear()
    const drafts:ProjectDraft[] = []
    for (const key of activeStorageAdapter.keys(prefix())) {
      const d = readStorageJson<ProjectDraft>(key).data
      if (!d || !Object.hasOwnProperty.call(draftLabels,d.form) ||
        ![d.projectId,d.projectTitle,d.base,d.text].every(t=>typeof t === 'string') ||
        !Number.isFinite(d.savedAt) || key !== prefix()+draftId(d) ||
        (d.attachmentIds && (!Array.isArray(d.attachmentIds) || d.attachmentIds.some(id=>typeof id!=='string')))) continue
      drafts.push(d)
    }
    rows.value = drafts.sort((a,b)=>b.savedAt-a.savedAt)
  }
  watch(workspace,load,{immediate:true,flush:'sync'})
  function find(target:ProjectTarget) {
    const id = draftId(target)
    return rows.value.find(row=>draftId(row)===id)
  }
  function save(input:Omit<ProjectDraft,'savedAt'>) {
    const id = draftId(input)
    const draft = safeClone({...input,savedAt:Date.now()})
    const ok = writeStorageJson(prefix()+id,draft).ok
    if (ok) unwritten.value.delete(id)
    else unwritten.value.add(id)
    rows.value = [draft,...rows.value.filter(row=>draftId(row)!==id)]
    return ok
  }
  function clear(target:ProjectTarget) {
    const id = draftId(target)
    if (!removeStorageKey(prefix()+id).ok) return false
    unwritten.value.delete(id)
    rows.value = rows.value.filter(row=>draftId(row)!==id)
    return true
  }
  function reset() {
    for (const d of rows.value) clear(d)
    pending.value = undefined
  }
  function failed(target:ProjectTarget) { return unwritten.value.has(draftId(target)) }
  return { rows, pending, find, save, clear, failed, reset }
}
