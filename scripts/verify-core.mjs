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

console.log('ALL CORE ALGORITHM TESTS PASSED (5/5 suites)')
