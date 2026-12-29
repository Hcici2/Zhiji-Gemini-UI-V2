import assert from 'node:assert/strict'
import { createServer } from 'vite'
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
    getItem: key => data.get(key) ?? null,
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
  const { useZhijiStore } = await vite.ssrLoadModule('/src/store/useZhijiStore.ts')
  const store = useZhijiStore()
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
} finally {
  await vite.close()
}
