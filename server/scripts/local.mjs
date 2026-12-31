// 仅在电脑回环地址运行。模拟器通过 adb reverse 接入，日志不记录请求 URL 或账号。
import { randomBytes } from 'node:crypto'
import { buildServer } from '../dist/app.js'

const { app } = await buildServer({
  logger: false,
  sqlitePath: './data/zhiji-dev.db',
  config: {
    HOST:'127.0.0.1', PORT:8787, DB_DRIVER:'sqlite',
    JWT_SECRET:randomBytes(32).toString('hex'),
    corsOrigins:['http://127.0.0.1:5173','http://localhost:5173']
  }
})
await app.listen({ host:'127.0.0.1', port:8787 })
console.log('知己本机同步服务 http://127.0.0.1:8787')
for (const signal of ['SIGINT','SIGTERM']) process.once(signal,()=>void app.close())
