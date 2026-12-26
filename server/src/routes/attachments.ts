import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { verifyAccessToken } from '../auth/crypto.js'
import { createAuthGuard } from './auth.js'
import type { ZhijiSqliteStore } from '../db/sqliteStore.js'

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024 // 15 MB

const uploadSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().min(1).max(120).default('application/octet-stream'),
  dataBase64: z.string().min(1)
})

export function registerAttachmentRoutes(
  app: FastifyInstance,
  deps: { store: ZhijiSqliteStore; jwtSecret: string; blobDir: string }
) {
  const { store, jwtSecret, blobDir } = deps
  const requireAuth = createAuthGuard(store, jwtSecret)

  fs.mkdirSync(blobDir, { recursive: true })

  // SHA-256 去重真文件上传接口
  app.post('/api/v1/attachments/upload', async (req, reply) => {
    const auth = await requireAuth(req, reply)
    if (!auth) return

    const parsed = uploadSchema.safeParse(req.body)
    if (!parsed.success) {
      return reply.code(400).send({ error: 'VALIDATION_ERROR', issues: parsed.error.issues })
    }

    const rawBytes = Buffer.from(parsed.data.dataBase64, 'base64')
    if (rawBytes.length === 0 || rawBytes.length > MAX_UPLOAD_BYTES) {
      return reply.code(413).send({
        error: 'FILE_TOO_LARGE',
        message: `附件大小需在 1B 至 ${MAX_UPLOAD_BYTES / (1024 * 1024)}MB 之间`
      })
    }

    const sha256 = crypto.createHash('sha256').update(rawBytes).digest('hex')
    const existing = store.findAttachmentByUserSha(auth.userId, sha256)
    if (existing && fs.existsSync(existing.storagePath)) {
      return reply.send({
        id: existing.id,
        sha256: existing.sha256,
        fileName: existing.fileName,
        mimeType: existing.mimeType,
        sizeBytes: existing.sizeBytes,
        deduplicated: true,
        downloadUrl: `/api/v1/attachments/${existing.id}`
      })
    }

    const storagePath = path.join(blobDir, sha256)
    if (!fs.existsSync(storagePath)) {
      fs.writeFileSync(storagePath, rawBytes)
    }

    const record = store.createAttachmentBlob({
      userId: auth.userId,
      sha256,
      fileName: parsed.data.fileName,
      mimeType: parsed.data.mimeType,
      sizeBytes: rawBytes.length,
      storagePath
    })

    return reply.code(201).send({
      id: record.id,
      sha256: record.sha256,
      fileName: record.fileName,
      mimeType: record.mimeType,
      sizeBytes: record.sizeBytes,
      deduplicated: false,
      downloadUrl: `/api/v1/attachments/${record.id}`
    })
  })

  // 受控附件下载接口（支持 Authorization Header 或 ?token= 用于图片预览）
  app.get('/api/v1/attachments/:id', async (req, reply) => {
    const query = req.query as { token?: string }
    const headerToken = req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.slice(7).trim()
      : undefined
    const token = headerToken || query.token?.trim()
    if (!token) {
      return reply.code(401).send({ error: 'UNAUTHORIZED', message: '缺少访问令牌' })
    }
    const payload = verifyAccessToken(token, jwtSecret)
    if (!payload) {
      return reply.code(401).send({ error: 'INVALID_TOKEN', message: '访问令牌无效或已过期' })
    }
    const device = store.findDeviceById(payload.did)
    if (!device || device.userId !== payload.sub || device.revokedAt) {
      return reply.code(401).send({ error: 'DEVICE_REVOKED', message: '设备授权已失效' })
    }

    const { id } = req.params as { id: string }
    const record = store.findAttachmentById(payload.sub, id)
    if (!record || !fs.existsSync(record.storagePath)) {
      return reply.code(404).send({ error: 'NOT_FOUND', message: '附件原件不存在' })
    }

    const fileBuf = fs.readFileSync(record.storagePath)
    reply.header('Content-Type', record.mimeType)
    reply.header('Cache-Control', 'private, max-age=86400')
    reply.header('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(record.fileName)}`)
    return reply.send(fileBuf)
  })
}
