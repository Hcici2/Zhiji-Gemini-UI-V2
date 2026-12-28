/**
 * 全面中国日历工具：公历、农历（Intl 原生天文历）、二十四节气、公历/农历节日、干支生肖年、ISO 周次
 * 零外部依赖，同时兼容浏览器、Android WebView、Tauri 与 Node 24
 */

import { formatLocalDate, getIsoWeekLabel, parseLocalDate } from './date.ts'

const LUNAR_DAYS = [
  '',
  '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
  '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
  '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十'
]

const LUNAR_MONTHS: Record<string, string> = {
  '1': '正月',
  '2': '二月',
  '3': '三月',
  '4': '四月',
  '5': '五月',
  '6': '六月',
  '7': '七月',
  '8': '八月',
  '9': '九月',
  '10': '十月',
  '11': '冬月',
  '12': '腊月'
}

const SOLAR_FESTIVALS: Record<string, string> = {
  '01-01': '元旦',
  '02-14': '情人节',
  '03-08': '妇女节',
  '03-12': '植树节',
  '04-01': '愚人节',
  '05-01': '劳动节',
  '05-04': '青年节',
  '06-01': '儿童节',
  '07-01': '建党节',
  '08-01': '建军节',
  '09-10': '教师节',
  '10-01': '国庆节',
  '12-24': '平安夜',
  '12-25': '圣诞节'
}

const LUNAR_FESTIVALS: Record<string, string> = {
  '1-1': '春节',
  '1-15': '元宵',
  '2-2': '龙抬头',
  '5-5': '端午',
  '7-7': '七夕',
  '7-15': '中元',
  '8-15': '中秋',
  '9-9': '重阳',
  '12-8': '腊八',
  '12-23': '小年'
}

// 21 世纪（2000-2099）二十四节气 C 值表（每月两个节气：小寒、大寒、立春、雨水...冬至）
const SOLAR_TERM_NAMES = [
  '小寒', '大寒', '立春', '雨水', '惊蛰', '春分',
  '清明', '谷雨', '立夏', '小满', '芒种', '夏至',
  '小暑', '大暑', '立秋', '处暑', '白露', '秋分',
  '寒露', '霜降', '立冬', '小雪', '大雪', '冬至'
]

const SOLAR_TERM_C_21C = [
  5.4055, 20.12, 3.87, 18.73, 5.63, 20.646,
  4.81, 20.1, 5.52, 21.04, 5.678, 21.37,
  7.108, 22.83, 7.5, 23.13, 7.646, 23.042,
  8.318, 23.438, 7.438, 22.36, 7.18, 21.94
]

const HEAVENLY_STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸']
const EARTHLY_BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']
const ZODIAC_ANIMALS = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪']

export function getGanZhiYearLabel(year: number): string {
  const idx = ((year - 4) % 60 + 60) % 60
  const stem = HEAVENLY_STEMS[idx % 10]
  const branch = EARTHLY_BRANCHES[idx % 12]
  const zodiac = ZODIAC_ANIMALS[idx % 12]
  return `${stem}${branch}${zodiac}年`
}

export function getSolarTerm(year: number, month1Based: number, day: number): string | null {
  if (year < 2000 || year > 2099) return null
  const y = year % 100
  const d = 0.2422
  for (let i = 0; i < 2; i++) {
    const termIdx = (month1Based - 1) * 2 + i
    const c = SOLAR_TERM_C_21C[termIdx]
    // 一、二月尚未经过当年的闰日，三月起计入当年。
    const leapCount = Math.floor((termIdx <= 3 ? y - 1 : y) / 4)
    let termDay = Math.floor(y * d + c) - leapCount
    // 常见世纪微调修正
    if (year === 2026 && termIdx === 3) termDay = 18
    if (day === termDay) {
      return SOLAR_TERM_NAMES[termIdx]
    }
  }
  return null
}

export interface LunarDayInfo {
  lunarMonthText: string
  lunarDayText: string
  festival: string | null
  solarTerm: string | null
  /** 优先展示：节日 > 节气 > 初一显示农历月 > 农历日 */
  shortLabel: string
  isFestival: boolean
  isSolarTerm: boolean
  weekLabel: string
  ganZhiYear: string
  fullText: string
}

let chineseFormatter: Intl.DateTimeFormat | null = null
try {
  chineseFormatter = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', {
    month: 'numeric',
    day: 'numeric'
  })
} catch {
  chineseFormatter = null
}

const lunarCache = new Map<string, LunarDayInfo>()

function parseLunarParts(date: Date): { monthNum: string; isLeap: boolean; dayNum: number } | null {
  if (!chineseFormatter) return null
  try {
    const parts = chineseFormatter.formatToParts(date)
    let rawMonth = ''
    let rawDay = ''
    for (const p of parts) {
      if (p.type === 'month') rawMonth = p.value
      if (p.type === 'day') rawDay = p.value
    }
    const isLeap = rawMonth.includes('闰')
    const monthMatch = rawMonth.match(/\d+/)
    let monthNum = monthMatch ? monthMatch[0] : ''
    if (!monthNum) {
      const map: Record<string, string> = {
        正: '1', 一: '1', 二: '2', 三: '3', 四: '4', 五: '5', 六: '6',
        七: '7', 八: '8', 九: '9', 十: '10', 十一: '11', 冬: '11', 十二: '12', 腊: '12'
      }
      const cleaned = rawMonth.replace(/[闰月]/g, '')
      monthNum = map[cleaned] ?? ''
    }
    const dayNum = Number.parseInt(rawDay.replace(/\D/g, ''), 10)
    if (!monthNum || !Number.isFinite(dayNum) || dayNum < 1 || dayNum > 30) return null
    return { monthNum, isLeap, dayNum }
  } catch {
    return null
  }
}

export function getLunarDayInfo(dateStr: string): LunarDayInfo {
  const cached = lunarCache.get(dateStr)
  if (cached) return cached

  const date = parseLocalDate(dateStr)
  const year = date.getFullYear()
  const month = date.getMonth() + 1
  const day = date.getDate()
  const mmdd = dateStr.slice(5, 10)
  const solarFest = SOLAR_FESTIVALS[mmdd] ?? null
  const solarTerm = getSolarTerm(year, month, day)
  const weekLabel = getIsoWeekLabel(dateStr)
  const parts = parseLunarParts(date)
  // 春节前仍属上一农历年。
  const previousYear = month <= 2 && parts && Number(parts.monthNum) >= 11
  const ganZhiYear = getGanZhiYearLabel(previousYear ? year - 1 : year)
  if (!parts) {
    const highlight = solarFest ?? solarTerm
    const fallback: LunarDayInfo = {
      lunarMonthText: '',
      lunarDayText: '',
      festival: solarFest,
      solarTerm,
      shortLabel: highlight ?? '',
      isFestival: Boolean(solarFest),
      isSolarTerm: !solarFest && Boolean(solarTerm),
      weekLabel,
      ganZhiYear,
      fullText: highlight ?? ''
    }
    lunarCache.set(dateStr, fallback)
    return fallback
  }

  const lunarMonthText = `${parts.isLeap ? '闰' : ''}${LUNAR_MONTHS[parts.monthNum] ?? `${parts.monthNum}月`}`
  const lunarDayText = LUNAR_DAYS[parts.dayNum] ?? `${parts.dayNum}`

  let lunarFest: string | null = null
  if (!parts.isLeap) {
    lunarFest = LUNAR_FESTIVALS[`${parts.monthNum}-${parts.dayNum}`] ?? null
    if (!lunarFest && parts.monthNum === '12' && (parts.dayNum === 29 || parts.dayNum === 30)) {
      const tomorrow = new Date(date)
      tomorrow.setDate(date.getDate() + 1)
      const nextParts = parseLunarParts(tomorrow)
      if (nextParts && nextParts.monthNum === '1' && nextParts.dayNum === 1 && !nextParts.isLeap) {
        lunarFest = '除夕'
      }
    }
  }

  const festival = [lunarFest, solarFest].filter(Boolean).join('·') || null
  const shortLabel = lunarFest ?? solarFest ?? solarTerm ?? (parts.dayNum === 1 ? lunarMonthText : lunarDayText)
  const extraParts = [festival, solarTerm && solarTerm !== festival ? solarTerm : null].filter(Boolean)
  const info: LunarDayInfo = {
    lunarMonthText,
    lunarDayText,
    festival,
    solarTerm,
    shortLabel,
    isFestival: Boolean(festival),
    isSolarTerm: !festival && Boolean(solarTerm),
    weekLabel,
    ganZhiYear,
    fullText: `${ganZhiYear} · 农历${lunarMonthText}${lunarDayText}${extraParts.length ? ` · ${extraParts.join(' ')}` : ''}`
  }

  lunarCache.set(dateStr, info)
  return info
}

export function buildWeekDates(anchorDateStr: string, weekStartsOn: 1 | 0 = 1): string[] {
  const d = parseLocalDate(anchorDateStr)
  const jsDay = d.getDay()
  const offset = weekStartsOn === 1 ? (jsDay + 6) % 7 : jsDay
  const start = new Date(d)
  start.setDate(d.getDate() - offset)
  const out: string[] = []
  for (let i = 0; i < 7; i++) {
    const cur = new Date(start)
    cur.setDate(start.getDate() + i)
    out.push(formatLocalDate(cur))
  }
  return out
}

export function buildComprehensiveMonthGrid(
  year: number,
  month1Based: number,
  weekStartsOn: 1 | 0 = 1
): { dateStr: string; day: number; inCurrentMonth: boolean; weekday: number; isWeekend: boolean }[] {
  const firstOfMonth = new Date(year, month1Based - 1, 1, 12, 0, 0)
  const jsDay = firstOfMonth.getDay()
  const startOffset = weekStartsOn === 1 ? (jsDay + 6) % 7 : jsDay
  const cursor = new Date(firstOfMonth)
  cursor.setDate(firstOfMonth.getDate() - startOffset)

  const cells: { dateStr: string; day: number; inCurrentMonth: boolean; weekday: number; isWeekend: boolean }[] = []
  for (let i = 0; i < 42; i++) {
    const cy = cursor.getFullYear()
    const cm = cursor.getMonth() + 1
    const rawDay = cursor.getDay()
    const weekday = rawDay === 0 ? 7 : rawDay
    cells.push({
      dateStr: formatLocalDate(cursor),
      day: cursor.getDate(),
      inCurrentMonth: cy === year && cm === month1Based,
      weekday,
      isWeekend: weekday === 6 || weekday === 7
    })
    cursor.setDate(cursor.getDate() + 1)
  }
  return cells
}

export function getWeekdayIso(dateStr: string): number {
  const d = parseLocalDate(dateStr).getDay()
  return d === 0 ? 7 : d
}

export function getWeekdayChineseLabel(dateStr: string): string {
  const labels = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  return labels[parseLocalDate(dateStr).getDay()]
}
