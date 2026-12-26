/**
 * 知己 ZHIJI 桌面端原生能力桥接（Tauri 2.0 + Web 自动降级）
 * - 在 Tauri 2.0 桌面端：直接调用系统托盘行为、全局快捷键事件与操作系统原生通知
 * - 在普通 Web 浏览器：安全降级为浏览器 Notification API，零报错
 */

interface GlobalTauriApi {
  core?: {
    invoke: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>
  }
  event?: {
    listen: <T = unknown>(
      event: string,
      handler: (payload: { payload: T }) => void
    ) => Promise<() => void>
  }
}

function getTauri(): GlobalTauriApi | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { __TAURI__?: GlobalTauriApi }
  return w.__TAURI__?.core?.invoke ? w.__TAURI__ : null
}

export function isDesktopRuntime(): boolean {
  return getTauri() !== null
}

export async function getDesktopRuntimeInfo(): Promise<{
  runtime: 'tauri-2' | 'web'
  platform: string
  version?: string
}> {
  const tauri = getTauri()
  if (tauri?.core) {
    try {
      const info = await tauri.core.invoke<{
        runtime: 'tauri-2'
        platform: string
        version: string
      }>('get_desktop_info')
      return info
    } catch {
      // fallback
    }
  }
  return { runtime: 'web', platform: typeof navigator !== 'undefined' ? navigator.platform : 'web' }
}

export async function syncDesktopCloseToTray(enabled: boolean): Promise<void> {
  const tauri = getTauri()
  if (!tauri?.core) return
  try {
    await tauri.core.invoke('set_close_to_tray', { enabled })
  } catch {
    // ignore outside desktop
  }
}

export async function sendSystemNotification(title: string, body: string): Promise<void> {
  const tauri = getTauri()
  if (tauri?.core) {
    try {
      await tauri.core.invoke('send_native_notification', { title, body })
      return
    } catch {
      // fallback to web notification
    }
  }
  if (typeof window !== 'undefined' && 'Notification' in window) {
    if (Notification.permission === 'granted') {
      new Notification(title, { body })
    } else if (Notification.permission !== 'denied') {
      const perm = await Notification.requestPermission()
      if (perm === 'granted') new Notification(title, { body })
    }
  }
}

export async function listenDesktopQuickCapture(onTrigger: () => void): Promise<() => void> {
  const tauri = getTauri()
  if (!tauri?.event) return () => {}
  try {
    return await tauri.event.listen('zhiji://quick-capture', () => {
      onTrigger()
    })
  } catch {
    return () => {}
  }
}
