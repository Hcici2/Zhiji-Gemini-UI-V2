/**
 * 知己 ZHIJI 移动端原生能力桥接（Capacitor 7 + PWA/Web 自动降级）
 * - 触觉反馈（Haptics）：待办勾选、专注结束给予细腻短震动
 * - 倒计时到点提醒及 Android 计时通知，非精确闹钟可能由系统延迟投递
 * - 状态栏主题同步：随森林绿浅色/深色模式自动更新 iOS/Android 状态栏与 PWA theme-color
 */

import { clock } from '../../utils/planTime'
import type { ActiveTimerState } from '../../types'
type ClockAction = { action: 'pause' | 'resume' | 'finish' | 'open'; session: string }

interface CapacitorGlobal {
  isNativePlatform?: () => boolean
  getPlatform?: () => 'ios' | 'android' | 'web'
  Plugins?: {
    PlanClock?: {
      update: (data: Record<string, unknown>) => Promise<void>
      addListener: (name: string, listener: (e: ClockAction) => void) => Promise<{remove: () => void}>
    }
    Haptics?: {
      impact?: (opts: { style: 'LIGHT' | 'MEDIUM' | 'HEAVY' }) => Promise<void>
      notification?: (opts: { type: 'SUCCESS' | 'WARNING' | 'ERROR' }) => Promise<void>
    }
    LocalNotifications?: {
      checkExactNotificationSetting?: () => Promise<{exact_alarm: string}>
      requestPermissions?: () => Promise<{ display: string }>
      schedule?: (opts: {
        notifications: Array<{
          id: number
          title: string
          body: string
          isExactNotification: boolean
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

export function onClockAction(listener: (event: ClockAction) => void) {
  const subscription = getCap()?.Plugins?.PlanClock?.addListener('clockAction', listener)
  return () => { void subscription?.then(handle => handle.remove()) }
}

// Serialize updates so a late permission response cannot re-arm a paused timer.
let pending = Promise.resolve()
let revision = 0
export function syncClockNotification(t: ActiveTimerState, elapsed: number, target: number) {
  const plugins = getCap()?.Plugins
  const local = plugins?.LocalNotifications
  if (!local?.schedule) return
  const version = ++revision
  const active = t.running || t.paused
  const countdown = t.mode === 'countdown' && !t.duePromptDismissed
  const seconds = countdown ? Math.max(0, target - elapsed) : elapsed
  const when = Date.now() + (countdown ? seconds : -seconds) * 1000
  const state = active ? {
    session: String(t.sessionStartedAt), title: t.activeTaskText, when, countdown, running: t.running,
    label: t.paused ? '已暂停 · ' + clock(seconds) : countdown ? '倒计时' : '正在计时'
  } : {}
  pending = pending.then(async () => {
    if (version !== revision) return
    await local.cancel?.({ notifications: [{ id: FOCUS_NOTIF_ID }] })
    if (active && (await local.requestPermissions?.())?.display !== 'granted') return
    if (version !== revision) return
    await plugins?.PlanClock?.update(state)
    if (!t.running || !countdown || when <= Date.now()) return
    const exact = getMobilePlatform() === 'android' && (await local.checkExactNotificationSetting?.())?.exact_alarm === 'granted'
    if (version !== revision) return
    await local.schedule?.({ notifications: [{
      id: FOCUS_NOTIF_ID, title: '倒计时结束', body: '「' + t.activeTaskText + '」已暂停，点开可继续加时',
      schedule: { at: new Date(when) }, isExactNotification: exact
    }] })
  }).catch(error => console.warn('无法更新计时通知', error))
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
