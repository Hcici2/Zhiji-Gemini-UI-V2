import type { KnowledgeNote, TodoHabitItem } from '../types'
import { isArchived } from './project'

export function hasNoteContent(note: KnowledgeNote) {
  return !!(note.title.trim() || note.body.trim() || note.sourceUrl?.trim() ||
    note.attachmentIds.length || note.marks?.length || note.project)
}

// 沿用最近访问 / 保存顺序。旧库没有 progressAt 时，优先上次阅读的位置。
export function recentNotes(notes: KnowledgeNote[], last?: KnowledgeNote | null) {
  const list = notes.filter(n => hasNoteContent(n) && !isArchived(n)).sort((a,b) => {
    if (a.progressAt || b.progressAt) return (b.progressAt ?? 0) - (a.progressAt ?? 0) || Number(!!b.project) - Number(!!a.project)
    return b.updatedAt.localeCompare(a.updatedAt)
  })
  if (last && !list[0]?.progressAt && list.some(n => n.id === last.id)) {
    return [last, ...list.filter(n => n.id !== last.id)].slice(0,3)
  }
  return list.slice(0,3)
}

// 长清单只在折叠时优先显示待办，展开后保持完整的时间顺序。
export function planPreview(rows: TodoHabitItem[], day: string, expanded: boolean) {
  if (expanded || rows.length <= 4) return rows
  const pending = rows.filter(t => !t.completedDates[day])
  return pending.length ? pending.slice(0,4) : []
}

export function recentPreview(steps: number, notes: number, expanded: boolean) {
  if (expanded) return { steps, notes }
  const visibleSteps = Math.min(steps,notes ? 1 : 2)
  return { steps:visibleSteps, notes:Math.min(notes,2-visibleSteps) }
}
