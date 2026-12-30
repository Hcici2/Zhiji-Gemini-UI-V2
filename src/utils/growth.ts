import type { AttachmentFile, FocusSessionLog, KnowledgeNote, ReviewEntry, TodoHabitItem } from '../types'
import { formatLocalDate } from './date'
import { byDay, duration } from './planTime'
import { hasNoteContent } from './today'

export type GrowthItem = {
  id:string
  title:string
  detail:string
  day:string
  target?:'plan'|'note'|'review'
  seconds?:number
}
export type GrowthGroup = { name:'计划用时'|'坚持与完成'|'项目进展'|'新增资料'|'复盘'; items:GrowthItem[] }
type Data = {
  plans:TodoHabitItem[]
  logs:FocusSessionLog[]
  notes:KnowledgeNote[]
  files:AttachmentFile[]
  reviews:ReviewEntry[]
}

export function monthLimits(month:string, today:string) {
  const [year,m] = month.split('-').map(Number)
  const length = new Date(year,m,0).getDate()
  const end = month + '-' + length
  return { from:month + '-01', to:end > today ? today : end, length }
}

// 首页摘要和月报使用同一批已保存的记录，计划、自由计时分别统计。
export function monthlyGrowth(month:string,today:string,data:Data) {
  const { from,to,length } = monthLimits(month,today)
  const inMonth = (day:string) => day >= from && day <= to
  const dateOf = (at?:number) => at ? formatLocalDate(new Date(at)) : ''
  const days = Array.from({length},()=>0)
  const plans = new Map(data.plans.map(p=>[p.id,p]))
  const timed = new Map<string,{seconds:number; title:string; day:string; outcome?:string; outcomeAt:number}>()
  const completed = new Map<string,string[]>()
  let seconds=0, sessions=0, free=0, checks=0
  for (const log of data.logs) {
    if (log.conflictPending) continue
    let amount=0, last=''
    for (const [day,n] of Object.entries(byDay(log))) {
      if (!inMonth(day) || n <= 0) continue
      if (log.todoId) days[Number(day.slice(-2))-1] += n
      amount += n
      if (day > last) last = day
    }
    if (!amount) continue
    if (!log.todoId) { free += amount; continue }
    seconds += amount
    sessions++
    const item = timed.get(log.todoId) ?? {seconds:0, title:log.taskText, day:last, outcomeAt:0}
    item.seconds += amount
    if (last > item.day) item.day = last
    if (log.outcome?.trim() && log.endedAt > item.outcomeAt && inMonth(dateOf(log.endedAt-1))) {
      item.outcome = log.outcome.trim()
      item.outcomeAt = log.endedAt
    }
    timed.set(log.todoId,item)
  }

  const groups:GrowthGroup[] = []
  const timeRows:GrowthItem[] = []
  for (const [id,item] of timed) {
    const plan = plans.get(id)
    timeRows.push({id,title:plan?.title || item.title,day:item.day,seconds:item.seconds,
      detail:item.outcome || '',target:plan ? 'plan' : undefined})
  }
  timeRows.sort((a,b)=>(b.seconds ?? 0)-(a.seconds ?? 0))
  if (timeRows.length) groups.push({name:'计划用时',items:timeRows})

  const actions:GrowthItem[] = []
  for (const plan of data.plans) {
    const dates = Object.keys(plan.completedDates).filter(d=>plan.completedDates[d] && inMonth(d)).sort()
    if (!dates.length) continue
    completed.set(plan.id,dates)
    checks += dates.length
    actions.push({id:plan.id,title:plan.title,target:'plan',day:dates[dates.length-1],
      detail:plan.kind === 'habit' ? '打卡 ' + dates.length + ' 天' : '完成 ' + dates.length + ' 次'})
  }
  actions.sort((a,b)=>completed.get(b.id)!.length-completed.get(a.id)!.length || b.day.localeCompare(a.day))
  if (actions.length) groups.push({name:'坚持与完成',items:actions})

  const files = new Map(data.files.map(f=>[f.id,f.fileName]))
  const notes = data.notes.filter(hasNoteContent)
  const lookup = new Map(notes.map(n=>[n.id,n]))
  function title(n:KnowledgeNote) {
    return n.title.trim() || n.body.trim().split('\n')[0].slice(0,80) || files.get(n.attachmentIds[0]) ||
      n.sourceUrl || (n.project ? '未命名项目' : '阅读笔记')
  }
  const projects:GrowthItem[] = []
  const materials:GrowthItem[] = []
  for (const note of notes) {
    const project = note.project
    const base = { id:note.id, title:title(note), target:'note' as const }
    if (!project) {
      if (inMonth(note.archiveDate)) materials.push({ ...base,day:note.archiveDate,
        detail:note.tags.includes('速记') ? '速记' : note.category })
      continue
    }
    // 同一项目只列一次。浏览、改名和移动资料夹不视为项目进展。
    let day='', detail=''
    function record(at:string,text:string) {
      if (inMonth(at) && at >= day) { day=at; detail=text }
    }
    record(note.createdAt.slice(0,10),'新建项目')
    for (const id of project.todoIds) {
      const linked = dateOf(project.planLinks?.[id])
      const plan = plans.get(id)
      if (plan) record(linked,'关联计划 · ' + plan.title)
      const dates = completed.get(id)
      const done = dates?.[dates.length-1]
      if (plan && done && done >= linked) record(done,'完成 · ' + plan.title)
      const time = timed.get(id)
      if (time && time.day >= linked) record(time.day,'投入 · ' + (plan?.title || time.title))
    }
    for (const id of project.noteIds) {
      const item = lookup.get(id)
      const event = project.records?.[id]
      if (!item || !event) continue
      record(dateOf(event.at),event.kind + ' · ' + title(item))
      record(dateOf(event.resultAt),'成果 · ' + title(item))
    }
    if (project.next) record(dateOf(project.next.at),'下一步 · ' + project.next.text)
    if (day) projects.push({...base,day,detail})
  }
  const reviews:GrowthItem[] = data.reviews.filter(r=>inMonth(r.date))
    .map(r=>({id:r.id,title:r.title,detail:r.period,day:r.date,target:'review'}))
  function add(name:GrowthGroup['name'],items:GrowthItem[]) {
    if (items.length) groups.push({ name,items:items.sort((a,b)=>b.day.localeCompare(a.day)) })
  }
  add('项目进展',projects)
  add('新增资料',materials)
  add('复盘',reviews)
  const highlights = [
    checks && '完成 ' + checks + ' 次',
    projects.length && projects.length + ' 个项目',
    materials.length && materials.length + ' 条资料',
    reviews.length && reviews.length + ' 篇复盘'
  ].filter(Boolean)
  return { seconds, sessions, free, days, groups, highlights,
    activeDays:days.filter(Boolean).length, hasData:!!(groups.length || free),
    label:seconds ? duration(seconds) : free ? '自由计时 ' + duration(free) : '' }
}
export type MonthlyGrowth = ReturnType<typeof monthlyGrowth>
