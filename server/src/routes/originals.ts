import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import type { ZhijiSqliteStore } from '../db/sqliteStore.js'
import { createAuthGuard } from './auth.js'

const block = 4 * 1024 * 1024
const maxBytes = 256 * 1024 * 1024
const digest = z.string().regex(/^[0-9a-f]{64}$/)
const start = z.coerce.number().int().min(0).max(maxBytes)
const part = z.object({
  sha:digest, offset:start, size:z.number().int().positive().max(maxBytes),
  name:z.string().trim().min(1).max(255), mime:z.string().max(160),
  data:z.string().min(1).max(Math.ceil(block/3)*4)
})

// 一次请求只收发一个分片。按账号和内容隔离暂存文件，校验完整内容后才登记原件。
export function registerOriginalRoutes(app:FastifyInstance, deps:{store:ZhijiSqliteStore; jwtSecret:string; blobDir:string}) {
  const {store,jwtSecret,blobDir} = deps
  const auth = createAuthGuard(store,jwtSecret)
  const pending = (user:string,sha:string) =>
    path.join(blobDir,createHash('sha256').update(user).digest('hex')+'-'+sha+'.part')
  const length = (file:string) => fs.existsSync(file) ? fs.statSync(file).size : 0
  const verifying = new Set<string>()
  const existing = (user:string,sha:string) => {
    const row = store.findAttachmentByUserSha(user,sha)
    return row && length(row.storagePath) === row.sizeBytes ? row : null
  }

  app.get('/api/v1/originals/:sha',async(req,reply)=>{
    const actor = await auth(req,reply)
    if (!actor) return
    const parsed = digest.safeParse((req.params as {sha:string}).sha)
    if (!parsed.success) return reply.code(400).send({error:'INVALID_ID'})
    const sha = parsed.data
    const row = existing(actor.userId,sha)
    const offset = (req.query as {offset?:string}).offset
    reply.header('Cache-Control','private, no-store')
    if (offset === undefined) {
      return { ready:!!row, size:row?.sizeBytes ?? length(pending(actor.userId,sha)) }
    }
    if (!row) return reply.code(404).send({message:'该账号还没有这份原件'})
    const from = start.safeParse(offset)
    if (!from.success || from.data >= row.sizeBytes) return reply.code(416).send()
    return reply.type('application/octet-stream').send(fs.createReadStream(row.storagePath,{
      start:from.data,end:Math.min(row.sizeBytes,from.data+block)-1
    }))
  })

  app.post('/api/v1/originals',async(req,reply)=>{
    const actor = await auth(req,reply)
    if (!actor) return
    const parsed = part.safeParse(req.body)
    if (!parsed.success) return reply.code(400).send({message:'文件信息或分片无效'})
    const {sha,offset,size,name,mime,data} = parsed.data
    const bytes = Buffer.from(data,'base64')
    if (bytes.length !== Math.min(block,size-offset) || !bytes.length) return reply.code(400).send({message:'分片长度不符'})
    const row = existing(actor.userId,sha)
    if (row) return {ready:true,size:row.sizeBytes}
    const file = pending(actor.userId,sha)
    if (verifying.has(file)) return reply.code(409).send({message:'服务器正在校验，请稍后重试'})
    if (offset===0 && length(file)>0 && (length(file)>=size || length(file)%block)) fs.unlinkSync(file)
    if (length(file)!==offset) return reply.code(409).send({message:'上传进度已变化，请重试'})
    fs.appendFileSync(file,bytes)
    const end = offset+bytes.length
    if (end!==size) return {ready:false,size:end}
    const hash = createHash('sha256')
    verifying.add(file)
    try {
      for await (const chunk of fs.createReadStream(file)) hash.update(chunk)
    } finally { verifying.delete(file) }
    if (hash.digest('hex')!==sha) {
      fs.unlinkSync(file)
      return reply.code(422).send({message:'校验不符，服务器未保存原件'})
    }
    const target = path.join(blobDir,sha)
    fs.renameSync(file,target)
    store.createAttachmentBlob({userId:actor.userId,sha256:sha,fileName:name,mimeType:mime,sizeBytes:size,storagePath:target})
    return {ready:true,size}
  })
}
