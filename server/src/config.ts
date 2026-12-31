import 'dotenv/config'
import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(8787),
  CORS_ORIGIN: z
    .string()
    .default('http://127.0.0.1:5173,http://127.0.0.1:5174,http://localhost:5173,http://localhost:5174'),
  JWT_SECRET: z.string().min(16).default('dev-only-zhiji-jwt-secret-change-in-production'),
  DB_DRIVER: z.enum(['sqlite', 'postgres']).default('sqlite'),
  SQLITE_PATH: z.string().default('./data/zhiji-dev.db'),
  DATABASE_URL: z.string().optional(),
  REDIS_URL: z.string().optional()
})

export type AppConfig = z.infer<typeof envSchema> & {
  corsOrigins: string[]
}

export function loadConfig(): AppConfig {
  const parsed = envSchema.parse(process.env)
  if (
    parsed.NODE_ENV === 'production' &&
    parsed.JWT_SECRET === 'dev-only-zhiji-jwt-secret-change-in-production'
  ) {
    throw new Error('生产环境严禁使用默认 JWT_SECRET，请在环境变量中配置强随机密钥')
  }
  const corsOrigins = parsed.CORS_ORIGIN.split(',')
    .map(s => s.trim())
    .filter(Boolean)
  return { ...parsed, corsOrigins }
}
