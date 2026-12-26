import { watch, type WatchStopHandle } from 'vue'
import { readStorageJson, safeClone, syncQueue, writeStorageJson } from '../storageService'
import {
  connectCloudSyncWs,
  getSavedCloudSession,
  pullCloudSyncChanges,
  pushCloudSyncOps
} from '../api/zhijiApiClient'
import type { SyncEntityType } from '../storage/types'
import { formatDateTimeShort } from '../../utils/date'
import type { useZhijiStore } from '../../store/useZhijiStore'

type ZhijiStore = ReturnType<typeof useZhijiStore>

const VERSIONS_KEY_PREFIX = 'zhiji-sync-versions-v1:'

type VersionMap = Record<string, number>

function versionKey(entityType: SyncEntityType, entityId: string) {
  return `${entityType}:${entityId}`
}

function loadVersions(spaceId: string): VersionMap {
  return readStorageJson<VersionMap>(`${VERSIONS_KEY_PREFIX}${spaceId}`).data ?? {}
}

function saveVersions(spaceId: string, map: VersionMap): void {
  writeStorageJson(`${VERSIONS_KEY_PREFIX}${spaceId}`, map)
}

function snapshotCollection<T extends { id: string }>(items: T[]): Map<string, string> {
  const map = new Map<string, string>()
  for (const item of items) {
    map.set(item.id, JSON.stringify(safeClone(item)))
  }
  return map
}

/**
 * 全实体无感自动同步引擎（Offline-First）
 * - 监听 5 类核心资产：knowledgeNotes / reviews / standaloneTasks / focusSessions / bookmarks
 * - 本地任意页面发生增删改 → 自动入队 `syncQueue`（同实体自动合并）→ 2 秒防抖无感 Push + Pull
 * - 收到 WebSocket 唤醒或网络恢复（online 事件）→ 自动增量 Pull 并无感合并到本地 Store
 */
export function startAutoSyncEngine(store: ZhijiStore): () => void {
  let isApplyingRemote = false
  let syncing = false
  let debounceTimer: number | null = null
  let disconnectWs: (() => void) | null = null
  const stopHandles: WatchStopHandle[] = []

  const snapshots: Record<SyncEntityType, Map<string, string>> = {
    note: snapshotCollection(store.knowledgeNotes.value),
    review: snapshotCollection(store.reviews.value),
    task: snapshotCollection(store.standaloneTasks.value),
    focus_session: snapshotCollection(store.focusSessions.value),
    bookmark: snapshotCollection(store.bookmarks.value),
    attachment: new Map(),
    template: new Map(),
    saved_filter: new Map()
  }

  function scheduleAutoSync() {
    if (debounceTimer !== null) window.clearTimeout(debounceTimer)
    debounceTimer = window.setTimeout(() => {
      debounceTimer = null
      void runSyncCycle()
    }, 2000)
  }

  function diffAndEnqueue<T extends { id: string }>(entityType: SyncEntityType, nextItems: T[]) {
    if (isApplyingRemote) return
    const session = getSavedCloudSession()
    if (!session) return

    const spaceId = store.currentWorkspace.value
    const prevMap = snapshots[entityType]
    const nextMap = snapshotCollection(nextItems)
    const versions = loadVersions(spaceId)
    let changed = false

    for (const item of nextItems) {
      const nextSerialized = nextMap.get(item.id)!
      const prevSerialized = prevMap.get(item.id)
      if (prevSerialized !== nextSerialized) {
        const baseVersion = versions[versionKey(entityType, item.id)] ?? 0
        syncQueue.enqueue({
          spaceId,
          deviceId: session.deviceId,
          entityType,
          entityId: item.id,
          op: 'upsert',
          baseVersion,
          payload: JSON.parse(nextSerialized) as Record<string, unknown>
        })
        changed = true
      }
    }

    for (const oldId of prevMap.keys()) {
      if (!nextMap.has(oldId)) {
        const baseVersion = versions[versionKey(entityType, oldId)] ?? 1
        syncQueue.enqueue({
          spaceId,
          deviceId: session.deviceId,
          entityType,
          entityId: oldId,
          op: 'soft_delete',
          baseVersion,
          payload: null
        })
        changed = true
      }
    }

    snapshots[entityType] = nextMap
    if (changed) {
      store.accountSync.value.pendingChangesCount = syncQueue.listPending(spaceId).length
      scheduleAutoSync()
    }
  }

  function applyRemoteEntity(
    entityType: SyncEntityType,
    entityId: string,
    op: 'upsert' | 'soft_delete' | 'purge',
    payload: Record<string, unknown> | null
  ) {
    const applyToArray = <T extends { id: string }>(arr: T[]) => {
      const idx = arr.findIndex(item => item.id === entityId)
      if (op === 'upsert' && payload) {
        if (idx >= 0) arr[idx] = payload as unknown as T
        else arr.unshift(payload as unknown as T)
      } else if (op === 'soft_delete' || op === 'purge') {
        if (idx >= 0) arr.splice(idx, 1)
      }
    }

    if (entityType === 'note') applyToArray(store.knowledgeNotes.value)
    else if (entityType === 'review') applyToArray(store.reviews.value)
    else if (entityType === 'task') applyToArray(store.standaloneTasks.value)
    else if (entityType === 'focus_session') applyToArray(store.focusSessions.value)
    else if (entityType === 'bookmark') applyToArray(store.bookmarks.value)
  }

  async function runSyncCycle() {
    const session = getSavedCloudSession()
    if (!session || syncing || (typeof navigator !== 'undefined' && !navigator.onLine)) return

    syncing = true
    const spaceId = store.currentWorkspace.value
    try {
      const versions = loadVersions(spaceId)
      const pending = syncQueue.listPending(spaceId)
      if (pending.length > 0) {
        const pushRes = await pushCloudSyncOps(spaceId, pending)
        for (const acc of pushRes.accepted) {
          versions[versionKey(acc.entityType, acc.entityId)] = acc.newVersion
        }
        syncQueue.acknowledge(
          spaceId,
          pushRes.accepted.map(a => a.opId)
        )
        if (pushRes.conflicts.length > 0) {
          store.showToast(`同步检测到 ${pushRes.conflicts.length} 条多端并发冲突，请前往知识库裁决`, 'warning')
        }
      }

      const cursor = syncQueue.getCursor(spaceId, session.deviceId)
      const pullRes = await pullCloudSyncChanges(spaceId, cursor.lastSyncSeq, 200)
      if (pullRes.changes.length > 0) {
        isApplyingRemote = true
        try {
          for (const ch of pullRes.changes) {
            versions[versionKey(ch.entityType, ch.entityId)] = ch.version
            if (ch.sourceDeviceId === session.deviceId) continue
            applyRemoteEntity(ch.entityType, ch.entityId, ch.op, ch.payload)
          }
          // 刷新快照避免远端合并被再次识别为本地变更
          snapshots.note = snapshotCollection(store.knowledgeNotes.value)
          snapshots.review = snapshotCollection(store.reviews.value)
          snapshots.task = snapshotCollection(store.standaloneTasks.value)
          snapshots.focus_session = snapshotCollection(store.focusSessions.value)
          snapshots.bookmark = snapshotCollection(store.bookmarks.value)
        } finally {
          isApplyingRemote = false
        }
      }

      saveVersions(spaceId, versions)
      const nowLabel = formatDateTimeShort(Date.now())
      syncQueue.setCursor({
        deviceId: session.deviceId,
        spaceId,
        lastSyncSeq: Math.max(cursor.lastSyncSeq, pullRes.nextSeq),
        lastSyncedAt: nowLabel
      })
      store.accountSync.value.lastSuccessAt = nowLabel
      store.accountSync.value.pendingChangesCount = syncQueue.listPending(spaceId).length
    } catch {
      // 网络离线或服务暂不可达时静默保留本地队列，待恢复后自动重试
    } finally {
      syncing = false
    }
  }

  stopHandles.push(
    watch(() => store.knowledgeNotes.value, v => diffAndEnqueue('note', v), { deep: true }),
    watch(() => store.reviews.value, v => diffAndEnqueue('review', v), { deep: true }),
    watch(() => store.standaloneTasks.value, v => diffAndEnqueue('task', v), { deep: true }),
    watch(() => store.focusSessions.value, v => diffAndEnqueue('focus_session', v), { deep: true }),
    watch(() => store.bookmarks.value, v => diffAndEnqueue('bookmark', v), { deep: true })
  )

  const onOnline = () => {
    void runSyncCycle()
  }
  window.addEventListener('online', onOnline)

  const initialSession = getSavedCloudSession()
  if (initialSession) {
    disconnectWs = connectCloudSyncWs(initialSession, {
      onSyncWake: () => {
        void runSyncCycle()
      }
    })
    void runSyncCycle()
  }

  return () => {
    if (debounceTimer !== null) window.clearTimeout(debounceTimer)
    window.removeEventListener('online', onOnline)
    disconnectWs?.()
    for (const stop of stopHandles) stop()
  }
}
