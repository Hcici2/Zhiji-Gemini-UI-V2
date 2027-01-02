// 隔离回归。先运行 npm --prefix server run build 和 npm run dev，然后用可加载 Playwright、Chrome 的环境执行本文件。
const assert = require('node:assert/strict')
const {chromium} = require('playwright')
const {randomUUID} = require('node:crypto')
const origin = 'http://127.0.0.1:5173/'
const idea = '早晨站在桥下，发现逆光的叶片比平视时更透亮。下次带上遮光罩。'
const project = '河岸四季 · 冬日光线观察'
const step = '比较顺光和逆光照片，挑选三张原片'
const outcome = '逆光一组保留三张，下一次在同一位置记录傍晚的色温'
const reflection = '降低机位之后，天空成为干净的背景。明天先观察光线再选镜头。'
const email = 'field-' + randomUUID().slice(0,8) + '@example.test'
const password = randomUUID()
const errors = []
const capture = async (_p,_name)=>{}
function ui(p,phone=false) {
  p.setDefaultTimeout(25000)
  p.on('pageerror',e=>errors.push(e.message))
  const find = s=>p.locator(s+':visible').first()
  const text = (s,t)=>p.locator(s+':visible').filter({hasText:t}).first()
  const click = s=>find(s).click()
  const by = (s,t)=>text(s,t).click()
  const nav = t=>by(phone?'.mobile-tab-btn':'.zh-sidebar .nav-item',t)
  const account = async ()=>{
    await nav('我的')
    await by('.mine-space .row','账号与同步')
    await find('.page-account').waitFor()
  }
  async function auth(register=false) {
    await account()
    if(register) await by('.page-account .zh-chip','注册')
    await click('.page-account summary')
    await find('[aria-label="同步服务地址"]').fill('http://127.0.0.1:18887')
    await click('.page-account summary')
    await find('[aria-label="邮箱"]').fill(email)
    await find('[aria-label="密码"]').fill(password)
    await find('[aria-label="设备名称"]').fill(phone?'随身手机':'书桌电脑')
    if(register) await find('[aria-label="昵称"]').fill('冬日摄影记录')
    await click('.page-account [type="submit"]')
    await find('.enable-sync').waitFor()
    assert.equal(await p.evaluate(()=>localStorage.getItem('zhiji-personal-sync-v2')),null)
    await click('.enable-sync')
    await click('.zh-confirm-btn.zh-btn-primary')
    await text('.page-account .status h2','已同步').waitFor({timeout:20000})
    console.log(phone?'PHONE':'DESKTOP','AUTH / EXPLICIT MERGE OK')
  }
  async function edit(title) {
    await nav('计划')
    await click('.todo-view .entry .details')
    await by('.todo-view .tools','编辑')
    await find('[aria-label="事项名称"]').fill(title)
    await click('.editor .save')
  }
  return {p, find, click, text, by, nav, auth, account, edit}
}
const saved = p=>p.evaluate(()=>{
  const a=JSON.parse(localStorage.getItem('zhiji-workspace-v2'))
  const k=JSON.parse(localStorage.getItem('zhiji-knowledge-v2:local'))
  const s=JSON.parse(localStorage.getItem('zhiji-personal-sync-v2'))
  return {notes:k?.knowledgeNotes?.length,plans:a?.todoHabits?.map(r=>r.title),sessions:a?.focusSessions?.map(r=>r.effectiveSeconds),
    reviews:a?.reviews?.length,seq:s?.seq,conflicts:Object.values(s?.entries||{}).filter(e=>e.conflict!==undefined).length}
})
async function journey(a,b) {
  const {click,by,find,nav}=a
  await find('.today-page').waitFor()
  await find('.today-page .capture textarea').fill(idea)
  await click('.today-page .send')
  await nav('知识库')
  await by('.library-tabs button','项目')
  await click('.library .blank button')
  await find('.project-create input').fill(project)
  await click('.project-create button')
  await by('.folder-page .start button','添加资料')
  await by('.project-actions .results button',idea)
  await click('[aria-label="项目更多"]')
  await by('.project-actions .choices button','写下一步')
  await find('.project-actions form input').fill(step)
  await click('.project-actions form .zh-btn-primary')
  await by('.folder-page .next button','加入今天')
  await by('.folder-page .next button','查看计划')
  await find('.plan-controls').waitFor()
  await a.auth(true)
  await b.auth()
  await capture(b.p,'sync-phone')
  await b.nav('计划')
  await b.by('.todo-view .entry .details',step)
  await b.click('.plan-controls .primary')
  await b.by('.time-shade .controls button','开始计时')
  await b.p.waitForTimeout(2200)
  await b.by('.time-shade .controls button','暂停')
  await b.p.waitForTimeout(550)
  await b.p.reload()
  await b.find('.today-page').waitFor()
  await b.nav('计划')
  await b.by('.todo-view .entry .details',step)
  await b.click('.plan-controls .primary')
  await b.by('.time-shade .controls button','继续')
  await b.p.waitForTimeout(1300)
  await b.click('[aria-label="收起计时"]')
  await b.click('.todo-view .project-link')
  await b.find('.folder-page').waitFor()
  await b.click('.plan-mini [aria-label="结束计时"]')
  await b.find('.time-shade .notes textarea').fill(outcome)
  await b.by('.time-shade .controls button','保存并完成')
  await b.find('.folder-page .stats').waitFor()
  await b.nav('复盘')
  await b.click('.trace [aria-label="引用 '+step+'"]')
  await b.find('.reflection').fill(reflection)
  await b.click('.paper .save')
  await b.find('.written .entry').waitFor()
  await a.p.waitForFunction(()=>JSON.parse(localStorage.getItem('zhiji-workspace-v2')).reviews.length===1)
  await capture(a.p,'sync-desktop')
  await a.p.reload()
  await find('.today-page').waitFor()
  await nav('我的')
  await click('.mine-space .growth')
  await by('.report-group[aria-label="复盘"] .item',reflection.slice(0,6))
  const article = await find('.reading-card').innerText()
  assert(article.includes(outcome) && article.includes(step) && article.includes(reflection))
  await a.p.evaluate(()=>{
    const data=JSON.parse(localStorage.getItem('zhiji-workspace-v2'))
    const kb=JSON.parse(localStorage.getItem('zhiji-knowledge-v2:local'))
    const [plan]=data.todoHabits
    if (!kb.knowledgeNotes.some(n=>n.project?.todoIds.includes(plan.id)) ||
        data.focusSessions.length!==1 || data.focusSessions[0].todoId!==plan.id ||
        !Object.keys(plan.completedDates).length) throw Error('关联或计时未保留')
  })
  console.log('TWO-WAY PROJECT / TIMER RELOAD / REVIEW OK',await saved(a.p))
  await click('.page-detail .back-link')
  await a.p.context().setOffline(true)
  await a.edit('离线修改 · 补记镜头焦段')
  await b.edit('手机修改 · 补记曝光参数')
  await b.p.waitForFunction(()=>!!JSON.parse(localStorage.getItem('zhiji-personal-sync-v2')).time)
  await b.p.waitForTimeout(2400)
  await a.p.context().setOffline(false)
  await a.account()
  await find('.conflict').waitFor({timeout:16000})
  await a.p.reload()
  await find('.today-page').waitFor()
  await a.account()
  const versions = await find('.conflict').innerText()
  assert(versions.includes('离线修改') && versions.includes('手机修改'))
  await capture(a.p,'sync-conflict')
  await by('.conflict button','保留本机')
  await click('.zh-confirm-btn.zh-btn-primary')
  await b.p.waitForFunction(()=>JSON.parse(localStorage.getItem('zhiji-workspace-v2')).todoHabits[0]?.title.includes('离线修改'))
  if (await b.find('.todo-view [aria-label="返回"]').isVisible()) await b.click('.todo-view [aria-label="返回"]')
  console.log('OFFLINE CONFLICT / RESTART / RESOLUTION OK',await saved(b.p))
}
async function backupPage(c) {
  await c.nav('我的')
  await c.by('.mine-space .row','备份与恢复')
  await c.find('.page-settings [placeholder="输入备份口令"]').waitFor()
}
async function volume(a,b) {
  await backupPage(a)
  const imported = await a.p.evaluate(()=>{
    const example=JSON.parse(localStorage.getItem('zhiji-knowledge-v2:local')).knowledgeNotes.find(n=>!n.project)
    const plan=JSON.parse(localStorage.getItem('zhiji-workspace-v2')).todoHabits[0]
    const knowledgeNotes=Array.from({length:424},(_,i)=>({
      ...example,id:'winter-'+i,title:i===423?'长篇观察手记'+ 'WinterNature'.repeat(12):'观察手记 '+i,
      body:i===423?'河面碎金与飞鸟\n'+'第一个机位靠近桥墩，测光时要注意暗部层次。\n'.repeat(1000)+'结尾检索样本':example.body,
      project:i<24?{noteIds:[],todoIds:[]}:undefined
    }))
    return {knowledgeNotes,todoHabits:Array.from({length:36},(_,i)=>({
      ...plan,id:'practice-'+i,title:'每天记录一次光比与天气变化，比较同一地点的晨昏光影 '+i,kind:'habit',
      sourceNote:undefined,repeatMode:'daily',isLongTerm:true,endDate:null,completedDates:{}
    }))}
  })
  const input = a.p.locator('.page-settings input[type=file]').first()
  await input.setInputFiles({name:'legacy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(imported))})
  await a.by('.page-settings button','预览备份')
  await a.text('.import-preview','460 条记录').waitFor()
  assert.equal((await saved(a.p)).notes,2)
  await a.by('.page-settings button','确认合并恢复')
  await b.p.waitForFunction(()=>JSON.parse(localStorage.getItem('zhiji-knowledge-v2:local')).knowledgeNotes.length===426,null,{timeout:45000})
  const stats=await saved(b.p)
  assert.equal(stats.plans.length,37)
  assert.equal(stats.conflicts,0)
  console.log('MULTI-PAGE SYNC OK',stats.notes,stats.plans.length,stats.seq)
  for (const c of [a,b]) {
    await c.nav('我的')
    await c.by('.mine-space .row','外观与阅读')
    for(let i=0;i<9;i++) await c.click('[aria-label="增大字号"]')
    await c.nav('计划')
    await c.text('.todo-view .entry','记录一次光比').waitFor()
    await c.nav('知识库')
    if (c===b) await c.click('[aria-label="搜索资料"]')
    const t=Date.now()
    await c.find('[aria-label="搜索知识库内容"]').fill('结尾检索样本')
    await c.by('.library .entry','长篇观察手记')
    await c.find('.page-note-detail').waitFor()
    const report = await c.p.evaluate(()=>{
      const page=document.querySelector('.page-note-detail')
      return [innerWidth,document.body.scrollWidth,page.clientWidth,page.scrollWidth,
        getComputedStyle(document.documentElement).getPropertyValue('--zh-body'),page.innerText.includes('结尾检索样本')]
    })
    console.log('SEARCH TO OPEN',Date.now()-t,report)
    await capture(c.p,c===b?'large-mobile':'large-desktop')
    assert(report[5] && report[4]==='20px')
    assert(report[1]<=report[0]+1 && report[3]<=report[2]+1,'阅读横向溢出')
    await c.p.reload()
    await c.find('.today-page').waitFor()
  }
  await backupPage(a)
  await a.find('[placeholder="输入备份口令"]').fill(password)
  const dl = a.p.waitForEvent('download')
  await a.by('.page-settings button','导出加密备份')
  const file = await (await dl).path()
  const restore = ui(await a.p.context().browser().newPage({viewport:{width:320,height:800}}),true)
  await restore.p.goto(origin)
  await backupPage(restore)
  const upload=restore.p.locator('.page-settings input[type=file]').first()
  await upload.setInputFiles(file)
  const pass=restore.find('[placeholder="输入备份口令…"]')
  const check=()=>restore.by('.page-settings button','预览备份')
  await pass.fill('wrong-pass')
  await check()
  await restore.find('.err-line').waitFor()
  assert.equal((await saved(restore.p)).notes,0)
  await pass.fill(password)
  await check()
  await restore.text('.import-preview','465 条记录').waitFor()
  await restore.by('.page-settings button','确认合并恢复')
  await restore.p.reload()
  await restore.find('.today-page').waitFor()
  const data=await saved(restore.p)
  assert.equal(data.notes,426)
  assert.equal(data.plans.length,37)
  assert.equal(data.reviews,1)
  assert.deepEqual(data.sessions,stats.sessions)
  await backupPage(restore)
  await upload.setInputFiles(file)
  await pass.fill(password)
  await check()
  await restore.text('.import-preview','跳过 465').waitFor()
  console.log('ENCRYPTED BACKUP / WRONG PASSWORD / RESTORE / REPEAT OK')
  await restore.p.close()
}
async function deletionAndOptOut(a,b) {
  await b.nav('计划')
  await b.by('.todo-view .entry .details','记录一次光比')
  await b.by('.todo-view .tools','编辑')
  await b.click('.editor .danger')
  await b.click('.zh-confirm-btn.zh-btn-danger')
  await a.p.waitForFunction(()=>JSON.parse(localStorage.getItem('zhiji-workspace-v2')).todoHabits.length===36)
  await a.account()
  await a.click('.enable-sync')
  await a.text('.enable-sync','开启同步').waitFor()
  const privateText = '暂存本机的外出路线'
  await a.nav('今天')
  await a.find('.today-page .capture textarea').fill(privateText)
  await a.click('.today-page .send')
  await a.p.waitForTimeout(1600)
  await b.account()
  await b.click('.sync-now')
  await b.text('.page-account .status h2','已同步').waitFor()
  assert.equal((await saved(b.p)).notes,426)
  assert.equal((await saved(a.p)).notes,427)
  await a.account()
  await a.click('.enable-sync')
  await a.click('.zh-confirm-btn.zh-btn-primary')
  await b.p.waitForFunction(()=>JSON.parse(localStorage.getItem('zhiji-knowledge-v2:local')).knowledgeNotes.length===427)
  console.log('DELETE / SYNC OFF / EXPLICIT RESUME OK')
}
async function main(){
  const { buildServer } = await import('../server/dist/app.js')
  const fs=require('node:fs')
  const blobDir=fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'zhiji-e2e-'))
  const { app } = await buildServer({blobDir,logger:false,sqlitePath:':memory:',config:{JWT_SECRET:randomUUID()}})
  const restartTest = process.argv.includes('--large-restart') && require('./verify-large-restart.cjs')(app,blobDir)
  await app.listen({host:'127.0.0.1',port:18887})
  let browser,a,b
  try {
    const recording=process.argv.includes('--voice-clip')
    browser = await chromium.launch({channel:'chrome',args:recording?['--use-fake-device-for-media-stream']:[]})
    a=ui(await browser.newPage({viewport:{width:1320,height:860}}))
    await a.p.goto(origin)
    b=ui(await browser.newPage({viewport:{width:390,height:860}}),true)
    await b.p.goto(origin)
    if (restartTest) {
      await restartTest(a,b,{capture})
    } else if (recording) {
      await a.p.context().grantPermissions(['microphone'],{origin})
      await require('./verify-voice-clip.cjs')(a,b,{capture})
    } else if (process.argv.includes('--capture')) {
      await require('./verify-capture.cjs')(a,b,{capture})
    } else if (process.argv.includes('--field-merge')) {
      await require('./verify-field-merge.cjs')(a,b,{capture})
    } else if (process.argv.includes('--materials')) {
      const freshClient=async()=>{
        const c=ui(await browser.newPage({viewport:{width:390,height:860}}),true)
        await c.p.goto(origin)
        return c
      }
      await require('./verify-materials.cjs')(a,b,{capture,saved,freshClient})
    } else if (process.argv.includes('--project-cycle')) {
      await require('./verify-project-cycle.cjs')(a,b,{capture})
    } else if (process.argv.includes('--plan-recovery')) {
      await require('./verify-plan-recovery.cjs')(a,b,{capture})
    } else if (process.argv.includes('--storage')) {
      await require('./verify-storage.cjs')(a,b,{capture})
    } else if (process.argv.includes('--recovery')) {
      await require('./verify-recovery.cjs')(a,b,{capture})
    } else if (process.argv.includes('--continuity')) {
      await require('./verify-continuity.cjs')(a,b,{saved,capture})
    } else {
      await journey(a,b)
      await volume(a,b)
      await deletionAndOptOut(a,b)
    }
    assert.deepEqual(errors,[])
  } catch(err) {
    for (const [name,c] of [['a',a],['b',b]]) if(c) {
      console.log(name,(await c.p.locator('body').innerText()).replaceAll(email,'测试账号').slice(-210))
      await capture(c.p,'error-'+name)
    }
    throw err
  } finally {
    await browser?.close()
    await app.close()
    fs.rmSync(blobDir,{recursive:true,force:true})
  }
}
main().catch(e=>{console.error(e);process.exitCode=1})
