import assert from 'node:assert/strict'
import {
  buildFullYearHeatmapGrid,
  buildSixWeekMonthGrid,
  calculateStreaks,
  countRealCharacters,
  estimateReadMinutes,
  formatDurationExact,
  isLeapYear,
  splitSessionSecondsByDate
} from '../src/utils/date.ts'
import { createMemoryStorageAdapter, createSyncQueue } from '../src/services/storage/syncQueue.ts'
import { decryptBackupPayload, encryptBackupPayload } from '../src/services/crypto/backupCrypto.ts'
import { buildComprehensiveMonthGrid, buildWeekDates, getLunarDayInfo } from '../src/utils/lunarCalendar.ts'

// 1. Leap year & full-year heatmap grid coverage
assert.equal(isLeapYear(2024), true)
assert.equal(isLeapYear(2026), false)

const grid2024 = buildFullYearHeatmapGrid(2024)
assert.equal(grid2024.totalDaysInYear, 366)
assert.equal(grid2024.weeks.length, 53)
const allDates2024 = grid2024.weeks.flat().filter(c => c.inYear).map(c => c.date)
assert.equal(allDates2024.includes('2024-02-29'), true)
assert.equal(allDates2024.includes('2024-12-31'), true)

const grid2026 = buildFullYearHeatmapGrid(2026)
assert.equal(grid2026.totalDaysInYear, 365)
assert.equal(grid2026.weeks.length, 53)

// 2. 6-week (42-cell) calendar grid
const calDec2026 = buildSixWeekMonthGrid(2026, 12)
assert.equal(calDec2026.length, 42)
assert.equal(calDec2026.filter(c => c.inCurrentMonth).length, 31)

// 3. Cross-day focus session splitting (excludes pause, preserves exact total)
const start = new Date(2026, 11, 24, 23, 30, 0).getTime()
const end = new Date(2026, 11, 25, 0, 30, 0).getTime()
const split = splitSessionSecondsByDate(start, end, 3000) // 50 effective minutes across 60m span (10m paused)
assert.equal(Object.keys(split).length, 2)
assert.equal(split['2026-12-24'] + split['2026-12-25'], 3000)

// 4. Real character counting & reading time
assert.equal(countRealCharacters('知己测试 12'), 6)
assert.equal(estimateReadMinutes(0), 0)
assert.equal(estimateReadMinutes(450), 2)
assert.equal(formatDurationExact(3665), '1 小时 1 分 5 秒')

// 5. Streaks calculation
const s1 = calculateStreaks(['2026-12-23', '2026-12-24', '2026-12-25'], '2026-12-25')
assert.equal(s1.current, 3)
assert.equal(s1.longest, 3)

const sEmpty = calculateStreaks([], '2026-12-25')
assert.equal(sEmpty.current, 0)
assert.equal(sEmpty.longest, 0)

// 6. Offline-first sync queue coalescing & cursor persistence
const memAdapter = createMemoryStorageAdapter()
const queue = createSyncQueue(memAdapter)
const op1 = queue.enqueue({
  spaceId: 'space-1',
  deviceId: 'dev-win',
  entityType: 'note',
  entityId: 'note-100',
  op: 'upsert',
  baseVersion: 3,
  payload: { title: '草稿 v1' }
})
const op2 = queue.enqueue({
  spaceId: 'space-1',
  deviceId: 'dev-win',
  entityType: 'note',
  entityId: 'note-100',
  op: 'upsert',
  baseVersion: 4, // should preserve original baseVersion=3
  payload: { title: '草稿 v2' }
})
assert.equal(op1.opId, op2.opId)
assert.equal(queue.listPending('space-1').length, 1)
assert.equal(queue.listPending('space-1')[0].baseVersion, 3)
assert.equal(queue.listPending('space-1')[0].payload.title, '草稿 v2')
assert.equal(queue.acknowledge('space-1', [op1.opId]), 0)
queue.setCursor({ deviceId: 'dev-win', spaceId: 'space-1', lastSyncSeq: 42, lastSyncedAt: '2026-12-26T00:00:00Z' })
assert.equal(queue.getCursor('space-1', 'dev-win').lastSyncSeq, 42)

// 7. WebCrypto PBKDF2 + AES-256-GCM encrypted backup roundtrip
const secretPayload = { notes: [{ id: 'n1', title: '知己隐私笔记' }], reviews: [{ id: 'r1' }] }
const envelope = await encryptBackupPayload(secretPayload, 'zhiji-pass-2026')
assert.equal(envelope.format, 'zhiji-encrypted-backup')
assert.equal(envelope.cipher, 'AES-256-GCM')
const restored = await decryptBackupPayload(envelope, 'zhiji-pass-2026')
assert.deepEqual(restored, secretPayload)
await assert.rejects(() => decryptBackupPayload(envelope, 'wrong-pass'), /口令错误/)

// 8. Comprehensive calendar & lunar/festival/solar-term helpers
const monthCells = buildComprehensiveMonthGrid(2026, 12, 1)
assert.equal(monthCells.length, 42)
assert.equal(monthCells.filter(c => c.inCurrentMonth).length, 31)
const weekDates = buildWeekDates('2026-12-27', 1)
assert.equal(weekDates.length, 7)
assert.equal(weekDates[0], '2026-12-21')
assert.equal(weekDates[6], '2026-12-27')
assert.equal(getLunarDayInfo('2026-01-01').festival, '元旦')
assert.equal(getLunarDayInfo('2026-02-16').festival, '除夕')
assert.equal(getLunarDayInfo('2026-02-16').ganZhiYear, '乙巳蛇年')
assert.equal(getLunarDayInfo('2026-02-17').ganZhiYear, '丙午马年')
assert.equal(getLunarDayInfo('2026-02-17').festival, '春节')
assert.equal(getLunarDayInfo('2026-02-17').lunarDayText, '初一')
assert.equal(getLunarDayInfo('2026-09-25').festival, '中秋')
assert.equal(getLunarDayInfo('2020-10-01').festival, '中秋·国庆节')
assert.equal(getLunarDayInfo('2024-04-04').solarTerm, '清明')
assert.equal(getLunarDayInfo('2024-04-05').solarTerm, null)
assert.equal(getLunarDayInfo('2024-01-06').solarTerm, '小寒')
assert.equal(getLunarDayInfo('2026-02-18').solarTerm, '雨水')
assert.equal(getLunarDayInfo('2026-12-22').solarTerm, '冬至')
assert.equal(buildWeekDates('2027-01-01', 0)[0], '2026-12-27')
const leapGrid = buildComprehensiveMonthGrid(2024, 2, 0)
assert.equal(new Set(leapGrid.map(cell => cell.dateStr)).size, 42)
assert.equal(leapGrid[0].dateStr, '2024-01-28')
assert.equal(leapGrid.filter(cell => cell.inCurrentMonth).length, 29)

console.log('ALL CORE ALGORITHM TESTS PASSED (8/8 suites)')
