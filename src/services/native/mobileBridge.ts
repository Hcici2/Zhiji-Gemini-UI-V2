/**
 * 知己 ZHIJI 移动端原生能力桥接（Capacitor 7 + PWA/Web 自动降级）
 * - 触觉反馈（Haptics）：待办勾选、专注结束给予细腻短震动
 * - 后台防冻结定时通知（LocalNotifications）：锁屏/切后台到点准时响铃提醒
 * - 状态栏主题同步：随森林绿浅色/深色模式自动更新 iOS/Android 状态栏与 PWA theme-color
 */

interface CapacitorGlobal {
  isNativePlatform?: () => boolean
  getPlatform?: () => 'ios' | 'android' | 'web'
  Plugins?: {
    Haptics?: {
      impact?: (opts: { style: 'LIGHT' | 'MEDIUM' | 'HEAVY' }) => Promise<void>
      notification?: (opts: { type: 'SUCCESS' | 'WARNING' | 'ERROR' }) => Promise<void>
    }
    LocalNotifications?: {
      requestPermissions?: () => Promise<{ display: string }>
      schedule?: (opts: {
        notifications: Array<{
          id: number
          title: string
          body: string
          schedule: { at: Date }
        }>
      }) => Promise<void>
      cancel?: (opts: { notifications: Array<{ id: number }> }) => Promise<void>
    }
    StatusBar?: {
      setStyle?: (opts: { style: 'DARK' | 'LIGHT' }) => Promise<void>
      setBackgroundColor?: (opts: { color: string }) => Promise<void>
    }
  }
}

const FOCUS_NOTIF_ID = 202601

function getCap(): CapacitorGlobal | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { Capacitor?: CapacitorGlobal }
  return w.Capacitor ?? null
}

export function getMobilePlatform(): 'ios' | 'android' | 'web' {
  const cap = getCap()
  if (cap?.getPlatform) return cap.getPlatform()
  return 'web'
}

export function isNativeMobileRuntime(): boolean {
  const cap = getCap()
  return Boolean(cap?.isNativePlatform?.())
}

export async function triggerHaptic(kind: 'light' | 'medium' | 'success' = 'light'): Promise<void> {
  const haptics = getCap()?.Plugins?.Haptics
  if (haptics) {
    try {
      if (kind === 'success' && haptics.notification) {
        await haptics.notification({ type: 'SUCCESS' })
        return
      }
      if (haptics.impact) {
        await haptics.impact({ style: kind === 'medium' ? 'MEDIUM' : 'LIGHT' })
        return
      }
    } catch {
      // ignore
    }
  }
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(kind === 'success' ? [14, 30, 18] : 10)
  }
}

export async function scheduleFocusEndNotification(
  title: string,
  body: string,
  fireAtMs: number
): Promise<void> {
  const localNotif = getCap()?.Plugins?.LocalNotifications
  if (!localNotif?.schedule || fireAtMs <= Date.now()) return
  try {
    await localNotif.requestPermissions?.()
    await localNotif.cancel?.({ notifications: [{ id: FOCUS_NOTIF_ID }] })
    await localNotif.schedule({
      notifications: [
        {
          id: FOCUS_NOTIF_ID,
          title,
          body,
          schedule: { at: new Date(fireAtMs) }
        }
      ]
    })
  } catch {
    // ignore outside native mobile
  }
}

export async function cancelFocusEndNotification(): Promise<void> {
  const localNotif = getCap()?.Plugins?.LocalNotifications
  if (!localNotif?.cancel) return
  try {
    await localNotif.cancel({ notifications: [{ id: FOCUS_NOTIF_ID }] })
  } catch {
    // ignore
  }
}

export async function syncMobileStatusBar(theme: 'light' | 'dark'): Promise<void> {
  const bg = theme === 'dark' ? '#111814' : '#f5f8f5'
  if (typeof document !== 'undefined') {
    let meta = document.querySelector('meta[name="theme-color"]')
    if (!meta) {
      meta = document.createElement('meta')
      meta.setAttribute('name', 'theme-color')
      document.head.appendChild(meta)
    }
    meta.setAttribute('content', bg)
  }
  const sb = getCap()?.Plugins?.StatusBar
  if (sb) {
    try {
      await sb.setStyle?.({ style: theme === 'dark' ? 'DARK' : 'LIGHT' })
      await sb.setBackgroundColor?.({ color: bg })
    } catch {
      // ignore
    }
  }
}
