import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'
import { createDemoSeedData } from '../mock/demoSeedService'
import { createKnowledgeSeedData } from '../mock/knowledgeSeedService'
import { safeClone } from '../storageService'
import { validClosures } from '../../utils/project'
import type { useZhijiStore } from '../../store/useZhijiStore'
import type { SyncEntityType } from '../storage/types'

export type Store = ReturnType<typeof useZhijiStore>
export type Row = { id: string } & Record<string, unknown>
export const labels = {
  reading_progress:'阅读进度',
  note:'资料或项目', todo_habit:'计划', review:'复盘', focus_session:'用时', task:'任务', bookmark:'收藏', attachment:'附件信息'
} satisfies Partial<Record<SyncEntityType, string>>
export type Kind = keyof typeof labels
export const kinds = Object.keys(labels) as Kind[]
export const keyOf = (kind:Kind, id:string) => kind + ':' + id

// 演示集有固定 ID，日期却会随安装日变化。避免它在两台设备间产生伪冲突。
let examples: Set<string> | undefined
export function isExample(kind: Kind, id: string) {
  if (!examples) {
    const plans = createDemoSeedData('2026-01-01')
    const kb = createKnowledgeSeedData('2026-01-01')
    examples = new Set<string>()
    const samples = { note:kb.knowledgeNotes, attachment:kb.attachments, bookmark:kb.bookmarks,reading_progress:[],
      todo_habit:plans.todoHabits, review:plans.reviews, task:plans.standaloneTasks, focus_session:plans.focusSessions }
    for (const type of kinds) for (const row of samples[type]) examples.add(keyOf(type,row.id))
  }
  return examples.has(keyOf(kind,id))
}

export function collections(store: Store) {
  return {
    note:store.knowledgeNotes.value, todo_habit:store.todoHabits.value, review:store.reviews.value,
    reading_progress:store.positions.value,
    focus_session:store.focusSessions.value, task:store.standaloneTasks.value,
    bookmark:store.bookmarks.value, attachment:store.attachments.value
  } as unknown as Record<Kind,Row[]>
}

export function portable(kind: Kind, row: Row): Row {
  const data = safeClone(row)
  if (kind==='focus_session' && data.localOverlap) {
    delete data.localOverlap
    delete data.conflictPending
  }
  if (kind === 'note') {
    delete data.syncState
    delete data.lastViewedAt
    delete data.progressAt
  }
  if (kind === 'attachment') {
    for (const field of ['hasCover','localCopy','syncStatus','previewDataUrl','previewText']) delete data[field]
  }
  return data
}

const encoder = new TextEncoder()
export function fingerprint(row: Row | null) {
  if (!row) return ''
  return bytesToHex(sha256(encoder.encode(JSON.stringify(row))))
}

export function validRow(kind:Kind, id:string, row:Record<string, unknown> | null): row is Row {
  if (!row || row.id !== id) return false
  const str = (key:string) => typeof row[key] === 'string'
  const arrays = (...keys:string[]) => keys.every(key=>Array.isArray(row[key]))
  switch (kind) {
    case 'reading_progress': return str('fileId') && str('checksum') && typeof row.value==='number' &&
      Number.isSafeInteger(row.value) && row.value>=0 && Number.isSafeInteger(row.updatedAt)
    case 'note': return str('title') && str('body') && str('archiveDate') && str('category') && str('createdAt') && str('updatedAt')
      && arrays('tags','attachmentIds','linkedNoteIds','versions')
      && ['tags','attachmentIds','linkedNoteIds'].every(key=>(row[key] as unknown[]).every(v=>typeof v==='string'))
      && (!row.project || (Array.isArray((row.project as Row).noteIds) && Array.isArray((row.project as Row).todoIds)
        && validClosures((row.project as Row).closures)))
    case 'review': return str('title') && str('date') && arrays('sections','tags','actions')
      && (row.sections as Row[]).every(section=>section && Array.isArray(section.paragraphs))
    case 'todo_habit': return str('title') && str('startDate') && !!row.completedDates && typeof row.completedDates === 'object'
    case 'task': return str('text') && typeof row.done === 'boolean'
    case 'focus_session': return str('date') && str('taskText') && Number.isFinite(row.effectiveSeconds) && Number.isFinite(row.startedAt)
      && (row.countAlongside===undefined || (Array.isArray(row.countAlongside) && row.countAlongside.every(s=>typeof s==='string')))
      && Number.isFinite(row.endedAt) && (row.segments === undefined || (Array.isArray(row.segments)
        && row.segments.every(seg=>seg && Number.isFinite(seg.start) && Number.isFinite(seg.end) && seg.start<=seg.end)))
    case 'bookmark': return str('name') && str('url') && arrays('tags')
    case 'attachment': return str('fileName') && str('checksum') && Array.isArray(row.linkedNoteIds)
      && row.linkedNoteIds.every(id=>typeof id==='string') && Number.isFinite(row.sizeBytes)
  }
}

export function replaceRecord(rows:Row[], kind:Kind, id:string, data:Row | null, recycled?:Row) {
  const i = rows.findIndex(r=>r.id === id)
  if (!data) {
    if (i >= 0) rows.splice(i,1)
    return
  }
  const row = portable(kind,data)
  const old = rows[i] ?? (recycled?.id===id ? recycled : undefined)
  if (kind === 'note') {
    row.syncState = 'synced'
    if (old?.lastViewedAt) row.lastViewedAt = old.lastViewedAt
    if (old?.progressAt) row.progressAt = old.progressAt
  }
  if (kind === 'attachment') {
    const exists = old?.checksum === row.checksum && old?.localCopy
    // 本机 IndexedDB 中可能尚无原件。沿用阅读器已有的按校验值补回机制。
    row.localCopy = true
    row.syncStatus = exists ? old.syncStatus : 'missing'
    row.hasCover = !!(exists && old.hasCover)
  }
  if (i >= 0) rows[i] = row
  else rows.unshift(row)
}
