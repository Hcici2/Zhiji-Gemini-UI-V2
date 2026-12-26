import Fastify, { type FastifyInstance } from 'fastify'
import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'
import websocket from '@fastify/websocket'
import { loadConfig, type AppConfig } from './config.js'

export interface BuildServerOptions {
  config?: Partial<AppConfig>
  logger?: boolean
}

export async function buildServer(opts: BuildServerOptions = {}): Promise<{
  app: FastifyInstance
  config: AppConfig
}> {
  const baseConfig = loadConfig()
  const config: AppConfig = { ...baseConfig, ...opts.config }

  const app = Fastify({
    logger: opts.logger ?? config.NODE_ENV === 'development'
  })

  await app.register(cors, {
    origin: (origin, cb) => {
      // 允许无 Origin 请求（桌面端/移动端原生请求、curl）以及白名单源 / Tauri / Capacitor 协议
      if (
        !origin ||
        config.corsOrigins.includes(origin) ||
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

  // 客户端元信息与版本检查接口（供桌面端/手机端启动握手）
  app.get('/api/v1/meta', async () => ({
    product: '知己 ZHIJI',
    apiVersion: 'v1',
    syncProtocol: 'cursor-pull-push-v1',
    supportedEntities: [
      'note',
      'review',
      'task',
      'focus_session',
      'bookmark',
      'attachment',
      'template',
      'saved_filter'
    ]
  }))

  return { app, config }
}
