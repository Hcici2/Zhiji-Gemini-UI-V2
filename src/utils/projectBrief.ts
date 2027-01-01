import type { FocusSessionLog, KnowledgeNote, TodoHabitItem } from '../types'
import { formatDateTimeShort } from './date'
import { duration } from './planTime'
import { closeoutLabel, projectFeed, type ProjectNote } from './project'

export interface BriefItem {
  id: string
  title: string
  source: string
  details: string
}

// 重新取当前层的关联，不沿用父项目的汇总结果。这里只生成本机预览，不读取附件。
export function briefItems(owner:ProjectNote, notes:KnowledgeNote[], tasks:TodoHabitItem[], logs:FocusSessionLog[]) {
  if (owner.conflict) return []
  const items:BriefItem[] = []
  const data = owner.project
  for (const entry of [...(data.closures ?? [])].reverse()) {
    if (!entry.summary && !closeoutLabel(entry.totals)) continue
    items.push({id:'closure-'+entry.at,title:'结项回顾 · '+formatDateTimeShort(entry.at),source:'项目归档',
      details:[closeoutLabel(entry.totals),entry.summary].filter(Boolean).join('\n')})
  }
  const folders = new Map(data.folders?.map(f => [f.id, f.name]))
  const feed = projectFeed([owner], notes, tasks, logs)
  if (data.next) items.push({ id:'next-' + data.next.taskId, title:data.next.text, source:'下一步', details:'' })
  for (const event of feed.timeline) {
    const stamp = event.at ? formatDateTimeShort(event.at) : ''
    const id = event.key
    if ('note' in event) {
      const note = event.note
      // 同一原件只出现一次，资料夹仅列标题与出处，避免带出正文、网址和阅读批注。
      if (event.kind === '成果' || note.conflict) continue
      const rec = data.records?.[note.id]
      const folder = rec?.folderId && folders.get(rec.folderId)
      const source = [event.kind,rec?.resultAt && '成果',stamp,folder].filter(Boolean).join(' · ')
      const title = note.title.trim() || '未命名资料'
      const body = note.body.trim()
      const details = rec?.folderId ? '' : [body === title ? '' : body.startsWith(title + '\n') ? body.slice(title.length).trim() : body,
        note.sourceUrl && !body.includes(note.sourceUrl) && title !== note.sourceUrl ? note.sourceUrl : ''].filter(Boolean).join('\n')
      items.push({ id, title, source, details })
    } else if (event.kind === '计划') {
      items.push({ id, title:event.task.title, source:'计划 · ' + event.task.startDate, details:'' })
    } else {
      items.push({ id, title:event.log.taskText, source:['用时',stamp,duration(event.log.effectiveSeconds)].filter(Boolean).join(' · '),
        details:[event.log.outcome,event.log.nextStep && '下一步 · ' + event.log.nextStep].filter(Boolean).join('\n') })
    }
  }
  return items
}

export function briefText(project:string, items:BriefItem[], selected:string[]) {
  const ids = new Set(selected)
  const lines = items.filter(item => ids.has(item.id))
    .map(item => ['## ' + item.title,item.source,item.details].filter(Boolean).join('\n\n'))
  return lines.length ? ['# ' + project + ' · 项目交接', ...lines].join('\n\n') : ''
}
