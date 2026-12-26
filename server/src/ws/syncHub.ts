export interface SyncSocket {
  readonly readyState: number
  send(data: string): void
  close(code?: number, reason?: string): void
}

export interface FocusPresencePayload {
  active: boolean
  mode?: 'countdown' | 'stopwatch'
  endsAt?: number | null
  taskText?: string
  deviceName?: string
}

interface ClientSession {
  userId: string
  deviceId: string
  socket: SyncSocket
}

/**
 * 多端 WebSocket 实时唤醒与专注状态广播中心
 * - 任一设备 Push 成功后，毫秒级通知该用户其他在线设备执行 Pull
 * - 任一设备开启/暂停专注计时，可同步向其他端广播“正在专注中”状态，防止跨端重叠计时
 * - 设备被远程吊销时立即踢下线
 */
export class SyncRealtimeHub {
  private byUser = new Map<string, Map<string, ClientSession>>()

  register(userId: string, deviceId: string, socket: SyncSocket): void {
    let userMap = this.byUser.get(userId)
    if (!userMap) {
      userMap = new Map()
      this.byUser.set(userId, userMap)
    }
    const existing = userMap.get(deviceId)
    if (existing && existing.socket !== socket) {
      try {
        existing.socket.close(1000, 'replaced_by_new_connection')
      } catch {
        // ignore
      }
    }
    userMap.set(deviceId, { userId, deviceId, socket })
  }

  unregister(userId: string, deviceId: string, socket?: SyncSocket): void {
    const userMap = this.byUser.get(userId)
    if (!userMap) return
    const current = userMap.get(deviceId)
    if (current && (!socket || current.socket === socket)) {
      userMap.delete(deviceId)
    }
    if (userMap.size === 0) {
      this.byUser.delete(userId)
    }
  }

  kickDevice(userId: string, deviceId: string): void {
    const session = this.byUser.get(userId)?.get(deviceId)
    if (!session) return
    try {
      session.socket.send(JSON.stringify({ type: 'device_revoked', deviceId }))
      session.socket.close(4003, 'device_revoked')
    } catch {
      // ignore
    }
    this.unregister(userId, deviceId)
  }

  broadcastSyncWake(userId: string, sourceDeviceId: string, spaceId: string, latestSeq: number): number {
    return this.broadcastToOthers(userId, sourceDeviceId, {
      type: 'sync_wake',
      spaceId,
      latestSeq,
      sourceDeviceId,
      timestamp: new Date().toISOString()
    })
  }

  broadcastFocusPresence(userId: string, sourceDeviceId: string, presence: FocusPresencePayload): number {
    return this.broadcastToOthers(userId, sourceDeviceId, {
      type: 'focus_presence',
      sourceDeviceId,
      ...presence,
      timestamp: new Date().toISOString()
    })
  }

  onlineDeviceIds(userId: string): string[] {
    return [...(this.byUser.get(userId)?.keys() ?? [])]
  }

  private broadcastToOthers(userId: string, excludeDeviceId: string, message: Record<string, unknown>): number {
    const userMap = this.byUser.get(userId)
    if (!userMap) return 0
    const raw = JSON.stringify(message)
    let sent = 0
    for (const [did, session] of userMap.entries()) {
      if (did === excludeDeviceId) continue
      if (session.socket.readyState === 1) {
        try {
          session.socket.send(raw)
          sent++
        } catch {
          // ignore broken pipe
        }
      }
    }
    return sent
  }
}
