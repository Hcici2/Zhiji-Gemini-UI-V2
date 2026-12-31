// node scripts/verify-sync.cjs --recovery
const assert=require('node:assert/strict')
module.exports=async function verifyRecovery(a,b,{capture}) {
  await a.auth(true)
  await b.auth()
  const title='城市声音采集清单'
  const second='采访提纲校对'
  const desktop='电脑草稿：保留桥下脚步声'
  const phone='手机定稿：补录站台广播'
  const other='明天询问受访者是否方便'
  const third='待整理：录音片段'
  const state=c=>c.p.evaluate(()=>JSON.parse(localStorage.getItem('zhiji-knowledge-v2:local')))
  const restart=async c=>{await c.p.reload();await c.find('.today-page').waitFor()}
  const open=async (c,t)=>{
    await c.nav('知识库')
    await c.p.locator('.library .entry:visible .copy').getByText(t,{exact:true}).first().click()
    if(await c.find('.library .sample button').isVisible()) await c.by('.library .sample button','打开资料')
    await c.find('.page-note-detail').waitFor()
  }
  async function write(c,t) {
    await c.by('.page-note-detail button','编辑')
    await c.find('.rich-canvas').fill(t)
    await c.p.waitForFunction(()=>Object.keys(localStorage).some(k=>k.startsWith('zhiji-note-draft-v2:local:note:')))
  }
  const listDrafts=async c=>{
    await restart(c)
    await c.nav('知识库')
    await c.click('.library [aria-label="知识库更多"]')
    await c.by('.library-dialog button','本机草稿')
  }
  const deleteOpen=async c=>{
    await c.click('.page-note-detail [aria-label="更多操作"]')
    await c.by('.page-note-detail button','移入回收站')
    await c.by('.zh-confirm-btn','移入回收站')
    await c.find('.library').waitFor()
  }
  await a.nav('今天')
  for (const t of [title,second,third]) {
    await a.find('.today-page .capture textarea').fill(t)
    await a.click('.today-page .send')
    await a.p.waitForFunction(t=>JSON.parse(localStorage.getItem('zhiji-knowledge-v2:local')).knowledgeNotes.some(n=>n.title===t),t)
  }
  await b.p.waitForFunction(()=>JSON.parse(localStorage.getItem('zhiji-knowledge-v2:local'))?.knowledgeNotes.length===3)
  const id=(await state(a)).knowledgeNotes.find(n=>n.title===title).id
  await open(a,title)
  await write(a,desktop)
  await open(b,title)
  await write(b,phone)
  await b.by('.note-mobile-thumb-bar button','保存笔记')
  await a.text('.draft-change','已更新').waitFor()
  assert.ok((await a.find('.rich-canvas').innerText()).includes(desktop))
  await a.click('.draft-change summary')
  await a.text('.draft-original',phone).waitFor()
  await capture(a.p,'desktop-draft-change')
  await restart(a)
  await open(a,second)
  await write(a,other)
  await listDrafts(a)
  assert.equal(await a.p.locator('.draft-row:visible').count(),2)
  await a.by('.draft-row',title)
  await a.by('.page-note-detail button','另存副本')
  await b.p.waitForFunction(()=>JSON.parse(localStorage.getItem('zhiji-knowledge-v2:local')).knowledgeNotes.length===4)
  for (const c of [a,b]) {
    const rows=(await state(c)).knowledgeNotes
    assert.ok(rows.find(n=>n.id===id).body.includes(phone))
    assert.ok(rows.some(n=>n.id!==id && n.body.includes(desktop)))
  }
  console.log('Concurrent changes, two draft IDs, reload, original and copy OK')
  await restart(b)
  await open(b,title)
  const recording='现场速记，补上车站出口的位置'
  await write(b,recording)
  await restart(a)
  await open(a,title)
  await deleteOpen(a)
  await b.text('.draft-change','原笔记已移除').waitFor()
  await listDrafts(b)
  await b.by('.draft-row',title)
  await b.text('.draft-change','原笔记已移除').waitFor()
  assert.ok((await b.find('.rich-canvas').innerText()).includes(recording))
  await capture(b.p,'android-draft-removed')
  await restart(b)
  await b.nav('我的')
  await b.by('.mine-space .row','回收站')
  await b.text('.trash-row',title).waitFor()
  await capture(b.p,'android-trash-restore')
  await b.by('.trash-row button','恢复')
  await a.p.waitForFunction(id=>JSON.parse(localStorage.getItem('zhiji-knowledge-v2:local')).knowledgeNotes.some(n=>n.id===id),id)
  await b.p.waitForFunction(()=>!JSON.parse(localStorage.getItem('zhiji-knowledge-v2:local')).trashItems.length)
  await restart(b)
  await open(b,title)
  await b.find('.rich-canvas').waitFor()
  assert.ok((await b.find('.rich-canvas').innerText()).includes(recording))
  assert.ok(!(await b.find('.draft-change').isVisible()))
  assert.equal((await state(a)).knowledgeNotes.filter(n=>n.id===id).length,1)
  assert.equal((await state(a)).trashItems.length,0)
  assert.ok(!(await state(a)).knowledgeNotes.some(n=>n.body.includes(recording)))
  console.log('Remote delete during edit, mobile draft recovered, restore exact ID, no draft leakage OK')
  await restart(b)
  await open(b,third)
  await deleteOpen(b)
  await a.p.waitForFunction(()=>JSON.parse(localStorage.getItem('zhiji-knowledge-v2:local')).trashItems.length===1)
  await a.by('.zh-sidebar .nav-item','回收站')
  await a.text('.trash-row',third).waitFor()
  await a.by('.trash-row button','永久删除')
  await a.by('.purge-guard button','确认永久删除')
  await b.p.waitForFunction(()=>!JSON.parse(localStorage.getItem('zhiji-knowledge-v2:local')).trashItems.length)
  assert.equal((await state(b)).knowledgeNotes.length,3)
  console.log('Phone delete -> desktop confirmed purge -> phone bin updated OK')
  // 跨夜、跨设备的时间样本。第一条有两分钟暂停，第二条计入其中的两分钟和末尾一分钟。
  await restart(a)
  await a.nav('我的')
  await a.by('.mine-space .row','备份与恢复')
  const from=new Date()
  from.setHours(0,0,0,0)
  const start=from.getTime()-6*60000
  const at=m=>start+m*60000
  const log=(id,deviceLabel,taskText,segments)=>({
    id,deviceLabel,taskText,segments:segments.map(([a,b])=>({start:at(a),end:at(b)})),
    startedAt:at(segments[0][0]),endedAt:at(segments.at(-1)[1]),mode:'stopwatch',
    effectiveSeconds:segments.reduce((s,[a,b])=>s+(b-a)*60,0),
    date:new Date(start).toLocaleDateString('sv-SE'),completedTask:false
  })
  const focusSessions=[
    log('field-pc','书桌电脑','剪辑访谈片段',[[0,4],[6,9]]),
    log('field-phone','随身手机','核对采访文字',[[3,10]])
  ]
  await a.p.locator('.page-settings input[type=file]').first().setInputFiles({
    name:'field.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({focusSessions}))
  })
  await a.by('.page-settings button','预览备份')
  await a.text('.import-preview','2 条记录').waitFor()
  await a.by('.page-settings button','确认合并恢复')
  await b.p.waitForFunction(()=>JSON.parse(localStorage.getItem('zhiji-workspace-v2'))?.focusSessions?.some(s=>s.conflictPending))
  await restart(b)
  await b.nav('计划')
  await b.click('[aria-label="数据统计"]')
  await b.by('.stats-switch button','时间统计')
  await b.text('.overlap-review','4 分钟').waitFor()
  await capture(b.p,'android-overlap-check')
  await b.by('.overlap-review button','只计剩余 3 分钟')
  await b.by('.zh-confirm-btn','确认更新')
  await a.p.waitForFunction(()=>JSON.parse(localStorage.getItem('zhiji-workspace-v2')).focusSessions.some(s=>s.id==='field-phone'&&s.effectiveSeconds===180))
  for (const c of [a,b]) {
    const logs=await c.p.evaluate(()=>JSON.parse(localStorage.getItem('zhiji-workspace-v2')).focusSessions)
    assert.equal(logs.reduce((sum,l)=>sum+l.effectiveSeconds,0),600)
    assert.ok(!logs.some(l=>l.conflictPending))
    assert.deepEqual(logs.find(l=>l.id==='field-phone').segments,[{start:at(4),end:at(6)},{start:at(9),end:at(10)}])
  }
  console.log('Overlap review: midnight, pauses, 14min -> 10min with 3min kept on phone and desktop OK')
}
