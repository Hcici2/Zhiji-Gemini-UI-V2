import { collections, kinds, labels, portable, replaceRecord, validRow, type Kind, type Row, type Store } from './sync/records'

const names = {
  reading_progress:'positions',
  note:'knowledgeNotes',todo_habit:'todoHabits',task:'standaloneTasks',review:'reviews',
  focus_session:'focusSessions',bookmark:'bookmarks',attachment:'attachments'
} as const

export function backupContent(store:Store) {
  const data = collections(store)
  return {
    exportedAt:new Date().toISOString(),workspace:store.currentWorkspace.value,
    ...Object.fromEntries(kinds.map(kind=>[names[kind],data[kind].map(row=>portable(kind,row))]))
  }
}

// 恢复只追加，不覆盖同 ID 的既有记录、不恢复凭据或运行中的计时。
export function previewBackup(store:Store, source:unknown) {
  if (!source || typeof source !== 'object') throw new Error('请选择知己导出的备份')
  const data = source as Record<string,unknown>
  const rows = collections(store)
  const additions:{kind:Kind;row:Row}[] = []
  let supported = false
  let duplicate = 0
  const details:string[] = []
  for (const kind of kinds) {
    const list = data[names[kind]]
    if (list === undefined) continue
    supported = true
    if (!Array.isArray(list)) throw new Error(labels[kind]+'格式错误，未合并')
    const ids = new Set(rows[kind].map(item=>item.id))
    let count = 0
    for (const item of list) {
      if (!item || typeof item.id !== 'string' || !item.id.trim()) throw new Error(labels[kind]+'缺少标识，未合并')
      if (ids.has(item.id)) { duplicate++; continue }
      if (kind === 'note') item.versions ??= []
      if (!validRow(kind,item.id,item)) throw new Error(labels[kind]+'内容不完整，未合并')
      ids.add(item.id)
      additions.push({kind,row:portable(kind,item)})
      count++
    }
    if (count) details.push(labels[kind]+' '+count)
  }
  if (!supported) throw new Error('这份文件没有可识别的记录，未合并')
  return { additions, duplicate, details:details.join(' · '), workspace:store.currentWorkspace.value }
}

export function restoreBackup(store:Store, preview:ReturnType<typeof previewBackup>) {
  if (preview.workspace !== store.currentWorkspace.value) throw new Error('资料空间已变化，请重新预览')
  const rows = collections(store)
  const ids = new Set(kinds.flatMap(kind=>rows[kind].map(row=>kind+':'+row.id)))
  const additions = preview.additions.filter(a=>!ids.has(a.kind+':'+a.row.id))
  if (!additions.length) return 0
  const added = new Map<Kind,number>()
  const mode = store.dataSourceMode.value
  try {
    for (const {kind,row} of additions.slice().reverse()) {
      replaceRecord(rows[kind],kind,row.id,row)
      added.set(kind,(added.get(kind)??0)+1)
    }
    store.dataSourceMode.value = 'user'
    if (!store.persistKnowledgeSpace() || !store.persistWorkspace()) throw new Error('写入失败')
    return additions.length
  } catch {
    for (const [kind,count] of added) rows[kind].splice(0,count)
    store.dataSourceMode.value = mode
    const knowledgeOk = store.persistKnowledgeSpace()
    const workspaceOk = store.persistWorkspace()
    throw new Error(knowledgeOk && workspaceOk ? '写入失败，已回退，请检查存储后重试' : '本机存储异常，请先导出当前资料并检查可用空间')
  }
}
