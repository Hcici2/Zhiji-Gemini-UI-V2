// 在临时服务拒绝一次分片。核对重开后的实际请求、落盘内容和分片清理。
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {createHash} = require('node:crypto')

module.exports = function installTransferTest(app,dir) {
  const up=[], down=[]
  const block=4*1024*1024
  app.addHook('preHandler',async(req,reply)=>{
    const url=new URL(req.url,'http://localhost')
    const upload=req.method==='POST' && url.pathname==='/api/v1/originals'
    const download=url.pathname.startsWith('/api/v1/originals/') && url.searchParams.has('offset')
    if (!upload && !download) return
    const list=upload ? up : down
    list.push(upload ? req.body.offset : Number(url.searchParams.get('offset')))
    if (list.length===3) return reply.code(503).send({message:'连接中断，请稍后重试'})
  })
  return async function restart(a,b,{capture,reopen=client=>client.p.reload()}) {
    const size=Number(process.env.ZHIJI_TRANSFER_BYTES || 32*1024*1024+137)
    assert(Number.isSafeInteger(size) && size>2*block && size<=256*1024*1024)
    const title='沿江口述史 · 访谈素材包'
    const file=path.join(dir,title+'.bin')
    const hash=createHash('sha256')
    const expected=[], hashes=[]
    for(let pos=0;pos<size;pos+=block) {
      const bytes=Buffer.alloc(Math.min(block,size-pos),pos/block+1)
      fs.appendFileSync(file,bytes)
      hash.update(bytes)
      hashes.push(createHash('sha256').update(bytes).digest('hex'))
      expected.push(pos)
    }
    expected.splice(2,0,2*block)
    const checksum='sha256:'+hash.digest('hex')
    const percent=Math.floor(200*block/size)+'%'
    const open=async c=>{
      await c.by('.library .entry',title)
      if (await c.find('.library .sample button').isVisible()) await c.by('.library .sample button','打开资料')
      await c.find('.reader').waitFor()
    }
    const resume=async(c,label,name)=>{
      await c.text('.reader [role=alert]','连接中断').waitFor({timeout:90000})
      await reopen(c)
      await c.nav('知识库')
      await open(c)
      await c.text('.reader .cloud-file',label+' · '+percent).waitFor()
      await capture(c.p,name)
      await c.click('.reader .cloud-file')
    }
    await a.auth(true)
    await b.auth()
    await a.nav('知识库')
    await b.nav('知识库')
    await a.p.locator('.library input[type=file]').first().setInputFiles(file)
    await a.find('.confirm-import').click({timeout:90000})
    await open(a)
    await a.by('.reader .cloud-file','上传原件')
    await a.click('.zh-confirm-btn.zh-btn-primary')
    await resume(a,'继续上传','desktop-resume-upload')
    await a.click('.zh-confirm-btn.zh-btn-primary')
    await a.text('.reader small','已上传').waitFor({timeout:240000})
    assert.deepEqual(up,expected)
    console.log('Upload resumed after reload',size,up.length,'requests')
    await open(b)
    await b.by('.reader .cloud-file','下载原件到本机')
    await resume(b,'继续下载','android-resume-download')
    await b.text('.reader button','导出原件').waitFor({timeout:240000})
    assert.deepEqual(down,expected)
    await b.p.reload()
    const stored=await b.p.evaluate(async ([checksum,block])=>{
      const db=await new Promise((ok,fail)=>{
        const req=indexedDB.open('zhiji-local-files-v1')
        req.onsuccess=()=>ok(req.result)
        req.onerror=()=>fail(req.error)
      })
      const file=JSON.parse(localStorage.getItem('zhiji-knowledge-v2:local')).attachments.find(f=>f.checksum===checksum)
      const read=req=>new Promise((ok,fail)=>{
        req.onsuccess=()=>ok(req.result)
        req.onerror=()=>fail(req.error)
      })
      const copies=db.transaction('copies').objectStore('copies')
      const [blob,keys]=await Promise.all([read(copies.get('local:'+file.id)),read(copies.getAllKeys())])
      db.close()
      const hashes=[]
      for(let pos=0;pos<blob.size;pos+=block) {
        const digest=await crypto.subtle.digest('SHA-256',await blob.slice(pos,pos+block).arrayBuffer())
        hashes.push(Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join(''))
      }
      return {size:blob.size,hashes,partial:keys.some(key=>key.startsWith('transfer:'))}
    },[checksum,block])
    assert.deepEqual(stored,{size,hashes,partial:false})
    console.log('Download resumed after restart. All offsets, persisted size, checksum and cleanup OK',size,down.length,'requests')
  }
}
