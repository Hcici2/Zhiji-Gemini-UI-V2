// 可选界面回归。先启动 npm run dev，再在能加载 playwright 和 Chrome 的环境运行 node scripts/verify-ui.cjs。
// 仅创建新的浏览器上下文，不连接日常浏览器或 Android 应用。
const { chromium } = require('playwright')
const assert = require('node:assert/strict')

async function journey(browser, width) {
  const phone = width <= 768
  const page = await browser.newPage({ viewport: { width, height: 860 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(15000)
  const find = selector => page.locator(selector + ':visible').first()
  const click = selector => find(selector).click()
  const byText = (selector, label) => page.locator(selector + ':visible').filter({ hasText:label }).first().click()
  async function nav(label) {
    if (!phone && width <= 960) await click('.mobile-menu-btn')
    await byText(phone ? '.mobile-tab-btn' : '.zh-sidebar .nav-item', label)
  }
  const idea = '清晨去河边找逆光的树叶'
  const project = '四季光影手记'
  const step = '在河边拍一组逆光照片'
  const result = '保留了三张透光叶片'
  const reflection = '站低一点，叶脉会更清晰'

  try {
    await page.goto('http://127.0.0.1:5173/')
    await find('.today-page').waitFor()
    await page.evaluate(() => {
      localStorage.setItem('zhiji-knowledge-v2:local', JSON.stringify({ initialized:true, knowledgeNotes:[], attachments:[] }))
      localStorage.setItem('zhiji-workspace-v2', JSON.stringify({
        initialized:true, dataSourceMode:'user', reviews:[], todoHabits:[], focusSessions:[]
      }))
    })
    await page.reload()
    await find('.today-page').waitFor()
    for (const label of ['计划','知识库','复盘','我的','今天']) {
      await nav(label)
      await page.locator('.zh-root-head:visible h1').filter({ hasText:label }).waitFor()
      assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth + 1), label + ' 横向溢出')
      if (label === '计划') {
        await click('[aria-label="数据统计"]')
        await find('.todo-sub .zh-quiet-empty').waitFor()
        await byText('.stats-switch button','时间统计')
        await find('.plan-stats .zh-quiet-empty').waitFor()
        await click('[aria-label="返回计划"]')
      }
    }
    if (phone) await click('.phone-tools [aria-label="搜索"]')
    else await page.keyboard.press('Control+k')
    await find('.cmd-input-row input').fill('没有匹配的词')
    await click('.cmd-empty button')
    await click('.cmd-dialog .dismiss')

    await find('.today-page .capture textarea').fill(idea)
    await click('.today-page .send')
    await nav('知识库')
    assert((await find('.library .entry').innerText()).includes(idea))
    await byText('.library-tabs button','项目')
    await click('.library .blank button')
    await find('.project-create input').fill(project)
    await click('.project-create button')
    await byText('.folder-page .start button','添加资料')
    await byText('.project-actions .results button',idea)
    await click('[aria-label="项目更多"]')
    await byText('.project-actions .choices button','写下一步')
    await find('.project-actions form input').fill(step)
    await click('.project-actions form .zh-btn-primary')
    await byText('.folder-page .next button','加入今天')
    await byText('.folder-page .next button','查看计划')
    await click('.plan-controls .primary')
    await byText('.time-shade .controls button','开始计时')
    // 保存要求至少一秒有效工作时间。
    await page.waitForTimeout(1600)
    await byText('.time-shade .controls button','暂停')
    await byText('.time-shade .controls button','继续')
    await click('[aria-label="收起计时"]')
    await click('.todo-view .project-link')
    await find('.folder-page').waitFor()
    await click(phone ? '.plan-mini [aria-label="结束计时"]' : '.live-timer-pill .end')
    await find('.time-shade .notes textarea').fill(result)
    await byText('.time-shade .controls button','保存并完成')
    await find('.folder-page .stats').waitFor()
    const spent = await find('.folder-page .stats').innerText()
    await click('[aria-label="项目更多"]')
    await byText('.project-actions .choices button','新建子项目')
    await find('.project-actions form input').fill('下一个季节')
    await click('.project-actions form .zh-btn-primary')
    await page.locator('.folder-page h1').filter({hasText:'下一个季节'}).waitFor()
    await click('.folder-page .back')
    await click('[aria-label="项目更多"]')
    await byText('.project-actions .choices button','归档项目')
    await find('[aria-label="结项回顾"]').fill('明年尝试不同的焦段')
    await byText('.project-actions footer button','确认归档')
    await find('.folder-page .history').waitFor()
    const closeout = await find('.folder-page .history').innerText()
    assert.ok(closeout.includes('1 份资料') && closeout.includes('1 项计划') && closeout.includes('投入'))
    assert.equal(await find('.folder-page .stats').innerText(),spent)
    assert.ok(await page.evaluate(()=>document.body.scrollWidth <= innerWidth+1))
    await click('.folder-page .back')
    await byText('.library-tabs button','项目')
    assert.ok((await find('.library .entry').innerText()).includes('下一个季节'))
    if(phone) await click('[aria-label="搜索资料"]')
    await find('[aria-label="搜索知识库内容"]').fill('不同的焦段')
    await byText('.library .entry',project)
    await byText('.folder-page .summary button','重开项目')
    assert.equal(await find('.folder-page .stats').innerText(),spent)
    assert.ok(!await find('.folder-page .history').evaluate(el=>el.open))

    await nav('复盘')
    await click('.trace [aria-label="引用 ' + step + '"]')
    await find('.reflection').fill(reflection)
    await click('.paper .save')
    await find('.written .entry').waitFor()
    await page.reload()
    await find('.today-page').waitFor()
    await nav('我的')
    await click('.mine-space .growth')
    await find('.report-group').waitFor()
    assert.equal(await page.locator('.report-group').count(), 5)
    assert((await find('.growth-space').innerText()).includes(result))
    await click('.report-group[aria-label="复盘"] .item')
    const article = await find('.reading-card').innerText()
    assert.equal(article.split(reflection).length, 2)
    assert(article.includes(step) && article.includes(result))
    assert.match(await find('.detail-rail').innerText(), /1\/1 已完成/)
    if (phone) {
      const fits = await find('.review-mobile-thumb-bar').evaluate(bar =>
        Array.from(bar.children).every(c => c.getBoundingClientRect().right <= bar.getBoundingClientRect().right))
      assert(fits, '底部操作超出范围')
      await click('.review-mobile-thumb-bar [aria-label="更多操作"]')
      await click('.review-mobile-more-sheet .sheet-close-btn')
    }
    await click(phone ? '.mobile-back-btn' : '.page-detail .back-link')
    await find('.growth-space').waitFor()
    assert.deepEqual(errors, [])
    console.log('UI JOURNEY PASSED', width)
  } finally {
    await page.close()
  }
}

async function main() {
  const browser = await chromium.launch({ channel:'chrome' })
  try {
    for (const width of [1320, 769, 390, 320]) await journey(browser, width)
  } finally {
    await browser.close()
  }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
