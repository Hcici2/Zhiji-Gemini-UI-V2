import type {
  SyncCursorState,
  SyncEntityType,
  SyncOpKind,
  SyncOperation,
  SyncStorageAdapter
} from './types.ts'

const QUEUE_KEY_PREFIX = 'zhiji-sync-queue-v1:'
const CURSOR_KEY_PREFIX = 'zhiji-sync-cursor-v1:'

/**
 * 创建离线优先变更队列管理器（Offline-First Oplog）
 * - 支持同一实体多次离线编辑自动合并（Coalescing），保留最初的 baseVersion 以确保服务端冲突检测准确
 * - 不依赖浏览器全局变量，可运行于 Web / Tauri / Capacitor 及 Node 单元测试环境
 */
export function createSyncQueue(adapter: SyncStorageAdapter) {
  function queueKey(spaceId: string) {
    return `${QUEUE_KEY_PREFIX}${spaceId}`
  }

  function cursorKey(spaceId: string) {
    return `${CURSOR_KEY_PREFIX}${spaceId}`
  }

  function listPending(spaceId: string): SyncOperation[] {
    const res = adapter.readJson<SyncOperation[]>(queueKey(spaceId))
    return Array.isArray(res.data) ? res.data : []
  }

  function savePending(spaceId: string, ops: SyncOperation[]): void {
    adapter.writeJson(queueKey(spaceId), ops)
  }

  function enqueue(input: {
    spaceId: string
    deviceId: string
    entityType: SyncEntityType
    entityId: string
    op: SyncOpKind
    baseVersion: number
    payload: Record<string, unknown> | null
  }): SyncOperation {
    const ops = listPending(input.spaceId)
    const now = new Date().toISOString()
    const existingIdx = ops.findIndex(
      o => o.entityType === input.entityType && o.entityId === input.entityId
    )

    if (existingIdx >= 0) {
      const prev = ops[existingIdx]
      // 保留首次离线修改时的 baseVersion，防止并发编辑跳过服务端冲突检测
      const merged: SyncOperation = {
        opId: prev.opId,
        entityType: input.entityType,
        entityId: input.entityId,
        spaceId: input.spaceId,
        op: prev.op === 'purge' ? 'purge' : input.op,
        baseVersion: prev.baseVersion,
        payload: input.op === 'purge' ? null : input.payload,
        createdAt: now,
        deviceId: input.deviceId
      }
      ops[existingIdx] = merged
      savePending(input.spaceId, ops)
      return merged
    }

    const created: SyncOperation = {
      opId: `op_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      entityType: input.entityType,
      entityId: input.entityId,
      spaceId: input.spaceId,
      op: input.op,
      baseVersion: input.baseVersion,
      payload: input.op === 'purge' ? null : input.payload,
      createdAt: now,
      deviceId: input.deviceId
    }
    ops.push(created)
    savePending(input.spaceId, ops)
    return created
  }

  function acknowledge(spaceId: string, acceptedOpIds: string[]): number {
    if (!acceptedOpIds.length) return listPending(spaceId).length
    const acceptedSet = new Set(acceptedOpIds)
    const remaining = listPending(spaceId).filter(o => !acceptedSet.has(o.opId))
    savePending(spaceId, remaining)
    return remaining.length
  }

  function clearSpaceQueue(spaceId: string): void {
    adapter.remove(queueKey(spaceId))
  }

  function getCursor(spaceId: string, deviceId: string): SyncCursorState {
    const res = adapter.readJson<SyncCursorState>(cursorKey(spaceId))
    if (res.data && typeof res.data.lastSyncSeq === 'number') {
      return res.data
    }
    return {
      deviceId,
      spaceId,
      lastSyncSeq: 0,
      lastSyncedAt: null
    }
  }

  function setCursor(state: SyncCursorState): void {
    adapter.writeJson(cursorKey(state.spaceId), state)
  }

  return {
    listPending,
    enqueue,
    acknowledge,
    clearSpaceQueue,
    getCursor,
    setCursor
  }
}

/**
 * 内存存储适配器（用于自动化测试或降级兜底）
 */
export function createMemoryStorageAdapter(): SyncStorageAdapter {
  const mem = new Map<string, string>()
  return {
    mode: 'memory',
    readJson<T>(key: string) {
      const raw = mem.get(key)
      if (raw === undefined) return { ok: true, data: null }
      return { ok: true, data: JSON.parse(raw) as T }
    },
    writeJson<T>(key: string, payload: T) {
      mem.set(key, JSON.stringify(payload))
      return { ok: true }
    },
    remove(key: string) {
      mem.delete(key)
      return { ok: true }
    },
    keys(prefix = '') {
      return [...mem.keys()].filter(k => k.startsWith(prefix))
    }
  }
}
