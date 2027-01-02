import { computed, ref, watch } from 'vue'
import type {
  AccountSyncState,
  ActionItem,
  AttachmentFile,
  MaterialMark,
  KnowledgeNote,
  LanSyncState,
  NoteEditorDraft,
  ProjectData,
  ProjectCloseout,
  ProjectRecordKind,
  ReviewEntry,
  ReviewTemplate,
  SavedSearchFilter,
  TrashEntry,
  TrashObjectKind,
  WebBookmark,
  WorkspaceId
} from '../types'
import { createKnowledgeSeedData } from '../services/mock/knowledgeSeedService'
import { fileKey, removeFiles, storeFile, makeCover, classify, readOriginal, digestFile, webLink, firstLink, type ReadingPosition } from '../services/localFiles'
import { createCaptureDraft } from './captureDraft'
import { isArchived, linkPlan, linkRecord, recordOf } from '../utils/project'
import { createProjectDrafts } from './projectDrafts'
import { activeStorageAdapter, readStorageJson, removeStorageKey, safeClone, writeStorageJson } from '../services/storageService'
import { countRealCharacters, estimateReadMinutes, formatDateTimeShort, getLocalTodayStr } from '../utils/date'

const WORKSPACE_META_KEY = 'zhiji-active-workspace-v2'
const NOTE_DRAFT_PREFIX = 'zhiji-note-draft-v2:'
const KNOWLEDGE_STORAGE_PREFIX = 'zhiji-knowledge-v2:'

interface PersistedKnowledgeSpace {
  schemaVersion: 2
  initialized: boolean
  categories: string[]
  knowledgeNotes: KnowledgeNote[]
  bookmarks: WebBookmark[]
  attachments: AttachmentFile[]
  positions: ReadingPosition[]
  trashItems: TrashEntry[]
  savedFilters: SavedSearchFilter[]
  customTemplates: ReviewTemplate[]
  accountSync: AccountSyncState
  lanSync: LanSyncState
}

export const WORKSPACE_OPTIONS: { id: WorkspaceId; label: string; subtitle: string; modeLabel: string }[] = [
  { id: 'local', label: '本机资料空间', subtitle: '可选择开启双端同步', modeLabel: '个人' },
  { id: 'account-linmu', label: '林木 · 个人资料', subtitle: '旧版独立知识库', modeLabel: '仅本机' },
  { id: 'account-research', label: '林木 · 课题研究', subtitle: '旧版独立知识库', modeLabel: '仅本机' }
]

const savedWs = readStorageJson<{ workspace: WorkspaceId }>(WORKSPACE_META_KEY).data?.workspace
const currentWorkspace = ref<WorkspaceId>(
  savedWs === 'account-linmu' || savedWs === 'account-research' ? savedWs : 'local'
)

const projectDrafts = createProjectDrafts(currentWorkspace)

function loadSpaceData(ws: WorkspaceId, todayStr: string): PersistedKnowledgeSpace {
  const key = `${KNOWLEDGE_STORAGE_PREFIX}${ws}`
  const res = readStorageJson<Partial<PersistedKnowledgeSpace>>(key)
  if (res.data && res.data.initialized === true) {
    const fallback = createKnowledgeSeedData(todayStr, ws)
    return {
      schemaVersion: 2,
      initialized: true,
      categories: Array.isArray(res.data.categories) && res.data.categories.length ? res.data.categories : fallback.categories,
      knowledgeNotes: Array.isArray(res.data.knowledgeNotes) ? res.data.knowledgeNotes : [],
      bookmarks: Array.isArray(res.data.bookmarks) ? res.data.bookmarks : [],
      attachments: Array.isArray(res.data.attachments) ? res.data.attachments : [],
      positions: Array.isArray(res.data.positions) ? res.data.positions : [],
      trashItems: Array.isArray(res.data.trashItems) ? res.data.trashItems : [],
      savedFilters: Array.isArray(res.data.savedFilters) ? res.data.savedFilters : [],
      customTemplates: Array.isArray(res.data.customTemplates) ? res.data.customTemplates : [],
      accountSync: res.data.accountSync ? { ...fallback.accountSync, ...res.data.accountSync } : fallback.accountSync,
      lanSync: res.data.lanSync ? { ...fallback.lanSync, ...res.data.lanSync } : fallback.lanSync
    }
  }
  const seed = createKnowledgeSeedData(todayStr, ws)
  const fresh: PersistedKnowledgeSpace = {
    schemaVersion: 2,
    initialized: true,
    categories: seed.categories,
    knowledgeNotes: ws === 'local' ? [] : seed.knowledgeNotes,
    bookmarks: ws === 'local' ? [] : seed.bookmarks,
    attachments: ws === 'local' ? [] : seed.attachments,
    positions: [],
    trashItems: ws === 'local' ? [] : seed.trashItems,
    savedFilters: ws === 'local' ? [] : seed.savedFilters,
    customTemplates: [],
    accountSync: seed.accountSync,
    lanSync: seed.lanSync
  }
  writeStorageJson(key, fresh)
  return fresh
}

const initSpace = loadSpaceData(currentWorkspace.value, getLocalTodayStr())

const knowledgeCategories = ref<string[]>(initSpace.categories)
const knowledgeNotes = ref<KnowledgeNote[]>(initSpace.knowledgeNotes)
const bookmarks = ref<WebBookmark[]>(initSpace.bookmarks)
const attachments = ref<AttachmentFile[]>(initSpace.attachments)
const positions = ref<ReadingPosition[]>(initSpace.positions)
const trashItems = ref<TrashEntry[]>(initSpace.trashItems)
const savedFilters = ref<SavedSearchFilter[]>(initSpace.savedFilters)
const customTemplates = ref<ReviewTemplate[]>(initSpace.customTemplates)
const accountSync = ref<AccountSyncState>(initSpace.accountSync)
const lanSync = ref<LanSyncState>(initSpace.lanSync)

const selectedNoteId = ref<string>(knowledgeNotes.value[0]?.id ?? '')
const lastReadNoteId = ref<string | null>(
  readStorageJson<{ id: string | null }>(`zhiji-last-read-v2:${currentWorkspace.value}`).data?.id ?? null
)
const noteNavTrail = ref<string[]>([])

function markLastReadNote(id: string | null) {
  lastReadNoteId.value = id
  writeStorageJson(`zhiji-last-read-v2:${currentWorkspace.value}`, { id })
}

const lastReadNote = computed(() =>
  lastReadNoteId.value ? knowledgeNotes.value.find(n => n.id === lastReadNoteId.value) ?? null : null
)
const noteDrafts = ref<NoteEditorDraft[]>(readDrafts(currentWorkspace.value))
const noteDraftMeta = computed(() => noteDrafts.value.find(d=>d.editingId!==null) ?? null)
const lastStorageError = ref<string | null>(null)
const simulatedReadError = ref<string | null>(null)

function triggerSimulatedReadError(msg: string | null) {
  simulatedReadError.value = msg
}

function triggerSimulatedDeleteConflict(noteId?: string): boolean {
  const target = noteId
    ? knowledgeNotes.value.find(n => n.id === noteId)
    : knowledgeNotes.value.find(n => !n.conflict)
  if (!target) return false
  target.conflict = {
    id: 'conf-del-' + Date.now(),
    conflictType: 'delete-vs-edit',
    detectedAt: formatDateTimeShort(Date.now()),
    remoteDevice: 'Pixel · Android 端（离线删除）',
    remoteTitle: target.title,
    remoteBody: '',
    remoteDeleted: true,
    summary: '对方设备离线期间将该笔记移入了回收站，而本机保留了最新正文修改。'
  }
  target.syncState = 'conflict'
  return true
}

function persistKnowledgeSpace(): boolean {
  const payload: PersistedKnowledgeSpace = {
    schemaVersion: 2,
    initialized: true,
    categories: knowledgeCategories.value,
    knowledgeNotes: knowledgeNotes.value,
    bookmarks: bookmarks.value,
    attachments: attachments.value,
    positions: positions.value,
    trashItems: trashItems.value,
    savedFilters: savedFilters.value,
    customTemplates: customTemplates.value,
    accountSync: accountSync.value,
    lanSync: lanSync.value
  }
  const res = writeStorageJson(`${KNOWLEDGE_STORAGE_PREFIX}${currentWorkspace.value}`, payload)
  if (!res.ok) {
    lastStorageError.value = res.errorMessage ?? '知识库空间本地暂存失败'
    return false
  }
  lastStorageError.value = null
  return true
}

// 只补充当前空间缺少的笔记。先核对整批记录，写入失败时恢复原列表。
function mergeBackupNotes(notes:KnowledgeNote[]) {
  const original = knowledgeNotes.value
  const ids = new Set(original.map(n=>n.id))
  const additions:KnowledgeNote[] = []
  for (const note of notes) {
    if (!note || typeof note.id !== 'string' || !note.id.trim()) return { error:'备份中存在缺少标识的资料，未合并。' }
    if (ids.has(note.id)) continue
    const texts = [note.title,note.body,note.category,note.createdAt,note.updatedAt,note.archiveDate]
    const lists = [note.tags,note.attachmentIds,note.linkedNoteIds]
    if (note.project) lists.push(note.project.noteIds,note.project.todoIds)
    if (texts.some(v=>typeof v !== 'string') ||
        lists.some(list=>!Array.isArray(list) || list.some(v=>typeof v !== 'string'))) {
      return { error:'备份中存在不完整的资料，未合并。请检查文件。' }
    }
    ids.add(note.id)
    additions.push(note)
  }
  if (!additions.length) return { count:0 }
  knowledgeNotes.value = original.concat(additions)
  if (persistKnowledgeSpace()) return { count:additions.length }
  knowledgeNotes.value = original
  return { error:'本地写入失败，原资料已保留。请检查存储空间后重试。' }
}

let kbPersistTimer: number | null = null
function schedulePersistKnowledgeSpace() {
  if (kbPersistTimer !== null) window.clearTimeout(kbPersistTimer)
  kbPersistTimer = window.setTimeout(() => {
    kbPersistTimer = null
    persistKnowledgeSpace()
  }, 260)
}

if (typeof window !== 'undefined') {
  const flushKbPersist = () => {
    if (kbPersistTimer !== null) {
      window.clearTimeout(kbPersistTimer)
      kbPersistTimer = null
      persistKnowledgeSpace()
    }
  }
  window.addEventListener('pagehide', flushKbPersist)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushKbPersist()
  })
}

watch(
  [knowledgeCategories, knowledgeNotes, bookmarks, attachments, positions, trashItems, savedFilters, customTemplates, accountSync, lanSync],
  () => {
    schedulePersistKnowledgeSpace()
  },
  { deep: true }
)

const currentWorkspaceInfo = computed(
  () => WORKSPACE_OPTIONS.find(w => w.id === currentWorkspace.value) ?? WORKSPACE_OPTIONS[0]
)

const selectedNote = computed(
  () => knowledgeNotes.value.find(n => n.id === selectedNoteId.value) ?? null
)

const inboxNotesCount = computed(() => knowledgeNotes.value.filter(n => n.category === '收集箱').length)
const pinnedNotesCount = computed(() => knowledgeNotes.value.filter(n => n.pinned).length)
const conflictNotesCount = computed(() => knowledgeNotes.value.filter(n => !!n.conflict).length)
// 只把当前笔记计为活跃引用。回收站中的笔记仍可能需要原件，不能作为无引用文件清理。
const attachmentReferences = computed(() => {
  const refs = new Map(attachments.value.map(a => [a.id,{ active: [] as string[], reserved: false }]))
  const removed = new Set<string>()
  for (const item of trashItems.value) {
    if (item.kind !== 'note') continue
    removed.add(item.originalId)
    for (const id of (item.payload as KnowledgeNote).attachmentIds ?? []) {
      const info = refs.get(id)
      if (info) info.reserved = true
    }
  }
  for (const file of attachments.value) {
    if (file.linkedNoteIds.some(id => removed.has(id))) refs.get(file.id)!.reserved = true
  }
  for (const note of knowledgeNotes.value) {
    for (const id of new Set(note.attachmentIds)) refs.get(id)?.active.push(note.id)
  }
  return refs
})
const orphanAttachments = computed(() => attachments.value.filter(a => {
  const refs = attachmentReferences.value.get(a.id)
  return refs && !refs.active.length && !refs.reserved
}))
const orphanAttachmentsCount = computed(() => orphanAttachments.value.length)

function switchWorkspace(ws: WorkspaceId, todayStr: string) {
  if (ws === currentWorkspace.value) return
  persistKnowledgeSpace()
  currentWorkspace.value = ws
  writeStorageJson(WORKSPACE_META_KEY, { workspace: ws })
  const next = loadSpaceData(ws, todayStr)
  knowledgeCategories.value = next.categories
  knowledgeNotes.value = next.knowledgeNotes
  bookmarks.value = next.bookmarks
  attachments.value = next.attachments
  positions.value = next.positions
  trashItems.value = next.trashItems
  savedFilters.value = next.savedFilters
  customTemplates.value = next.customTemplates
  accountSync.value = next.accountSync
  lanSync.value = next.lanSync
  selectedNoteId.value = next.knowledgeNotes[0]?.id ?? ''
  lastReadNoteId.value =
    readStorageJson<{ id: string | null }>(`zhiji-last-read-v2:${ws}`).data?.id ?? null
  noteNavTrail.value = []
  noteDrafts.value = readDrafts(ws)
}

function getNoteDisplayTitle(note: Pick<KnowledgeNote, 'title' | 'body' | 'excerpt'>): string {
  if (note.title && note.title.trim()) return note.title.trim()
  if (!note.body.trim()) return '空白笔记'
  const raw = (note.excerpt || note.body || '').replace(/[#>*`\-\n]+/g, ' ').trim()
  return raw ? `无标题 · ${raw.slice(0, 26)}${raw.length > 26 ? '…' : ''}` : '无标题速记'
}

// 每篇独立落盘，旧版的单篇草稿在下一次成功写入后迁移。草稿不加入同步或备份。
function draftKey(ws: WorkspaceId, id: string|null) {
  return NOTE_DRAFT_PREFIX + ws + (id === null ? ':new' : ':note:' + id)
}
function readDrafts(ws: WorkspaceId) {
  const prefix = NOTE_DRAFT_PREFIX + ws
  const keys = [prefix,draftKey(ws,null),...activeStorageAdapter.keys(prefix+':note:')]
  const entries = new Map<string|null,NoteEditorDraft>()
  for (const key of keys) {
    const row = readStorageJson<NoteEditorDraft>(key).data
    if (row && (typeof row.editingId==='string' || row.editingId===null) &&
        typeof row.body==='string' && typeof row.title==='string') entries.set(row.editingId,row)
  }
  return [...entries.values()].sort((a,b)=>b.savedAt-a.savedAt)
}
function readNoteDraft(id:string|null) {
  return noteDrafts.value.find(d=>d.editingId===id) ?? null
}
function readNewDraft() { return readNoteDraft(null) }
function removeLegacyDraft(id?:string|null) {
  const oldKey = NOTE_DRAFT_PREFIX + currentWorkspace.value
  if (id===undefined || readStorageJson<NoteEditorDraft>(oldKey).data?.editingId===id) removeStorageKey(oldKey)
}
function saveNoteDraft(draft: NoteEditorDraft): boolean {
  const id=draft.editingId
  const saved=writeStorageJson(draftKey(currentWorkspace.value,id),draft).ok
  noteDrafts.value=[safeClone(draft),...noteDrafts.value.filter(d=>d.editingId!==id)]
  if (saved) removeLegacyDraft(id)
  return saved
}
function clearNoteDraft(id?:string|null) {
  for (const d of noteDrafts.value) {
    if (id===undefined || d.editingId===id) removeStorageKey(draftKey(currentWorkspace.value,d.editingId))
  }
  removeLegacyDraft(id)
  noteDrafts.value=noteDrafts.value.filter(d=>id!==undefined && d.editingId!==id)
}

type NoteInput = {
  id?: string | null
  title: string
  body: string
  category: string
  tags: string[]
  archiveDate: string
  pinned?: boolean
  sourceUrl?: string
  linkedNoteIds?: string[]
  attachmentIds?: string[]
  marks?: MaterialMark[]
  project?: KnowledgeNote['project']
}

function saveKnowledgeNote(input: NoteInput): KnowledgeNote {
  const nowStr = formatDateTimeShort(Date.now())
  const wc = countRealCharacters(`${input.title}${input.body}`)
  const excerpt = input.body.replace(/[#>*`]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 120)
  const existing = input.id ? knowledgeNotes.value.find(n => n.id === input.id) : null

  if (!knowledgeCategories.value.includes(input.category)) {
    knowledgeCategories.value.push(input.category)
  }

  if (existing) {
    // 保留旧版本快照
    const snapshot = {
      id: 'ver-' + Date.now(),
      savedAt: existing.updatedAt || nowStr,
      deviceLabel: 'Windows 桌面端',
      title: existing.title,
      body: existing.body,
      wordCount: existing.wordCount,
      summary: '保存前自动归档版本'
    }
    const updated: KnowledgeNote = {
      ...safeClone(existing),
      project: input.project ?? existing.project,
      marks: input.marks ?? existing.marks,
      progressAt: Date.now(),
      title: input.title.trim(),
      body: input.body,
      excerpt: excerpt || '暂无正文摘要',
      category: input.category,
      tags: [...new Set(input.tags.map(t => t.trim()).filter(Boolean))],
      archiveDate: input.archiveDate,
      pinned: input.pinned ?? existing.pinned,
      sourceUrl: input.sourceUrl ?? existing.sourceUrl,
      linkedNoteIds: input.linkedNoteIds ? [...new Set(input.linkedNoteIds)] : existing.linkedNoteIds,
      attachmentIds: input.attachmentIds ? [...new Set(input.attachmentIds)] : existing.attachmentIds,
      updatedAt: nowStr,
      wordCount: wc,
      readMinutes: estimateReadMinutes(wc),
      versions: existing.title === input.title.trim() && existing.body === input.body
        ? existing.versions : [snapshot, ...existing.versions].slice(0, 12),
      syncState: currentWorkspace.value === 'local' ? 'local-only' : 'pending-upload'
    }
    const idx = knowledgeNotes.value.findIndex(n => n.id === existing.id)
    knowledgeNotes.value[idx] = updated
    syncAttachmentBackLinks(updated.id, updated.attachmentIds)
    selectedNoteId.value = updated.id
    if (currentWorkspace.value !== 'local') accountSync.value.pendingChangesCount += 1
    return updated
  }

  const created: KnowledgeNote = {
    id: 'kn-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8),
    project: input.project,
    progressAt: Date.now(),
    title: input.title.trim(),
    body: input.body,
    excerpt: excerpt || '暂无正文摘要',
    category: input.category || '收集箱',
    tags: [...new Set(input.tags.map(t => t.trim()).filter(Boolean))],
    pinned: !!input.pinned,
    archiveDate: input.archiveDate || getLocalTodayStr(),
    createdAt: nowStr,
    updatedAt: nowStr,
    sourceUrl: input.sourceUrl,
    wordCount: wc,
    readMinutes: estimateReadMinutes(wc),
    linkedNoteIds: input.linkedNoteIds ? [...new Set(input.linkedNoteIds)] : [],
    attachmentIds: input.attachmentIds ? [...new Set(input.attachmentIds)] : [],
    versions: [],
    syncState: currentWorkspace.value === 'local' ? 'local-only' : 'pending-upload'
  }
  knowledgeNotes.value.unshift(created)
  syncAttachmentBackLinks(created.id, created.attachmentIds)
  selectedNoteId.value = created.id
  if (currentWorkspace.value !== 'local') accountSync.value.pendingChangesCount += 1
  return created
}

// 快速记录和项目操作先确认写入本机。失败时回滚本次改动，表单保留输入供重试。
function commitNote(input: NoteInput, parentId?: string, kind: ProjectRecordKind = '进展', folderId?: string): KnowledgeNote | null {
  const notes = knowledgeNotes.value
  const original = input.id && notes.find(n => n.id === input.id)
  const parent = parentId && notes.find(n => n.id === parentId)
  if (input.id && (!original || original.conflict)) return null
  if (parentId && (!parent || !parent.project || parent.conflict || input.project || (original && original.project))) return null
  if (folderId && (!parent || !parent.project?.folders?.some(folder => folder.id === folderId))) return null
  const before = notes.slice()
  const categories = knowledgeCategories.value.slice()
  const selected = selectedNoteId.value
  const pending = accountSync.value.pendingChangesCount
  const saved = saveKnowledgeNote(input)
  if (parent && parent.project && !parent.project.noteIds.includes(saved.id)) {
    saveKnowledgeNote({ ...parent, project: linkRecord(parent.project, saved.id, kind, folderId) })
  }
  if (persistKnowledgeSpace()) return saved
  knowledgeNotes.value = before
  knowledgeCategories.value = categories
  selectedNoteId.value = selected
  accountSync.value.pendingChangesCount = pending
  syncAttachmentBackLinks(saved.id, original ? original.attachmentIds : [])
  return null
}

const captureDraft=createCaptureDraft(currentWorkspace)
function captureNote(body: string, attachmentIds: string[] = [], parentId?: string, kind?: ProjectRecordKind, title?:string, sourceUrl?:string) {
  const text = body.trim()
  const files = attachments.value.filter(file => attachmentIds.includes(file.id))
  if ((!files.length && !text) || files.length !== new Set(attachmentIds).size) return null
  const link = firstLink(text)
  const previous=selectedNoteId.value
  const result=commitNote({
    title: title?.trim() || text.split('\n')[0].slice(0, 48) || files[0]?.fileName || '',
    body: text, category: '收集箱', tags: ['速记'], archiveDate: getLocalTodayStr(),
    sourceUrl: webLink(sourceUrl) || link || undefined, attachmentIds
  }, parentId, kind)
  selectedNoteId.value=previous
  return result
}

// 一条速记可以附多份原件。先写副本，再一次性写入笔记和附件索引。
async function captureFiles(text:string,selected:string[],files:File[],title?:string,
  parentId?:string, kind?:ProjectRecordKind, sourceUrl?:string) {
  const ws=currentWorkspace.value
  const list=attachments.value
  const ids=new Set(selected)
  const added:AttachmentFile[]=[]
  const keys:string[]=[]
  function check() {
    if (ws!==currentWorkspace.value || list!==attachments.value) throw new Error('资料空间已变化，请重新选择。')
  }
  try {
    for (const file of files) {
      const checksum=await digestFile(file)
      check()
      const copy=added.find(item=>item.checksum===checksum)
      if (copy) continue
      const old=list.find(item=>item.localCopy && item.checksum===checksum)
      if (old) {
        if (!await readOriginal(ws,old)) await importMaterial(file,checksum,{},ws,old.id)
        ids.add(old.id)
        continue
      }
      const id='att-'+crypto.randomUUID()
      const key=fileKey(ws,id)
      const cover=await makeCover(file,classify(file.name,file.type))
      check()
      await storeFile(key,file,cover)
      keys.push(key)
      added.push(materialRecord(id,file,checksum,!!cover))
      ids.add(id)
    }
    check()
    list.unshift(...added)
    const note=captureNote(text,[...ids],parentId,kind,title,sourceUrl)
    if (!note) throw new Error('未能保存，请检查可用空间与所选附件。')
    return note
  } catch (error) {
    for (const item of added) {
      const i=list.findIndex(f=>f.id===item.id)
      if (i>=0) list.splice(i,1)
    }
    if (keys.length) await removeFiles(keys)
    throw error
  }
}

// 整理只改变收集箱归属。项目继续引用同一份资料，保留已有记录类型、成果及所在资料夹。
function organizeInbox(selection:KnowledgeNote[],restore=false,project?:KnowledgeNote) {
  const notes=knowledgeNotes.value
  const picked=new Set(selection)
  if (!picked.size || selection.some(n=>!notes.includes(n) || n.project || n.conflict ||
      n.category!==(restore?'已整理':'收集箱'))) return false
  if (project && (!notes.includes(project) || !project.project || project.conflict || isArchived(project) || restore)) return false
  const category=restore?'收集箱':'已整理'
  const updatedAt=formatDateTimeShort(Date.now())
  const categories=knowledgeCategories.value
  if (!categories.includes(category)) knowledgeCategories.value=[...categories,category]
  let data=project?.project
  if (data) for (const n of picked) {
    if (!data.noteIds.includes(n.id)) data=linkRecord(data,n.id,'资料')
  }
  knowledgeNotes.value=notes.map(n=>picked.has(n) ? {...n,category,updatedAt} :
    n===project && data!==project.project ? {...n,project:data,updatedAt} : n)
  if (persistKnowledgeSpace()) return true
  knowledgeNotes.value=notes
  knowledgeCategories.value=categories
  return false
}

function createProject(name: string, parentId?: string) {
  if (!name.trim()) return null
  if (parentId) {
    const parent = knowledgeNotes.value.find(n => n.id === parentId)
    if (!parent?.project || parent.project.parentId || parent.conflict) return null
  }
  return commitNote({ title: name.trim(), category: '项目', body: '', tags: [],
    archiveDate: getLocalTodayStr(), project: { noteIds: [], todoIds: [], parentId } })
}

// 归档只影响项目的展示位置，关联的计划、原件和子项目各自独立。
function closeProjectCycle(owner:KnowledgeNote, summary:string, totals?:ProjectCloseout['totals']) {
  if (!owner.project || !knowledgeNotes.value.includes(owner) || isArchived(owner)) return false
  const closures = [...(owner.project.closures ?? []), { at:Date.now(), summary:summary.trim(), totals }]
  return !!commitNote({ ...owner, project:{...owner.project, closures} })
}

function reopenProject(owner:KnowledgeNote) {
  if (!owner.project || !knowledgeNotes.value.includes(owner) || !isArchived(owner)) return false
  const closures = [...owner.project.closures!]
  const index = closures.length-1
  closures[index] = {...closures[index], reopenedAt:Date.now()}
  return !!commitNote({ ...owner, project:{...owner.project, closures} })
}

function setProjectResult(projectId: string, id: string, selected: boolean) {
  const parent = knowledgeNotes.value.find(n => n.id === projectId)
  const note = knowledgeNotes.value.find(n => n.id === id && !n.project)
  if (!parent?.project?.noteIds.includes(id) || !note || parent.conflict) return false
  const data = parent.project
  const record = recordOf(data, note)
  if (!!record.resultAt === selected) return true
  return !!commitNote({ ...parent, project: { ...data, records: { ...data.records,
    [id]: { ...record, resultAt: selected ? Date.now() : undefined } } } })
}

function setProjectStep(projectId: string, text: string) {
  const parent = knowledgeNotes.value.find(n => n.id === projectId)
  if (!parent?.project || parent.conflict) return false
  const value = text.trim()
  if (value && parent.project.next?.text === value) return true
  const at = Date.now()
  const next = value ? { text: value, at, taskId: 'habit-step-' + at + '-' + Math.random().toString(36).slice(2, 9) } : undefined
  return !!commitNote({ ...parent, project: { ...parent.project, next } })
}

function saveProjectFolder(projectId: string, name: string, folderId?: string, moveId?: string) {
  const owner = knowledgeNotes.value.find(n => n.id === projectId)
  const value = name.trim()
  if (!owner?.project || !value || value.length > 60) return null
  const folders = owner.project.folders ?? []
  if (folderId && !folders.some(f => f.id === folderId)) return null
  if (folders.some(f => f.id !== folderId && f.name.toLowerCase() === value.toLowerCase())) return null
  const folder = { id: folderId || 'folder-' + crypto.randomUUID(), name: value }
  const updated = folderId ? folders.map(f => f.id === folderId ? folder : f) : [...folders, folder]
  const project = { ...owner.project, folders: updated }
  if (moveId) {
    const note = knowledgeNotes.value.find(n => n.id === moveId && !n.project)
    if (!note || !project.noteIds.includes(moveId)) return null
    project.records = { ...project.records, [moveId]: { ...recordOf(project, note), folderId: folder.id } }
  }
  return commitNote({ ...owner, project }) ? folder : null
}

function removeProjectFolder(projectId: string, folderId: string) {
  const owner = knowledgeNotes.value.find(n => n.id === projectId)
  if (!owner?.project?.folders?.some(f => f.id === folderId)) return false
  const folders = owner.project.folders.filter(f => f.id !== folderId)
  const records = { ...owner.project.records }
  // 也清理回收站中原件的旧引用，保留关联时间、类型和成果标记。
  for (const [id, record] of Object.entries(records)) {
    if (record.folderId === folderId) records[id] = { ...record, folderId: undefined }
  }
  return !!commitNote({ ...owner, project: { ...owner.project, folders, records } })
}

function moveProjectMaterial(projectId: string, id: string, folderId?: string) {
  const owner = knowledgeNotes.value.find(n => n.id === projectId)
  const note = knowledgeNotes.value.find(n => n.id === id && !n.project)
  if (!owner?.project?.noteIds.includes(id) || owner.conflict || !note) return false
  const data = owner.project
  if (folderId && !data.folders?.some(f => f.id === folderId)) return false
  const record = recordOf(data, note)
  if (record.folderId === folderId) return true
  const records = { ...data.records, [id]: { ...record, folderId } }
  return !!commitNote({ ...owner, project: { ...data, records } })
}

function changeProjectMember(projectId: string, kind: 'noteIds' | 'todoIds', id: string, add: boolean, undo?: ProjectData, folderId?: string) {
  const note = knowledgeNotes.value.find(n => n.id === projectId)
  if (!note?.project || note.conflict || id === projectId) return false
  if (add && kind === 'noteIds' && !knowledgeNotes.value.some(n => n.id === id && !n.project)) return false
  const ids = note.project[kind]
  if (folderId) {
    if (!add || kind !== 'noteIds' || !note.project.folders?.some(f => f.id === folderId)) return false
    if (ids.includes(id)) return moveProjectMaterial(projectId, id, folderId)
  }
  if (ids.includes(id) === add) return true
  const data = note.project
  const next: ProjectData = add
    ? kind === 'noteIds' ? linkRecord(data, id, '资料', folderId) : linkPlan(data, id)
    : { ...data, [kind]: ids.filter(key => key !== id) }
  if (kind === 'noteIds') {
    next.records = { ...next.records }
    if (!add || (undo && !undo.records?.[id])) delete next.records[id]
    else if (undo?.records?.[id]) {
      const record = undo.records[id]
      next.records[id] = record.folderId && !data.folders?.some(f => f.id === record.folderId)
        ? { ...record, folderId: undefined } : record
    }
  } else {
    next.planLinks = { ...next.planLinks }
    if (!add || (undo && !undo.planLinks?.[id])) delete next.planLinks[id]
    else if (undo?.planLinks?.[id]) next.planLinks[id] = undo.planLinks[id]
    if (!add && data.next?.taskId === id) next.next = undefined
    if (add && !next.next && undo?.next?.taskId === id) next.next = undo.next
  }
  return !!commitNote({ ...note, project: next })
}

function syncAttachmentBackLinks(noteId: string, attachmentIds: string[]) {
  for (const att of attachments.value) {
    const shouldLink = attachmentIds.includes(att.id)
    const hasLink = att.linkedNoteIds.includes(noteId)
    if (shouldLink && !hasLink) {
      att.linkedNoteIds.push(noteId)
    } else if (!shouldLink && hasLink) {
      att.linkedNoteIds = att.linkedNoteIds.filter(id => id !== noteId)
    }
  }
}

function duplicateKnowledgeNote(id: string): KnowledgeNote | null {
  const src = knowledgeNotes.value.find(n => n.id === id)
  if (!src) return null
  const nowStr = formatDateTimeShort(Date.now())
  const copy: KnowledgeNote = {
    ...safeClone(src),
    project: src.project ? { ...safeClone(src.project), next: undefined } : undefined,
    id: 'kn-' + Date.now(),
    title: src.title ? `${src.title}（副本）` : '无标题速记（副本）',
    pinned: false,
    createdAt: nowStr,
    updatedAt: nowStr,
    versions: [],
    conflict: null
  }
  knowledgeNotes.value.unshift(copy)
  syncAttachmentBackLinks(copy.id, copy.attachmentIds)
  selectedNoteId.value = copy.id
  return copy
}

function togglePinNote(id: string): boolean {
  const target = knowledgeNotes.value.find(n => n.id === id)
  if (!target) return false
  target.pinned = !target.pinned
  return target.pinned
}

function linkNotesBidirectional(sourceId: string, targetId: string) {
  if (sourceId === targetId) return
  const a = knowledgeNotes.value.find(n => n.id === sourceId)
  const b = knowledgeNotes.value.find(n => n.id === targetId)
  if (!a || !b) return
  if (!a.linkedNoteIds.includes(targetId)) a.linkedNoteIds.push(targetId)
  if (!b.linkedNoteIds.includes(sourceId)) b.linkedNoteIds.push(sourceId)
}

function unlinkNotesBidirectional(sourceId: string, targetId: string) {
  const a = knowledgeNotes.value.find(n => n.id === sourceId)
  const b = knowledgeNotes.value.find(n => n.id === targetId)
  if (a) a.linkedNoteIds = a.linkedNoteIds.filter(id => id !== targetId)
  if (b) b.linkedNoteIds = b.linkedNoteIds.filter(id => id !== sourceId)
}

function restoreNoteVersion(noteId: string, versionId: string): boolean {
  const note = knowledgeNotes.value.find(n => n.id === noteId)
  const ver = note?.versions.find(v => v.id === versionId)
  if (!note || !ver) return false
  saveKnowledgeNote({
    id: note.id,
    title: ver.title,
    body: ver.body,
    category: note.category,
    tags: note.tags,
    archiveDate: note.archiveDate,
    pinned: note.pinned,
    sourceUrl: note.sourceUrl,
    linkedNoteIds: note.linkedNoteIds,
    attachmentIds: note.attachmentIds
  })
  return true
}

function resolveNoteConflict(noteId: string, strategy: 'keep-local' | 'use-remote' | 'merge-both'): boolean {
  const note = knowledgeNotes.value.find(n => n.id === noteId)
  if (!note || !note.conflict) return false
  const c = note.conflict
  if (strategy === 'use-remote') {
    note.title = c.remoteTitle
    note.body = c.remoteBody
  } else if (strategy === 'merge-both') {
    note.body = `${note.body}\n\n---\n### 来自「${c.remoteDevice}」的合并补充（${c.detectedAt}）\n${c.remoteBody}`
  }
  const wc = countRealCharacters(`${note.title}${note.body}`)
  note.wordCount = wc
  note.readMinutes = estimateReadMinutes(wc)
  note.excerpt = note.body.replace(/[#>*`]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 120)
  note.conflict = null
  note.syncState = currentWorkspace.value === 'local' ? 'local-only' : 'synced'
  note.updatedAt = formatDateTimeShort(Date.now())
  return true
}

function batchUpdateNotes(
  ids: string[],
  action: { category?: string; archiveDate?: string; appendTag?: string }
) {
  const idSet = new Set(ids)
  if (action.category && !knowledgeCategories.value.includes(action.category)) {
    knowledgeCategories.value.push(action.category)
  }
  for (const n of knowledgeNotes.value) {
    if (!idSet.has(n.id)) continue
    if (action.category) n.category = action.category
    if (action.archiveDate) n.archiveDate = action.archiveDate
    if (action.appendTag && !n.tags.includes(action.appendTag)) {
      n.tags.push(action.appendTag)
    }
    n.updatedAt = formatDateTimeShort(Date.now())
  }
}

function pushTrashEntry(entry: Omit<TrashEntry, 'id' | 'deletedAt' | 'deletedDate'>) {
  const nowStr = formatDateTimeShort(Date.now())
  trashItems.value.unshift({
    ...entry,
    id: 'tr-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    deletedAt: nowStr,
    deletedDate: getLocalTodayStr()
  })
}

function recycleNote(id: string): KnowledgeNote | null {
  const idx = knowledgeNotes.value.findIndex(n => n.id === id)
  if (idx < 0) return null
  const [removed] = knowledgeNotes.value.splice(idx, 1)
  pushTrashEntry({
    kind: 'note',
    originalId: removed.id,
    title: getNoteDisplayTitle(removed),
    summary: removed.project ? removed.project.noteIds.length + ' 份资料 · ' + removed.project.todoIds.length + ' 项计划' : removed.excerpt,
    sourceLabel: `我的知识库 · ${removed.category}`,
    relationHint: removed.project ? '保留原件、计划和子项目，恢复后重新关联' : `含 ${removed.tags.length} 个标签 · ${removed.attachmentIds.length} 个附件引用 · ${removed.linkedNoteIds.length} 条关联`,
    retentionRule: 'note-policy',
    payload: safeClone(removed)
  })
  if (selectedNoteId.value === id) {
    selectedNoteId.value = knowledgeNotes.value[0]?.id ?? ''
  }
  return removed
}

function moveNotesToTrash(notes:KnowledgeNote[]) {
  if (!notes.length || notes.some(n => !knowledgeNotes.value.includes(n) || n.conflict)) return false
  const before = knowledgeNotes.value.slice()
  const selected = selectedNoteId.value
  const count = trashItems.value.length
  for (const n of notes) recycleNote(n.id)
  if (persistKnowledgeSpace()) return true
  knowledgeNotes.value = before
  selectedNoteId.value = selected
  trashItems.value.splice(0,trashItems.value.length-count)
  return false
}

function moveNoteToTrash(id:string) {
  const note = knowledgeNotes.value.find(n=>n.id===id)
  return note && moveNotesToTrash([note]) ? note : null
}

function recycleAttachment(removed: AttachmentFile) {
  pushTrashEntry({
    kind: 'attachment',
    originalId: removed.id,
    title: removed.fileName,
    summary: `${Math.max(1, Math.round(removed.sizeBytes / 1024))} KB · ${removed.mimeType}`,
    sourceLabel: '附件管理',
    relationHint: removed.linkedNoteIds.length > 0 ? `移入前曾被 ${removed.linkedNoteIds.length} 篇笔记引用` : '无活跃笔记引用',
    retentionRule: 'manual-only',
    payload: safeClone(removed)
  })
}

function moveAttachmentsToTrash(files:AttachmentFile[]) {
  const ids = new Set(files.map(a=>a.id))
  if (!ids.size || ids.size !== files.length || files.some(a=>!attachments.value.includes(a))) return false
  const linked = knowledgeNotes.value.filter(n=>n.attachmentIds.some(id=>ids.has(id)))
  if (linked.some(n=>n.conflict)) return false
  const previous = attachments.value
  const links = linked.map(n=>n.attachmentIds)
  const count = trashItems.value.length
  for (const file of files) recycleAttachment(file)
  attachments.value = previous.filter(a=>!ids.has(a.id))
  for (const n of linked) n.attachmentIds = n.attachmentIds.filter(id=>!ids.has(id))
  if (persistKnowledgeSpace()) return true
  attachments.value = previous
  linked.forEach((n,i)=>{ n.attachmentIds = links[i] })
  trashItems.value.splice(0,trashItems.value.length-count)
  return false
}

function moveAttachmentToTrash(id:string) {
  const file = attachments.value.find(a=>a.id === id)
  return file && moveAttachmentsToTrash([file]) ? file : null
}

interface ImportTarget {
  noteId?: string
  projectId?: string
  folderId?: string
  attachmentOnly?: boolean
}

function attachMaterial(att:AttachmentFile, target:ImportTarget) {
  if (target.attachmentOnly) return persistKnowledgeSpace() ? {fileId:att.id, noteId:''} : null
  if (target.noteId) {
    const note = knowledgeNotes.value.find(n => n.id === target.noteId)
    if (!note || note.conflict) return null
    if (note.attachmentIds.includes(att.id)) return {fileId:att.id, noteId:note.id}
    const saved = commitNote({ ...note, attachmentIds:[...note.attachmentIds,att.id] })
    return saved ? {fileId:att.id, noteId:saved.id} : null
  }
  const saved = commitNote({
    title:att.fileName, body:'', category:'收集箱', archiveDate:getLocalTodayStr(),
    tags:[], attachmentIds:[att.id]
  },target.projectId,'资料',target.folderId)
  return saved ? {fileId:att.id,noteId:saved.id} : null
}

function reuseMaterial(id:string, target:ImportTarget) {
  const att = attachments.value.find(a=>a.id === id)
  if (!att) return null
  const existing = knowledgeNotes.value.find(n=>!n.project && n.attachmentIds.includes(id))
  if (!target.noteId && existing) {
    if (target.projectId && !changeProjectMember(target.projectId,'noteIds',existing.id,true,undefined,target.folderId)) return null
    return {fileId:id,noteId:existing.id}
  }
  return attachMaterial(att,target)
}

function materialRecord(id:string,file:File,checksum:string,hasCover:boolean):AttachmentFile {
  const kind=classify(file.name,file.type)
  return {
    id, fileName:file.name, mimeType:file.type || 'application/octet-stream',
    fileType:kind, sizeBytes:file.size, uploadedAt:formatDateTimeShort(Date.now()),
    uploadDate:getLocalTodayStr(), linkedNoteIds:[], syncStatus:'ready',
    previewSupported:kind !== 'other', checksum, localCopy:true, hasCover
  }
}

async function importMaterial(file:File, checksum:string, target:ImportTarget, ws:WorkspaceId, repairId?:string) {
  const old = repairId ? attachments.value.find(a=>a.id === repairId) : undefined
  if (currentWorkspace.value !== ws || (repairId && (!old || !old.localCopy || old.checksum !== checksum))) {
    throw new Error('资料空间已改变或文件内容不符，未写入。')
  }
  const id = repairId ?? 'att-' + crypto.randomUUID()
  const key = fileKey(ws,id)
  const kind = classify(file.name,file.type)
  const cover = await makeCover(file,kind)
  if (ws !== currentWorkspace.value || (old && !attachments.value.includes(old))) throw new Error('目标附件已变化，请重新打开。')
  await storeFile(key,file,cover)
  try {
    if (currentWorkspace.value !== ws) throw new Error('资料空间已切换，导入已取消。')
    if (old) {
      if (!attachments.value.includes(old)) throw new Error('目标附件已移出。')
      old.syncStatus = 'ready'
      old.hasCover = !!cover
      return {fileId:id,noteId:''}
    }
    const item=materialRecord(id,file,checksum,!!cover)
    attachments.value.unshift(item)
    const saved = attachMaterial(item,target)
    if (!saved) throw new Error('资料未保存，请检查本机存储空间或笔记冲突后重试。')
    return saved
  } catch (error) {
    if (!old && currentWorkspace.value === ws) attachments.value = attachments.value.filter(a=>a.id !== id)
    // 补回的是已有 ID 的已校验原件。并发删除可能已将其移入回收站。
    if (!old) await removeFiles([key])
    throw error
  }
}

function linkAttachmentToNote(attachmentId: string, noteId: string) {
  const att = attachments.value.find(a => a.id === attachmentId)
  const note = knowledgeNotes.value.find(n => n.id === noteId)
  if (!att || !note) return
  if (!att.linkedNoteIds.includes(noteId)) att.linkedNoteIds.push(noteId)
  if (!note.attachmentIds.includes(attachmentId)) note.attachmentIds.push(attachmentId)
}

function unlinkAttachmentFromNote(attachmentId: string, noteId: string) {
  const att = attachments.value.find(a => a.id === attachmentId)
  const note = knowledgeNotes.value.find(n => n.id === noteId)
  if (att) att.linkedNoteIds = att.linkedNoteIds.filter(id => id !== noteId)
  if (note) note.attachmentIds = note.attachmentIds.filter(id => id !== attachmentId)
}

function saveBookmark(input: Omit<WebBookmark, 'id' | 'createdAt' | 'domain' | 'status'> & { id?: string }): WebBookmark {
  const trimmedUrl = input.url.trim()
  let domain = '未填写有效网址'
  let status: WebBookmark['status'] = 'no-url'
  if (trimmedUrl) {
    try {
      const parsed = new URL(trimmedUrl.startsWith('http') ? trimmedUrl : `https://${trimmedUrl}`)
      domain = parsed.hostname
      status = 'valid'
    } catch {
      domain = trimmedUrl
      status = 'broken'
    }
  }
  if (input.id) {
    const idx = bookmarks.value.findIndex(b => b.id === input.id)
    if (idx >= 0) {
      const updated: WebBookmark = {
        ...bookmarks.value[idx],
        ...input,
        url: trimmedUrl,
        domain,
        status
      }
      bookmarks.value[idx] = updated
      return updated
    }
  }
  const created: WebBookmark = {
    id: 'bm-' + Date.now(),
    name: input.name.trim() || domain,
    domain,
    url: trimmedUrl,
    description: input.description.trim(),
    noteBody: input.noteBody.trim(),
    category: input.category || '效率工具',
    tags: [...new Set(input.tags.map(t => t.trim()).filter(Boolean))],
    createdAt: getLocalTodayStr(),
    status,
    linkedNoteId: input.linkedNoteId ?? null,
    pinned: !!input.pinned
  }
  bookmarks.value.unshift(created)
  return created
}

function deleteBookmark(id: string) {
  bookmarks.value = bookmarks.value.filter(b => b.id !== id)
}

function togglePinBookmark(id: string) {
  const target = bookmarks.value.find(b => b.id === id)
  if (target) target.pinned = !target.pinned
}

function saveSearchFilter(filter: Omit<SavedSearchFilter, 'id' | 'order'>): SavedSearchFilter {
  const created: SavedSearchFilter = {
    ...safeClone(filter),
    id: 'sf-' + Date.now(),
    order: savedFilters.value.length + 1
  }
  savedFilters.value.unshift(created)
  return created
}

function togglePinSavedFilter(id: string) {
  const target = savedFilters.value.find(f => f.id === id)
  if (target) target.pinned = !target.pinned
}

function moveSavedFilterOrder(id: string, delta: -1 | 1) {
  const idx = savedFilters.value.findIndex(f => f.id === id)
  const targetIdx = idx + delta
  if (idx < 0 || targetIdx < 0 || targetIdx >= savedFilters.value.length) return
  const arr = [...savedFilters.value]
  const [item] = arr.splice(idx, 1)
  arr.splice(targetIdx, 0, item)
  arr.forEach((f, i) => {
    f.order = i + 1
  })
  savedFilters.value = arr
}

function removeSavedFilter(id: string) {
  savedFilters.value = savedFilters.value.filter(f => f.id !== id)
}

function createCategory(name: string): boolean {
  const trimmed = name.trim()
  if (!trimmed || knowledgeCategories.value.includes(trimmed)) return false
  knowledgeCategories.value.push(trimmed)
  return true
}

function renameCategory(oldName: string, newName: string): number {
  const trimmed = newName.trim()
  if (!trimmed || oldName === '收集箱' || oldName === trimmed) return 0
  knowledgeCategories.value = knowledgeCategories.value.map(c => (c === oldName ? trimmed : c))
  let count = 0
  for (const n of knowledgeNotes.value) {
    if (n.category === oldName) {
      n.category = trimmed
      count += 1
    }
  }
  return count
}

function renameTag(oldTag: string, newTag: string): number {
  const trimmed = newTag.trim()
  if (!oldTag || !trimmed || oldTag === trimmed) return 0
  let count = 0
  for (const n of knowledgeNotes.value) {
    if (n.tags.includes(oldTag)) {
      n.tags = [...new Set(n.tags.map(t => (t === oldTag ? trimmed : t)))]
      count += 1
    }
  }
  return count
}

function removeTag(tag: string): number {
  if (!tag) return 0
  let count = 0
  for (const n of knowledgeNotes.value) {
    if (n.tags.includes(tag)) {
      n.tags = n.tags.filter(t => t !== tag)
      count += 1
    }
  }
  return count
}

function importCustomTemplates(items: Omit<ReviewTemplate, 'id' | 'createdAt' | 'isBuiltin'>[]): number {
  let added = 0
  for (const tpl of items) {
    if (!tpl.name?.trim() || !Array.isArray(tpl.sections)) continue
    saveCustomTemplate(tpl)
    added += 1
  }
  return added
}

function localKeys(items: TrashEntry[], active: AttachmentFile[] = []) {
  return [...active,...items.filter(i=>i.kind === 'attachment').map(i=>i.payload as AttachmentFile)]
    .filter(a=>a?.localCopy).map(a=>fileKey(currentWorkspace.value,a.id))
}

async function permanentlyDeleteTrashItems(ids: string[], queuePurge?: (ids:string[])=>boolean) {
  const set = new Set(ids)
  const before = trashItems.value
  const keys = localKeys(before.filter(item=>set.has(item.id) && !attachments.value.some(a=>a.id===item.originalId)))
  trashItems.value = trashItems.value.filter(item => !set.has(item.id))
  if (!persistKnowledgeSpace()) { trashItems.value = before; return false }
  if (queuePurge && !queuePurge(ids)) {
    trashItems.value=before
    persistKnowledgeSpace()
    return false
  }
  try { await removeFiles(keys); return true }
  catch {
    if (keys[0]?.startsWith(currentWorkspace.value + ':')) {
      trashItems.value = [...before.filter(item=>set.has(item.id)),...trashItems.value]
      persistKnowledgeSpace()
    }
    return false
  }
}

function takeTrashItemForRestore(id: string): TrashEntry | null {
  const idx = trashItems.value.findIndex(item => item.id === id)
  if (idx < 0) return null
  const [item] = trashItems.value.splice(idx, 1)
  if (item.kind === 'note') {
    const note = safeClone(item.payload as KnowledgeNote)
    // 附件先被移走、又先恢复时，唯一保留下来的关系在附件一侧。
    for (const att of attachments.value) {
      if (att.linkedNoteIds.includes(note.id) && !note.attachmentIds.includes(att.id)) note.attachmentIds.push(att.id)
    }
    knowledgeNotes.value.unshift(note)
    syncAttachmentBackLinks(note.id, note.attachmentIds)
  } else if (item.kind === 'attachment') {
    const att = safeClone(item.payload as AttachmentFile)
    attachments.value.unshift(att)
    for (const n of knowledgeNotes.value) {
      if (att.linkedNoteIds.includes(n.id) && !n.attachmentIds.includes(att.id)) n.attachmentIds.push(att.id)
    }
    // 不按当前列表重建全部引用，仍在回收站的笔记要等其恢复后重新关联。
    const links = new Set(att.linkedNoteIds)
    for (const n of knowledgeNotes.value) if (n.attachmentIds.includes(att.id)) links.add(n.id)
    att.linkedNoteIds = [...links]
  }
  return item
}

function saveCustomTemplate(tpl: Omit<ReviewTemplate, 'id' | 'createdAt' | 'isBuiltin'> & { id?: string }): ReviewTemplate {
  if (tpl.id) {
    const idx = customTemplates.value.findIndex(t => t.id === tpl.id)
    if (idx >= 0) {
      const updated: ReviewTemplate = { ...customTemplates.value[idx], ...safeClone(tpl), isBuiltin: false }
      customTemplates.value[idx] = updated
      return updated
    }
  }
  const created: ReviewTemplate = {
    ...safeClone(tpl),
    id: 'tpl-custom-' + Date.now(),
    isBuiltin: false,
    createdAt: getLocalTodayStr()
  }
  customTemplates.value.unshift(created)
  return created
}

function deleteCustomTemplate(id: string) {
  customTemplates.value = customTemplates.value.filter(t => t.id !== id)
}

function resetKnowledgeSpace(todayStr: string) {
  captureDraft.reset()
  const keys = localKeys(trashItems.value,attachments.value)
  const seed = createKnowledgeSeedData(todayStr, currentWorkspace.value)
  knowledgeCategories.value = seed.categories
  knowledgeNotes.value = seed.knowledgeNotes
  bookmarks.value = seed.bookmarks
  attachments.value = seed.attachments
  positions.value = []
  trashItems.value = seed.trashItems
  if (persistKnowledgeSpace()) void removeFiles(keys).catch(()=>{ lastStorageError.value = '旧附件副本清理失败' })
  savedFilters.value = seed.savedFilters
  customTemplates.value = []
  accountSync.value = seed.accountSync
  lanSync.value = seed.lanSync
  selectedNoteId.value = seed.knowledgeNotes[0]?.id ?? ''
  clearNoteDraft()
  projectDrafts.reset()
}

function clearKnowledgeSpace() {
  captureDraft.reset()
  const keys = localKeys(trashItems.value,attachments.value)
  knowledgeNotes.value = []
  bookmarks.value = []
  attachments.value = []
  positions.value = []
  trashItems.value = []
  if (persistKnowledgeSpace()) void removeFiles(keys).catch(()=>{ lastStorageError.value = '旧附件副本清理失败' })
  savedFilters.value = []
  selectedNoteId.value = ''
  clearNoteDraft()
  projectDrafts.reset()
}

export function useKnowledgeWorkspace() {
  return {
    captureDraft, captureFiles, organizeInbox,
    persistKnowledgeSpace,
    mergeBackupNotes,
    currentWorkspace,
    currentWorkspaceInfo,
    knowledgeCategories,
    knowledgeNotes,
    bookmarks,
    attachments,
    positions,
    trashItems,
    savedFilters,
    customTemplates,
    accountSync,
    lanSync,
    selectedNoteId,
    selectedNote,
    lastReadNoteId,
    lastReadNote,
    markLastReadNote,
    noteNavTrail,
    noteDraftMeta, noteDrafts, readNoteDraft,
    lastStorageError,
    simulatedReadError,
    triggerSimulatedReadError,
    triggerSimulatedDeleteConflict,
    inboxNotesCount,
    pinnedNotesCount,
    conflictNotesCount,
    attachmentReferences, orphanAttachments, orphanAttachmentsCount,
    switchWorkspace,
    getNoteDisplayTitle,
    readNewDraft,
    saveNoteDraft,
    clearNoteDraft,
    saveKnowledgeNote,
    commitNote,
    captureNote,
    createProject,
    projectDrafts, closeProjectCycle, reopenProject, moveNotesToTrash,
    saveProjectFolder,
    removeProjectFolder,
    moveProjectMaterial,
    setProjectResult,
    setProjectStep,
    changeProjectMember,
    duplicateKnowledgeNote,
    togglePinNote,
    linkNotesBidirectional,
    unlinkNotesBidirectional,
    restoreNoteVersion,
    resolveNoteConflict,
    batchUpdateNotes,
    pushTrashEntry,
    moveNoteToTrash,
    moveAttachmentToTrash, moveAttachmentsToTrash,
    importMaterial,
    reuseMaterial,
    linkAttachmentToNote,
    unlinkAttachmentFromNote,
    saveBookmark,
    deleteBookmark,
    togglePinBookmark,
    saveSearchFilter,
    togglePinSavedFilter,
    moveSavedFilterOrder,
    removeSavedFilter,
    createCategory,
    renameCategory,
    renameTag,
    removeTag,
    permanentlyDeleteTrashItems,
    takeTrashItemForRestore,
    saveCustomTemplate,
    deleteCustomTemplate,
    importCustomTemplates,
    resetKnowledgeSpace,
    clearKnowledgeSpace
  }
}

export type { TrashObjectKind, ReviewEntry, ActionItem }
