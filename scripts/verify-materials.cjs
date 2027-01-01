// 独立账号、两套本机存储与原件服务。所有业务写入均通过界面完成。
const assert=require('node:assert/strict')
const {fieldSamples}=require('./material-samples.cjs')

module.exports=async function verifyMaterials(a,b,{capture,saved,freshClient}) {
  const project='春汛观察 · 河岸一号点'
  const memo='水位尺下端被芦苇遮挡，下一次从桥东侧取景。'
  const samples=fieldSamples()
  const names=samples.map(f=>f.name)
  const [pdf,audio,video,photo,txt]=names
  const read=c=>c.p.evaluate(()=>JSON.parse(localStorage.getItem('zhiji-knowledge-v2:local')))
  const restart=async c=>{await c.p.reload();await c.find('.today-page').waitFor()}
  const library=async c=>{await c.nav('知识库');await c.by('.library-tabs button','项目')}
  const open=async (c,name)=>{
    await c.by('.folder-page .event .entry',name)
    await c.text('.note-h1',name).waitFor()
  }
  const back=async c=>{
    await c.click('.page-note-detail .back-btn')
    await c.text('.folder-page h1',project).waitFor()
  }
  const until=async(c,kind,value)=>c.p.waitForFunction(([kind,value])=>{
    const k=JSON.parse(localStorage.getItem('zhiji-knowledge-v2:local'))
    if(kind==='mark')return k.knowledgeNotes.some(n=>n.marks?.some(m=>m.text===value))
    if(kind==='result')return k.knowledgeNotes.some(n=>n.project?.records?.[value]?.resultAt)
    if(kind==='position')return k.positions?.some(r=>r.fileId===value[0]&&r.value===value[1])
    return k[kind]?.length===value
  },[kind,value])
  await library(a)
  await a.click('.library .blank button')
  await a.find('.project-create input').fill(project)
  await a.click('.project-create button')
  await a.by('.folder-page .start button','添加资料')
  await a.p.locator('.project-actions input[type=file]').first().setInputFiles(samples)
  await a.click('.confirm-import')
  await a.text('.folder-page .event',txt).waitFor()
  const initial=await read(a)
  const noteId=name=>initial.knowledgeNotes.find(n=>n.title===name).id
  const fileId=name=>initial.attachments.find(f=>f.fileName===name).id
  assert.equal(initial.attachments.length,names.length)
  assert.equal(initial.knowledgeNotes.length,names.length+1)
  assert.equal(initial.knowledgeNotes.find(n=>n.title===project).project.noteIds.length,names.length)
  await a.auth(true)
  await restart(a)
  await library(a)
  await a.by('.library .entry',project)
  for(const name of names) {
    await open(a,name)
    if(name===pdf) {
      await a.click('.reader [aria-label="下一页"]')
      await a.find('.reader [aria-label="PDF 第 2 页"]').waitFor()
    }
    if(name===audio || name===video) {
      const time=name===audio ? 12 : 2
      await a.p.waitForFunction(()=>document.querySelector('.reader :is(audio,video)')?.readyState>=1)
      await a.find('.reader :is(audio,video)').evaluate((el,t)=>{el.currentTime=t},time)
      await until(a,'position',[fileId(name),time])
    }
    if(name===photo) await a.p.waitForFunction(()=>document.querySelector('.reader img')?.naturalWidth===640)
    if(name===txt) await a.text('.reader pre','记录风向').waitFor()
    await a.by('.reader .cloud-file','上传原件')
    await a.click('.zh-confirm-btn.zh-btn-primary')
    await a.text('.reader small','已上传').waitFor()
    await back(a)
  }
  console.log('Desktop uploaded PDF / WAV / WebM / PNG / UTF-8 text')
  await b.auth()
  await until(b,'attachments',5)
  const parts=[]
  const routes='**/api/v1/originals/*?offset=*'
  let interrupted=false
  await b.p.route(routes,async route=>{
    const offset=Number(new URL(route.request().url()).searchParams.get('offset'))
    parts.push(offset)
    if(offset===4194304 && !interrupted) {
      interrupted=true
      return route.abort()
    }
    return route.continue()
  })
  // 在 WebView 内操作可见控件，避免每次翻页都跨一次调试连接。
  async function phone({mode,project,memo,names}) {
    const [pdf,audio,video,photo,txt]=names
    const wait=ms=>new Promise(r=>setTimeout(r,ms))
    const get=(s,t='')=>[...document.querySelectorAll(s)].find(el=>el.getClientRects().length && el.innerText?.includes(t))
    const until=async(test,label)=>{
      const start=Date.now()
      while(Date.now()-start<90000) {
        const value=test()
        if(value) return value
        await wait(90)
      }
      throw Error('Missing '+label+' / '+document.body.innerText.slice(-155))
    }
    const find=(s,t)=>until(()=>get(s,t),s+(t||''))
    const click=async(s,t)=>{
      const e=await find(s,t)
      await until(()=>!e.disabled,'enabled '+s)
      e.click()
      await wait(140)
    }
    const back=async()=>{
      await click('.page-note-detail .back-btn,.mobile-back-btn')
      await find('.folder-page h1',project)
    }
    const nav=t=>click('.mobile-tab-btn',t)
    const enter=async()=>{
      await nav('知识库')
      await click('.library-tabs button','项目')
      await click('.library .entry',project)
      await find('.folder-page h1',project)
    }
    const open=async name=>{
      await click('.folder-page .event .entry',name)
      await find('.note-h1',name)
    }
    if(mode==='read') {
      await enter()
      for (const name of [audio,video,photo,txt,pdf]) {
        await open(name)
        const download=()=>click('.reader .cloud-file','下载原件到本机')
        await download()
        if(name===audio) {
          await find('.reader [role=alert]')
          await download()
        }
        await find('.reader small','已上传')
        if(name===audio || name===video) {
          const media=await find('.reader audio,.reader video')
          const start=name===audio?12:2
          await until(()=>media.readyState>=1 && Math.floor(media.currentTime)===start,'start time '+start)
          media.muted=true
          await media.play()
          await until(()=>media.currentTime>start+.15,'media clock')
          media.pause()
          const at=name===audio?26:5
          media.currentTime=at
          await until(()=>!media.seeking && Math.floor(media.currentTime)===at,'seek '+at)
          await wait(300)
        } else if(name===txt) await find('.reader pre','记录风向')
        else if(name===photo) await until(()=>get('.reader img')?.naturalWidth===640,'image width')
        else {
          await find('[aria-label="PDF 第 2 页"]')
          await click('[aria-label="下一页"]')
          await find('[aria-label="PDF 第 3 页"]')
          await click('.note-mobile-thumb-bar .thumb-primary')
          const input=await find('.notebook textarea')
          input.value=memo
          input.dispatchEvent(new Event('input',{bubbles:true}))
          await click('.notebook button','记下')
          await find('.notebook .marks',memo)
          await click('[aria-label="收起笔记"]')
        }
        if(document.documentElement.scrollWidth>innerWidth+1) throw Error('Mobile overflow '+name)
        await back()
      }
      const row=await find('.folder-page .event',pdf)
      row.querySelector('.mark').click()
      await until(()=>row.querySelector('.mark')?.getAttribute('aria-pressed')==='true','result')
    } else if(mode==='recoverFile') {
      await open(pdf)
      await find('.recycled-file',pdf)
    } else if(mode==='restore') {
      await click('.recycled-file button','恢复附件')
      await find('[aria-label="PDF 第 3 页"]')
      await back()
    } else if(mode==='bin') {
      await nav('我的')
      await click('.mine-space .row','回收站')
      await find('.page-trash')
    } else if(mode==='restoreAll') {
      for (const label of [photo,photo,project]) {
        const row=await until(()=>[...document.querySelectorAll('.trash-row')].find(e=>e.innerText.includes(label)
          && (label!==photo || (document.querySelectorAll('.trash-row').length<3 || e.innerText.includes('独立附件')))),'recycle '+label)
        row.querySelector('.trash-btns .zh-btn-primary').click()
        await until(()=>!row.isConnected,'restore '+label)
      }
    } else if(mode==='reload') {
      await enter()
      for(const name of [audio,video,photo,pdf]) {
        await open(name)
        if(name===pdf) await find('[aria-label="PDF 第 3 页"]')
        else if(name===photo) await until(()=>get('.reader img')?.naturalWidth===640,'photo restored')
        else await until(()=>Math.floor(get('.reader audio,.reader video')?.currentTime)===(name===audio?26:5),'restore position '+name)
        if(name!==pdf) await back()
      }
    }
  }
  const run=mode=>b.p.evaluate(phone,{mode,project,memo,names})
  await run('read')
  await b.p.unroute(routes)
  assert.deepEqual(parts.slice(0,3),[0,4194304,4194304])
  await until(a,'position',[fileId(audio),26])
  await until(a,'position',[fileId(video),5])
  await until(a,'position',[fileId(pdf),3])
  await until(a,'mark',memo)
  await until(a,'result',noteId(pdf))
  for (const [name,hint] of [[pdf,'PDF · 第 3 页'],[audio,'音频 · 上次播放至 00:26'],[video,'视频 · 上次播放至 00:05']]) {
    for (const c of [a,b]) await c.text('.folder-page .event',name).filter({hasText:hint}).waitFor()
  }
  await capture(b.p,'android-field-materials')
  await capture(a.p,'desktop-field-materials')
  console.log('Phone read 5 originals, resumed WAV after 4 MiB, played both media, PDF 2 -> 3, mark and result received')
  await open(a,pdf)
  await a.find('[aria-label="PDF 第 3 页"]').waitFor()
  await a.text('.notebook .marks',memo).waitFor()
  await capture(a.p,'desktop-field-note')
  await back(a)
  const recycleFile=async name=>{
    await restart(a)
    await a.nav('我的')
    await a.by('.mine-space .row','附件管理')
    await a.text('.att-card',name).locator('.icon-del').click()
    await a.by('.zh-confirm-btn','移入回收站')
  }
  await recycleFile(pdf)
  await until(b,'trashItems',1)
  await run('recoverFile')
  await capture(b.p,'android-field-recover')
  await run('restore')
  await until(a,'attachments',5)
  await until(a,'trashItems',0)
  await a.text('.att-card',pdf).filter({hasText:'本机副本'}).waitFor()
  await until(a,'knowledgeNotes',6)
  console.log('Inline restore, PDF mark and local file retained')
  await recycleFile(photo)
  await until(b,'trashItems',1)
  await restart(a)
  await library(a)
  await a.by('.library .entry',project)
  await open(a,photo)
  await a.click('.page-note-detail [aria-label="更多操作"]')
  await a.by('.page-note-detail button','移入回收站')
  await a.by('.zh-confirm-btn','移入回收站')
  await until(b,'trashItems',2)
  await restart(a)
  await library(a)
  await a.by('.library .entry',project)
  await a.click('[aria-label="项目更多"]')
  await a.by('.project-actions .choices button','移入回收站')
  await a.by('.project-actions footer button','确认移入')
  await until(b,'trashItems',3)
  await run('bin')
  await capture(b.p,'android-field-bin')
  await run('restoreAll')
  await until(a,'trashItems',0)
  await until(a,'knowledgeNotes',6)
  await until(a,'attachments',5)
  await restart(b)
  await run('reload')
  for(const c of [a,b]) {
    const data=await read(c)
    assert.equal(data.knowledgeNotes.length,6)
    assert.equal(data.attachments.length,5)
    assert.equal(data.trashItems.length,0)
    assert.equal((await saved(c.p)).conflicts,0)
    const p=data.knowledgeNotes.find(n=>n.id===noteId(project)).project
    assert.deepEqual(p.noteIds,initial.knowledgeNotes.find(n=>n.id===noteId(project)).project.noteIds)
    assert.ok(p.records[noteId(pdf)].resultAt)
    for(const name of names) {
      const file=data.attachments.find(f=>f.id===fileId(name))
      const n=data.knowledgeNotes.find(n=>n.id===noteId(name))
      assert.deepEqual(n.attachmentIds,[file.id])
      assert.deepEqual(file.linkedNoteIds,[n.id])
      assert.equal(file.syncStatus,'ready')
      if(name===photo) assert.ok(file.hasCover)
      if(name===pdf) {
        assert.equal(n.marks.length,1)
        assert.equal(n.marks[0].position,3)
        assert.equal(n.marks[0].text,memo)
      }
    }
    const hashes=await c.p.evaluate(async files=>{
      const db=await new Promise((res,rej)=>{
        const r=indexedDB.open('zhiji-local-files-v1')
        r.onsuccess=()=>res(r.result)
        r.onerror=()=>rej(r.error)
      })
      try {
        const result=[]
        for(const f of files) {
          const blob=await new Promise((res,rej)=>{
            const r=db.transaction('copies').objectStore('copies').get('local:'+f.id)
            r.onsuccess=()=>res(r.result)
            r.onerror=()=>rej(r.error)
          })
          const bytes=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())
          result.push('sha256:'+Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join(''))
        }
        return result
      } finally {db.close()}
    },initial.attachments)
    assert.deepEqual(hashes,initial.attachments.map(f=>f.checksum))
  }
  console.log('Attachment -> note -> project restored in the same order. Both devices verified 5 hashes, IDs, links, cover, marks, positions and result.')
  if (freshClient) {
    const c=await freshClient()
    await c.auth()
    await until(c,'attachments',5)
    const missing=(await read(c)).attachments.find(f=>f.id===fileId(pdf))
    assert.equal(missing.syncStatus,'missing')
    await c.nav('知识库')
    await c.text('.library .entry',pdf).filter({hasText:'第 3 页 · 本机无原件'}).waitFor()
    await c.p.locator('.library input[type=file]').first().setInputFiles(samples[0])
    await c.click('.confirm-import')
    await c.by('.material-dialog .reuse','补回并使用')
    await c.find('.material-dialog').waitFor({state:'hidden'})
    await c.by('.library .entry',pdf)
    await c.find('[aria-label="PDF 第 3 页"]').waitFor()
    const restored=await read(c)
    assert.equal(restored.attachments.length,5)
    assert.equal(restored.knowledgeNotes.length,6)
    assert.equal(restored.attachments.find(f=>f.id===fileId(pdf)).syncStatus,'ready')
    assert.equal(restored.knowledgeNotes.find(n=>n.id===noteId(pdf)).marks[0].text,memo)
    console.log('Manual file repair on a fresh client retained original ID, PDF position and mark without a second copy')
  }
}
