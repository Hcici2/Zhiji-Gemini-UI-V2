import { sha256 } from '@noble/hashes/sha2.js'
import { countRealCharacters, estimateReadMinutes } from '../../utils/date.ts'
import type { Kind, Row } from './records'

// 本机索引只保存共同版本的摘要。旧索引缺少摘要时不能猜测谁改了哪个字段。
export type FieldBase = Record<string,string>
type Fields = Record<string,unknown>
const encoder = new TextEncoder()
function digest(value:unknown) {
  const json=JSON.stringify(value)
  if (json===undefined) return '-'
  if (['[]','{}','""','false','true','null'].includes(json)) return json
  return btoa(String.fromCharCode(...sha256(encoder.encode(json))))
}
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b)

const editable=['title','body','sourceUrl','archiveDate','category','pinned','tags','linkedNoteIds','marks','attachmentIds','versions']
const computedFields=['excerpt','wordCount','readMinutes','updatedAt']
const projectFields=['noteIds','records','todoIds','planLinks','next','folders']
const links = { noteIds:'records', todoIds:'planLinks' } as const

export function fieldBase(kind:Kind,row:Row|null):FieldBase|undefined {
  if (!row || (kind!=='note' && kind!=='attachment')) return
  if (kind==='attachment') return { linkedNoteIds:digest(row.linkedNoteIds) }
  const base:FieldBase={}
  for (const key of editable) base[key]=digest(row[key])
  const project=row.project as Fields|undefined
  if (project) {
    for (const key of projectFields) base[key]=digest(project[key])
    for (const key of ['noteIds','todoIds']) {
      if (!Array.isArray(project[key])) return
      base[key+'Length']=String(project[key].length)
    }
  }
  return base
}

function hasOtherChanges(a:Fields,b:Fields,known:string[]) {
  return [...new Set([...Object.keys(a),...Object.keys(b)])].some(k=>!known.includes(k) && !same(a[k],b[k]))
}

function mergeFields(base:FieldBase,local:Fields,remote:Fields,keys:string[]) {
  const result={...remote}
  for (const key of keys) {
    if (same(local[key],remote[key]) || digest(local[key])===base[key]) continue
    if (digest(remote[key])===base[key]) result[key]=local[key]
    else return
  }
  return result
}

// 附件及反向引用按尾部追加。只接受两端都完整保留了原列表的情况。
function appended(base:string,a:string[],b:string[]) {
  if (same(a,b) || digest(a)===base) return b
  if (digest(b)===base) return a
  let common=0
  while (common<a.length && a[common]===b[common]) common++
  if (digest(a.slice(0,common))!==base) return
  return [...new Set([...b,...a])]
}

function mergeMembers(base:FieldBase,a:Fields,b:Fields,key:keyof typeof links):Fields|undefined {
  const meta=links[key]
  const fields=[key,meta]
  const pick=(p:Fields)=>({[key]:p[key],[meta]:p[meta]})
  const unchanged=(p:Fields)=>fields.every(k=>digest(p[k])===base[k])
  if (same(pick(a),pick(b)) || unchanged(a)) return pick(b)
  if (unchanged(b)) return pick(a)

  // 新成员排在最前。去掉新增成员及对应元数据后，双方必须都能还原原列表。
  function additions(p:Fields) {
    const ids=p[key] as string[]
    const extra=ids.length-Number(base[key+'Length'])
    if (!(extra>0) || ids.some(id=>typeof id!=='string') || new Set(ids).size!==ids.length) return
    const data=p[meta] as Fields
    if (!data || typeof data!=='object' || Array.isArray(data)) return
    const added=ids.slice(0,extra)
    if (added.some(id=>!Object.prototype.hasOwnProperty.call(data,id))) return
    const original={...data}
    for (const id of added) delete original[id]
    const prior=base[meta]==='-' && !Object.keys(original).length ? undefined : original
    if (unchanged({[key]:ids.slice(extra),[meta]:prior})) return {added,data}
  }
  const first=additions(a), second=additions(b)
  if (!first || !second || first.added.some(id=>second.added.includes(id))) return
  return {[key]:[...first.added,...b[key] as string[]],[meta]:{...second.data,...first.data}}
}

function mergeProject(base:FieldBase,a:Fields,b:Fields) {
  // 归档、重开、父项目变化均需要本人核对。资料夹与成员同时变化时不能产生悬空引用。
  if (!base.noteIds || hasOtherChanges(a,b,projectFields)) return
  if (!same(a.folders,b.folders) && (!same(a.records,b.records) || !same(a.noteIds,b.noteIds))) return
  const project=mergeFields(base,a,b,['next','folders'])
  const notes=mergeMembers(base,a,b,'noteIds')
  const plans=mergeMembers(base,a,b,'todoIds')
  if (project && notes && plans) return {...project,...notes,...plans}
}

function histories(a:Row[],b:Row[]) {
  const versions=new Map<string,Row>()
  for (const v of [...b,...a]) {
    if (!v || typeof v.id!=='string' || typeof v.savedAt!=='string') return
    if (versions.has(v.id) && !same(versions.get(v.id),v)) return
    versions.set(v.id,v)
  }
  return [...versions.values()].sort((x,y)=>String(y.savedAt).localeCompare(String(x.savedAt))).slice(0,12)
}

export function reconcile(kind:Kind,base:FieldBase|undefined,a:Row|null,b:Row|null):Row|undefined {
  if (!base || !a || !b || a.id!==b.id) return
  if (kind==='attachment') {
    if (hasOtherChanges(a,b,['linkedNoteIds'])) return
    const ids=appended(base.linkedNoteIds,a.linkedNoteIds as string[],b.linkedNoteIds as string[])
    return ids && {...b,linkedNoteIds:ids}
  }
  if (kind!=='note' || a.conflict || b.conflict || !!a.project!==!!b.project ||
    hasOtherChanges(a,b,[...editable,...computedFields,'project'])) return
  const result=mergeFields(base,a,b,editable.filter(k=>k!=='versions' && k!=='attachmentIds'))
  if (!result) return
  if (a.project) {
    result.project=mergeProject(base,a.project as Fields,b.project as Fields)
    if (!result.project) return
  }
  if (!same(a.marks,b.marks) && !same(a.attachmentIds,b.attachmentIds)) return
  result.attachmentIds=appended(base.attachmentIds,a.attachmentIds as string[],b.attachmentIds as string[])
  if (!result.attachmentIds) return
  if (!same(a.versions,b.versions)) {
    // 仅一端编辑过正文时沿用它的顺序，避免同一分钟内的旧快照挤掉最新一条。
    result.versions=mergeFields(base,a,b,['versions'])?.versions ?? histories(a.versions as Row[],b.versions as Row[])
    if (!result.versions) return
  }
  const words=countRealCharacters(String(result.title)+result.body)
  return {...result,id:b.id,updatedAt:String(a.updatedAt)>String(b.updatedAt)?a.updatedAt:b.updatedAt,
    excerpt:result.body===a.body ? a.excerpt : b.excerpt,wordCount:words,readMinutes:estimateReadMinutes(words)}
}
