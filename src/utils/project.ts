import type { FocusSessionLog, KnowledgeNote, ProjectCloseout, ProjectData, ProjectRecordKind, TodoHabitItem } from '../types'
import { duration } from './planTime'

export type ProjectNote = KnowledgeNote & { project: ProjectData }
export function isProject(note: KnowledgeNote): note is ProjectNote {
  return !!note.project
}

export function isArchived(note?: KnowledgeNote) {
  const history = note?.project?.closures
  return !!history?.length && !history[history.length-1].reopenedAt
}

export function validClosures(value:unknown) {
  return value === undefined || (Array.isArray(value) && value.every((row,i) =>
    row && Number.isFinite(row.at) && typeof row.summary === 'string' &&
    (row.totals === undefined || ['materials','results','plans','seconds'].every(key=>
      Number.isFinite(row.totals?.[key]) && row.totals[key] >= 0)) &&
    (Number.isFinite(row.reopenedAt) || (row.reopenedAt === undefined && i === value.length-1))))
}

export function localStamp(value: string) {
  return Date.parse(value.replace(' ', 'T')) || 0
}

export function recordOf(project: ProjectData, note: KnowledgeNote) {
  return project.records?.[note.id] ?? {
    kind: note.tags.includes('速记') ? '进展' : '资料',
    at: localStamp(note.createdAt)
  }
}

export function linkRecord(data: ProjectData, id: string, kind: ProjectRecordKind, folderId?: string): ProjectData {
  return {
    ...data, noteIds: [id, ...data.noteIds],
    records: { ...data.records, [id]: { kind, at: Date.now(), folderId } }
  }
}

export function projectCounts(materials: number, tasks: number) {
  return [materials && materials + ' 份资料', tasks && tasks + ' 项计划'].filter(Boolean).join(' · ')
}

export function closeoutLabel(totals:ProjectCloseout['totals']) {
  if (!totals) return ''
  const {materials,plans,results,seconds} = totals
  return [projectCounts(materials,plans), results && results+' 项成果', seconds && '投入 '+duration(seconds)]
    .filter(Boolean).join(' · ')
}

export function linkPlan(data: ProjectData, id: string): ProjectData {
  return {
    ...data, todoIds: [id, ...data.todoIds],
    planLinks: { ...data.planLinks, [id]: Date.now() }
  }
}

type EventSource = { key: string; at: number; sources: ProjectNote[] }
export type ProjectEvent = EventSource & (
  | { kind: ProjectRecordKind | '成果'; note: KnowledgeNote }
  | { kind: '计划'; task: TodoHabitItem }
  | { kind: '用时'; task?: TodoHabitItem; log: FocusSessionLog }
)

// 汇总时按原件、计划和用时的 ID 去重。成果是一条独立事件，不增加资料数。
export function projectFeed(scope: ProjectNote[], notes: KnowledgeNote[], plans: TodoHabitItem[], logs: FocusSessionLog[]) {
  const byId = new Map(notes.map(note => [note.id, note]))
  const planById = new Map(plans.map(plan => [plan.id, plan]))
  const events = new Map<string, ProjectEvent>()
  const files = new Set<string>()
  const owners = new Map<string, ProjectNote[]>()
  let total = 0
  function insert(event: ProjectEvent) {
    const prev = events.get(event.key)
    if (prev) {
      if (!prev.sources.includes(event.sources[0])) prev.sources.push(event.sources[0])
      // 同一原件在多处可用，优先展示有标记的过程记录。
      if (prev.kind === '资料' && event.kind !== '资料' && 'note' in event) {
        events.set(event.key, { ...event, sources: prev.sources })
      }
    } else events.set(event.key, event)
  }
  for (const owner of scope) {
    const data = owner.project
    for (const id of data.noteIds) {
      const note = byId.get(id)
      if (!note || note.project) continue
      const rec = recordOf(data, note)
      note.attachmentIds.forEach(file => files.add(file))
      insert({ key: 'note-' + id, at: rec.at, kind: rec.kind, note, sources: [owner] })
      if (rec.resultAt) {
        insert({ key: 'result-' + id, at: rec.resultAt, kind: '成果', note, sources: [owner] })
      }
    }
    for (const id of data.todoIds) {
      const sources = owners.get(id) ?? []
      if (!sources.includes(owner)) sources.push(owner)
      owners.set(id, sources)
      const task = planById.get(id)
      if (task) insert({ key: 'plan-' + id, at: data.planLinks?.[id] ?? localStamp(task.createdAt),
        kind: '计划', task, sources: [owner] })
    }
  }
  for (const log of logs) {
    if (!log.todoId || log.conflictPending || events.has('log-' + log.id)) continue
    const sources = owners.get(log.todoId)
    if (!sources) continue
    total += log.effectiveSeconds
    insert({ key: 'log-' + log.id, kind: '用时', task: planById.get(log.todoId), log, at: log.endedAt, sources })
  }
  const timeline = [...events.values()].sort((a,b) => b.at - a.at)
  const materials = timeline.filter(e => 'note' in e && e.kind !== '成果')
  const tasks = timeline.filter(e => e.kind === '计划')
  const results = timeline.filter(e => e.kind === '成果')
  const latest = timeline.find(e => e.kind === '用时' ? e.log.outcome || e.log.nextStep :
    e.kind !== '资料' && e.kind !== '计划')
  return { timeline, materials, tasks, results, total, files: files.size, latest }
}
