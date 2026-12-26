import { toRaw } from 'vue'
import type {
  AsyncStorageAdapter,
  StorageReadResult,
  StorageWriteResult,
  SyncStorageAdapter
} from './storage/types'
import { createSyncQueue } from './storage/syncQueue'

export type { StorageReadResult, StorageWriteResult, SyncStorageAdapter, AsyncStorageAdapter }

const DEVICE_ID_KEY = 'zhiji-device-id-v1'

/**
 * 安全深拷贝普通数据，避免 structuredClone 直接作用于 Vue Proxy 抛出 DataCloneError
 */
export function safeClone<T>(value: T): T {
  const raw = toRaw(value)
  return JSON.parse(JSON.stringify(raw)) as T
}

export function createBrowserLocalStorageAdapter(): SyncStorageAdapter {
  return {
    mode: 'localstorage',
    readJson<T>(key: string): StorageReadResult<T> {
      try {
        const raw = window.localStorage.getItem(key)
        if (raw === null) return { ok: true, data: null }
        return { ok: true, data: JSON.parse(raw) as T }
      } catch (err) {
        return {
          ok: false,
          data: null,
          errorMessage: err instanceof Error ? `读取本地数据失败：${err.message}` : '读取本地数据失败'
        }
      }
    },
    writeJson<T>(key: string, payload: T): StorageWriteResult {
      try {
        const serialized = JSON.stringify(safeClone(payload))
        window.localStorage.setItem(key, serialized)
        return { ok: true }
      } catch (err) {
        let reason = '浏览器限制了本地存储写入'
        if (err instanceof DOMException && (err.name === 'QuotaExceededError' || err.code === 22)) {
          reason = '浏览器本地存储空间已满'
        } else if (err instanceof Error && err.message) {
          reason = err.message
        }
        return {
          ok: false,
          errorMessage: `本地暂存失败（${reason}），当前改动仅保留在内存中，请及时导出备份或释放空间后重试。`
        }
      }
    },
    remove(key: string): StorageWriteResult {
      try {
        window.localStorage.removeItem(key)
        return { ok: true }
      } catch (err) {
        return {
          ok: false,
          errorMessage: err instanceof Error ? err.message : '清理本地草稿失败'
        }
      }
    },
    keys(prefix = ''): string[] {
      const out: string[] = []
      try {
        for (let i = 0; i < window.localStorage.length; i++) {
          const k = window.localStorage.key(i)
          if (k && k.startsWith(prefix)) out.push(k)
        }
      } catch {
        // ignore
      }
      return out
    }
  }
}

/**
 * Web 端大容量异步 IndexedDB 适配器（供大附件缓存与海量离线数据使用，桌面/手机端后续可无缝替换为 SQLiteAdapter）
 */
export function createIndexedDBAdapter(dbName = 'zhiji-local-db', storeName = 'kv'): AsyncStorageAdapter {
  let dbPromise: Promise<IDBDatabase> | null = null

  function openDb(): Promise<IDBDatabase> {
    if (dbPromise) return dbPromise
    dbPromise = new Promise((resolve, reject) => {
      const req = window.indexedDB.open(dbName, 1)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(storeName)) {
          db.createObjectStore(storeName)
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error ?? new Error('无法打开 IndexedDB'))
    })
    return dbPromise
  }

  return {
    mode: 'indexeddb',
    async get<T>(key: string): Promise<StorageReadResult<T>> {
      try {
        const db = await openDb()
        const data = await new Promise<T | null>((resolve, reject) => {
          const tx = db.transaction(storeName, 'readonly')
          const req = tx.objectStore(storeName).get(key)
          req.onsuccess = () => resolve((req.result as T | undefined) ?? null)
          req.onerror = () => reject(req.error)
        })
        return { ok: true, data }
      } catch (err) {
        return { ok: false, data: null, errorMessage: err instanceof Error ? err.message : 'IndexedDB 读取失败' }
      }
    },
    async set<T>(key: string, payload: T): Promise<StorageWriteResult> {
      try {
        const db = await openDb()
        const cloned = safeClone(payload)
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(storeName, 'readwrite')
          tx.objectStore(storeName).put(cloned, key)
          tx.oncomplete = () => resolve()
          tx.onerror = () => reject(tx.error)
        })
        return { ok: true }
      } catch (err) {
        return { ok: false, errorMessage: err instanceof Error ? err.message : 'IndexedDB 写入失败' }
      }
    },
    async delete(key: string): Promise<StorageWriteResult> {
      try {
        const db = await openDb()
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(storeName, 'readwrite')
          tx.objectStore(storeName).delete(key)
          tx.oncomplete = () => resolve()
          tx.onerror = () => reject(tx.error)
        })
        return { ok: true }
      } catch (err) {
        return { ok: false, errorMessage: err instanceof Error ? err.message : 'IndexedDB 删除失败' }
      }
    },
    async keys(prefix = ''): Promise<string[]> {
      try {
        const db = await openDb()
        const all = await new Promise<IDBValidKey[]>((resolve, reject) => {
          const tx = db.transaction(storeName, 'readonly')
          const req = tx.objectStore(storeName).getAllKeys()
          req.onsuccess = () => resolve(req.result)
          req.onerror = () => reject(req.error)
        })
        return all.map(String).filter(k => k.startsWith(prefix))
      } catch {
        return []
      }
    }
  }
}

export const activeStorageAdapter: SyncStorageAdapter = createBrowserLocalStorageAdapter()
export const activeAsyncStorageAdapter: AsyncStorageAdapter = createIndexedDBAdapter()
export const syncQueue = createSyncQueue(activeStorageAdapter)

/**
 * 获取或生成当前设备的持久化唯一标识（用于多端同步与设备授权管理）
 */
export function getOrCreateDeviceId(): string {
  const existing = activeStorageAdapter.readJson<{ id: string }>(DEVICE_ID_KEY).data?.id
  if (existing && existing.length >= 8) return existing
  const generated =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `dev_${crypto.randomUUID()}`
      : `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
  activeStorageAdapter.writeJson(DEVICE_ID_KEY, { id: generated })
  return generated
}

export function readStorageJson<T>(key: string): StorageReadResult<T> {
  return activeStorageAdapter.readJson<T>(key)
}

export function writeStorageJson<T>(key: string, payload: T): StorageWriteResult {
  return activeStorageAdapter.writeJson(key, payload)
}

export function removeStorageKey(key: string): StorageWriteResult {
  return activeStorageAdapter.remove(key)
}
