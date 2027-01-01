// 使用 verify-sync 的一次性账号和内存服务。只读存储用于对照，增删改均走界面。
const assert = require('node:assert/strict')
module.exports = async function planRecovery(a,b,{capture}) {
  const project='沿河声音地图'
  const plan='剪出桥下的脚步声'
  const outcome='保留开头的三秒环境音，标出两处车流声。'
  const workspace=c=>c.p.evaluate(()=>JSON.parse(localStorage.getItem('zhiji-workspace-v2')))
  const restart=async c=>{await c.p.reload();await c.find('.today-page').waitFor()}
  const waitTrash=(c,kind,present)=>c.p.waitForFunction(([kind,present])=>{
    const k=JSON.parse(localStorage.getItem('zhiji-knowledge-v2:local'))
    return k?.trashItems.some(t=>t.kind===kind)===present
  },[kind,present])
  const openTrash=async c=>{
    await c.nav('我的')
    await c.by('.mine-space .row','回收站')
    await c.find('.trash-row').waitFor()
  }
  const restore=async c=>{
    await c.by('.trash-row button','恢复')
    await c.find('.trash-row').waitFor({state:'hidden'})
  }
  const openPlan=async c=>{
    await c.nav('计划')
    await c.by('.todo-view .entry .details',plan)
    await c.text('.todo-view .project-link',project).waitFor()
  }

  await a.nav('知识库')
  await a.by('.library-tabs button','项目')
  await a.click('.library .blank button')
  await a.find('.project-create input').fill(project)
  await a.click('.project-create button')
  await a.click('[aria-label="项目更多"]')
  await a.by('.project-actions .choices button','写下一步')
  await a.find('.project-actions form input').fill(plan)
  await a.click('.project-actions form .zh-btn-primary')
  await a.by('.folder-page .next button','加入今天')
  await a.by('.folder-page .next button','查看计划')
  await a.click('.plan-controls .primary')
  await a.by('.time-shade .controls button','开始计时')
  await a.p.waitForTimeout(1700)
  await a.by('.time-shade .controls button','暂停')
  await a.p.waitForTimeout(650)
  await a.by('.time-shade .controls button','继续')
  await a.p.waitForTimeout(1200)
  await a.by('.time-shade .actions button','结束')
  await a.find('.time-shade .notes textarea').fill(outcome)
  await a.by('.time-shade .controls button','保存并完成')
  await a.text('.records .log',outcome).waitFor()
  await a.auth(true)
  await b.auth()
  const original=await workspace(a)
  const session=original.focusSessions[0]
  assert.equal(session.segments.length,2)
  assert.ok(session.completedTask && session.effectiveSeconds>=2)
  assert.equal(Object.keys(original.todoHabits[0].completedDates).length,1)
  await openPlan(b)
  await b.click('.records .log')
  await b.by('.todo-dialog button','删除本次记录')
  await b.by('.zh-confirm-btn','移入回收站')
  await waitTrash(a,'focus_session',true)
  assert.equal((await workspace(a)).focusSessions.length,0)
  assert.deepEqual((await workspace(a)).todoHabits,original.todoHabits)
  await openTrash(a)
  await capture(a.p,'desktop-session-recycle')
  await restore(a)
  await waitTrash(b,'focus_session',false)
  await b.text('.records .log',outcome).waitFor()
  assert.deepEqual((await workspace(b)).focusSessions,original.focusSessions)
  console.log('PHONE DELETE -> DESKTOP RECOVER: segments, outcome and check-in OK',session.effectiveSeconds)

  await openPlan(a)
  await a.by('.todo-view .tools','编辑')
  await a.by('.editor button','删除事项')
  await a.by('.zh-confirm-btn','移入回收站')
  await waitTrash(b,'todo_habit',true)
  assert.equal((await workspace(b)).todoHabits.length,0)
  assert.deepEqual((await workspace(b)).focusSessions,original.focusSessions)
  await restart(b)
  await openTrash(b)
  await capture(b.p,'android-plan-recycle')
  await restore(b)
  await waitTrash(a,'todo_habit',false)
  await restart(a)
  for(const c of [a,b]) {
    await openPlan(c)
    await c.text('.records .log',outcome).waitFor()
    await c.text('.hero .metrics','1天').waitFor()
    await c.text('.hero .metrics',session.effectiveSeconds+'秒').waitFor()
    const after=await workspace(c)
    assert.deepEqual(after.todoHabits,original.todoHabits)
    assert.deepEqual(after.focusSessions,original.focusSessions)
  }
  await capture(b.p,'android-plan-recovered')
  console.log('DESKTOP DELETE -> PHONE RESTART + RESTORE: exact plan, project and time OK')

  const title='桥下的声场'
  const text='声音从近到远，车流声在桥墩旁逐渐消失。'
  const phoneDraft='手机补记，下午再去桥的另一侧录一段。'
  const newVersion='剪辑时发现风声盖住了最后两个脚步，保留更早的片段。'
  const second='录音设备整理'
  const body=c=>c.find('.section-box textarea')
  const submit=async c=>{
    await c.click('.modal-foot .zh-btn-primary')
    await c.find('.page-detail').waitFor()
  }
  const edit=c=>c.by('.page-detail button','编辑复盘')
  const openReview=async(c,name)=>{
    await c.nav('复盘')
    await c.by('.written .entry',name)
    await edit(c)
  }
  const fromDraft=async(c,name)=>{
    await c.nav('复盘')
    await c.click('.long-drafts summary')
    await c.by('.long-drafts button',name)
  }
  const create=async(c,name,content)=>{
    await c.nav('复盘')
    await c.click('.journal .long')
    assert.ok(!await c.find('.template-bar').isVisible())
    await c.click('.template-toggle')
    await c.find('.template-chips').waitFor()
    await c.click('.template-toggle')
    await c.find('.title-input').fill(name)
    await body(c).fill(content)
    await submit(c)
  }
  await create(a,title,text)
  await b.p.waitForFunction(()=>JSON.parse(localStorage.getItem('zhiji-workspace-v2')).reviews.length===1)
  await restart(b)
  await openReview(b,title)
  await body(b).fill(phoneDraft)
  await restart(b) // 不等待 350ms 自动保存
  await b.nav('复盘')
  await b.click('.journal .long')
  await b.find('.title-input').fill(second)
  await body(b).fill('收好防风罩和两根短线。')
  await b.by('.modal-foot button','取消')
  await b.by('.guard-actions button','保留草稿并关闭')
  await b.click('.long-drafts summary')
  assert.equal(await b.p.locator('.long-drafts button').count(),2)
  const clock=await b.p.evaluate(()=>{
    const createdAt=JSON.parse(localStorage.getItem('zhiji-workspace-v2')).reviews[0].createdAt
    return new Date(createdAt).toTimeString().slice(0,5)
  })
  assert.equal(await b.find('.written .entry small').innerText(),clock)
  await capture(b.p,'android-review-drafts')
  await b.by('.long-drafts button',title)
  assert.equal(await body(b).inputValue(),phoneDraft)
  await edit(a)
  await body(a).fill(newVersion)
  await submit(a)
  await b.text('.changed-review','原文已更新').waitFor()
  await b.click('.changed-review summary')
  await b.text('.changed-review article',newVersion).waitFor()
  assert.equal(await body(b).inputValue(),phoneDraft)
  assert.ok(!JSON.stringify((await workspace(a)).reviews).includes(phoneDraft))
  await capture(b.p,'android-review-compare')
  await restart(b)
  await fromDraft(b,title)
  await b.text('.changed-review','原文已更新').waitFor()
  assert.equal(await body(b).inputValue(),phoneDraft)
  await b.find('.title-input').fill('补录计划与声场')
  await b.text('.modal-foot button','另存副本').waitFor()
  await submit(b)
  await a.p.waitForFunction(()=>JSON.parse(localStorage.getItem('zhiji-workspace-v2')).reviews.length===2)
  const reviews=(await workspace(a)).reviews
  assert.equal(new Set(reviews.map(r=>r.id)).size,2)
  assert.equal(reviews.find(r=>r.title===title).sections[0].paragraphs[0],newVersion)
  assert.equal(reviews.find(r=>r.title!==title).sections[0].paragraphs[0],phoneDraft)
  assert.ok(!JSON.stringify(reviews).includes(second))
  console.log('MULTIPLE LOCAL DRAFTS / RELOAD / REMOTE UPDATE / COMPARE AND COPY OK')

  await restart(b)
  await openReview(b,title)
  const deletedDraft='本机保留雨声版本'
  await body(b).fill(deletedDraft)
  await a.click('.page-detail .delete-link')
  await a.by('.zh-confirm-btn','移入回收站')
  await b.text('.changed-review','原文已删除').waitFor()
  await restart(b)
  await fromDraft(b,title)
  assert.equal(await body(b).inputValue(),deletedDraft)
  await b.text('.changed-review','原文已删除').waitFor()
  await b.click('.mobile-back-btn')
  await openTrash(b)
  await restore(b)
  await waitTrash(a,'review',false)
  await restart(b)
  await fromDraft(b,title)
  assert.equal(await body(b).inputValue(),deletedDraft)
  assert.ok(!await b.find('.changed-review').isVisible())
  assert.deepEqual((await workspace(a)).reviews.find(r=>r.title===title),reviews.find(r=>r.title===title))
  assert.ok(!JSON.stringify((await workspace(a)).reviews).includes(deletedDraft))
  console.log('REMOTE REVIEW DELETE / OFFLINE DRAFT / RESTORE SAME ORIGINAL WITHOUT DRAFT UPLOAD OK')

  // 确认框打开后，另一台设备提交了改动，旧确认不应删除新版。
  await restart(a)
  await a.nav('复盘')
  await a.by('.written .entry',title)
  await a.click('.page-detail .delete-link')
  await submit(b)
  await a.p.waitForFunction(t=>JSON.parse(localStorage.getItem('zhiji-workspace-v2')).reviews.some(
    r=>r.sections[0].paragraphs[0]===t
  ),deletedDraft)
  await a.by('.zh-confirm-btn','移入回收站')
  await a.text('.page-detail',deletedDraft).waitFor()
  assert.equal((await workspace(a)).reviews.length,2)
  await b.click('.page-detail [aria-label="更多操作"]')
  await b.by('.review-mobile-more-sheet button','删除复盘')
  await b.by('.zh-confirm-btn','移入回收站')
  await waitTrash(a,'review',true)
  await a.find('.page-detail').waitFor({state:'hidden'})
  assert.equal((await workspace(a)).reviews.length,1)
  console.log('STALE CONFIRMATION CANCELLED / NO FALLBACK TO A DIFFERENT REVIEW OK')
}
