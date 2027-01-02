// 使用 Chromium 虚拟麦克风和本地网页样本，不访问用户麦克风、真实站点或日常账号。
const assert=require('node:assert/strict')
const source='https://river.example.test/field?season=winter&day=3'
const title='冬季河岸观察手记'
const body='清晨桥墩背光，芦苇的影子延伸到旧码头。'
const picture='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
const html='<head><title>网站名</title><script>throw Error("脚本不应运行")</script></head><body><nav>不要收集导航</nav>'+
  '<article><h1>'+title+'</h1><h2>光线记录</h2><p>'+body+'</p><img src="/reed.png"><iframe src="https://tracker.example.test/"></iframe></article></body>'
const archive=Buffer.from([
  'MIME-Version: 1.0','Content-Type: multipart/related; boundary="clip.zh"','','--clip.zh',
  'Content-Location: '+source,'Content-Type: text/html; charset=UTF-8','Content-Transfer-Encoding: quoted-printable','',
  Array.from(Buffer.from(html),n=>'='+n.toString(16).padStart(2,'0')).join('').replace(/(.{72})/g,'$1=\r\n'),
  '--clip.zh','Content-Type: image/png','Content-Location: https://river.example.test/reed.png',
  'Content-Transfer-Encoding: base64','',picture,'--clip.zh--',''
].join('\r\n'))

module.exports=async (a,b,{capture})=>{
  const state=c=>c.p.evaluate(()=>JSON.parse(localStorage.getItem('zhiji-knowledge-v2:local')))
  const waitNote=(c,t)=>c.p.waitForFunction(t=>JSON.parse(localStorage.getItem('zhiji-knowledge-v2:local'))?.knowledgeNotes?.some(n=>n.title===t),t)
  async function open(c,t) {
    await c.nav('知识库')
    await c.by('.library .entry',t)
    if (await c.find('.library .sample button').isVisible()) await c.by('.library .sample button','打开资料')
    await c.text('.note-h1',t).waitFor()
  }
  const fits=c=>c.p.evaluate(()=>[document.documentElement,document.querySelector('.capture-tool')].every(el=>el.scrollWidth<=el.clientWidth+1))
  const voice='河岸采样 · 东侧桥洞'
  const project='河岸声音调查'
  await a.auth(true)
  await b.auth()
  await a.nav('知识库')
  await a.by('.library-tabs button','项目')
  await a.click('.library .blank button')
  await a.find('.project-create input').fill(project)
  await a.click('.project-create button')
  await a.by('.folder-page button','记一笔')
  await a.find('.project-actions textarea').fill('第一次采样')
  await a.by('.project-actions .more-tools button','录音')
  await a.by('.voice button','开始录音')
  await a.text('.voice .status','录音中').waitFor()
  await a.p.waitForTimeout(1250)
  await a.by('.voice button','暂停')
  const paused=await a.find('.voice .clock').innerText()
  await a.p.waitForTimeout(1100)
  assert.equal(await a.find('.voice .clock').innerText(),paused)
  await a.by('.voice button','继续')
  await a.p.waitForTimeout(1350)
  await a.by('.voice button','结束录音')
  await a.find('[aria-label="录音标题"]').fill(voice)
  await a.by('.voice button','重录')
  await a.by('.voice button','保留录音')
  await a.find('.voice audio').evaluate(el=>el.play())
  assert(await fits(a))
  await capture(a.p,'desktop-voice-preview')
  await a.by('.voice button','存入项目')
  await waitNote(b,voice)
  const kb=await state(a)
  const recording=kb.knowledgeNotes.find(n=>n.title===voice)
  assert.equal(recording.body,'第一次采样')
  assert(kb.knowledgeNotes.find(n=>n.title===project).project.noteIds.includes(recording.id))
  assert(kb.attachments.some(f=>f.fileType==='audio'&&f.sizeBytes>100&&f.linkedNoteIds.includes(recording.id)))
  await a.by('.folder-page .event .entry',voice)
  await a.by('.reader button','上传原件')
  await a.click('.zh-confirm-btn.zh-btn-primary')
  await a.text('.reader small','已上传').waitFor()
  await open(b,voice)
  await b.by('.reader .cloud-file','下载原件到本机')
  await b.find('.reader audio').evaluate(el=>el.play())
  await b.p.waitForFunction(()=>document.querySelector('.reader audio')?.currentTime>0.1)
  console.log('Recording, pause/resume, preview, project, original upload and playback on other device OK')

  const requests=[]
  await a.p.route('https://*.example.test/**',async route=>{
    const url=route.request().url()
    requests.push(url)
    const headers={'Access-Control-Allow-Origin':'*'}
    if (url===source) return route.fulfill({contentType:'text/html; charset=utf-8',body:html,headers})
    if (url==='https://river.example.test/reed.png') return route.fulfill({contentType:'image/png',body:Buffer.from(picture,'base64'),headers})
    return route.abort()
  })
  await a.nav('今天')
  await a.find('.today-page .capture textarea').fill(source)
  await a.by('.today-page .more-tools button','网页离线收藏')
  await a.by('.clip button','提取正文')
  await a.text('.clip button','读取 1 张配图').waitFor()
  assert.deepEqual(requests,[source])
  await a.by('.clip button','读取 1 张配图')
  await a.find('.photos img').waitFor()
  assert(await fits(a))
  await capture(a.p,'desktop-clip')
  // 模拟附件落盘后写入索引失败。副本回滚，保留输入，重试只生成一条记录。
  await a.p.evaluate(()=>{
    const write=Storage.prototype.setItem
    Storage.prototype.setItem=function(k,v) {
      if(k==='zhiji-knowledge-v2:local' && v.includes('冬季河岸观察手记')) {
        Storage.prototype.setItem=write
        throw new DOMException('full','QuotaExceededError')
      }
      return write.call(this,k,v)
    }
  })
  await a.by('.clip button','存入收集箱')
  await a.find('.capture-tool > [role=alert]').waitFor()
  assert((await a.find('.clip textarea').inputValue()).includes(body))
  assert.equal((await state(a)).attachments.length,1)
  await a.by('.clip button','存入收集箱')
  await waitNote(b,title)
  assert.equal((await state(a)).knowledgeNotes.filter(n=>n.title===title).length,1)
  const article=(await state(b)).knowledgeNotes.find(n=>n.title===title)
  assert.equal(article.body,'## 光线记录\n\n'+body)
  assert.equal(article.sourceUrl,source)
  assert.equal(article.attachmentIds.length,1)
  await a.p.reload()
  await a.find('.today-page').waitFor()
  await open(a,title)
  await a.text('.zh-md',body).waitFor()
  await a.p.waitForFunction(()=>document.querySelector('.reader img')?.naturalWidth===1)
  assert.deepEqual(requests,[source,'https://river.example.test/reed.png'])
  await a.by('.reader button','上传原件')
  await a.click('.zh-confirm-btn.zh-btn-primary')
  await a.text('.reader small','已上传').waitFor()
  await b.p.reload()
  await b.find('.today-page').waitFor()
  await open(b,title)
  await b.text('.zh-md',body).waitFor()
  await b.by('.reader .cloud-file','下载原件到本机')
  await b.p.waitForFunction(()=>document.querySelector('.reader img')?.naturalWidth===1)
  console.log('Opt-in fetch, rollback and retry, offline read, manual image transfer OK')

  await b.p.reload()
  await b.find('.today-page').waitFor()
  await b.click('[aria-label="快速记录"]')
  await b.by('.capture-dialog .more-tools button','网页离线收藏')
  await b.p.locator('.clip input[type=file]').setInputFiles({name:'观察.mhtml',mimeType:'multipart/related',buffer:archive})
  await b.find('.photos img').waitFor()
  assert.equal(await b.find('[aria-label="网页正文"]').inputValue(),article.body)
  assert(await fits(b))
  await capture(b.p,'phone-clip')
  await b.find('[aria-label="文章标题"]').fill('离线存档 · 观察手记')
  await b.by('.clip button','存入收集箱')
  await waitNote(a,'离线存档 · 观察手记')
  await b.p.reload()
  await b.find('.today-page').waitFor()
  await open(b,'离线存档 · 观察手记')
  await b.p.waitForFunction(()=>document.querySelector('.reader img')?.naturalWidth===1)
  await b.text('.zh-md',body).waitFor()
  await a.nav('今天')
  await a.p.keyboard.press('Alt+j')
  await a.by('.capture-dialog .more-tools button','网页离线收藏')
  await a.find('[aria-label="网页地址"]').fill('https://blocked.example.test/')
  await a.by('.clip button','提取正文')
  await a.text('.clip [role=alert]','粘贴').waitFor()
  await a.find('[aria-label="网页正文"]').fill('手工摘录')
  await a.p.keyboard.press('Escape')
  await a.by('.clip button','继续编辑')
  await a.by('.clip button','存入收集箱')
  await waitNote(b,'手工摘录')
  console.log('MHTML archive, embedded image, reload, failed fetch and manual paste OK')
  await a.p.keyboard.press('Alt+j')
  await a.by('.capture-dialog .more-tools button','录音')
  await a.by('.voice button','开始录音')
  await a.text('.voice .status','录音中').waitFor()
  await a.p.waitForTimeout(1300)
  await a.p.evaluate(()=>{
    Object.defineProperty(document,'hidden',{value:true,configurable:true})
    document.dispatchEvent(new Event('visibilitychange'))
    delete document.hidden
  })
  await a.find('.voice audio').waitFor()
  await a.text('.voice [role=alert]','结束').waitFor()
  await a.p.keyboard.press('Escape')
  await a.by('.voice button','丢弃录音')
  assert.equal((await state(a)).attachments.filter(f=>f.fileType==='audio').length,1)
  console.log('Background auto stop, discard without saving OK')
}
