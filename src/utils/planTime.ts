import type { FocusSessionLog, WorkSegment, ReviewPeriod } from '../types'
import { formatLocalDate, splitSessionSecondsByDate, getWeekStartStr, shiftDateStr } from './date'

export function clock(seconds: number) {
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(n => String(n).padStart(2, '0')).join(':')
}

export function duration(seconds: number) {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor(seconds / 60) % 60
  if (h) return h + '小时' + (m ? m + '分' : '')
  return m ? m + '分' + (seconds % 60 ? seconds % 60 + '秒' : '钟') : seconds + '秒'
}

type TimedSpan = Pick<FocusSessionLog, 'startedAt' | 'endedAt' | 'effectiveSeconds' | 'segments'>
export function byDay(log: TimedSpan) {
  if (!log.segments?.length) return splitSessionSecondsByDate(log.startedAt, log.endedAt, log.effectiveSeconds)
  const days: Record<string, number> = {}
  let counted = 0
  // Carry fractional seconds across pauses without allocating any paused time.
  for (const { start, end } of log.segments) {
    for (let at = start; at < end;) {
      const d = new Date(at)
      const next = Math.min(end, new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime())
      const date = formatLocalDate(d)
      const sec = Math.floor((counted + next - at) / 1000) - Math.floor(counted / 1000)
      if (sec) days[date] = (days[date] ?? 0) + sec
      counted += next - at
      at = next
    }
  }
  return days
}

export function segmentMs(segments: WorkSegment[]) {
  return segments.reduce((total, s) => total + s.end - s.start, 0)
}

export function periodRange(period: ReviewPeriod, date: string): [string, string] {
  const week = getWeekStartStr(date)
  switch (period) {
    case '周复盘': return [week, shiftDateStr(week, 6)]
    case '月度总结': return [date.slice(0, 7) + '-01', date.slice(0, 7) + '-31']
    case '年度复盘': return [date.slice(0, 4) + '-01-01', date.slice(0, 4) + '-12-31']
    default: return [date, date]
  }
}

export function summarize(logs: FocusSessionLog[], from: string, to: string, includeFree = false) {
  const days: Record<string, number> = {}
  const plans = new Map<string, { id: string; title: string; seconds: number }>()
  let total = 0
  let count = 0
  for (const log of logs) {
    if (log.conflictPending || (!log.todoId && !includeFree)) continue
    let amount = 0
    for (const [date, sec] of Object.entries(byDay(log))) {
      if (date < from || date > to) continue
      days[date] = (days[date] ?? 0) + sec
      amount += sec
    }
    if (!amount) continue
    count++
    total += amount
    const id = log.todoId ?? ''
    const row = plans.get(id) ?? { id, title: id ? log.taskText : '其他专注', seconds: 0 }
    row.seconds += amount
    plans.set(id, row)
  }
  return { days, total, count, rows: [...plans.values()].sort((a, b) => b.seconds - a.seconds) }
}
