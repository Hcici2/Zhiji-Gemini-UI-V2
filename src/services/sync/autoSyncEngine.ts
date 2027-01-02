import { computed, ref, shallowRef, watch } from 'vue'
import { deletionSnapshot, mergeTrash, type TrashLink } from './trash'
import { fieldBase, reconcile, type FieldBase } from './fieldMerge'
import { readStorageJson, removeStorageKey, safeClone, writeStorageJson } from '../storageService'
import {
  connectCloudSyncWs, getSavedCloudSession, pullCloudSyncChanges, pushCloudSyncOps, type CloudAuthSession
} from '../api/zhijiApiClient'
import type { SyncOperation, SyncPullChange, TimerOffer } from '../storage/types'
import { formatDateTimeShort } from '../../utils/date'
import {
  collections, fingerprint, isExample, keyOf, kinds, labels, portable, replaceRecord, validRow,
  type Kind, type Row, type Store
} from './records'

// 本机仍是写入源。只保存已确认版本的摘要和待裁决的对端副本，重启后可重建差异。
// 旧队列与游标没有账号标识，不能交给可能不同的账号，首次连接按实体重新核对。
const INDEX = 'zhiji-personal-sync-v2'
const SPACE = 'local'
type Entry = TrashLink & { version:number; digest:string; fields?:FieldBase; conflict?:Row|null; removed?:boolean }
type Index = { owner:string; enabled:boolean; seq:number; time:string; entries:Record<string,Entry> }
const ownerOf = (s:CloudAuthSession) => JSON.stringify([s.serverUrl,s.user.id])
const fresh = (owner:string):Index => ({ owner, enabled:true, seq:0, time:'', entries:{} })
const readIndex = () => readStorageJson<Index>(INDEX).data
const cloud = shallowRef<CloudAuthSession|null>(null)
const index = shallowRef<Index|null>(null)
const active = ref(false)
const busy = ref(false)
const connected = ref(false)
const failure = ref('')
const summary = ref('')
const changes = ref(0)
const blocked = computed(()=>!!(cloud.value && index.value && index.value.owner !== ownerOf(cloud.value)))
const conflicts = computed(()=>Object.entries(index.value?.entries ?? {}).flatMap(([key,e])=>
  e.conflict !== undefined ? [{ key, label:labels[split(key)[0]], remote:e.conflict }] : []))
function split(key:string):[Kind,string] {
  const i = key.indexOf(':')
  return [key.slice(0,i) as Kind,key.slice(i+1)]
}

export const timerOffer = shallowRef<TimerOffer|null>(null)
// 配套服务即使没有待转交计时也会返回 transfer: null。旧服务无法接受进度实体。
export const supportsContinuity = ref(false)
export const syncState = { cloud, index, active, busy, connected, failure, summary, changes, blocked, conflicts }
export let syncNow = async () => {}
export let setSyncEnabled = (_enabled:boolean) => {}
export let resolveSyncConflict = (_key:string,_useRemote:boolean) => {}
export let resetSyncForLocalClear = () => false
export let queueTrashPurge = (_ids:string[])=>true
export const sharedTrashIds = computed(()=>new Set(Object.values(index.value?.entries ?? {}).flatMap(e=>e.trashId?[e.trashId]:[])))

function readLocal(store:Store) {
  const rows = collections(store)
  const records = new Map<string,Row>()
  for (const kind of kinds) for (const row of rows[kind]) {
    if (isExample(kind,row.id)) continue
    if (kind === 'todo_habit' && row.sourceNote && (row.sourceNote as Row).workspace !== SPACE) continue
    records.set(keyOf(kind,row.id),portable(kind,row))
  }
  return records
}

function pending(store:Store, state:Index, session:CloudAuthSession) {
  const local = readLocal(store)
  const ops:SyncOperation[] = []
  for (const key of new Set([...local.keys(), ...Object.keys(state.entries)])) {
    const base = state.entries[key]
    if (base?.conflict !== undefined) continue
    const payload = local.get(key) ?? null
    if (!payload && !base?.removed && !base?.purge) continue
    const [entityType,entityId] = split(key)
    if (!base?.purge && fingerprint(payload) === (base?.digest ?? '')) {
      // 老索引仅在本机内容与已确认版本完全一致时补齐字段摘要。
      if (base && !base.fields && payload) base.fields=fieldBase(entityType,payload)
      continue
    }
    if (entityType==='reading_progress' && !supportsContinuity.value) continue
    const op=payload ? 'upsert' : base?.purge ? 'purge' : 'soft_delete'
    ops.push({ entityType,entityId,deviceId:session.deviceId,spaceId:SPACE,
      opId:crypto.randomUUID(),createdAt:new Date().toISOString(),
      op,baseVersion:base?.version ?? 0,
      payload:op==='soft_delete' ? deletionSnapshot(store,entityType,entityId,base.digest) : payload })
  }
  return ops
}

function merge(store:Store,state:Index,incoming:SyncPullChange[]) {
  const rows = collections(store)
  const local = readLocal(store)
  // 按最终版本合并，避免新设备将历史版本短暂显示为最新内容。
  const latest = new Map<string,SyncPullChange>()
  for (const ch of incoming) {
    if (!kinds.includes(ch.entityType as Kind) || isExample(ch.entityType as Kind,ch.entityId)) continue
    latest.set(keyOf(ch.entityType as Kind,ch.entityId),ch)
  }
  let updated = 0
  for (const [key,ch] of latest) {
    const [kind,id] = split(key)
    const base = state.entries[key]
    if (base && ch.version <= base.version) continue
    if (ch.op === 'upsert' && !validRow(kind,id,ch.payload)) throw new Error('收到格式不完整的' + labels[kind] + '，同步进度已保留')
    const remote = ch.op === 'upsert' ? portable(kind,ch.payload as Row) : null
    const here = local.get(key) ?? null
    const current = fingerprint(here)
    const digest = fingerprint(remote)
    // 对端恢复附件时，先保留本机回收项中的副本、封面状态，再移除回收项。
    const recycled = kind==='attachment' && remote && base?.trashId
      ? store.trashItems.value.find(t=>t.id===base.trashId && t.kind===kind && t.originalId===id)?.payload as unknown as Row|undefined
      : undefined
    const link=mergeTrash(store,kind,id,base,ch.op==='soft_delete'?ch.payload?.recycled:undefined,rows[kind].find(r=>r.id===id) ?? null)
    // 基线始终对应服务端确认的版本。合并出的本机内容仍需按这个版本提交。
    const entry:Entry = { version:ch.version, digest, fields:fieldBase(kind,remote), ...link }
    if (current !== digest) {
      if (base?.conflict !== undefined || current !== (base?.digest ?? '')) {
        const combined=base?.conflict===undefined && validRow(kind,id,here)
          ? reconcile(kind,base?.fields,here,remote) : undefined
        if (combined && validRow(kind,id,combined)) {
          replaceRecord(rows[kind],kind,id,combined)
          updated++
        } else entry.conflict = remote
      } else {
        replaceRecord(rows[kind],kind,id,remote,recycled)
        updated++
      }
    }
    state.entries[key] = entry
  }
  return updated
}

export function startAutoSyncEngine(store: Store) {
  let generation = 0
  let timer = 0
  let rerun = false
  let retry = 0
  let disconnect: (()=>void)|undefined
  let context = ''
  let previousIds = new Set<string>()
  // 请求发出后仍可编辑。在途新增随后又被删除时，应把删除带入下一次同步。
  const removedDuringSync = new Set<string>()
  const ids = () => new Set(kinds.flatMap(k=>collections(store)[k].map(row=>keyOf(k,row.id))))
  function save(data:Index) {
    const saved = writeStorageJson(INDEX,data)
    if (!saved.ok) throw new Error('无法保存同步进度，请检查本机剩余空间')
    index.value = data
  }
  function persist() {
    if (!store.persistWorkspace() || !store.persistKnowledgeSpace()) throw new Error('本机写入失败，已暂停本轮同步')
  }
  function schedule(delay=900) {
    if (!active.value) return
    window.clearTimeout(timer)
    timer = window.setTimeout(()=>void syncNow(),delay)
  }
  function refresh() {
    const session = getSavedCloudSession()
    const saved = readIndex()
    cloud.value = session
    const next = JSON.stringify([session?.deviceId,session && ownerOf(session),store.currentWorkspace.value,saved?.enabled,saved?.owner])
    if (context === next) return
    context = next
    ++generation
    removedDuringSync.clear()
    window.clearTimeout(timer)
    disconnect?.()
    connected.value = false
    active.value = false
    timerOffer.value = null
    supportsContinuity.value = false
    summary.value = failure.value = ''
    retry = changes.value = 0
    index.value = saved
    if (!session || !saved?.enabled || blocked.value || store.currentWorkspace.value !== SPACE) return
    active.value = true
    previousIds = ids()
    const token = generation
    schedule(0)
    try {
      disconnect = connectCloudSyncWs(session,{
        onStatusChange:status=>{
          if (token !== generation) return
          connected.value = status === 'connected'
          if (connected.value) schedule(150)
        },
        onSyncWake:msg=>{ if (token === generation && msg.spaceId === SPACE) schedule(120) },
        onDeviceRevoked:()=>store.showToast('设备授权已撤销，已停止同步','warning')
      })
    } catch {
      // 受限网络无法建立实时连接时仍可使用 HTTP 双向同步。
    }
  }
  setSyncEnabled = enabled=>{
    if (busy.value || !cloud.value || blocked.value || store.currentWorkspace.value !== SPACE) return
    try {
      const data = index.value ?? fresh(ownerOf(cloud.value))
      save({ ...data,enabled })
      refresh()
    } catch (err) { failure.value = String(err) }
  }
  resetSyncForLocalClear = ()=>{
    if (busy.value) return false
    if (!removeStorageKey(INDEX).ok) return false
    refresh()
    return true
  }

  queueTrashPurge = ids=>{
    if (!index.value || !ids.some(id=>sharedTrashIds.value.has(id))) return true
    if (busy.value || !active.value) return false
    const next=safeClone(index.value)
    for (const e of Object.values(next.entries)) {
      if (!e.trashId || !ids.includes(e.trashId)) continue
      if (e.conflict!==undefined) return false
      e.purge=true
    }
    try { save(next); schedule(0); return true }
    catch (err) { failure.value=String(err); return false }
  }
  resolveSyncConflict = (key,useRemote)=>{
    if (busy.value || !active.value || !index.value) return
    const data = safeClone(index.value)
    const entry = data.entries[key]
    if (entry?.conflict === undefined) return
    const [kind,id] = split(key)
    const rows = collections(store)[kind]
    try {
      if (useRemote) replaceRecord(rows,kind,id,entry.conflict)
      else if (!rows.some(row=>row.id === id)) entry.removed = true
      delete entry.conflict
      persist()
      save(data)
      schedule(0)
    } catch (err) { failure.value = String(err) }
  }

  syncNow = async ()=>{
    if (!active.value || !index.value || !cloud.value) return
    if (busy.value) { rerun = true; return }
    window.clearTimeout(timer)
    const token = generation
    const session = cloud.value
    const state = safeClone(index.value)
    const check = ()=>{
      const login = getSavedCloudSession()
      if (token !== generation || store.currentWorkspace.value !== SPACE || !login ||
          ownerOf(login) !== state.owner || login.deviceId !== session.deviceId ||
          !readIndex()?.enabled) throw new Error('登录或同步范围已变化')
    }
    busy.value = true
    const beforeConflicts = conflicts.value.length
    function rememberDeletes() {
      for (const key of removedDuringSync) {
        if (state.entries[key]?.digest) state.entries[key].removed = true
      }
    }
    try {
      check()
      if (!navigator.onLine) throw new Error('网络已断开，恢复后自动重试')
      // 只有实际观察到本地删除才发出删除操作。存储丢失不应清空另一台设备。
      const localIds = ids()
      for (const [key,entry] of Object.entries(state.entries)) {
        if (entry.digest && !entry.removed && entry.conflict === undefined && !localIds.has(key)) {
          delete state.entries[key]
          state.seq = 0
        }
      }
      let downloaded = 0
      let uploaded = 0
      async function pull() {
        const incoming:SyncPullChange[] = []
        let cursor = state.seq
        for (;;) {
          check()
          const page = await pullCloudSyncChanges(SPACE,cursor,200)
          check()
          timerOffer.value = page.transfer ?? null
          supportsContinuity.value = page.transfer !== undefined
          if (page.hasMore && page.nextSeq <= cursor) throw new Error('服务器未返回新的同步进度')
          incoming.push(...page.changes)
          cursor = page.nextSeq
          if (!page.hasMore) break
        }
        if (incoming.length) {
          downloaded += merge(store,state,incoming)
          previousIds = ids()
          rememberDeletes()
          persist()
          state.seq = cursor
          save(safeClone(state))
        }
      }
      await pull()
      check()
      const ops = pending(store,state,session)
      changes.value = ops.length
      if (ops.length) persist()
      for (let i=0;i<ops.length;i+=200) {
        check()
        const batch = ops.slice(i,i+200)
        const res = await pushCloudSyncOps(SPACE,batch)
        check()
        for (const accepted of res.accepted) {
          const op = batch.find(item=>item.opId === accepted.opId)!
          const key = keyOf(op.entityType as Kind,op.entityId)
          const trashId=(op.payload?.recycled as {id?:string}|undefined)?.id
          const prior=state.entries[key]
          if (prior?.trashId && op.op==='upsert') {
            mergeTrash(store,op.entityType as Kind,op.entityId,prior,undefined,null)
          }
          const confirmed=op.op==='upsert' ? op.payload as Row : null
          state.entries[key] = { version:accepted.newVersion, digest:fingerprint(confirmed),
            fields:fieldBase(op.entityType as Kind,confirmed),
            trashId:op.op==='soft_delete' ? trashId : undefined }
          uploaded++
        }
        if (res.conflicts.length) rerun = true
      }
      if (ops.length) await pull()
      check()
      rememberDeletes()
      state.time = formatDateTimeShort(Date.now())
      save(state)
      removedDuringSync.clear()
      const count = conflicts.value.length
      changes.value = pending(store,state,session).length
      if (changes.value) rerun = true
      if (uploaded || downloaded) summary.value = '最近一次变更 · 发出 ' + uploaded + ' 条，收到 ' + downloaded + ' 条'
      if (count > beforeConflicts) store.showToast('有不同版本待确认，请查看「账号与同步」','warning')
      failure.value = ''
      retry = 0
    } catch (err) {
      if (token === generation) {
        failure.value = (err instanceof Error ? err.message : '同步失败') + '。本机记录保留，可重试'
        schedule(Math.min(60000,3000 * 2 ** retry++))
      }
    } finally {
      busy.value = false
      if (rerun) { rerun=false; schedule(450) }
    }
  }
  const stopWorkspace = watch(store.currentWorkspace,refresh)
  const stopRecords = watch([store.knowledgeNotes,store.todoHabits,store.reviews,store.focusSessions,
    store.standaloneTasks,store.bookmarks,store.attachments,store.positions],()=>{
    if (!active.value || !index.value || store.currentWorkspace.value !== SPACE) return
    const current = ids()
    let removed = false
    for (const key of previousIds) {
      if (!current.has(key) && busy.value) removedDuringSync.add(key)
      if (!current.has(key) && index.value.entries[key]?.digest) {
        index.value.entries[key].removed = true
        removed = true
      }
    }
    for (const key of removedDuringSync) if (current.has(key)) removedDuringSync.delete(key)
    previousIds = current
    if (removed) {
      try { save(safeClone(index.value)) } catch (err) { failure.value = String(err) }
    }
    if (!busy.value) {
      changes.value = Math.max(changes.value,1)
      schedule()
    } else rerun = true
  },{deep:true})
  const wake = ()=>{ if (document.visibilityState !== 'hidden') schedule(100) }
  const otherTab = (event:StorageEvent)=>{
    if (event.key === INDEX || event.key === 'zhiji-cloud-session-v1' || !event.key) {
      refresh()
      if (event.key === INDEX && active.value) {
        // 其他标签页完成了同步，本页的内存快照可能过时，不能据此回写。
        ++generation
        active.value = false
        disconnect?.()
        failure.value = '另一窗口已更新同步记录，请刷新本页再继续'
      }
    }
  }
  window.addEventListener('zhiji-session',refresh)
  window.addEventListener('storage',otherTab)
  window.addEventListener('online',wake)
  document.addEventListener('visibilitychange',wake)
  const periodic = window.setInterval(()=>{ if (!busy.value && !retry) wake() },45000)
  refresh()
  return ()=>{
    generation++
    window.clearInterval(periodic)
    window.clearTimeout(timer)
    stopWorkspace()
    stopRecords()
    window.removeEventListener('zhiji-session',refresh)
    window.removeEventListener('storage',otherTab)
    window.removeEventListener('online',wake)
    document.removeEventListener('visibilitychange',wake)
    disconnect?.()
  }
}
