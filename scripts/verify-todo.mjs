import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { ref } from 'vue'
import { shiftDateStr } from '../src/utils/date.ts'

// 在内存中加载真实 Store，避免触碰浏览器和模拟器的工作区。
const data = new Map()
const noop = () => {}
const ticks = []
const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true }
})
globalThis.window = {
  localStorage: {
    get length() { return data.size },
    key: index => [...data.keys()][index] ?? null,
    getItem: key => data.get(key) ?? null,
    removeItem: key => data.delete(key),
    setItem: (key, value) => data.set(key, value)
  },
  addEventListener: noop, setInterval: tick => ticks.push(tick), setTimeout: noop, clearTimeout: noop
}
globalThis.document = {
  createElement: noop,
  documentElement: { setAttribute: noop, style: { setProperty: noop } },
  addEventListener: noop
}

try {
  const legacyKey = 'zhiji-editor-draft-v2'
  const legacy = {
    editingId:'old-entry', title:'旧版暂存文章', date:'2026-12-31', period:'日复盘', topic:'项目复盘',
    mood:4, energy:4, pinned:false, insight:'', sections:[], actions:[], tagsInput:'', linkedIds:[], savedAt:1
  }
  data.set(legacyKey,JSON.stringify(legacy))
  data.set(legacyKey+':review:another',JSON.stringify({...legacy,editingId:'another',savedAt:2}))
  const { useZhijiStore } = await vite.ssrLoadModule('/src/store/useZhijiStore.ts')
  const store = useZhijiStore()
  assert.deepEqual(store.editorDrafts.value.map(d=>d.editingId),['another','old-entry'])
  assert.ok(store.saveEditorDraft({...legacy, title:'继续旧文'}))
  assert.ok(!data.has(legacyKey) && data.has(legacyKey+':review:old-entry'))
  store.clearEditorDraft('old-entry')
  assert.ok(data.has(legacyKey+':review:another'))
  store.clearEditorDraft()
  for (const rows of [store.reviews, store.focusSessions, store.todoHabits, store.knowledgeNotes, store.attachments, store.bookmarks]) {
    assert.equal(rows.value.length, 0, '新用户不应自动载入演示记录')
  }
  const today = store.todayStr.value
  const yesterday = shiftDateStr(today, -1)
  const tomorrow = shiftDateStr(today, 1)
  const { id } = store.addTodoHabit({
    title: '测试', icon: '⏰', color: '#ff8900', kind: 'habit',
    startDate: yesterday, repeatMode: 'daily', isLongTerm: true
  })
  const item = store.todoHabits.value.find(h => h.id === id)
  const scheduled = date => store.getTodoHabitsForDate(date).some(h => h.id === id)
  assert.equal(scheduled(shiftDateStr(today, -2)), false)
  assert.equal(scheduled(today), true)
  assert.equal(store.toggleTodoHabitCheckIn(id, yesterday), true)
  assert.equal(store.toggleTodoHabitCheckIn(id, today), true)
  assert.equal(store.toggleTodoHabitCheckIn(id, today), false)
  store.updateTodoHabit(id, { title: '自定义周期', repeatMode: 'custom', repeatDays: [1, 7] })
  assert.equal(store.isTodoHabitScheduledOnDate({ ...item, startDate: '2024-01-01', completedDates: {} }, '2024-01-01'), true)
  assert.equal(store.isTodoHabitScheduledOnDate({ ...item, startDate: '2024-01-01', completedDates: {} }, '2024-01-02'), false)
  store.toggleTodoHabitEnded(id)
  assert.equal(store.getTodoHabitStatus(item), 'ended')
  assert.equal(scheduled(yesterday), true)
  assert.equal(scheduled(today), false)
  store.toggleTodoHabitEnded(id)
  assert.equal(store.getTodoHabitStatus(item), 'active')
  store.updateTodoHabit(id, { isLongTerm: false, endDate: yesterday, repeatMode: 'daily' })
  assert.equal(store.getTodoHabitStatus(item), 'ended')
  store.toggleTodoHabitEnded(id)
  assert.equal(scheduled(today), true)
  store.updateTodoHabit(id, { kind: 'todo', repeatMode: 'once', startDate: tomorrow, endDate: tomorrow, isLongTerm: false })
  assert.equal(store.getTodoHabitStatus(item), 'upcoming')
  assert.equal(scheduled(today), false)
  assert.equal(scheduled(tomorrow), true)
  store.toggleTodoHabitEnded(id)
  assert.equal(scheduled(tomorrow), false)
  store.retryPersist()
  const saved = JSON.parse(data.get('zhiji-workspace-v2')).todoHabits.find(h => h.id === id)
  assert.equal(saved.title, '自定义周期')
  assert.deepEqual(Object.keys(saved.completedDates), [yesterday])
  store.deleteTodoHabit(id)
  assert.equal(scheduled(yesterday), false)
  console.log('TODO STORE TESTS PASSED')

  const { byDay, summarize, periodRange } = await vite.ssrLoadModule('/src/utils/planTime.ts')
  const plan = store.addTodoHabit({
    title: '阅读', kind: 'habit', startDate: yesterday, repeatMode: 'daily', isLongTerm: true,
    timing: { mode: 'countdown', goalMinutes: 1, autoCheck: true }
  })
  const realNow = Date.now
  const midnight = new Date(today + 'T00:00:00').getTime()
  let now = midnight - 30000
  Date.now = () => now
  store.focusSessions.value = []
  const start = mode => store.startTimer({ todoId:plan.id, taskText:plan.title, mode, targetMinutes:1 })
  assert.ok(start('stopwatch'))
  assert.equal(start('countdown'), false)
  now += 10000
  store.pauseTimer()
  now += 80000
  assert.equal(store.timerElapsedSeconds.value, 10)
  store.startTimer()
  now += 15000
  store.settleTimer()
  assert.equal(store.timerPanel.value, 'finish')
  assert.equal(store.planSeconds(plan.id, today), 15)
  assert.equal(store.planSeconds(plan.id, yesterday), 10)
  store.finishTimerSession()
  store.finishTimerSession(true)
  assert.equal(store.isTimerActive.value, false)
  assert.equal(store.timerPanel.value, null)
  assert.equal(store.focusSessions.value.length, 1)
  assert.equal(store.focusSessions.value[0].pausedSeconds, 80)
  assert.deepEqual(byDay(store.focusSessions.value[0]), { [yesterday]:10, [today]:15 })
  assert.ok(start('countdown'))
  now += 90000
  ticks.forEach(tick => tick())
  await Promise.resolve()
  assert.equal(store.activeTimer.value.paused, true)
  assert.equal(store.timerPanel.value, 'running')
  assert.equal(store.timerElapsedSeconds.value, 60)
  assert.equal(store.isTimerDuePromptVisible.value, true)
  store.continueTimerOvertime()
  now += 9000
  store.pauseTimer()
  assert.equal(store.timerOvertimeSeconds.value, 9)
  store.finishTimerSession()
  assert.ok(store.todoHabits.value.find(h => h.id === plan.id).completedDates[today])
  assert.equal(store.planSeconds(plan.id, today), 84)
  assert.equal(store.todayFocusSeconds.value, 84)
  assert.match(store.saveManualTime(plan, midnight + 62000, midnight + 70000), /重叠/)
  assert.equal(store.saveManualTime(plan, midnight, midnight + 20000), '')
  assert.equal(store.planSeconds(plan.id, today), 104)
  store.startTimer({mode:'stopwatch'})
  now += 5000
  store.pauseTimer()
  now += 18000
  store.settleTimer()
  assert.equal(store.timerPanel.value, 'finish')
  assert.equal(store.timerElapsedSeconds.value, 5)
  store.timerPanel.value = 'running'
  store.settleTimer()
  store.finishTimerSession()
  assert.equal(store.isTimerActive.value, false)
  assert.equal(store.focusSessions.value[0].effectiveSeconds, 5)
  const range = periodRange('日复盘', today)
  assert.equal(summarize(store.focusSessions.value, ...range).total,104)
  assert.equal(summarize(store.focusSessions.value, ...range, true).total,109)
  store.updateTodoHabit(plan.id, { timing: undefined })
  assert.equal(store.todoHabits.value.find(h => h.id === plan.id).timing, undefined)
  store.toggleTodoHabitEnded(plan.id)
  assert.equal(store.planSeconds(plan.id, today), 104)
  assert.ok(start('stopwatch'))
  now += 2500
  store.pauseTimer()
  store.retryPersist()
  const paused = JSON.parse(data.get('zhiji-workspace-v2')).activeTimer
  assert.equal(paused.paused, true)
  assert.equal(paused.todoId, plan.id)
  store.resetTimer()
  store.activeTimer.value = paused
  now += 10000
  store.startTimer()
  now += 2500
  store.finishTimerSession()
  assert.equal(store.planSeconds(plan.id, today), 109)
  assert.equal(store.focusSessions.value[0].pausedSeconds, 10)
  Date.now = realNow
  console.log('PLAN TIMER TESTS PASSED')

  // 不在真实账户保存测试数据。模拟空间不足，重试后不重复写入或打卡。
  const write = window.localStorage.setItem
  const full = () => { throw new Error('storage full') }
  const plan2 = store.addTodoHabit({
    title:'整理照片', icon:'📖', color:'#52a366', kind:'todo', startDate:today, endDate:today,
    repeatMode:'once', isLongTerm:false
  })
  now = midnight + 1200000
  Date.now = () => now
  const logCount = store.focusSessions.value.length
  assert.ok(store.startTimer({todoId:plan2.id, taskText:plan2.title, mode:'stopwatch'}))
  now += 60000
  store.pauseTimer()
  now += 30000
  store.settleTimer()
  store.activeTimer.value.outcome = '完成初选'
  store.activeTimer.value.nextStep = '整理三张照片'
  store.startTimer()
  now += 20000
  store.settleTimer()
  window.localStorage.setItem = full
  store.finishTimerSession(true)
  assert.equal(store.timerPanel.value, 'finish')
  assert.equal(store.activeTimer.value.nextStep, '整理三张照片')
  assert.equal(store.focusSessions.value.length, logCount)
  assert.equal(store.todoHabits.value.find(t => t.id === plan2.id).completedDates[today], undefined)
  window.localStorage.setItem = write
  store.finishTimerSession(true)
  store.finishTimerSession(true)
  const log = store.focusSessions.value[0]
  assert.equal(log.effectiveSeconds,80)
  assert.equal(log.outcome,'完成初选')
  assert.equal(store.focusSessions.value.length, logCount + 1)
  assert.ok(store.todoHabits.value.find(t => t.id === plan2.id).completedDates[today])
  const next = store.scheduleFollowUp(log.id,true)
  assert.equal(next.startDate,tomorrow)
  assert.equal(store.scheduleFollowUp(log.id,true),undefined)
  assert.equal(store.getTodoHabitsForDate(tomorrow).filter(t => t.id === next.id).length,1)
  const reloaded = JSON.parse(data.get('zhiji-workspace-v2'))
  assert.equal(reloaded.focusSessions[0].followUpId, next.id)
  assert.equal(reloaded.activeTimer.running,false)
  assert.equal(reloaded.activeTimer.paused,false)
  assert.equal(store.saveManualTime(plan2,log.startedAt,log.startedAt+61000,log.id),'')
  assert.equal(store.focusSessions.value.find(x => x.id === log.id).outcome,'完成初选')
  const { createKnowledgeSeedData } = await vite.ssrLoadModule('/src/services/mock/knowledgeSeedService.ts')
  store.attachments.value.push(createKnowledgeSeedData(today).attachments[0])
  const file = store.attachments.value[0]
  const project = store.commitNote({title:'摄影', body:'', category:'项目', tags:[], archiveDate:today,
    project:{noteIds:[],todoIds:[]}})
  const find = id => store.knowledgeNotes.value.find(n => n.id === id)
  const before = store.knowledgeNotes.value.length
  window.localStorage.setItem = full
  assert.equal(store.captureNote('草稿',[file.id],project.id),null)
  assert.equal(store.knowledgeNotes.value.length,before)
  assert.deepEqual(find(project.id).project.noteIds,[])
  window.localStorage.setItem = write
  const added = store.captureNote('样片 https://example.org/test',[file.id],project.id)
  assert.equal(added.sourceUrl,'https://example.org/test')
  assert.ok(file.linkedNoteIds.includes(added.id))
  assert.ok(store.changeProjectMember(project.id,'todoIds',plan2.id,true))
  assert.ok(store.changeProjectMember(project.id,'noteIds',added.id,false))
  assert.equal(find(added.id).title,added.title)
  assert.ok(store.changeProjectMember(project.id,'noteIds',added.id,true))
  assert.ok(store.changeProjectMember(project.id,'noteIds',added.id,true))
  assert.deepEqual(find(project.id).project.noteIds,[added.id])
  assert.deepEqual(find(project.id).project.todoIds,[plan2.id])
  const recorded=find(project.id).project.records[added.id]
  const organize=()=>store.organizeInbox([find(added.id)],false,find(project.id))
  window.localStorage.setItem=full
  assert.equal(organize(),false)
  assert.equal(find(added.id).category,'收集箱')
  window.localStorage.setItem=write
  assert.ok(organize())
  assert.equal(find(added.id).category,'已整理')
  assert.deepEqual(find(project.id).project.records[added.id],recorded)
  assert.ok(store.organizeInbox([find(added.id)],true))
  assert.equal(find(added.id).category,'收集箱')
  assert.deepEqual(find(project.id).project.noteIds,[added.id])
  assert.equal(store.changeProjectMember(project.id,'noteIds',project.id,true),false)
  assert.ok(store.saveDayNote('这是一条测试复盘'))
  assert.equal(store.reviews.value[0].date,today)
  assert.equal(store.saveDayNote('   '),false)
  Date.now = realNow
  console.log('TODAY / PROJECT / SAVE RETRY TESTS PASSED')

  const { projectFeed } = await vite.ssrLoadModule('/src/utils/project.ts')
  const child = store.createProject('夜景', project.id)
  assert.equal(store.createProject('超出层级', child.id), null)
  assert.equal(store.createProject('无效项目', 'missing'), null)
  assert.equal(store.createProject('   '), null)
  const choice = store.captureNote('退后两步，保留窗光', [file.id], child.id, '决定')
  assert.ok(store.changeProjectMember(child.id, 'noteIds', added.id, true))
  assert.ok(store.changeProjectMember(child.id, 'todoIds', plan2.id, true))
  const feed = () => projectFeed([find(project.id), find(child.id)], store.knowledgeNotes.value,
    store.todoHabits.value, [...store.focusSessions.value, log, { ...log, id:'pending', conflictPending:true }])
  assert.equal(feed().materials.length, 2)
  assert.equal(feed().files, 1)
  assert.equal(feed().tasks.length, 1)
  assert.equal(feed().tasks[0].sources.length, 2)
  assert.equal(feed().total, 61)
  assert.ok(feed().timeline.some(e => e.kind === '决定' && e.note.id === choice.id))
  assert.equal(store.setProjectResult(project.id, choice.id, true), false)
  assert.ok(store.setProjectResult(child.id, choice.id, true))
  assert.ok(store.setProjectResult(child.id, choice.id, true))
  assert.equal(feed().results.length, 1)
  const savedMembership = find(child.id).project
  assert.ok(store.changeProjectMember(child.id, 'noteIds', choice.id, false))
  assert.equal(feed().results.length, 0)
  assert.equal(find(choice.id).body, choice.body)
  assert.ok(store.changeProjectMember(child.id, 'noteIds', choice.id, true, savedMembership))
  assert.equal(feed().results[0].note.id, choice.id)
  assert.equal(find(child.id).project.records[choice.id].kind, '决定')
  const taskCount = store.todoHabits.value.length
  assert.ok(store.setProjectStep(child.id, '实地试拍'))
  assert.equal(store.todoHabits.value.length, taskCount)
  window.localStorage.setItem = (key, value) => key.startsWith('zhiji-knowledge-v2:') ? full() : write(key, value)
  assert.equal(store.scheduleProjectStep(child.id), undefined)
  assert.equal(store.todoHabits.value.length, taskCount)
  assert.equal(JSON.parse(data.get('zhiji-workspace-v2')).todoHabits.length, taskCount)
  assert.equal(store.setProjectResult(child.id, choice.id, false), false)
  assert.equal(feed().results.length, 1)
  window.localStorage.setItem = write
  const scheduledStep = store.scheduleProjectStep(child.id, true)
  assert.equal(scheduledStep.startDate, tomorrow)
  assert.equal(store.scheduleProjectStep(child.id).id, scheduledStep.id)
  assert.equal(store.todoHabits.value.length, taskCount + 1)
  assert.ok(store.setProjectStep(child.id, '复盘选片'))
  assert.equal(store.todoHabits.value.find(t => t.id === scheduledStep.id).title, '实地试拍')
  const rehydrated = JSON.parse(data.get('zhiji-knowledge-v2:local')).knowledgeNotes.find(n => n.id === child.id)
  assert.equal(rehydrated.project.parentId, project.id)
  assert.ok(rehydrated.project.records[choice.id].resultAt)
  assert.equal(rehydrated.versions.length, 0)
  console.log('PROJECT TIMELINE / SUBPROJECT / NEXT STEP TESTS PASSED')

  const folder = store.saveProjectFolder(child.id,'  选片  ',undefined,choice.id)
  const childData = () => find(child.id).project
  assert.equal(folder.name,'选片')
  assert.equal(store.saveProjectFolder(child.id,'选片'),null)
  assert.equal(store.saveProjectFolder(child.id,'   '),null)
  assert.equal(store.saveProjectFolder(project.id,'非法移入',undefined,choice.id),null)
  assert.equal(store.moveProjectMaterial(project.id,added.id,folder.id),false)
  assert.equal(store.moveProjectMaterial(child.id,added.id,'missing'),false)
  assert.ok(store.moveProjectMaterial(child.id,added.id,folder.id))
  assert.equal(find(project.id).project.records[added.id].folderId,undefined)
  assert.equal(childData().records[choice.id].at,savedMembership.records[choice.id].at)
  assert.equal(childData().records[choice.id].resultAt,savedMembership.records[choice.id].resultAt)
  assert.equal(feed().materials.length,2)
  const { briefItems,briefText } = await vite.ssrLoadModule('/src/utils/projectBrief.ts')
  const brief = owner => briefItems(find(owner.id),store.knowledgeNotes.value,store.todoHabits.value,store.focusSessions.value)
  assert.ok(!brief(project).some(e => e.id === 'note-' + choice.id))
  assert.equal(briefText(child.title,brief(child),[]),'')
  const selectChoice = () => briefText(child.title,brief(child),['note-' + choice.id])
  assert.ok(selectChoice().includes('决定 · 成果'))
  assert.ok(selectChoice().includes('选片'))
  assert.ok(!selectChoice().includes('复盘选片'))
  const linkedNote = { ...find(choice.id), body:'所选资料夹内的备注',sourceUrl:'https://example.org/未选地址' }
  const one = briefItems(find(child.id),[linkedNote],[],[]).filter(i=>i.id==='note-'+choice.id)
  assert.equal(one.length,1)
  assert.equal(one[0].details,'')
  assert.ok(!briefItems(find(child.id),[{...linkedNote,conflict:{}}],[],[]).some(i=>i.id==='note-'+choice.id))
  assert.ok(store.saveProjectFolder(child.id,'最终选片',folder.id))
  const inFolder = childData()
  assert.equal(JSON.parse(data.get('zhiji-knowledge-v2:local')).knowledgeNotes
    .find(n => n.id === child.id).project.records[choice.id].folderId,folder.id)
  assert.ok(store.changeProjectMember(child.id,'noteIds',choice.id,false))
  assert.ok(store.changeProjectMember(child.id,'noteIds',choice.id,true,inFolder))
  assert.equal(childData().records[choice.id].folderId,folder.id)
  window.localStorage.setItem = (key,value) => key.startsWith('zhiji-knowledge-v2:') ? full() : write(key,value)
  assert.equal(store.removeProjectFolder(child.id,folder.id),false)
  assert.equal(store.moveProjectMaterial(child.id,added.id),false)
  assert.equal(store.saveProjectFolder(child.id,'失败测试'),null)
  assert.equal(childData().folders.length,1)
  assert.equal(childData().records[added.id].folderId,folder.id)
  window.localStorage.setItem = write
  assert.ok(store.changeProjectMember(child.id,'noteIds',choice.id,false))
  assert.ok(store.removeProjectFolder(child.id,folder.id))
  assert.ok(store.changeProjectMember(child.id,'noteIds',choice.id,true,inFolder))
  assert.equal(childData().records[choice.id].folderId,undefined)
  assert.equal(childData().records[added.id].folderId,undefined)
  assert.equal(childData().records[choice.id].kind,'决定')
  assert.equal(feed().results.length,1)
  assert.equal(feed().total,61)
  const countBefore = store.knowledgeNotes.value.length
  assert.equal(store.commitNote({ title:'过期资料夹', body:'', category:'收集箱', tags:[], archiveDate:today },
    child.id,'资料',folder.id),null)
  assert.equal(store.knowledgeNotes.value.length,countBefore)
  console.log('PROJECT FOLDERS / ORIGINALS / UNDO / ROLLBACK TESTS PASSED')
  {
    const {isArchived,validClosures} = await vite.ssrLoadModule('/src/utils/project.ts')
    const {createProjectDrafts} = await vite.ssrLoadModule('/src/store/projectDrafts.ts')
    const ws = ref('local')
    const drafts = createProjectDrafts(ws)
    const target = {projectId:child.id,projectTitle:child.title,form:'step',text:'带上反光板',base:'试拍'}
    assert.ok(drafts.save(target))
    assert.ok(drafts.save({...target,projectId:project.id,text:'查看天气'}))
    assert.ok(drafts.save({...target,form:'capture',kind:'决定',attachmentIds:['recording']}))
    assert.equal(drafts.rows.value.length,3)
    ws.value='account-research'
    assert.equal(drafts.rows.value.length,0)
    ws.value='local'
    assert.equal(drafts.find(target).text,'带上反光板')
    assert.deepEqual(drafts.find({...target,form:'capture'}).attachmentIds,['recording'])
    assert.equal(drafts.find({...target,projectId:project.id}).text,'查看天气')
    const original = find(child.id)
    const countTrash = store.trashItems.value.length
    window.localStorage.setItem=full
    assert.equal(drafts.save({...target,text:'未落盘'}),false)
    assert.ok(drafts.failed(target))
    assert.equal(drafts.find(target).text,'未落盘')
    assert.equal(store.closeProjectCycle(original,'失败'),false)
    assert.equal(store.moveNotesToTrash([original,find(project.id)]),false)
    assert.equal(store.trashItems.value.length,countTrash)
    assert.ok(find(project.id) && !isArchived(find(child.id)))
    window.localStorage.setItem=write
    const totals = {materials:2,plans:1,results:1,seconds:61}
    assert.ok(store.closeProjectCycle(find(child.id),'保留下次的拍摄参数',totals))
    const closeout = brief(child).find(entry=>entry.source==='项目归档')
    assert.ok(closeout.details.includes('保留下次的拍摄参数') && closeout.details.includes('1分1秒'))
    assert.ok(!briefText(child.title,brief(child),['note-'+choice.id]).includes('保留下次的拍摄参数'))
    assert.equal(store.moveNotesToTrash([original]),false)
    assert.equal(store.closeProjectCycle(find(child.id),'重复'),false)
    assert.ok(isArchived(find(child.id)))
    assert.equal(feed().total,61)
    assert.equal(feed().results.length,1)
    assert.ok(store.reopenProject(find(child.id)))
    assert.ok(!isArchived(find(child.id)))
    assert.ok(store.closeProjectCycle(find(child.id),'第二轮'))
    assert.ok(validClosures(childData().closures))
    assert.equal(validClosures([{at:7,summary:'',totals:{seconds:-1}}]),false)
    assert.equal(validClosures([{at:1,summary:'一'},{at:2,summary:'二'}]),false)
    const archived = JSON.parse(JSON.stringify(childData()))
    const {backupContent,previewBackup} = await vite.ssrLoadModule('/src/services/backupRecords.ts')
    const snapshot = JSON.parse(JSON.stringify(backupContent(store)))
    assert.ok(!JSON.stringify(snapshot).includes(target.text))
    const exported = snapshot.knowledgeNotes.find(n=>n.id===child.id)
    assert.deepEqual(exported.project.closures,archived.closures)
    assert.ok(store.moveNotesToTrash([find(child.id)]))
    assert.ok(!find(child.id) && find(choice.id))
    const preview = previewBackup(store,{knowledgeNotes:[exported]})
    assert.deepEqual(preview.additions[0].row.project.closures,archived.closures)
    exported.project.closures[0].totals.seconds = -1
    assert.throws(()=>previewBackup(store,{knowledgeNotes:[exported]}),/未合并/)
    assert.ok(store.restoreTrashEntry(store.trashItems.value[0].id))
    assert.deepEqual(JSON.parse(JSON.stringify(childData())),archived)
    assert.equal(childData().closures.length,2)
    assert.deepEqual(childData().closures[0].totals,totals)
    assert.ok(childData().closures[0].reopenedAt)
    assert.ok(store.reopenProject(find(child.id)))
    assert.equal(feed().total,61)
    drafts.reset()
    assert.ok(![...data.keys()].some(k=>k.startsWith('zhiji-project-draft-v1:')))
    console.log('PROJECT DRAFT ISOLATION / FULL STORAGE / REPEATED CLOSURE / RECYCLE PASSED')
  }

  const { classify, fileKey, fileSize, markLabel, webLink, readOriginal, digestFile, positionKey, savedPosition } =
    await vite.ssrLoadModule('/src/services/localFiles.ts')
  assert.equal(fileSize(undefined),'大小未知')
  assert.equal(fileSize(0),'0 B')
  assert.equal(fileSize(2048),'2 KB')
  assert.equal(classify('采访.M4A',''), 'audio')
  assert.equal(classify('记录','application/pdf'), 'pdf')
  assert.equal(classify('笔记.md',''), 'doc')
  assert.equal(markLabel('seconds',3661.3), '01:01:01')
  assert.equal(markLabel('page',12), '第 12 页')
  assert.equal(webLink('javascript:alert(1)'), '')
  assert.equal(webLink('file:///private'), '')
  assert.equal(webLink('https://user:pass@example.org/'), '')
  assert.equal(webLink(' https://example.org/test '), 'https://example.org/test')
  assert.notEqual(fileKey('local','id'),fileKey('account','id'))
  assert.equal(await readOriginal('local',file), undefined, '旧版预览不能作为原件导出')
  const bytes = new Uint8Array(2 * 1024 * 1024 + 1)
  const original = new Blob([bytes])
  const digest = await digestFile(original)
  bytes[bytes.length-1] = 1
  assert.equal(await digestFile(original.slice()), digest)
  assert.notEqual(await digestFile(new Blob([bytes])), digest)
  const copy = { ...file, id:'material-1',localCopy:true,checksum:digest,linkedNoteIds:[] }
  const {materialCaptions} = await vite.ssrLoadModule('/src/utils/materialCaptions.ts')
  const label = (kind,rows) => materialCaptions([{...copy,fileType:kind,syncStatus:'ready'}],rows).get(copy.id)
  const progress = {id:'phone',fileId:copy.id,checksum:digest,value:3,updatedAt:10}
  assert.equal(label('pdf',[progress,{...progress,checksum:'old',value:8,updatedAt:11}]),'PDF · 第 3 页')
  assert.equal(label('audio',[{...progress,value:26}]),'音频 · 上次播放至 00:26')
  assert.ok(!label('video',[{...progress,value:0}]).includes('00:00'))
  store.attachments.value.unshift(copy)
  const first = store.reuseMaterial(copy.id,{})
  const linked = store.reuseMaterial(copy.id,{projectId:project.id})
  assert.equal(first.noteId,linked.noteId)
  assert.ok(find(project.id).project.noteIds.includes(first.noteId))
  const mark = {id:'m1',fileId:copy.id,fileName:copy.fileName,checksum:digest,unit:'page',position:8,text:'读书笔记',createdAt:1}
  assert.ok(store.commitNote({ ...find(first.noteId),marks:[mark] }))
  assert.equal(find(first.noteId).versions.length,0)
  store.moveAttachmentToTrash(copy.id)
  assert.equal(find(first.noteId).attachmentIds.length,0)
  assert.equal(find(first.noteId).marks[0].text,'读书笔记')
  store.takeTrashItemForRestore(store.trashItems.value.find(t=>t.originalId===copy.id).id)
  assert.ok(find(first.noteId).attachmentIds.includes(copy.id))
  const binId = id => store.trashItems.value.find(t=>t.originalId===id).id
  const liveCopy = () => store.attachments.value.find(f=>f.id===copy.id)
  for (const fileFirst of [true,false]) for (const restoreFileFirst of [true,false]) {
    const recycleFile = () => assert.ok(store.moveAttachmentToTrash(copy.id))
    const recycleNote = () => assert.ok(store.moveNoteToTrash(first.noteId))
    for (const remove of fileFirst ? [recycleFile,recycleNote] : [recycleNote,recycleFile]) remove()
    const pair = [copy.id,first.noteId]
    for (const id of restoreFileFirst ? pair : pair.reverse()) {
      assert.ok(store.restoreTrashEntry(binId(id)))
      if (id===copy.id && !find(first.noteId)) {
        assert.ok(store.attachmentReferences.value.get(copy.id).reserved)
        assert.ok(!store.orphanAttachments.value.includes(liveCopy()))
      }
    }
    assert.deepEqual(find(first.noteId).attachmentIds,[copy.id])
    assert.deepEqual(liveCopy().linkedNoteIds,[first.noteId])
    assert.ok(find(project.id).project.noteIds.includes(first.noteId))
    assert.equal(find(first.noteId).marks[0].position,8)
  }
  window.localStorage.setItem = (key, value) => key.startsWith('zhiji-knowledge-v2:') ? full() : write(key, value)
  const beforeBin = store.trashItems.value.length
  assert.equal(store.moveAttachmentsToTrash([liveCopy(),store.attachments.value.find(a=>a.id===file.id)]),false)
  assert.equal(store.trashItems.value.length,beforeBin)
  assert.deepEqual(find(first.noteId).attachmentIds,[copy.id])
  assert.ok(liveCopy())
  assert.equal(store.commitNote({ ...find(first.noteId), marks:[] }),null)
  assert.equal(find(first.noteId).marks[0].position,8)
  window.localStorage.setItem = write
  console.log('LIBRARY / FILE REUSE / MARK / RESTORE TESTS PASSED')

  // 点开新建、输入、离开，均不应生成空白资料或占用另一篇笔记的编辑草稿。
  const beforeWriting = store.knowledgeNotes.value.length
  const priorReading = store.lastReadNoteId.value
  window.scrollTo = noop
  store.openNoteDetail(null, false)
  assert.equal(store.selectedNoteId.value, '')
  assert.equal(store.lastReadNoteId.value, priorReading)
  const draft = { editingId:null,title:'未完成的想法',body:'待整理',archiveDate:today,
    category:'收集箱',tagsInput:'',pinned:false,linkedNoteIds:[],attachmentIds:[],savedAt:Date.now() }
  assert.equal(store.saveNoteDraft(draft),true)
  assert.equal(store.saveNoteDraft({...draft,editingId:first.noteId,title:'旧文修改'}),true)
  assert.equal(store.knowledgeNotes.value.length,beforeWriting)
  assert.equal(store.readNewDraft().title,draft.title)
  store.clearNoteDraft(null)
  assert.ok(!store.readNewDraft())
  assert.equal(store.noteDraftMeta.value.title,'旧文修改')
  store.clearNoteDraft(first.noteId)
  assert.equal(store.noteDraftMeta.value,null)
  assert.equal(store.getNoteDisplayTitle({title:'',body:'',excerpt:'暂无正文摘要'}),'空白笔记')
  const noPage = {...mark,id:'m2',unit:'note',position:0,fileId:'',fileName:'',checksum:'',text:'随手记'}
  assert.ok(store.commitNote({...find(first.noteId),marks:[noPage,mark]}))
  const storedNote = JSON.parse(data.get('zhiji-knowledge-v2:local')).knowledgeNotes.find(n=>n.id===first.noteId)
  assert.equal(storedNote.marks[0].text,'随手记')
  assert.equal(storedNote.marks[1].position,8)
  console.log('NOTE DRAFT / READING NOTES TESTS PASSED')

  const { hasNoteContent, recentNotes, planPreview, recentPreview } =
    await vite.ssrLoadModule('/src/utils/today.ts')
  const blank = { id:'empty', title:'  ', body:'', excerpt:'暂无正文摘要', attachmentIds:[], updatedAt:today }
  const library = [
    blank, { ...blank, id:'file', attachmentIds:['a'], updatedAt:'2025-01-01' },
    { ...blank, id:'link', sourceUrl:'https://example.org' }, { ...blank, id:'project', project:{} }
  ]
  assert.equal(hasNoteContent(blank), false)
  assert.equal(hasNoteContent({ ...blank, marks:[{}] }), true)
  assert.deepEqual(recentNotes(library,library[1]).map(n=>n.id), ['file','link','project'])
  assert.equal(recentNotes(library, { ...blank, id:'missing' }).length, 3)
  assert.equal(recentNotes([{ ...library[2], progressAt:7 }, ...library.slice(0,2)],library[1])[0].id,'link')
  assert.equal(library[0], blank)
  const rows = Array.from({ length:7 }, (_,i) => ({ id:i, completedDates:{ [today]:i%3 === 0 } }))
  assert.deepEqual(planPreview(rows,today,false).map(t=>t.id), [1,2,4,5])
  assert.equal(planPreview(rows,today,true).length, 7)
  assert.equal(planPreview(rows.slice(0,4),today,false).length, 4)
  assert.equal(planPreview(rows,shiftDateStr(today,1),false).length, 4)
  const doneRows = rows.map(t=>({ ...t, completedDates:{[today]:true} }))
  assert.deepEqual(planPreview(doneRows,today,false), [])
  assert.equal(planPreview(doneRows,today,true).length, 7)
  assert.deepEqual(recentPreview(3,3,false), { steps:1, notes:1 })
  assert.deepEqual(recentPreview(3,0,false), { steps:2, notes:0 })
  assert.deepEqual(recentPreview(0,3,false), { steps:0, notes:2 })
  assert.deepEqual(recentPreview(3,3,true), { steps:3, notes:3 })
  assert.equal(positionKey('local','a'), 'zhiji-position:local:a')
  data.set(positionKey('local','a'),'37.5')
  assert.equal(savedPosition('local','a'),37)
  assert.equal(savedPosition('account','a'),0)
  for (const invalid of ['-1','"12"','null','bad']) {
    data.set(positionKey('local','a'),invalid)
    assert.equal(savedPosition('local','a'),0)
  }
  data.delete(positionKey('local','a'))
  console.log('TODAY PREVIEW / READING POSITION TESTS PASSED')

  const { reviewDay, reviewClock, footprintText, reflectionSections } = await vite.ssrLoadModule('/src/utils/reviewDay.ts')
  const localTime = new Date(2027,0,1,0,5)
  assert.equal(reviewClock(localTime.toISOString()),'00:05')
  assert.equal(reviewClock('2027-01-01 11:05'),'11:05')
  assert.equal(reviewClock('2027-01-01'),'')
  assert.equal(reviewClock('invalid'),'')
  const startOfDay = new Date(today + 'T00:00:00').getTime()
  const sample = { ...blank, tags:[], createdAt:yesterday, archiveDate:yesterday }
  const diaryNote = { ...sample, id:'diary', title:'采光', archiveDate:today }
  const traceProject = { ...sample, id:'folder', title:'摄影', project:{todoIds:[],noteIds:['diary','diary','missing'],
    records:{diary:{kind:'想法',at:startOfDay},missing:{kind:'资料',at:startOfDay}}} }
  const spanning = { todoId:'planned', taskText:'散步', startedAt:startOfDay-2000,
    endedAt:startOfDay+3500, effectiveSeconds:5, outcome:'到达河边' }
  const traceTasks = [{ id:'planned', title:'散步', completedDates:{[today]:true} }]
  const traceLogs = [spanning,{ ...spanning, todoId:undefined },{ ...spanning, conflictPending:true }]
  assert.deepEqual(reviewDay(today,[],[],[sample],[]),{ groups:[],total:0,completed:0 })
  const traces = reviewDay(today,traceTasks,traceLogs,[
    sample, diaryNote, traceProject, { ...sample, id:'read', title:'读过的文章', lastViewedAt:today+' 09:00' },
    { ...sample, id:'old', title:'仅整理', progressAt:startOfDay },
    { ...sample, id:'mark', title:'诗歌', marks:[{createdAt:startOfDay,text:'感想'}] }
  ],[])
  assert.equal(traces.total,3)
  assert.equal(traces.completed,1)
  assert.deepEqual(traces.groups.map(g=>g.rows.length),[1,1,2])
  assert.equal(traces.groups[0].rows[0].detail,'已完成 · 3秒 · 到达河边')
  assert.equal(traces.groups[1].rows[0].detail,'想法 · 采光')
  assert.deepEqual(traces.groups[2].rows.map(r=>r.title),['读过的文章','诗歌'])
  const plannedStep = { ...traceProject,project:{noteIds:[],todoIds:['planned'],planLinks:{planned:startOfDay},
    next:{text:'沿河走',taskId:'planned',at:startOfDay}} }
  assert.equal(reviewDay(today,traceTasks,[],[plannedStep],[]).groups[1].rows[0].detail,'下一步 · 沿河走')
  const previousDay = reviewDay(yesterday,[],traceLogs,[],[])
  assert.equal(previousDay.total,2)
  assert.equal(previousDay.groups[0].rows[0].detail,'2秒')
  assert.equal(previousDay.groups[0].rows[0].source,undefined)
  const quote = footprintText(traces.groups[1],traces.groups[1].rows[0])
  const reflection = { date:yesterday, question:'光线太暗', tomorrow:'早些出门', quotes:[quote] }
  const reviewCount = store.reviews.value.length
  assert.equal(reflectionSections(' ',{date:today,tomorrow:' '}).length,0)
  assert.equal(reflectionSections(' ',{date:today,quotes:[quote]}).length,1)
  window.localStorage.setItem = full
  assert.equal(store.saveDayNote('沿河散步',reflection),false)
  assert.equal(store.reviews.value.length,reviewCount)
  window.localStorage.setItem = write
  assert.ok(store.saveDayNote('沿河散步',reflection))
  assert.equal(store.reviews.value.length,reviewCount+1)
  assert.equal(store.reviews.value[0].date,yesterday)
  assert.equal(store.reviews.value[0].sections.length,4)
  reflection.quotes.pop()
  diaryNote.title = '后来的标题'
  assert.deepEqual(store.reviews.value[0].sections.at(-1).paragraphs,[quote])
  console.log('DAILY REFLECTION / FOOTPRINTS / RETRY TESTS PASSED')
  {
    const review = store.reviews.value[0]
    const draft = { ...legacy, editingId:review.id, title:'本机未完成的长文', savedAt:Date.now() }
    const other = { ...draft, editingId:null, title:'另一篇' }
    store.editingReviewId.value = review.id
    assert.ok(store.saveEditorDraft(draft) && store.saveEditorDraft(other))
    window.localStorage.setItem = full
    assert.equal(store.saveReview({ ...review, title:'更新' }),false)
    assert.equal(store.reviews.value[0].title,review.title)
    assert.equal(store.editorDrafts.value.length,2)
    assert.equal(store.saveReview({ ...review, id:'not-written' }),false)
    assert.equal(store.reviews.value.length,reviewCount+1)
    window.localStorage.setItem = write
    assert.ok(store.saveReview(review))
    assert.deepEqual(store.editorDrafts.value,[other])
    assert.ok(data.has('zhiji-editor-draft-v2:new'))
    assert.ok(!data.has('zhiji-editor-draft-v2:review:'+review.id))
    store.clearEditorDraft(null)
    store.editingReviewId.value = null
    const plan = store.addTodoHabit({title:'采访整理',kind:'todo',repeatMode:'once',startDate:today})
    store.toggleTodoHabitCheckIn(plan.id,today)
    const exists = () => store.todoHabits.value.some(p=>p.id===plan.id && p.completedDates[today])
    const deleted = () => store.trashItems.value.find(t=>t.originalId===plan.id)
    const initial = store.activeTimer.value
    store.activeTimer.value = {...initial,paused:true,todoId:plan.id}
    assert.equal(store.deleteTodoHabit(plan.id),false)
    store.activeTimer.value = initial
    for (const failed of ['zhiji-knowledge-v2:local','zhiji-workspace-v2']) {
      window.localStorage.setItem = (k,v) => k===failed ? full() : write(k,v)
      assert.equal(store.deleteTodoHabit(plan.id),false)
      assert.ok(exists() && !deleted())
    }
    window.localStorage.setItem = write
    assert.ok(store.deleteTodoHabit(plan.id))
    const trashId = deleted().id
    for (const failed of ['zhiji-knowledge-v2:local','zhiji-workspace-v2']) {
      window.localStorage.setItem = (k,v) => k===failed ? full() : write(k,v)
      assert.equal(store.restoreTrashEntry(trashId),false)
      assert.ok(!exists() && deleted())
      assert.ok(!JSON.parse(data.get('zhiji-workspace-v2')).todoHabits.some(p=>p.id===plan.id))
      assert.ok(JSON.parse(data.get('zhiji-knowledge-v2:local')).trashItems.some(t=>t.id===trashId))
    }
    window.localStorage.setItem = write
    assert.ok(store.restoreTrashEntry(trashId))
    assert.ok(exists() && !deleted())
    assert.ok(!store.restoreTrashEntry(trashId))
    assert.ok(store.deleteTodoHabit(plan.id))
    console.log('REVIEW DRAFT / PLAN RECYCLE / DISK FULL / RESTORE RETRY PASSED')
  }
  {
    const { monthLimits, monthlyGrowth } = await vite.ssrLoadModule('/src/utils/growth.ts')
    const today = '2024-03-10'
    const edge = new Date(2024,2,1).getTime()
    assert.deepEqual(monthLimits('2024-02',today),{from:'2024-02-01',to:'2024-02-29',length:29})
    assert.equal(monthLimits('2024-03',today).to,today)
    const log = { todoId:'a', taskText:'散步', startedAt:edge-4000, endedAt:edge+5000, effectiveSeconds:5,
      segments:[{start:edge-4000,end:edge-2000},{start:edge+2000,end:edge+5000}], outcome:'沿河散步' }
    const blank = {title:'',body:'',attachmentIds:[],tags:[],createdAt:'2024-02-01',archiveDate:'2024-03-01'}
    const data = {
      logs:[log,{...log,conflictPending:true},{...log,todoId:undefined},{...log,todoId:'removed'}],
      plans:[{id:'a',kind:'habit',title:'晨练',completedDates:{'2024-03-01':true,'2024-03-02':false,'2024-03-11':true}}],
      notes:[blank,{...blank,id:'p',title:'街拍',project:{todoIds:['a'],noteIds:['n'],
        planLinks:{a:edge},records:{n:{at:edge,kind:'想法',resultAt:edge+86400000}}}},
        {...blank,id:'n',body:'河边的光线',tags:['速记']}],
      files:[],reviews:[{id:'r',title:'收获',date:today},{id:'later',date:'2024-03-11'}]
    }
    const feb = monthlyGrowth('2024-02',today,data)
    assert.equal(feb.days[28],4)
    assert.equal(feb.groups[0].items[0].detail,'')
    assert.equal(feb.groups.some(g=>g.name==='项目进展'),true) // 当月新建项目
    const march = monthlyGrowth('2024-03',today,data)
    assert.deepEqual([march.seconds,march.sessions,march.free,march.activeDays],[6,2,3,1])
    assert.equal(feb.seconds+march.seconds,10)
    assert.deepEqual(march.highlights,['完成 1 次','1 个项目','1 条资料','1 篇复盘'])
    assert.equal(march.groups[0].items[0].title,'晨练')
    assert.equal(march.groups[0].items[0].detail,'沿河散步')
    assert.equal(march.groups[0].items[1].target,undefined)
    assert.equal(march.groups[1].items[0].detail,'打卡 1 天')
    assert.equal(march.groups[2].items[0].detail,'成果 · 河边的光线')
    assert.equal(monthlyGrowth('2024-01',today,data).hasData,false)
    assert.equal(monthlyGrowth('2024-03',today,{...data,notes:[blank],logs:[],plans:[],reviews:[]}).hasData,false)
    console.log('MONTHLY GROWTH / LEAP DAY / PAUSES / PROJECTS PASSED')
  }
  {
    const original = store.saveKnowledgeNote({title:'恢复样例',body:'正文',tags:[],category:'收集箱',archiveDate:today})
    const before = store.knowledgeNotes.value
    const item = { ...original, id:'backup-test-id' }
    assert.ok(store.mergeBackupNotes([item,{id:'incomplete'}]).error)
    assert.equal(store.knowledgeNotes.value,before)
    window.localStorage.setItem = full
    assert.match(store.mergeBackupNotes([item]).error,/写入失败/)
    window.localStorage.setItem = write
    assert.equal(store.knowledgeNotes.value,before)
    assert.equal(store.mergeBackupNotes([item,item]).count,1)
    assert.equal(store.mergeBackupNotes([{...item,title:'同名覆盖'}]).count,0)
    assert.equal(store.knowledgeNotes.value.length,before.length+1)
    assert.equal(store.knowledgeNotes.value.at(-1).title,item.title)
    console.log('BACKUP MERGE / ROLLBACK / RETRY PASSED')
  }
  {
    const {backupContent,previewBackup,restoreBackup} = await vite.ssrLoadModule('/src/services/backupRecords.ts')
    const original = backupContent(store)
    assert.ok(!('preferences' in original) && !('activeTimer' in original))
    const sample = {
      knowledgeNotes:[{...original.knowledgeNotes[0],id:'backup-second-note'}],
      todoHabits:[{...original.todoHabits[0],id:'backup-second-plan'}],
      focusSessions:[{...original.focusSessions[0],id:'backup-first-time'}],
      reviews:[{...original.reviews[0],id:'backup-first-review'}]
    }
    assert.throws(()=>previewBackup(store,{...sample,reviews:[{id:'invalid'}]}),/未合并/)
    const batch = previewBackup(store,sample)
    assert.equal(batch.additions.length,4)
    const count = store.knowledgeNotes.value.length
    const plans = store.todoHabits.value.length
    let reject = true
    window.localStorage.setItem = (key,value) => {
      if (key==='zhiji-workspace-v2' && reject) { reject=false; return full() }
      write(key,value)
    }
    assert.throws(()=>restoreBackup(store,batch),/已回退/)
    window.localStorage.setItem = write
    assert.equal(store.knowledgeNotes.value.length,count)
    assert.equal(store.todoHabits.value.length,plans)
    assert.equal(JSON.parse(data.get('zhiji-knowledge-v2:local')).knowledgeNotes.length,count)
    assert.equal(restoreBackup(store,batch),4)
    assert.equal(restoreBackup(store,batch),0)
    assert.equal(previewBackup(store,sample).duplicate,4)
    console.log('CROSS-COLLECTION BACKUP / PARTIAL WRITE ROLLBACK / RETRY PASSED')
  }
  {
    const {timeOverlaps}=await vite.ssrLoadModule('/src/utils/timeOverlaps.ts')
    const sample=(id,ranges)=>({
      id,startedAt:ranges[0][0]*1000,endedAt:ranges.at(-1)[1]*1000,
      effectiveSeconds:ranges.reduce((s,[start,end])=>s+end-start,0),
      segments:ranges.map(([start,end])=>({start:start*1000,end:end*1000}))
    })
    const first=sample('a',[[0,10],[16,20]])
    const paused=sample('b',[[10,16]])
    const last=sample('c',[[9,23]])
    assert.equal(timeOverlaps([paused,first]).length,0)
    assert.equal(timeOverlaps([last,first])[0].seconds,9)
    assert.equal(timeOverlaps([last,paused,first])[0].seconds,3)
    assert.equal(timeOverlaps([first,{...last,segments:undefined,effectiveSeconds:10}])[0].exact,false)
    const full=sample('d',[[5,8]])
    store.focusSessions.value=[full,first]
    await Promise.resolve()
    assert.ok(store.focusSessions.value[0].conflictPending)
    store.resolveFocusSessionConflict(store.overlaps.value[0].signature,'keep-both')
    assert.equal(store.overlaps.value.length,0)
    store.focusSessions.value=[sample('d',[[5,8]]),first]
    await Promise.resolve()
    store.resolveFocusSessionConflict(store.overlaps.value[0].signature,'mark-deduped')
    assert.equal(store.focusSessions.value[0].effectiveSeconds,0)
    assert.equal(store.focusSessions.value[0].beforeOverlap.effectiveSeconds,3)
    assert.equal(store.overlaps.value.length,0)
    console.log('OVERLAP / PAUSE GAPS / KEEP BOTH / FULL DEDUCTION PASSED')
  }
} finally {
  await vite.close()
}
