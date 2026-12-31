import type { FocusSessionLog, WorkSegment } from '../types'
import { segmentMs } from './planTime'

// 新记录按有效片段判断。旧记录如果只知道暂停总量，不能推算暂停发生的时刻。
function work(log:FocusSessionLog):WorkSegment[] {
  return log.segments?.length ? log.segments : [{start:log.startedAt,end:log.endedAt}]
}
function precise(log:FocusSessionLog) {
  return Math.floor(segmentMs(work(log))/1000)===log.effectiveSeconds
}
export function timeSignature(log:FocusSessionLog) {
  return JSON.stringify([log.id,log.effectiveSeconds,work(log)])
}
function subtract(parts:WorkSegment[],block:WorkSegment) {
  const remaining:WorkSegment[]=[]
  for (const part of parts) {
    if (part.end<=block.start || part.start>=block.end) remaining.push(part)
    else {
      if (part.start<block.start) remaining.push({start:part.start,end:block.start})
      if (part.end>block.end) remaining.push({start:block.end,end:part.end})
    }
  }
  return remaining
}

export interface TimeOverlap {
  log:FocusSessionLog
  prior:FocusSessionLog[]
  remaining:WorkSegment[]
  seconds:number
  exact:boolean
  signature:string
}

// 两端到达顺序可以不同，先按开始时间、再按 ID 选取已计入的记录。
// 待确认的后段不参与统计或阻挡其他段。每次处理后重新判断，避免多段相交重复扣减。
export function timeOverlaps(logs:FocusSessionLog[]) {
  const ordered=logs.filter(log=>log.effectiveSeconds>0 && (!log.conflictPending || log.localOverlap))
    .sort((a,b)=>a.startedAt-b.startedAt || (a.id<b.id ? -1 : a.id>b.id ? 1 : 0))
  const pending:TimeOverlap[]=[]
  let active:FocusSessionLog[]=[]
  let reviewing:TimeOverlap[]=[]
  for (const log of ordered) {
    active=active.filter(other=>other.endedAt>log.startedAt)
    reviewing=reviewing.filter(other=>other.log.endedAt>log.startedAt)
    let remaining=work(log)
    const prior:FocusSessionLog[]=[]
    for (const other of active) {
      if (log.countAlongside?.includes(timeSignature(other)) || other.countAlongside?.includes(timeSignature(log))) continue
      const before=segmentMs(remaining)
      for (const segment of work(other)) remaining=subtract(remaining,segment)
      if (segmentMs(remaining)<before) prior.push(other)
    }
    if (prior.length) {
      const item={log,prior,remaining,seconds:0,exact:false,signature:''}
      pending.push(item)
      reviewing.push(item)
      continue
    }
    // 更晚开始但可独立计入的工作也可能占用待确认记录的剩余片段。
    for (const item of reviewing) {
      if (item.log.countAlongside?.includes(timeSignature(log)) || log.countAlongside?.includes(timeSignature(item.log))) continue
      const before=segmentMs(item.remaining)
      for (const segment of work(log)) item.remaining=subtract(item.remaining,segment)
      if (segmentMs(item.remaining)<before) item.prior.push(log)
    }
    active.push(log)
  }
  for (const item of pending) {
    item.seconds=Math.floor(segmentMs(item.remaining)/1000)
    item.exact=precise(item.log) && item.prior.every(precise)
    item.signature=JSON.stringify([item.log,...item.prior].map(timeSignature))
  }
  return pending
}
