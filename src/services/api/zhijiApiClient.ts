import { getOrCreateDeviceId, readStorageJson, removeStorageKey, writeStorageJson } from '../storageService'
import type {
  SyncOperation,
  SyncPullResponse,
  SyncPushResponse
} from '../storage/types'

const SESSION_KEY = 'zhiji-cloud-session-v1'
const SERVER_URL_KEY = 'zhiji-cloud-server-url-v1'
const DEFAULT_SERVER_URL = 'http://127.0.0.1:8787'

export interface CloudUser {
  id: string
  email: string
  displayName: string
}

export interface CloudDeviceItem {
  id: string
  deviceName: string
  platform: string
  lastSeenAt: string
  revokedAt: string | null
  isCurrent: boolean
  online: boolean
}

export interface CloudAuthSession {
  serverUrl: string
  user: CloudUser
  deviceId: string
  deviceName: string
  accessToken: string
  refreshToken: string
}

export function getSavedServerUrl(): string {
  const saved = readStorageJson<{ url: string }>(SERVER_URL_KEY).data?.url
  return saved ? saved.replace(/\/+$/, '') : DEFAULT_SERVER_URL
}

export function saveServerUrl(url: string): string {
  const clean = (url.trim() || DEFAULT_SERVER_URL).replace(/\/+$/, '')
  writeStorageJson(SERVER_URL_KEY, { url: clean })
  return clean
}

export function getSavedCloudSession(): CloudAuthSession | null {
  return readStorageJson<CloudAuthSession>(SESSION_KEY).data
}

export function saveCloudSession(session: CloudAuthSession): void {
  if (!writeStorageJson(SESSION_KEY, session).ok) throw new Error('无法保存登录信息，请检查本机存储空间')
  window.dispatchEvent(new Event('zhiji-session'))
}

export function clearCloudSession(): void {
  removeStorageKey(SESSION_KEY)
  window.dispatchEvent(new Event('zhiji-session'))
}

export function detectClientPlatform(): 'web' | 'windows' | 'macos' | 'ios' | 'android' {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : ''
  if (/iphone|ipad|ipod/.test(ua)) return 'ios'
  if (/android/.test(ua)) return 'android'
  if (/windows/.test(ua)) return 'windows'
  if (/mac os/.test(ua)) return 'macos'
  return 'web'
}

export function detectDefaultDeviceName(): string {
  const p = detectClientPlatform()
  if (p === 'windows') return 'Windows 桌面端'
  if (p === 'macos') return 'macOS 桌面端'
  if (p === 'ios') return 'iOS 手机端'
  if (p === 'android') return 'Android 手机端'
  return '知己 Web 浏览器'
}

async function parseJsonSafe(res: Response): Promise<Record<string, unknown>> {
  try {
    return (await res.json()) as Record<string, unknown>
  } catch {
    return {}
  }
}

export async function checkServerHealth(serverUrl: string): Promise<{
  ok: boolean
  version?: string
  dbDriver?: string
  error?: string
}> {
  const clean = serverUrl.replace(/\/+$/, '')
  try {
    const res = await fetch(`${clean}/api/v1/health`, { method: 'GET' })
    const data = await parseJsonSafe(res)
    if (!res.ok || data.status !== 'ok') {
      return { ok: false, error: `服务返回异常状态 ${res.status}` }
    }
    return {
      ok: true,
      version: String(data.version ?? ''),
      dbDriver: String(data.dbDriver ?? '')
    }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : '无法连接到同步服务器'
    }
  }
}

export async function registerCloudAccount(input: {
  serverUrl: string
  email: string
  password: string
  displayName: string
  deviceName?: string
}): Promise<CloudAuthSession> {
  const clean = saveServerUrl(input.serverUrl)
  const deviceId = getOrCreateDeviceId()
  const deviceName = input.deviceName?.trim() || detectDefaultDeviceName()
  const res = await fetch(`${clean}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: input.email.trim(),
      password: input.password,
      displayName: input.displayName.trim(),
      deviceId,
      deviceName,
      platform: detectClientPlatform()
    })
  })
  const data = await parseJsonSafe(res)
  if (!res.ok) {
    throw new Error(String(data.message || '注册失败，请检查邮箱与密码'))
  }
  const session: CloudAuthSession = {
    serverUrl: clean,
    user: data.user as CloudUser,
    deviceId: (data.device as { id: string }).id,
    deviceName: (data.device as { deviceName: string }).deviceName,
    accessToken: String(data.accessToken),
    refreshToken: String(data.refreshToken)
  }
  saveCloudSession(session)
  return session
}

export async function loginCloudAccount(input: {
  serverUrl: string
  email: string
  password: string
  deviceName?: string
}): Promise<CloudAuthSession> {
  const clean = saveServerUrl(input.serverUrl)
  const deviceId = getOrCreateDeviceId()
  const deviceName = input.deviceName?.trim() || detectDefaultDeviceName()
  const res = await fetch(`${clean}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: input.email.trim(),
      password: input.password,
      deviceId,
      deviceName,
      platform: detectClientPlatform()
    })
  })
  const data = await parseJsonSafe(res)
  if (!res.ok) {
    throw new Error(String(data.message || '邮箱或密码错误'))
  }
  const session: CloudAuthSession = {
    serverUrl: clean,
    user: data.user as CloudUser,
    deviceId: (data.device as { id: string }).id,
    deviceName: (data.device as { deviceName: string }).deviceName,
    accessToken: String(data.accessToken),
    refreshToken: String(data.refreshToken)
  }
  saveCloudSession(session)
  return session
}

async function refreshAccessToken(session: CloudAuthSession): Promise<CloudAuthSession | null> {
  try {
    const res = await fetch(`${session.serverUrl}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceId: session.deviceId,
        refreshToken: session.refreshToken
      })
    })
    if (!res.ok) return null
    const data = await parseJsonSafe(res)
    const updated: CloudAuthSession = {
      ...session,
      accessToken: String(data.accessToken),
      refreshToken: String(data.refreshToken)
    }
    if (getSavedCloudSession()?.refreshToken !== session.refreshToken) return null
    saveCloudSession(updated)
    return updated
  } catch {
    return null
  }
}

let refreshing: { token: string; request: Promise<CloudAuthSession | null> } | undefined

export async function authedFetch(
  path: string,
  init: RequestInit = {}
): Promise<{ res: Response; session: CloudAuthSession }> {
  let session = getSavedCloudSession()
  if (!session) throw new Error('尚未登录云端同步账号')

  const doReq = (token: string) =>
    fetch(`${session!.serverUrl}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers || {}),
        Authorization: `Bearer ${token}`
      }
    })

  let res = await doReq(session.accessToken)
  if (res.status === 401) {
    const current = getSavedCloudSession()
    if (!current || current.deviceId !== session.deviceId || current.serverUrl !== session.serverUrl ||
        current.user.id !== session.user.id) throw new Error('账号已切换')
    if (current.refreshToken === session.refreshToken && refreshing?.token !== session.refreshToken) {
      const token = session.refreshToken
      refreshing = { token, request: refreshAccessToken(session).finally(() => {
        if (refreshing?.token === token) refreshing = undefined
      }) }
    }
    const refreshed = current.refreshToken !== session.refreshToken ? current : await refreshing?.request
    if (!refreshed) {
      if (getSavedCloudSession()?.refreshToken === session.refreshToken) clearCloudSession()
      throw new Error('登录授权已过期或当前设备已被撤销，请重新登录')
    }
    session = refreshed
    res = await doReq(session.accessToken)
  }
  return { res, session }
}

export async function logoutCloudAccount(): Promise<void> {
  try {
    await authedFetch('/api/v1/auth/logout', { method: 'POST', body: '{}' })
  } catch {
    // ignore network failure on logout
  } finally {
    clearCloudSession()
  }
}

export async function fetchCloudDevices(): Promise<CloudDeviceItem[]> {
  const { res } = await authedFetch('/api/v1/devices', { method: 'GET' })
  const data = await parseJsonSafe(res)
  if (!res.ok) throw new Error(String(data.message || '获取设备列表失败'))
  return (data.devices as CloudDeviceItem[]) ?? []
}

export async function revokeCloudDevice(deviceId: string): Promise<void> {
  const { res } = await authedFetch(`/api/v1/devices/${encodeURIComponent(deviceId)}`, {
    method: 'DELETE'
  })
  const data = await parseJsonSafe(res)
  if (!res.ok) throw new Error(String(data.message || '撤销设备授权失败'))
}

export async function pushCloudSyncOps(
  spaceId: string,
  ops: SyncOperation[]
): Promise<SyncPushResponse> {
  const { res } = await authedFetch('/api/v1/sync/push', {
    method: 'POST',
    body: JSON.stringify({
      spaceId,
      ops: ops.map(o => ({
        opId: o.opId,
        entityType: o.entityType,
        entityId: o.entityId,
        op: o.op,
        baseVersion: o.baseVersion,
        payload: o.payload
      }))
    })
  })
  const data = await parseJsonSafe(res)
  if (!res.ok) throw new Error(String(data.message || '同步推送失败'))
  return data as unknown as SyncPushResponse
}

export async function pullCloudSyncChanges(
  spaceId: string,
  since: number,
  limit = 200
): Promise<SyncPullResponse> {
  const qs = new URLSearchParams({
    spaceId,
    since: String(since),
    limit: String(limit)
  })
  const { res } = await authedFetch(`/api/v1/sync/pull?${qs.toString()}`, { method: 'GET' })
  const data = await parseJsonSafe(res)
  if (!res.ok) throw new Error(String(data.message || '增量拉取失败'))
  return data as unknown as SyncPullResponse
}

export async function uploadCloudAttachment(input: {
  fileName: string
  mimeType: string
  dataBase64: string
}): Promise<{
  id: string
  sha256: string
  fileName: string
  mimeType: string
  sizeBytes: number
  deduplicated: boolean
  downloadUrl: string
}> {
  const { res } = await authedFetch('/api/v1/attachments/upload', {
    method: 'POST',
    body: JSON.stringify(input)
  })
  const data = await parseJsonSafe(res)
  if (!res.ok) throw new Error(String(data.message || '附件云端上传失败'))
  return data as {
    id: string
    sha256: string
    fileName: string
    mimeType: string
    sizeBytes: number
    deduplicated: boolean
    downloadUrl: string
  }
}

export interface SyncWsHandlers {
  onStatusChange?: (status: 'connected' | 'disconnected') => void
  onSyncWake?: (payload: { spaceId: string; latestSeq: number; sourceDeviceId: string }) => void
  onFocusPresence?: (payload: {
    active: boolean
    deviceName?: string
    taskText?: string
    endsAt?: number | null
  }) => void
  onDeviceRevoked?: () => void
}

export function connectCloudSyncWs(session: CloudAuthSession, handlers: SyncWsHandlers): () => void {
  const wsBase = session.serverUrl.replace(/^http/i, 'ws')
  let ws: WebSocket | null = null
  let closedByUser = false
  let retryTimer: number | null = null
  let attempt = 0

  function open() {
    if (closedByUser) return
    const latest = getSavedCloudSession()
    if (!latest || latest.deviceId !== session.deviceId || latest.serverUrl !== session.serverUrl ||
        latest.user.id !== session.user.id) return
    ws = new WebSocket(`${wsBase}/api/v1/sync/ws?token=${encodeURIComponent(latest.accessToken)}`)
    ws.onopen = () => {
      attempt = 0
      handlers.onStatusChange?.('connected')
    }
    ws.onmessage = evt => {
      if (closedByUser) return
      try {
        const msg = JSON.parse(String(evt.data)) as Record<string, unknown>
        if (msg.type === 'sync_wake') {
          handlers.onSyncWake?.({
            spaceId: String(msg.spaceId ?? 'default'),
            latestSeq: Number(msg.latestSeq ?? 0),
            sourceDeviceId: String(msg.sourceDeviceId ?? '')
          })
        } else if (msg.type === 'focus_presence') {
          handlers.onFocusPresence?.({
            active: Boolean(msg.active),
            deviceName: msg.deviceName ? String(msg.deviceName) : undefined,
            taskText: msg.taskText ? String(msg.taskText) : undefined,
            endsAt: typeof msg.endsAt === 'number' ? msg.endsAt : null
          })
        } else if (msg.type === 'device_revoked') {
          clearCloudSession()
          closedByUser = true
          handlers.onDeviceRevoked?.()
        }
      } catch {
        // ignore malformed frame
      }
    }
    ws.onclose = () => {
      if (closedByUser) return
      handlers.onStatusChange?.('disconnected')
      if (!closedByUser) {
        const delay = Math.min(15000, 1500 * Math.pow(2, attempt++))
        retryTimer = window.setTimeout(open, delay)
      }
    }
  }

  open()

  return () => {
    closedByUser = true
    if (retryTimer !== null) window.clearTimeout(retryTimer)
    try {
      ws?.close(1000, 'client_disconnect')
    } catch {
      // ignore
    }
  }
}
