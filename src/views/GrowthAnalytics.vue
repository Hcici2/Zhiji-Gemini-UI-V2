<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ZhIcon from '../components/ZhIcon.vue'
import ZhSelect from '../components/ZhSelect.vue'
import EmptyState from '../components/EmptyState.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { duration, summarize } from '../utils/planTime'
import { buildFullYearHeatmapGrid, formatDurationExact, isLeapYear } from '../utils/date'
import type { ReviewTopic } from '../types'

const store = useZhijiStore()
const monthPlans = computed(() => {
  const today = store.todayStr.value
  const live = store.liveSession.value
  const logs = store.focusSessions.value
  return summarize(live ? [live, ...logs] : logs, today.slice(0, 7) + '-01', today)
})

const selectedYear = ref<number>(Number(store.todayStr.value.slice(0, 4)))
const hoveredCell = ref<{ date: string; label: string; count: number } | null>(null)
const weekdayLabels = ['一', '二', '三', '四', '五', '六', '日']

watch(
  () => store.availableYears.value,
  years => {
    if (!years.includes(selectedYear.value) && years.length > 0) {
      selectedYear.value = years[0]
    }
  }
)

const yearSelectOptions = computed(() =>
  store.availableYears.value.map(y => ({
    value: y,
    label: `${y} 年度${isLeapYear(y) ? '（闰年）' : ''}`
  }))
)

const yearGrid = computed(() => buildFullYearHeatmapGrid(selectedYear.value))

const yearReviews = computed(() =>
  store.reviews.value.filter(r => r.date.startsWith(`${selectedYear.value}-`))
)

const yearActiveDaysCount = computed(() => {
  const dates = new Set(yearReviews.value.map(r => r.date))
  return dates.size
})

const yearTotalWords = computed(() =>
  yearReviews.value.reduce((sum, r) => sum + (r.wordCount || 0), 0)
)

const formattedWordCount = computed(() => {
  const n = store.totalWordCount.value
  if (n >= 10000) return `${(n / 10000).toFixed(2)} 万`
  return `${n}`
})

const topicColors: Record<ReviewTopic, string> = {
  项目复盘: '#4a9a5e',
  读书笔记: '#75c488',
  思维模型: '#a5dbb1',
  生活实验: '#7f98eb',
  收集箱: '#9fb8a8'
}

const topicDistribution = computed(() => {
  const topics: ReviewTopic[] = ['项目复盘', '读书笔记', '思维模型', '生活实验', '收集箱']
  const total = store.reviews.value.length
  if (total === 0) return []
  const radius = 50
  const circumference = 2 * Math.PI * radius
  let cumulative = 0

  return topics
    .map(topic => {
      const count = store.topicCounts.value[topic] ?? 0
      const pct = Math.round((count / total) * 100)
      const ratio = count / total
      const dashLength = ratio * circumference
      const offset = -cumulative * circumference
      cumulative += ratio
      return {
        topic,
        count,
        pct,
        color: topicColors[topic],
        dashArray: `${Math.max(0, dashLength - 2)} ${circumference}`,
        dashOffset: offset
      }
    })
    .filter(item => item.count > 0)
})

const realKeywords = computed(() => store.topTags.value.slice(0, 14))

function cellLevel(dateStr: string, inYear: boolean): 0 | 1 | 2 | 3 | 4 {
  if (!inYear) return 0
  return store.getDateActivityLevel(dateStr)
}

function cellTooltip(dateStr: string): { label: string; count: number } {
  const list = store.reviewsByDate.value.get(dateStr) ?? []
  if (list.length === 0) return { label: '当日未记录复盘（点击可补写）', count: 0 }
  if (list.length === 1) return { label: `${list[0].period} · ${list[0].title}`, count: 1 }
  return { label: `共 ${list.length} 篇复盘（点击查看最新）`, count: list.length }
}

function onHeatCellClick(dateStr: string, inYear: boolean) {
  if (!inYear) return
  const list = store.reviewsByDate.value.get(dateStr) ?? []
  if (list.length > 0) {
    store.openReviewDetail(list[0].id)
  } else {
    store.openNewReviewModal({ date: dateStr })
  }
}
</script>

<template>
  <div class="page-analytics">
    <header class="page-header">
      <div>
        <h1 class="page-title tnum">成长数据 · {{ selectedYear }}</h1>
      </div>

      <ZhSelect v-model="selectedYear" :options="yearSelectOptions" aria-label="选择统计年份" min-width="136px" />
    </header>

    <!-- 第一排：4 张 100% 真实动态计算 KPI 卡片 -->
    <section class="kpi-grid">
      <div class="zh-card kpi-card">
        <div class="kpi-head">
          <span class="kpi-icon"><ZhIcon name="library" :size="15" /></span>
          <span class="kpi-label">累计复盘 / 知识</span>
        </div>
        <div class="kpi-value tnum">{{ store.reviews.value.length }} <span>篇</span></div>
        <div class="kpi-sub tnum">{{ selectedYear }} 年复盘 {{ yearReviews.length }} 篇 · 知识库 {{ store.knowledgeNotes.value.length }} 条</div>
      </div>

      <div class="zh-card kpi-card">
        <div class="kpi-head">
          <span class="kpi-icon"><ZhIcon name="flame" :size="15" /></span>
          <span class="kpi-label">连续记录</span>
        </div>
        <div class="kpi-value tnum">{{ store.streaks.value.current }} <span>天</span></div>
        <div class="kpi-sub tnum">历史最长连续 {{ store.streaks.value.longest }} 天（按归档日计算）</div>
      </div>

      <div class="zh-card kpi-card">
        <div class="kpi-head">
          <span class="kpi-icon"><ZhIcon name="timer" :size="15" /></span>
          <span class="kpi-label">有效专注（今日 / 本周 / 本月）</span>
        </div>
        <div class="kpi-value tnum">{{ store.monthFocusMinutes.value }} <span>分/月</span></div>
        <div class="kpi-sub tnum">
          今日 {{ formatDurationExact(store.todayFocusSeconds.value) }} · 本周 {{ store.weekFocusMinutes.value }} 分（排除暂停）
        </div>
        <div class="kpi-sub">其中本月计划投入 {{ duration(monthPlans.total) }} · {{ monthPlans.rows.length }} 项</div>
      </div>

      <div class="zh-card kpi-card">
        <div class="kpi-head">
          <span class="kpi-icon"><ZhIcon name="target" :size="15" /></span>
          <span class="kpi-label">行动达成率</span>
        </div>
        <div class="kpi-value tnum">
          {{ store.actionCompletionRate.value !== null ? `${store.actionCompletionRate.value}%` : '—' }}
        </div>
        <div class="kpi-sub tnum">
          {{ store.allActions.value.length > 0 ? `已完成 ${store.doneActionsCount.value}/${store.allActions.value.length} 项` : '尚未创建行动项' }}
        </div>
      </div>
    </section>

    <!-- 第二排：全年 52/53 周完整覆盖年度复盘热力图（含闰年与跨年边界） -->
    <section class="zh-card heatmap-card">
      <div class="heatmap-head">
        <div>
          <h2 class="section-title tnum">年度复盘热力图 · {{ selectedYear }}</h2>
          <p class="section-sub tnum">
            完整覆盖全年 {{ yearGrid.totalDaysInYear }} 天（共 {{ yearGrid.weeks.length }} 周）· 已点亮 {{ yearActiveDaysCount }} 天 · 累计真实输出 {{ formattedWordCount }} 字（本年 {{ yearTotalWords }} 字）
          </p>
        </div>
        <div class="heatmap-legend">
          <span>少</span>
          <i class="swatch lv-0" />
          <i class="swatch lv-1" />
          <i class="swatch lv-2" />
          <i class="swatch lv-3" />
          <i class="swatch lv-4" />
          <span>多</span>
        </div>
      </div>

      <div class="heatmap-scroll">
        <!-- 按真实列位对齐月份标签 -->
        <div
          class="heatmap-months"
          :style="{ gridTemplateColumns: `24px repeat(${yearGrid.weeks.length}, minmax(10px, 1fr))` }"
        >
          <span />
          <span
            v-for="m in yearGrid.monthColumnStarts"
            :key="m.month"
            class="month-label"
            :style="{ gridColumnStart: m.colIndex + 2 }"
          >
            {{ m.label }}
          </span>
        </div>

        <div class="heatmap-body">
          <div class="heatmap-weekdays">
            <span v-for="w in weekdayLabels" :key="w">{{ w }}</span>
          </div>

          <div
            class="heatmap-cols"
            :style="{ gridTemplateColumns: `repeat(${yearGrid.weeks.length}, minmax(10px, 1fr))` }"
          >
            <div v-for="(week, wIdx) in yearGrid.weeks" :key="wIdx" class="heatmap-col">
              <button
                v-for="cell in week"
                :key="cell.date"
                type="button"
                class="heat-cell"
                :class="[`lv-${cellLevel(cell.date, cell.inYear)}`, { 'out-year': !cell.inYear }]"
                :aria-label="cell.inYear ? `${cell.date} ${cellTooltip(cell.date).label}` : undefined"
                @mouseenter="cell.inYear && (hoveredCell = { date: cell.date, ...cellTooltip(cell.date) })"
                @mouseleave="hoveredCell = null"
                @click="onHeatCellClick(cell.date, cell.inYear)"
              />
            </div>
          </div>
        </div>
      </div>

      <div class="heatmap-status-bar tnum">
        <span v-if="hoveredCell" class="hover-pill">
          <strong>{{ hoveredCell.date }}</strong> · {{ hoveredCell.label }}
        </span>
        <span v-else class="hover-hint">将鼠标悬停在热力格上查看当日详情，点击可阅读或补写</span>
        <span class="focus-today-chip">今日有效专注 {{ store.todayFocusMinutes.value }} 分钟</span>
      </div>
    </section>

    <!-- 第三排：主题分布 + 高频标签（无数据时展示诚实空状态） -->
    <EmptyState
      v-if="store.reviews.value.length === 0"
      icon="chart"
      title="当前还没有可用于分布统计的复盘记录"
      description="当你开始记录每日或周度复盘后，这里会自动生成主题占比环形图与真实高频思考标签。"
    >
      <template #actions>
        <button type="button" class="zh-btn-primary" @click="store.openNewReviewModal()">
          <ZhIcon name="plus" :size="15" />
          <span>写第一篇复盘</span>
        </button>
      </template>
    </EmptyState>

    <section v-else class="bottom-analytics-grid">
      <div class="zh-card dist-card">
        <h2 class="section-title">主题内容分布</h2>
        <p class="section-sub">按当前实际记录统计各主题占比（点击跳转筛选）</p>

        <div class="dist-body">
          <div class="donut-wrap">
            <svg viewBox="0 0 140 140" class="donut-svg">
              <circle cx="70" cy="70" r="50" fill="none" stroke="var(--zh-field)" stroke-width="18" />
              <circle
                v-for="seg in topicDistribution"
                :key="seg.topic"
                cx="70"
                cy="70"
                r="50"
                fill="none"
                :stroke="seg.color"
                stroke-width="18"
                stroke-linecap="butt"
                :stroke-dasharray="seg.dashArray"
                :stroke-dashoffset="seg.dashOffset"
                transform="rotate(-90 70 70)"
              />
            </svg>
            <div class="donut-center tnum">
              <strong>{{ store.reviews.value.length }} 篇</strong>
              <span>总复盘</span>
            </div>
          </div>

          <div class="dist-bars">
            <button
              v-for="seg in topicDistribution"
              :key="seg.topic"
              type="button"
              class="dist-row"
              @click="store.navigateTo('reviews', { topic: seg.topic })"
            >
              <span class="dist-dot" :style="{ background: seg.color }" />
              <span class="dist-name">{{ seg.topic }}</span>
              <span class="dist-track">
                <span class="dist-fill" :style="{ width: seg.pct + '%', background: seg.color }" />
              </span>
              <span class="dist-pct tnum">{{ seg.pct }}%</span>
              <span class="dist-count tnum">{{ seg.count }} 篇</span>
            </button>
          </div>
        </div>
      </div>

      <div class="zh-card cloud-card">
        <h2 class="section-title">高频思考标签</h2>
        <p class="section-sub">完全由你真实打上的复盘标签聚合而成（点击筛选对应文章）</p>

        <div v-if="realKeywords.length" class="keyword-pills">
          <button
            v-for="(item, idx) in realKeywords"
            :key="item.tag"
            type="button"
            class="kw-pill"
            :class="{ lg: idx < 4 }"
            @click="store.navigateTo('reviews', { topic: '全部', period: '全部', tag: item.tag })"
          >
            <span>{{ item.tag }}</span>
            <small class="kw-count tnum">{{ item.count }}</small>
          </button>
        </div>
        <p v-else class="no-tags-hint">尚未为复盘添加任何标签。</p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.page-analytics {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.page-title {
  font-size: var(--zh-title-xl);
  font-weight: 700;
  color: var(--zh-ink);
}

.page-subtitle {
  margin-top: 4px;
  font-size: 13px;
  color: var(--zh-muted);
}

.year-select {
  display: inline-flex;
  align-items: center;
  height: 36px;
  padding: 0 14px;
  border-radius: var(--zh-radius-md);
  background: var(--zh-accent-soft);
  border: 1px solid rgba(82, 163, 102, 0.18);
}

.year-select select {
  border: none;
  outline: none;
  background: transparent;
  color: var(--zh-accent-deep);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.year-select option {
  background: var(--zh-panel);
  color: var(--zh-ink);
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.kpi-card {
  position: relative;
  overflow: hidden;
  padding: 20px 22px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.kpi-card::before {
  content: '';
  position: absolute;
  inset: 0 0 auto 0;
  height: 2px;
  background: linear-gradient(90deg, var(--zh-accent) 0%, transparent 82%);
  opacity: 0;
  transition: opacity 220ms var(--zh-ease-spring);
}

.kpi-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--zh-shadow-card-hover);
  border-color: var(--zh-accent-ring);
}

.kpi-card:hover::before {
  opacity: 1;
}

.kpi-head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.kpi-icon {
  width: 28px;
  height: 28px;
  border-radius: 9px;
  background: var(--zh-accent-soft);
  color: var(--zh-accent);
  display: grid;
  place-items: center;
}

.kpi-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--zh-ink-secondary);
}

.kpi-value {
  font-size: 32px;
  font-weight: 600;
  color: var(--zh-ink);
  line-height: 1.12;
  letter-spacing: -0.025em;
  margin-left: -2px;
  margin-top: 4px;
}

.kpi-value span {
  font-size: 14px;
  font-weight: 600;
  color: var(--zh-muted);
}

.kpi-sub {
  font-size: 12px;
  color: var(--zh-muted);
}

.heatmap-card {
  padding: 22px 24px 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.heatmap-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.section-title {
  font-size: 16.5px;
  font-weight: 700;
  color: var(--zh-ink);
}

.section-sub {
  margin-top: 3px;
  font-size: 12.5px;
  color: var(--zh-muted);
}

.heatmap-legend {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: var(--zh-muted);
}

.swatch {
  width: 12px;
  height: 12px;
  border-radius: 3.5px;
  display: inline-block;
}
.swatch.lv-0, .heat-cell.lv-0 { background: var(--zh-heat-0); }
.swatch.lv-1, .heat-cell.lv-1 { background: var(--zh-heat-1); }
.swatch.lv-2, .heat-cell.lv-2 { background: var(--zh-heat-2); }
.swatch.lv-3, .heat-cell.lv-3 { background: var(--zh-heat-3); }
.swatch.lv-4, .heat-cell.lv-4 { background: var(--zh-heat-4); }

.heatmap-scroll {
  overflow-x: auto;
  padding-bottom: 4px;
}

.heatmap-months {
  display: grid;
  gap: 4px;
  margin-bottom: 8px;
  font-size: 11px;
  color: var(--zh-muted);
  min-width: 740px;
}

.month-label {
  white-space: nowrap;
}

.heatmap-body {
  display: flex;
  gap: 8px;
  min-width: 740px;
}

.heatmap-weekdays {
  display: grid;
  grid-template-rows: repeat(7, 13px);
  gap: 4px;
  width: 16px;
  font-size: 11px;
  line-height: 13px;
  color: var(--zh-muted);
  align-items: center;
}

.heatmap-weekdays span {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 13px;
}

.heatmap-cols {
  flex: 1;
  display: grid;
  gap: 4px;
}

.heatmap-col {
  display: grid;
  grid-template-rows: repeat(7, 13px);
  gap: 4px;
}

.heat-cell {
  width: 100%;
  height: 13px;
  padding: 0;
  border: none;
  border-radius: 3.5px;
  transition: transform 110ms ease, outline 110ms ease;
}

.heat-cell:hover:not(.out-year) {
  transform: scale(1.25);
  outline: 2px solid var(--zh-accent);
  z-index: 2;
}

.heat-cell.out-year {
  opacity: 0;
  pointer-events: none;
}

.heatmap-status-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 28px;
  font-size: 12.5px;
  color: var(--zh-muted);
  flex-wrap: wrap;
}

.hover-pill {
  padding: 3px 11px;
  border-radius: 999px;
  background: var(--zh-accent-soft);
  color: var(--zh-accent-deep);
}

.focus-today-chip {
  font-size: 12px;
  color: var(--zh-muted);
}

.bottom-analytics-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 18px;
}

.dist-card, .cloud-card {
  padding: 22px 24px;
  display: flex;
  flex-direction: column;
}

.dist-body {
  margin-top: 18px;
  display: flex;
  align-items: center;
  gap: 26px;
  flex-wrap: wrap;
}

.donut-wrap {
  position: relative;
  width: 144px;
  height: 144px;
  flex-shrink: 0;
}

.donut-svg {
  width: 100%;
  height: 100%;
}

.donut-center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.donut-center strong {
  font-size: 18px;
  color: var(--zh-ink);
}

.donut-center span {
  font-size: 11.5px;
  color: var(--zh-muted);
}

.dist-bars {
  flex: 1;
  min-width: 220px;
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.dist-row {
  display: grid;
  grid-template-columns: 10px 68px minmax(80px, 1fr) 36px 40px;
  align-items: center;
  gap: 10px;
  border: none;
  background: transparent;
  padding: 4px 6px;
  border-radius: 9px;
  text-align: left;
}

.dist-row:hover {
  background: var(--zh-hover);
}

.dist-dot {
  width: 9px;
  height: 9px;
  border-radius: 3px;
}

.dist-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--zh-ink);
}

.dist-track {
  height: 8px;
  border-radius: 999px;
  background: var(--zh-field);
  overflow: hidden;
}

.dist-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
}

.dist-pct {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--zh-ink);
  text-align: right;
}

.dist-count {
  font-size: 12px;
  color: var(--zh-muted);
  text-align: right;
}

.cloud-card {
  background: var(--zh-grad-cloud);
}

.keyword-pills {
  margin-top: 22px;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-content: center;
  flex: 1;
}

.kw-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 999px;
  border: 1px solid var(--zh-border);
  background: var(--zh-panel);
  color: var(--zh-ink-secondary);
  font-size: 13px;
  font-weight: 500;
  box-shadow: 0 4px 14px -4px rgba(24, 52, 34, 0.08);
  transition: transform 140ms ease, color 140ms ease, border-color 140ms ease;
}

.kw-pill.lg {
  font-size: 14px;
  font-weight: 700;
  color: var(--zh-ink);
}

.kw-count {
  font-size: 11px;
  color: var(--zh-muted);
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--zh-field);
}

.kw-pill:hover {
  transform: translateY(-2px);
  color: var(--zh-accent-deep);
  border-color: var(--zh-accent);
}

.no-tags-hint {
  margin-top: 24px;
  font-size: 13px;
  color: var(--zh-muted);
}

@media (max-width: 1120px) {
  .kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .bottom-analytics-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 560px) {
  .kpi-grid {
    grid-template-columns: 1fr;
  }
}
</style>
