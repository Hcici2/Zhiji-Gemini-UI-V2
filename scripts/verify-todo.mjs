import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { shiftDateStr } from '../src/utils/date.ts'

// 在内存中加载真实 Store，避免触碰浏览器和模拟器的工作区。
const data = new Map()
const noop = () => {}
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
  addEventListener: noop, setInterval: noop, setTimeout: noop, clearTimeout: noop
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
} finally {
  await vite.close()
}
