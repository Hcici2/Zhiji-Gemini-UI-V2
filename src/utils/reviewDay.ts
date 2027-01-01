import type { AttachmentFile, FocusSessionLog, KnowledgeNote, TodoHabitItem } from '../types'
import { formatDateTimeShort, formatLocalDate } from './date'
import { byDay, duration } from './planTime'
import { hasNoteContent } from './today'

// 长文保存 ISO 时间，短复盘和旧记录使用本地日期时间。仅转换展示，不改变归档日。
export function reviewClock(createdAt?: string) {
  if (typeof createdAt !== 'string' || !/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(createdAt)) return ''
  return formatDateTimeShort(createdAt.replace(' ', 'T')).slice(11, 16)
}

export type Footprint = {
  key: string
  title: string
  detail: string
  source?: { kind:'plan' | 'note'; id:string }
}
export type FootprintGroup = { name:'计划' | '项目进展' | '阅读与记录'; rows:Footprint[] }

function noteTitle(note:KnowledgeNote, files:Map<string,string>) {
  const excerpt = note.excerpt?.trim()
  return note.title.trim() || (excerpt !== '暂无正文摘要' && excerpt) ||
    note.body.trim().split('\n')[0] || files.get(note.attachmentIds[0]) ||
    note.sourceUrl?.trim() || (note.project ? '未命名项目' : '阅读笔记')
}

// 复盘只读取已保存的记录。按计划 ID 合并打卡和用时，避免同时完成与计时被算作两件事。
export function reviewDay(day:string, tasks:TodoHabitItem[], logs:FocusSessionLog[],
  notes:KnowledgeNote[], attachments:AttachmentFile[]) {
  const onDay = (ms?:number) => !!ms && formatLocalDate(new Date(ms)) === day
  const groups:FootprintGroup[] = []
  const plans = new Map(tasks.map(t => [t.id,t]))
  const tracked = new Map<string,{title:string; seconds:number; outcomes:Set<string>}>()
  let total = 0
  for (const log of logs) {
    if (!log.todoId || log.conflictPending) continue
    const seconds = byDay(log)[day]
    if (!seconds) continue
    const row = tracked.get(log.todoId) ?? { title:log.taskText, seconds:0, outcomes:new Set<string>() }
    row.seconds += seconds
    total += seconds
    if (log.outcome?.trim() && onDay(log.endedAt - 1)) row.outcomes.add(log.outcome.trim())
    tracked.set(log.todoId,row)
  }
  const completed = tasks.filter(t => t.completedDates[day])
  const work:Footprint[] = []
  for (const id of new Set([...completed.map(t => t.id), ...tracked.keys()])) {
    const plan = plans.get(id)
    const time = tracked.get(id)
    const status = plan?.completedDates[day] ? (plan.kind === 'habit' ? '已打卡' : '已完成') : ''
    work.push({ key:'plan:' + id, title:plan?.title || time?.title || '已删除的计划',
      detail:[status, time && duration(time.seconds), ...(time?.outcomes ?? [])].filter(Boolean).join(' · '),
      source:plan ? {kind:'plan',id} : undefined })
  }
  if (work.length) groups.push({name:'计划',rows:work})

  const files = new Map(attachments.map(f=>[f.id,f.fileName]))
  const valid = notes.filter(hasNoteContent)
  const byId = new Map(valid.map(n=>[n.id,n]))
  const projects:Footprint[] = []
  const inProject = new Set<string>()
  for (const owner of valid) {
    const project = owner.project
    if (!project) continue
    const changes:string[] = []
    for (const id of new Set(project.noteIds)) {
      const record = project.records?.[id]
      const note = byId.get(id)
      if (!note || !record || note.project) continue
      const result = onDay(record.resultAt)
      if (!result && !onDay(record.at)) continue
      changes.push((result ? '成果' : record.kind) + ' · ' + noteTitle(note,files))
      inProject.add(id)
    }
    const next = project.next
    if (next && onDay(next.at)) changes.push('下一步 · ' + next.text)
    for (const id of project.todoIds) {
      const plan = plans.get(id)
      if (!plan || !onDay(project.planLinks?.[id]) || (next?.taskId === id && onDay(next.at))) continue
      changes.push('关联计划 · ' + plan.title)
    }
    if (!changes.length && owner.createdAt.slice(0,10) === day) changes.push('新建项目')
    if (changes.length) projects.push({ key:'project:' + owner.id, title:noteTitle(owner,files),
      detail:changes.join('，'), source:{kind:'note',id:owner.id} })
  }
  if (projects.length) groups.push({name:'项目进展', rows:projects})

  const reading:Footprint[] = []
  for (const note of valid) {
    if (note.project) continue
    const marks = note.marks?.filter(m=>onDay(m.createdAt)) ?? []
    const added = note.archiveDate === day && !inProject.has(note.id)
    const opened = note.lastViewedAt?.slice(0,10) === day
    // progressAt 还会因编辑和整理而变化，不能据此推断用户阅读过资料。
    if (!marks.length && !added && (!opened || inProject.has(note.id))) continue
    const status = marks.length ? '阅读笔记 ' + marks.length + ' 条' :
      added ? note.tags.includes('速记') ? '速记' : '归档' : '打开过'
    reading.push({ key:'note:' + note.id, title:noteTitle(note,files),
      detail:marks.length ? status + ' · ' + marks[0].text : status,
      source:{kind:'note', id:note.id} })
  }
  if (reading.length) groups.push({name:'阅读与记录', rows:reading})
  return { groups, completed:completed.length, total }
}

export function footprintText(group:FootprintGroup, row:Footprint) {
  return group.name + ' · ' + row.title + '（' + row.detail + '）'
}

export type DayReflection = { date:string; question?:string; tomorrow?:string; quotes?:string[] }
export function reflectionSections(body:string, extras?:DayReflection) {
  const parts = [
    {heading:'今天的记录', paragraphs:body.trim().split(/\n+/)},
    {heading:'遇到的问题', paragraphs:[extras?.question?.trim() || '']},
    {heading:'明天想做', paragraphs:[extras?.tomorrow?.trim() || '']},
    {heading:'当天足迹', paragraphs:extras?.quotes ?? []}
  ]
  return parts.map(s => ({ ...s, paragraphs:s.paragraphs.filter(p=>p.trim()) }))
    .filter(s => s.paragraphs.length)
}
