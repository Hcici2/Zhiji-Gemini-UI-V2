import type { TrashEntry } from '../../types'
import { safeClone } from '../storageService'
import { fingerprint, portable, replaceRecord, validRow, type Kind, type Row, type Store } from './records'

export type TrashLink = { trashId?:string; purge?:boolean }

// 只传已同步的原版本。老回收站、本机预览和未同步的更改不会被顺带上传。
export function deletionSnapshot(store:Store, kind:Kind, id:string, digest:string) {
  const item=store.trashItems.value.find(t=>t.kind===kind && t.originalId===id)
  if (!item) return null
  const payload=portable(kind,item.payload as unknown as Row)
  if (fingerprint(payload)!==digest) return null
  return {recycled:{...safeClone(item),payload}}
}

export function mergeTrash(store:Store, kind:Kind, id:string, previous:TrashLink|undefined,
                           incoming:unknown, local:Row|null):TrashLink {
  const items=store.trashItems.value
  const entry=incoming as TrashEntry|undefined
  if (previous?.trashId && previous.trashId!==entry?.id) {
    const i=items.findIndex(t=>t.id===previous.trashId && t.kind===kind && t.originalId===id)
    if (i>=0) items.splice(i,1)
  }
  if (!entry || !['note','review','task','attachment','todo_habit','focus_session'].includes(kind) || entry.kind!==kind ||
      entry.originalId!==id || typeof entry.id!=='string' || !entry.id.startsWith('tr-') ||
      typeof entry.title!=='string' || typeof entry.deletedAt!=='string') return {}
  const payload=entry.payload as unknown as Row
  if (!validRow(kind,id,payload)) return {}
  if (!items.some(t=>t.id===entry.id)) {
    const rows:Row[]=local?[local]:[]
    replaceRecord(rows,kind,id,payload)
    items.unshift({...safeClone(entry),payload:rows[0] as unknown as TrashEntry['payload']})
  }
  return {trashId:entry.id}
}
