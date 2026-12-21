import { toRaw } from 'vue'

/**
 * 安全深拷贝普通数据，避免 structuredClone 直接作用于 Vue Proxy 抛出 DataCloneError
 */
export function safeClone<T>(value: T): T {
  const raw = toRaw(value)
  return JSON.parse(JSON.stringify(raw)) as T
}

export interface StorageWriteResult {
  ok: boolean
  errorMessage?: string
}

export function readStorageJson<T>(key: string): { ok: boolean; data: T | null; errorMessage?: string } {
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
}

export function writeStorageJson<T>(key: string, payload: T): StorageWriteResult {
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
}

export function removeStorageKey(key: string): StorageWriteResult {
  try {
    window.localStorage.removeItem(key)
    return { ok: true }
  } catch (err) {
    return {
      ok: false,
      errorMessage: err instanceof Error ? err.message : '清理本地草稿失败'
    }
  }
}
