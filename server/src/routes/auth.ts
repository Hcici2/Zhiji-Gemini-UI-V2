import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import {
  generateRefreshToken,
  hashPassword,
  sha256Hex,
  signAccessToken,
  verifyAccessToken,
  verifyPassword,
  type AccessTokenPayload
} from '../auth/crypto.js'
import type { ZhijiSqliteStore } from '../db/sqliteStore.js'
import type { SyncRealtimeHub } from '../ws/syncHub.js'

const registerSchema = z.object({
  email: z.string().email('邮箱格式无效'),
  password: z.string().min(6, '密码长度至少 6 位').max(128),
  displayName: z.string().trim().min(1, '昵称不能为空').max(40),
  deviceId: z.string().min(4).max(120),
  deviceName: z.string().trim().min(1).max(80).default('未命名设备'),
  platform: z.enum(['web', 'windows', 'macos', 'ios', 'android']).default('web')
})

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  deviceId: z.string().min(4).max(120),
  deviceName: z.string().trim().min(1).max(80).default('未命名设备'),
  platform: z.enum(['web', 'windows', 'macos', 'ios', 'android']).default('web')
})

const refreshSchema = z.object({
  deviceId: z.string().min(4),
  refreshToken: z.string().min(12)
})

export interface AuthContext {
  userId: string
  email: string
  deviceId: string
}

export function createAuthGuard(store: ZhijiSqliteStore, jwtSecret: string) {
  return async function requireAuth(
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<AuthContext | null> {
    const authHeader = request.headers.authorization
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      reply.code(401).send({ error: 'UNAUTHORIZED', message: '缺少访问令牌' })
      return null
    }
    const token = authHeader.slice(7).trim()
    const payload: AccessTokenPayload | null = verifyAccessToken(token, jwtSecret)
    if (!payload) {
      reply.code(401).send({ error: 'INVALID_TOKEN', message: '访问令牌无效或已过期' })
      return null
    }
    const device = store.findDeviceById(payload.did)
    if (!device || device.userId !== payload.sub || device.revokedAt) {
      reply.code(401).send({ error: 'DEVICE_REVOKED', message: '当前设备授权已失效，请重新登录' })
      return null
    }
    store.touchDevice(device.id)
    return {
      userId: payload.sub,
      email: payload.email,
      deviceId: device.id
    }
  }
}

export function registerAuthRoutes(
  app: FastifyInstance,
  deps: { store: ZhijiSqliteStore; hub: SyncRealtimeHub; jwtSecret: string }
) {
  const { store, hub, jwtSecret } = deps
  const requireAuth = createAuthGuard(store, jwtSecret)

  app.post('/api/v1/auth/register', async (req, reply) => {
    const parsed = registerSchema.safeParse(req.body)
    if (!parsed.success) {
      return reply.code(400).send({ error: 'VALIDATION_ERROR', issues: parsed.error.issues })
    }
    const data = parsed.data
    if (store.findUserByEmail(data.email)) {
      return reply.code(409).send({ error: 'EMAIL_EXISTS', message: '该邮箱已注册，请直接登录' })
    }

    const user = store.createUser(data.email, hashPassword(data.password), data.displayName)
    const refreshToken = generateRefreshToken()
    const device = store.upsertDevice({
      deviceId: data.deviceId,
      userId: user.id,
      deviceName: data.deviceName,
      platform: data.platform,
      refreshTokenHash: sha256Hex(refreshToken)
    })
    const accessToken = signAccessToken(
      { sub: user.id, email: user.email, did: device.id },
      jwtSecret
    )

    return reply.code(201).send({
      user: { id: user.id, email: user.email, displayName: user.displayName },
      device: { id: device.id, deviceName: device.deviceName, platform: device.platform },
      accessToken,
      refreshToken
    })
  })

  app.post('/api/v1/auth/login', async (req, reply) => {
    const parsed = loginSchema.safeParse(req.body)
    if (!parsed.success) {
      return reply.code(400).send({ error: 'VALIDATION_ERROR', issues: parsed.error.issues })
    }
    const data = parsed.data
    const user = store.findUserByEmail(data.email)
    if (!user || !verifyPassword(data.password, user.passwordHash)) {
      return reply.code(401).send({ error: 'INVALID_CREDENTIALS', message: '邮箱或密码错误' })
    }

    const refreshToken = generateRefreshToken()
    const device = store.upsertDevice({
      deviceId: data.deviceId,
      userId: user.id,
      deviceName: data.deviceName,
      platform: data.platform,
      refreshTokenHash: sha256Hex(refreshToken)
    })
    const accessToken = signAccessToken(
      { sub: user.id, email: user.email, did: device.id },
      jwtSecret
    )

    return reply.send({
      user: { id: user.id, email: user.email, displayName: user.displayName },
      device: { id: device.id, deviceName: device.deviceName, platform: device.platform },
      accessToken,
      refreshToken
    })
  })

  app.post('/api/v1/auth/refresh', async (req, reply) => {
    const parsed = refreshSchema.safeParse(req.body)
    if (!parsed.success) {
      return reply.code(400).send({ error: 'VALIDATION_ERROR', issues: parsed.error.issues })
    }
    const { deviceId, refreshToken } = parsed.data
    const device = store.findDeviceById(deviceId)
    if (!device || device.revokedAt) {
      return reply.code(401).send({ error: 'DEVICE_REVOKED', message: '设备授权已失效' })
    }
    if (device.refreshTokenHash !== sha256Hex(refreshToken)) {
      return reply.code(401).send({ error: 'INVALID_REFRESH_TOKEN', message: '刷新令牌无效' })
    }
    const user = store.findUserById(device.userId)
    if (!user) {
      return reply.code(401).send({ error: 'USER_NOT_FOUND', message: '账号不存在' })
    }

    // Refresh Token 轮换防重放
    const nextRefresh = generateRefreshToken()
    store.rotateDeviceRefreshToken(device.id, sha256Hex(nextRefresh))
    const accessToken = signAccessToken(
      { sub: user.id, email: user.email, did: device.id },
      jwtSecret
    )
    return reply.send({ accessToken, refreshToken: nextRefresh })
  })

  app.post('/api/v1/auth/logout', async (req, reply) => {
    const auth = await requireAuth(req, reply)
    if (!auth) return
    store.revokeDevice(auth.userId, auth.deviceId)
    hub.kickDevice(auth.userId, auth.deviceId)
    return reply.send({ ok: true })
  })

  app.get('/api/v1/auth/me', async (req, reply) => {
    const auth = await requireAuth(req, reply)
    if (!auth) return
    const user = store.findUserById(auth.userId)
    if (!user) return reply.code(404).send({ error: 'USER_NOT_FOUND' })
    return reply.send({
      user: { id: user.id, email: user.email, displayName: user.displayName, createdAt: user.createdAt },
      currentDeviceId: auth.deviceId
    })
  })

  app.get('/api/v1/devices', async (req, reply) => {
    const auth = await requireAuth(req, reply)
    if (!auth) return
    const onlineSet = new Set(hub.onlineDeviceIds(auth.userId))
    const devices = store.listDevices(auth.userId).map(d => ({
      id: d.id,
      deviceName: d.deviceName,
      platform: d.platform,
      lastSeenAt: d.lastSeenAt,
      revokedAt: d.revokedAt,
      isCurrent: d.id === auth.deviceId,
      online: !d.revokedAt && onlineSet.has(d.id)
    }))
    return reply.send({ devices })
  })

  app.delete('/api/v1/devices/:deviceId', async (req, reply) => {
    const auth = await requireAuth(req, reply)
    if (!auth) return
    const { deviceId } = req.params as { deviceId: string }
    const ok = store.revokeDevice(auth.userId, deviceId)
    if (!ok) {
      return reply.code(404).send({ error: 'DEVICE_NOT_FOUND', message: '设备不存在或已撤销' })
    }
    hub.kickDevice(auth.userId, deviceId)
    return reply.send({ ok: true, revokedDeviceId: deviceId })
  })
}
