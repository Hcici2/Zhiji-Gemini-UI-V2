export type StorageDriverMode = 'localstorage' | 'indexeddb' | 'sqlite' | 'memory'

export interface StorageReadResult<T> {
  ok: boolean
  data: T | null
  errorMessage?: string
}

export interface StorageWriteResult {
  ok: boolean
  errorMessage?: string
}

/**
 * 同步读写适配器：用于首屏同步恢复与核心配置，支持无缝切换实现（Web localStorage / 内存测试）
 */
export interface SyncStorageAdapter {
  readonly mode: StorageDriverMode
  readJson<T>(key: string): StorageReadResult<T>
  writeJson<T>(key: string, payload: T): StorageWriteResult
  remove(key: string): StorageWriteResult
  keys(prefix?: string): string[]
}

/**
 * 异步大容量存储适配器：用于 IndexedDB（Web）及 Tauri/Capacitor 端侧 SQLite
 */
export interface AsyncStorageAdapter {
  readonly mode: StorageDriverMode
  get<T>(key: string): Promise<StorageReadResult<T>>
  set<T>(key: string, payload: T): Promise<StorageWriteResult>
  delete(key: string): Promise<StorageWriteResult>
  keys(prefix?: string): Promise<string[]>
}

/**
 * 全端统一同步实体类型（已将复盘 review 纳入软删除回收站与同步契约）
 */
export type SyncEntityType =
  | 'note'
  | 'review'
  | 'task'
  | 'todo_habit'
  | 'focus_session'
  | 'bookmark'
  | 'attachment'
  | 'reading_progress'
  | 'template'
  | 'saved_filter'

export type SyncOpKind = 'upsert' | 'soft_delete' | 'purge'

export interface SyncOperation<TPayload = Record<string, unknown>> {
  opId: string
  entityType: SyncEntityType
  entityId: string
  spaceId: string
  op: SyncOpKind
  baseVersion: number
  payload: TPayload | null
  createdAt: string
  deviceId: string
}

export interface SyncCursorState {
  deviceId: string
  spaceId: string
  lastSyncSeq: number
  lastSyncedAt: string | null
}

export interface SyncPushRequest {
  deviceId: string
  spaceId: string
  ops: SyncOperation[]
}

export interface SyncConflictItem {
  opId: string
  entityType: SyncEntityType
  entityId: string
  localVersion: number
  remoteVersion: number
  remotePayload: Record<string, unknown> | null
  remoteUpdatedAt: string
  remoteDeviceId: string
}

export interface SyncAcceptedItem {
  opId: string
  entityType: SyncEntityType
  entityId: string
  newVersion: number
  syncSeq: number
}

export interface SyncPushResponse {
  accepted: SyncAcceptedItem[]
  conflicts: SyncConflictItem[]
  latestSeq: number
}

export interface SyncPullChange {
  seq: number
  entityType: SyncEntityType
  entityId: string
  spaceId: string
  op: SyncOpKind
  version: number
  payload: Record<string, unknown> | null
  updatedAt: string
  sourceDeviceId: string
}

export interface TimerOffer {
  id:string
  sender:string
  deviceName?:string
  title:string
  todoId?:string
  seconds:number
  startedAt:number
}

export interface SyncPullResponse {
  transfer?: TimerOffer | null
  changes: SyncPullChange[]
  nextSeq: number
  hasMore: boolean
}
