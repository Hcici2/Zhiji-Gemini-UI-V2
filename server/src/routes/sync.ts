import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { verifyAccessToken } from '../auth/crypto.js'
import { createAuthGuard } from './auth.js'
import type { ZhijiSqliteStore } from '../db/sqliteStore.js'
import type { SyncRealtimeHub } from '../ws/syncHub.js'

const entityTypes = [
  'note',
  'review',
  'task',
  'todo_habit',
  'focus_session',
  'bookmark',
  'attachment',
  'reading_progress',
  'template',
  'saved_filter'
] as const

const pushSchema = z.object({
  spaceId: z.string().min(1).max(80).default('default'),
  ops: z
    .array(
      z.object({
        opId: z.string().min(1).max(120),
        entityType: z.enum(entityTypes),
        entityId: z.string().min(1).max(120),
        op: z.enum(['upsert', 'soft_delete', 'purge']),
        baseVersion: z.number().int().min(0),
        payload: z.record(z.unknown()).nullable()
      })
    )
    .max(200)
})

const pullQuerySchema = z.object({
  spaceId: z.string().min(1).max(80).default('default'),
  since: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(500).default(200)
})

const transferSchema = z.object({
  id:z.string().uuid(),
  action:z.enum(['offer','claim','ack']),
  timer:z.object({
    todoId:z.string().optional(),activeTaskText:z.string(),activeTaskId:z.string().nullable(),
    mode:z.enum(['countdown','stopwatch']),targetMinutes:z.number().positive(),targetSeconds:z.number().positive().optional(),
    sessionStartedAt:z.number().positive(),running:z.literal(false),paused:z.literal(true),
    segmentStartedAt:z.null(),pauseStartedAt:z.number().nullable().optional(),
    accumulatedSec:z.number().int().nonnegative(),pausedAccumulatedSec:z.number().nonnegative().optional(),
    segments:z.array(z.object({start:z.number(),end:z.number()}).refine(s=>s.start<=s.end)).optional(),
    duePromptDismissed:z.boolean().optional(),deviceLabel:z.string().optional(),
    outcome:z.string().optional(),nextStep:z.string().optional()
  }).optional()
})

export function registerSyncRoutes(
  app: FastifyInstance,
  deps: { store: ZhijiSqliteStore; hub: SyncRealtimeHub; jwtSecret: string }
) {
  const { store, hub, jwtSecret } = deps
  const requireAuth = createAuthGuard(store, jwtSecret)

  app.post('/api/v1/sync/push', async (req, reply) => {
    const auth = await requireAuth(req, reply)
    if (!auth) return
    const parsed = pushSchema.safeParse(req.body)
    if (!parsed.success) {
      return reply.code(400).send({ error: 'VALIDATION_ERROR', issues: parsed.error.issues })
    }

    const result = store.pushSyncOps({
      userId: auth.userId,
      deviceId: auth.deviceId,
      spaceId: parsed.data.spaceId,
      ops: parsed.data.ops
    })

    // 若有已接纳的变更，通过 WebSocket 实时唤醒该用户的其他在线设备
    if (result.accepted.length > 0) {
      hub.broadcastSyncWake(auth.userId, auth.deviceId, parsed.data.spaceId, result.latestSeq)
    }

    return reply.send(result)
  })

  app.get('/api/v1/sync/pull', async (req, reply) => {
    const auth = await requireAuth(req, reply)
    if (!auth) return
    const parsed = pullQuerySchema.safeParse(req.query)
    if (!parsed.success) {
      return reply.code(400).send({ error: 'VALIDATION_ERROR', issues: parsed.error.issues })
    }

    const result = store.pullSyncChanges({
      userId: auth.userId,
      spaceId: parsed.data.spaceId,
      sinceSeq: parsed.data.since,
      limit: parsed.data.limit
    })

    return reply.send({...result, transfer:parsed.data.spaceId==='local' ? store.pendingTimer(auth.userId,auth.deviceId) : null})
  })

  app.post('/api/v1/timer-transfer',async(req,reply)=>{
    const auth=await requireAuth(req,reply)
    if (!auth) return
    const input=transferSchema.safeParse(req.body)
    if (!input.success) return reply.code(400).send({error:'INVALID_TIMER'})
    const {userId,deviceId}=auth
    const {action,id,timer}=input.data
    let result:unknown=true
    if (action==='offer') {
      if (!timer) return reply.code(400).send({error:'INVALID_TIMER'})
      result=store.offerTimer(userId,deviceId,id,timer)
    } else if (action==='claim') result=store.claimTimer(userId,deviceId,id)
    else result=store.acknowledgeTimer(userId,deviceId,id)
    if (!result) return reply.code(409).send({error:'TRANSFER_UNAVAILABLE'})
    hub.broadcastSyncWake(userId,deviceId,'local',0)
    return {ok:true,timer:action==='claim'?result:undefined}
  })

  // WebSocket 实时唤醒与跨端专注状态广播
  app.get('/api/v1/sync/ws', { websocket: true }, (socket, req) => {
    const query = req.query as { token?: string }
    const token = query?.token?.trim()
    if (!token) {
      socket.close(4001, 'missing_token')
      return
    }
    const payload = verifyAccessToken(token, jwtSecret)
    if (!payload) {
      socket.close(4001, 'invalid_token')
      return
    }
    const device = store.findDeviceById(payload.did)
    if (!device || device.userId !== payload.sub || device.revokedAt) {
      socket.close(4003, 'device_revoked')
      return
    }

    hub.register(payload.sub, device.id, socket)
    socket.send(
      JSON.stringify({
        type: 'connected',
        deviceId: device.id,
        onlineDevices: hub.onlineDeviceIds(payload.sub)
      })
    )

    socket.on('message', (raw: { toString(): string }) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string
          active?: boolean
          mode?: 'countdown' | 'stopwatch'
          endsAt?: number | null
          taskText?: string
        }
        if (msg.type === 'ping') {
          store.touchDevice(device.id)
          socket.send(JSON.stringify({ type: 'pong', ts: Date.now() }))
        } else if (msg.type === 'focus_presence') {
          hub.broadcastFocusPresence(payload.sub, device.id, {
            active: Boolean(msg.active),
            mode: msg.mode,
            endsAt: msg.endsAt ?? null,
            taskText: msg.taskText,
            deviceName: device.deviceName
          })
        }
      } catch {
        // ignore malformed client frame
      }
    })

    socket.on('close', () => {
      hub.unregister(payload.sub, device.id, socket)
    })
  })
}
