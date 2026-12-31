// 与 verify-sync 共用隔离浏览器、账号和内存数据库。用 node scripts/verify-sync.cjs --continuity 执行。
const assert = require('node:assert/strict')
module.exports = async function verifyContinuity(a,b,{saved,capture}) {
  await a.auth(true)
  await b.auth()
  await b.nav('今天')
  const task='整理河岸采访录音，标记需要补录的段落'
  await a.nav('计划')
  await a.click('.add-plan')
  await a.by('.editor button','单日待办')
  await a.find('[aria-label="事项名称"]').fill(task)
  await a.click('.editor .save')
  await a.by('.todo-view .entry .details',task)
  await a.click('.plan-controls .primary')
  await a.by('.time-shade .controls button','开始计时')
  await a.p.waitForTimeout(2250)
  await a.find('.controls .transfer').waitFor()
  await capture(a.p,'handoff-desktop')
  // Drop the reply after the server committed the offer, then retry from a cold page.
  let committed=false
  await a.p.route('**/api/v1/timer-transfer',async route=>{
    committed=(await route.fetch()).ok()
    await route.abort('failed')
  },{times:1})
  await a.click('.controls .transfer')
  await a.click('.zh-confirm-btn.zh-btn-primary')
  await a.find('.handoff button:enabled').waitFor()
  assert.ok(committed)
  await a.p.reload()
  await a.by('.handoff button','重试')
  await a.text('.receive-transfer','取回计时').waitFor()
  await b.text('.receive-transfer','接收计时').waitFor()
  await capture(b.p,'handoff-phone')
  await b.click('.receive-transfer')
  await b.text('.time-shade .actions button','继续').waitFor()
  await a.find('.handoff').waitFor({state:'hidden'})
  const work=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('zhiji-workspace-v2')))
  const paused=(await work(b.p)).activeTimer
  assert.ok(paused.paused && !paused.running && paused.accumulatedSec>=2)
  await b.p.waitForTimeout(1200)
  await b.by('.time-shade .actions button','继续')
  await b.p.waitForTimeout(1600)
  await b.by('.time-shade .actions button','结束')
  await b.find('.time-shade .notes textarea').fill('标出桥下风噪，明天补录开场。')
  await b.by('.time-shade .controls button','保存并完成')
  await a.p.waitForFunction(()=>JSON.parse(localStorage.getItem('zhiji-workspace-v2')).focusSessions.length>0)
  for (const c of [a,b]) {
    const state=await work(c.p)
    assert.equal(state.focusSessions.length,1)
    const [log]=state.focusSessions
    assert.equal(log.segments.length,2)
    assert.equal(log.id,'fs-'+paused.sessionStartedAt)
    assert.equal(log.effectiveSeconds,Math.floor(log.segments.reduce((s,r)=>s+r.end-r.start,0)/1000))
    assert.ok(log.completedTask && log.pausedSeconds>=1 && !state.timerTransfer && !state.activeTimer.running)
    console.log(c===a?'DESKTOP':'PHONE','TIMER',log.effectiveSeconds,'seconds, waiting excluded',log.pausedSeconds)
  }
  await b.nav('今天')
  await b.click('.today-page .free')
  await b.by('.time-shade [aria-label="计时方式"] button','正计时')
  await b.by('.time-shade .controls button','开始计时')
  await b.p.waitForTimeout(1300)
  await b.click('.controls .transfer')
  await b.click('.zh-confirm-btn.zh-btn-primary')
  await a.by('.receive-transfer','接收计时')
  await a.by('.time-shade .actions button','继续')
  await a.p.waitForTimeout(1200)
  await a.by('.time-shade .actions button','结束')
  await a.by('.time-shade .controls button','仅保存用时')
  await b.p.waitForFunction(()=>JSON.parse(localStorage.getItem('zhiji-workspace-v2')).focusSessions.length===2)
  for (const c of [a,b]) {
    const logs=(await work(c.p)).focusSessions
    assert.equal(logs.length,2)
    const free=logs.find(log=>log.mode==='stopwatch')
    assert.ok(free && free.effectiveSeconds>=2 && free.segments.length===2)
  }
  console.log('Reverse stopwatch handoff, desktop end and save OK')
  await mediaJourney(a,b)

  function silentWav() {
    const data=Buffer.alloc(44+48000*2*52)
    data.write('RIFF')
    data.writeUInt32LE(data.length-8,4)
    data.write('WAVEfmt ',8)
    data.writeUInt32LE(16,16)
    data.writeUInt16LE(1,20)
    data.writeUInt16LE(1,22)
    data.writeUInt32LE(48000,24)
    data.writeUInt32LE(96000,28)
    data.writeUInt16LE(2,32)
    data.writeUInt16LE(16,34)
    data.write('data',36)
    data.writeUInt32LE(data.length-44,40)
    return data
  }
  function pages() {
    let result='%PDF-1.4\n'
    const offsets=[]
    function object(s) {
      offsets.push(result.length)
      result+=offsets.length+' 0 obj\n'+s+'\nendobj\n'
    }
    object('<< /Type /Catalog /Pages 2 0 R >>')
    object('<< /Type /Pages /Kids [3 0 R 4 0 R 5 0 R] /Count 3 >>')
    for(let n=0;n<3;n++) object('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 540] /Resources << /Font << /F1 6 0 R >> >> /Contents '+(7+n)+' 0 R >>')
    object('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
    for(let n=1;n<=3;n++) {
      const body='BT /F1 24 Tf 42 450 Td (Field notes / '+n+') Tj ET\n'
      object('<< /Length '+body.length+' >>\nstream\n'+body+'endstream')
    }
    const end=result.length
    result+='xref\n0 10\n0000000000 65535 f \n'+offsets.map(v=>String(v).padStart(10,'0')+' 00000 n \n').join('')
    return Buffer.from(result+'trailer\n<< /Size 10 /Root 1 0 R >>\nstartxref\n'+end+'\n%%EOF\n')
  }

  async function mediaJourney(a,b) {
    for (const c of [a,b]) { await c.p.reload(); await c.nav('知识库') }
    const source='河岸采访原声'
    const doc='沿河走访提纲'
    await a.p.locator('.library input[type=file]').first().setInputFiles([
      {name:source+'.wav',mimeType:'audio/wav',buffer:silentWav()},
      {name:doc+'.pdf',mimeType:'application/pdf',buffer:pages()}
    ])
    await a.click('.confirm-import')
    async function open(c,title) {
      await c.by('.library .entry',title)
      if (await c.find('.library .sample button').isVisible()) await c.by('.library .sample button','打开资料')
      await c.find('.reader').waitFor()
    }
    const upload=async()=>{
      await a.by('.reader .cloud-file','上传原件')
      await a.click('.zh-confirm-btn.zh-btn-primary')
      await a.text('.reader small','已上传').waitFor()
    }
    const download=async()=>b.by('.reader .cloud-file','下载原件到本机')
    const seek=async(c,t)=>c.find('.reader audio').evaluate((el,s)=>{el.currentTime=s},t)
    const at=async(c,t)=>c.p.waitForFunction(s=>Math.floor(document.querySelector('.reader audio')?.currentTime)===s,t)
    await open(a,source)
    await a.p.waitForFunction(()=>document.querySelector('.reader audio')?.readyState>=1)
    await seek(a,15)
    await open(b,source)
    await download()
    await b.text('.reader','请先在有原件的设备').waitFor()
    const block=4*1024*1024
    const up=[],down=[]
    const uploads='**/api/v1/originals'
    const downloads='**/api/v1/originals/*?offset=*'
    await a.p.route(uploads,async route=>{
      up.push(route.request().postDataJSON().offset)
      if (up.length===2) await route.abort()
      else await route.continue()
    })
    await a.by('.reader .cloud-file','上传原件')
    await a.click('.zh-confirm-btn.zh-btn-primary')
    await a.find('.reader [role=alert]').waitFor()
    await upload()
    await a.p.unroute(uploads)
    assert.deepEqual(up,[0,block,block])
    await b.p.waitForFunction(()=>JSON.parse(localStorage.getItem('zhiji-knowledge-v2:local')).positions.some(r=>r.value===15))
    await b.p.route(downloads,async route=>{
      down.push(Number(new URL(route.request().url()).searchParams.get('offset')))
      if (down.length===2) await route.abort()
      else await route.continue()
    })
    await download()
    await b.find('.reader [role=alert]').waitFor()
    await download()
    await at(b,15)
    await b.p.unroute(downloads)
    assert.deepEqual(down,[0,block,block])
    console.log('Upload and download retried at',block,'bytes')
    await seek(b,29)
    await a.text('.reader .resume','00:29').waitFor()
    await at(a,15)
    await a.click('.reader .resume')
    await at(a,29)
    console.log('WAV: 2 chunks, explicit download, 15s -> 29s, no unsolicited seek')
    for (const c of [a,b]) { await c.p.reload(); await c.nav('知识库') }
    await open(b,source)
    await at(b,29)
    await b.p.reload()
    await b.nav('知识库')
    await open(a,doc)
    await a.click('.reader [aria-label="下一页"]')
    await upload()
    // If a position arrives after opening, the app asks before seeking. Check automatic restore on a fresh open here.
    await b.p.waitForFunction(()=>JSON.parse(localStorage.getItem('zhiji-knowledge-v2:local')).positions.some(r=>r.value===2))
    await open(b,doc)
    await capture(b.p,'receive-file')
    await download()
    const page=(c,n)=>c.p.waitForFunction(t=>document.querySelector('.reader [aria-label="页码"]')?.value===String(t),n)
    await page(b,2)
    await b.click('.reader [aria-label="下一页"]')
    await a.text('.reader .resume','第 3 页').waitFor()
    await page(a,2)
    await capture(a.p,'position-desktop')
    await a.click('.reader .resume')
    await page(a,3)
    for(const c of [a,b]) {
      const result=await saved(c.p)
      assert.equal(result.conflicts,0)
      assert.equal(result.notes,2)
    }
    console.log('PDF page 2 -> 3, audio persisted, 2 materials without duplicates or conflicts')
  }
}
