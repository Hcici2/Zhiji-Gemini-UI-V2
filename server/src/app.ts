import path from 'node:path'
import os from 'node:os'
import Fastify, { type FastifyInstance } from 'fastify'
import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'
import websocket from '@fastify/websocket'
import { loadConfig, type AppConfig } from './config.js'
import { ZhijiSqliteStore } from './db/sqliteStore.js'
import { SyncRealtimeHub } from './ws/syncHub.js'
import { registerAuthRoutes } from './routes/auth.js'
import { registerSyncRoutes } from './routes/sync.js'
import { registerAttachmentRoutes } from './routes/attachments.js'
import { registerOriginalRoutes } from './routes/originals.js'

export interface BuildServerOptions {
  config?: Partial<AppConfig>
  logger?: boolean
  sqlitePath?: string
  blobDir?: string
}

export async function buildServer(opts: BuildServerOptions = {}): Promise<{
  app: FastifyInstance
  config: AppConfig
  store: ZhijiSqliteStore
  hub: SyncRealtimeHub
}> {
  const baseConfig = loadConfig()
  const config: AppConfig = { ...baseConfig, ...opts.config }

  const store = new ZhijiSqliteStore(opts.sqlitePath ?? config.SQLITE_PATH)
  const hub = new SyncRealtimeHub()

  const app = Fastify({
    logger: opts.logger ?? config.NODE_ENV === 'development',
    bodyLimit: 22 * 1024 * 1024
  })

  app.addHook('onClose', async () => {
    store.close()
  })

  await app.register(cors, {
    origin: (origin, cb) => {
      if (
        !origin ||
        config.corsOrigins.includes(origin) ||
        origin === 'https://localhost' ||
        origin === 'http://localhost' ||
        origin.startsWith('tauri://') ||
        origin.startsWith('capacitor://') ||
        origin.startsWith('https://tauri.localhost')
      ) {
        cb(null, true)
        return
      }
      cb(null, false)
    },
    credentials: true
  })

  await app.register(rateLimit, {
    max: 180,
    timeWindow: '1 minute'
  })

  await app.register(websocket)

  // 服务探活接口
  app.get('/api/v1/health', async () => ({
    status: 'ok',
    service: 'zhiji-server',
    version: '2.1.0-alpha.1',
    dbDriver: config.DB_DRIVER,
    timestamp: new Date().toISOString()
  }))

  // 客户端元信息与版本检查接口
  app.get('/api/v1/meta', async () => ({
    product: '知己 ZHIJI',
    apiVersion: 'v1',
    syncProtocol: 'cursor-pull-push-v1',
    supportedEntities: [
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
    ]
  }))

  registerAuthRoutes(app, { store, hub, jwtSecret: config.JWT_SECRET })
  registerSyncRoutes(app, { store, hub, jwtSecret: config.JWT_SECRET })
  const blobDir =
    opts.blobDir ??
    (opts.sqlitePath === ':memory:'
      ? path.join(os.tmpdir(), 'zhiji-test-blobs')
      : path.resolve('./data/blobs'))
  registerAttachmentRoutes(app, { store, jwtSecret: config.JWT_SECRET, blobDir })
  registerOriginalRoutes(app, { store, jwtSecret: config.JWT_SECRET, blobDir })

  return { app, config, store, hub }
}
