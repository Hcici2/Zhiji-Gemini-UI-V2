// 电脑断网，手机暂停同步。操作走界面，存储只用来核对已确认版本与关联。
const assert=require('node:assert/strict')

module.exports=async function fieldMerge(a,b,{capture}) {
  const project='老街声音档案 · 周末采集'
  const first='先约好采访的时间'
  const take='整理周六的采访提纲'
  const phone='李师傅同意周六早上九点在店里录音。'
  const desk='提纲补充一段老街改造前后的声音对比。'
  const finalA='从录音中选出三段街道叫卖声'
  const finalB='先请受访人核对文字稿，再截取音频'
  const library=async c=>{
    await c.nav('知识库')
    await c.by('.library-tabs button','项目')
  }
  const open=async c=>{
    await library(c)
    await c.by('.library .entry',project)
    await c.text('.folder-page h1',project).waitFor()
  }
  const step=async(c,text,action='修改下一步')=>{
    await c.click('[aria-label="项目更多"]')
    await c.by('.project-actions .choices button',action)
    await c.find('.project-actions form input').fill(text)
    await c.click('.project-actions form .zh-btn-primary')
    await c.text('.folder-page .next',text).waitFor()
  }
  const captureNote=async(c,text,kind)=>{
    await c.by('.folder-page .summary button','记一笔')
    await c.by('.project-actions .kinds button',kind)
    await c.find('.project-actions textarea').fill(text)
    await c.click('.project-actions .capture-tools .zh-btn-primary')
    await c.text('.folder-page .event',text).waitFor()
  }
  const confirmed=async(c,version)=>c.p.waitForFunction(([project,version])=>{
    const note=JSON.parse(localStorage.getItem('zhiji-knowledge-v2:local')).knowledgeNotes.find(n=>n.title===project)
    const e=JSON.parse(localStorage.getItem('zhiji-personal-sync-v2')).entries['note:'+note?.id]
    return !!e?.fields && e.version>=version && e.conflict===undefined
  },[project,version])
  await library(a)
  await a.click('.library .blank button')
  await a.find('.project-create input').fill(project)
  await a.click('.project-create button')
  await step(a,first,'写下一步')
  await a.auth(true)
  await b.auth()
  await confirmed(b,1)
  await b.click('.enable-sync')
  await b.text('.enable-sync','开启同步').waitFor()
  await open(a)
  await open(b)
  await a.p.context().setOffline(true)
  await step(a,take)
  await captureNote(a,desk,'进展')
  await captureNote(b,phone,'决定')
  await b.account()
  await b.click('.enable-sync')
  await b.click('.zh-confirm-btn.zh-btn-primary')
  await confirmed(b,2)
  await a.p.context().setOffline(false)
  for(const c of [a,b]) {
    await confirmed(c,3)
    await c.p.reload()
    await open(c)
    await c.text('.folder-page .next',take).waitFor()
    for (const body of [phone,desk]) await c.text('.folder-page .event',body).waitFor()
    const kb=await c.p.evaluate(()=>JSON.parse(localStorage.getItem('zhiji-knowledge-v2:local')))
    const data=kb.knowledgeNotes.find(n=>n.title===project).project
    assert.equal(data.noteIds.length,2)
    assert.deepEqual(data.noteIds.map(id=>data.records[id].kind).sort(),['决定','进展'])
  }
  console.log('Two offline records, their roles and a separate next step merged on both clients after reload')
  await capture(a.p,'desktop-project-merged')
  await b.account()
  await b.click('.enable-sync')
  await b.text('.enable-sync','开启同步').waitFor()
  await open(b)
  await step(b,finalB)
  await step(a,finalA)
  await confirmed(a,4)
  await b.account()
  await b.click('.enable-sync')
  await b.click('.zh-confirm-btn.zh-btn-primary')
  await b.find('.conflict').waitFor()
  await b.p.reload()
  await b.account()
  await b.text('.conflict .difference',finalA).waitFor()
  await b.text('.conflict .difference',finalB).waitFor()
  await b.find('.conflict').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
  await capture(b.p,'android-project-versions')
  await b.by('.conflict button','保留本机')
  await b.click('.zh-confirm-btn.zh-btn-primary')
  await a.text('.folder-page .next',finalB).waitFor()
  for (const c of [a,b]) await confirmed(c,5)
  console.log('Competing steps survived restart. Explicit choice synchronized back to desktop')
  await attachmentLinks(a,b)
}

async function attachmentLinks(a,b) {
  const names=['访谈记录.txt','店面示意图.txt','录音索引.txt']
  const library=async c=>{
    await c.nav('知识库')
    await c.by('.library-tabs button','资料')
  }
  const waitLinks=(c,count)=>c.p.waitForFunction(([name,count])=>{
    const kb=JSON.parse(localStorage.getItem('zhiji-knowledge-v2:local'))
    const n=kb.knowledgeNotes.find(n=>n.title===name)
    if (!n || n.attachmentIds.length!==count || kb.attachments.length!==3) return false
    const index=JSON.parse(localStorage.getItem('zhiji-personal-sync-v2'))
    return !Object.values(index.entries).some(e=>e.conflict!==undefined) &&
      kb.attachments.filter(f=>f.linkedNoteIds.includes(n.id)).length===count
  },[names[0],count])
  await a.p.reload()
  await library(a)
  await a.p.locator('.library input[type=file]').first().setInputFiles(names.map(name=>({
    name,mimeType:'text/plain',buffer:Buffer.from(name+'\n周末采集笔记')
  })))
  await a.click('.confirm-import')
  await waitLinks(b,1)
  await library(b)
  for (const c of [a,b]) {
    await c.by('.library .entry',names[0])
    if (await c.find('.library .sample button').isVisible()) await c.by('.library .sample button','打开资料')
    await c.text('.note-h1',names[0]).waitFor()
    if (c===a) await c.click('.related > summary')
    else {
      await c.click('.note-mobile-thumb-bar [aria-label="更多操作"]')
      await c.by('.note-mobile-more-sheet button','关联与附件')
    }
    await c.by('.connections > summary','附件')
  }
  const link=async(c,name)=>{
    await c.by('.connections .zh-select-trigger','关联已有附件')
    await c.by('.zh-select-option',name)
    await c.by('.connections[open] .side-add-row button','添加')
    await waitLinks(c,2)
  }
  await a.p.context().setOffline(true)
  await link(a,names[1])
  await link(b,names[2])
  await b.p.waitForFunction(name=>{
    const n=JSON.parse(localStorage.getItem('zhiji-knowledge-v2:local')).knowledgeNotes.find(n=>n.title===name)
    return JSON.parse(localStorage.getItem('zhiji-personal-sync-v2')).entries['note:'+n.id]?.version>=2
  },names[0])
  await a.p.context().setOffline(false)
  for (const c of [a,b]) {
    await waitLinks(c,3)
    await c.p.reload()
    await waitLinks(c,3)
  }
  console.log('Concurrent file additions to one note retained three references and backlinks after reload')
}
