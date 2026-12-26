import { buildServer } from './app.js'

async function main() {
  const { app, config } = await buildServer()

  const shutdown = async (signal: string) => {
    app.log.info(`收到退出信号 ${signal}，正在优雅关闭服务...`)
    await app.close()
    process.exit(0)
  }

  process.on('SIGINT', () => void shutdown('SIGINT'))
  process.on('SIGTERM', () => void shutdown('SIGTERM'))

  await app.listen({ host: config.HOST, port: config.PORT })
  app.log.info(`知己 ZHIJI 后端服务已启动：http://${config.HOST}:${config.PORT}`)
}

main().catch(err => {
  console.error('知己后端启动失败：', err)
  process.exit(1)
})
