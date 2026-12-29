<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import TimerActions from '../components/TimerActions.vue'
import { duration } from '../utils/planTime'
import ZhIcon from '../components/ZhIcon.vue'
import EmptyState from '../components/EmptyState.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { buildSixWeekMonthGrid, parseLocalDate } from '../utils/date'
import type { ReviewPeriod, ReviewTopic } from '../types'

const store = useZhijiStore()

const homeFilter = ref<ReviewPeriod | '全部'>('全部')
const filterOptions: (ReviewPeriod | '全部')[] = ['全部', '日复盘', '周复盘', '月度总结', '年度复盘']

// 动态初始化为当前真实本地年月（UI-01 修复）
const initDate = parseLocalDate(store.todayStr.value)
const calYear = ref(initDate.getFullYear())
const calMonth = ref(initDate.getMonth() + 1)
const selectedCalDate = ref(store.todayStr.value)
const showMonthPicker = ref(false)
const pickerYear = ref(initDate.getFullYear())
const weekdays = ['一', '二', '三', '四', '五', '六', '日']

function openMonthPicker() {
  pickerYear.value = calYear.value
  showMonthPicker.value = !showMonthPicker.value
}

function selectYearMonth(month1Based: number) {
  calYear.value = pickerYear.value
  calMonth.value = month1Based
  showMonthPicker.value = false
}

// 跨午夜切换月份时若用户停留在原今日月，平滑跟随
watch(
  () => store.todayStr.value,
  (nextToday, prevToday) => {
    if (prevToday && nextToday.slice(0, 7) !== prevToday.slice(0, 7)) {
      const d = parseLocalDate(nextToday)
      calYear.value = d.getFullYear()
      calMonth.value = d.getMonth() + 1
    }
  }
)

const isCurrentTodayMonth = computed(() => {
  const y = Number(store.todayStr.value.slice(0, 4))
  const m = Number(store.todayStr.value.slice(5, 7))
  return calYear.value === y && calMonth.value === m
})

const featuredReview = computed(() => {
  const list =
    homeFilter.value === '全部'
      ? store.sortedReviews.value
      : store.sortedReviews.value.filter(r => r.period === homeFilter.value)
  return list[0] ?? null
})

const notesByArchiveDate = computed(() => {
  const map = new Map<string, number>()
  for (const n of store.knowledgeNotes.value) {
    map.set(n.archiveDate, (map.get(n.archiveDate) ?? 0) + 1)
  }
  return map
})

const calendarCells = computed(() => {
  const rawCells = buildSixWeekMonthGrid(calYear.value, calMonth.value)
  const today = store.todayStr.value
  return rawCells.map(c => {
    const dayReviews = store.reviewsByDate.value.get(c.dateStr) ?? []
    const noteCount = notesByArchiveDate.value.get(c.dateStr) ?? 0
    return {
      key: c.dateStr,
      day: c.day,
      inCurrentMonth: c.inCurrentMonth,
      level: store.getDateActivityLevel(c.dateStr),
      isToday: c.dateStr === today,
      isSelected: c.dateStr === selectedCalDate.value,
      isFuture: c.dateStr > today,
      reviewCount: dayReviews.length,
      noteCount,
      reviewId: dayReviews[0]?.id
    }
  })
})

const selectedDaySummary = computed(() => {
  const dateStr = selectedCalDate.value
  const dayReviews = store.reviewsByDate.value.get(dateStr) ?? []
  const dayNotes = store.knowledgeNotes.value.filter(n => n.archiveDate === dateStr)
  return { dateStr, dayReviews, dayNotes }
})

const monthCheckedCount = computed(() =>
  calendarCells.value.filter(c => c.inCurrentMonth && (c.reviewCount > 0 || c.noteCount > 0)).length
)

function shiftMonth(delta: number) {
  const d = new Date(calYear.value, calMonth.value - 1 + delta, 1, 12, 0, 0)
  calYear.value = d.getFullYear()
  calMonth.value = d.getMonth() + 1
}

function jumpBackToday() {
  const d = parseLocalDate(store.todayStr.value)
  calYear.value = d.getFullYear()
  calMonth.value = d.getMonth() + 1
  selectedCalDate.value = store.todayStr.value
  showMonthPicker.value = false
}

function onClickDay(cell: { key: string; inCurrentMonth: boolean }) {
  selectedCalDate.value = cell.key
  if (!cell.inCurrentMonth) {
    const d = parseLocalDate(cell.key)
    calYear.value = d.getFullYear()
    calMonth.value = d.getMonth() + 1
  }
}

function quickCreateNoteForSelectedDay() {
  const created = store.saveKnowledgeNote({
    title: '',
    body: '',
    category: '收集箱',
    tags: ['日历速记'],
    archiveDate: selectedCalDate.value
  })
  store.showToast(`已在 ${selectedCalDate.value} 创建新知识条目`, 'success')
  store.openNoteDetail(created.id, false)
}

const highlightTopics: { topic: ReviewTopic; en: string; icon: 'folder' | 'book' | 'brain' }[] = [
  { topic: '项目复盘', en: 'Work & Projects', icon: 'folder' },
  { topic: '读书笔记', en: 'Reading & Notes', icon: 'book' },
  { topic: '思维模型', en: 'Mental Models', icon: 'brain' }
]

function latestForTopic(topic: ReviewTopic) {
  return store.sortedReviews.value.find(r => r.topic === topic) ?? null
}

const focusFormatted = computed(() => {
  const sec =
    store.activeTimer.value.mode === 'countdown'
      ? store.timerOvertimeSeconds.value > 0
        ? store.timerOvertimeSeconds.value
        : store.timerRemainingSeconds.value
      : store.timerElapsedSeconds.value
  const m = Math.floor(sec / 60)
  const s = sec % 60
  const prefix = store.activeTimer.value.mode === 'countdown' && store.timerOvertimeSeconds.value > 0 ? '+' : ''
  return `${prefix}${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
})
</script>

<template>
  <div class="page-home">
    <!-- 首页问候与真实概况栏（精简清爽，不再与全局顶栏重复堆放按钮） -->
    <section class="welcome-bar">
      <div class="welcome-copy">
        <div class="welcome-title-row">
          <span class="welcome-mark"><ZhIcon name="leaf" :size="18" /></span>
          <h1 class="page-title">欢迎回到知己空间</h1>
        </div>
        <p class="page-subtitle tnum">
          今日 {{ store.todayStr.value }} ·
          {{ store.currentWorkspaceInfo.value.label }} ·
          知识库 <strong>{{ store.knowledgeNotes.value.length }}</strong> 条 ·
          复盘 <strong>{{ store.reviews.value.length }}</strong> 篇 ·
          待办 <strong>{{ store.pendingActionsCount.value }}</strong> 项 ·
          今日专注 <strong>{{ store.todayFocusMinutes.value }}</strong> 分钟
          <button
            v-if="store.conflictNotesCount.value > 0"
            type="button"
            class="inline-conflict-link"
            @click="store.navigateTo('knowledge')"
          >
            · {{ store.conflictNotesCount.value }} 条冲突待裁决
          </button>
        </p>
      </div>

      <!-- 快捷周期筛选胶囊 -->
      <div class="filter-strip" role="group" aria-label="按复盘周期筛选首页精选">
        <button
          v-for="period in filterOptions"
          :key="period"
          type="button"
          class="zh-filter-chip"
          :class="{ active: homeFilter === period }"
          @click="homeFilter = period"
        >
          {{ period }}
        </button>
      </div>
    </section>

    <!-- 中部 65 : 35 非对称双栏（完整保留 Gemini 精选复盘 + 月历打卡经典布局） -->
    <section class="hero-grid">
      <!-- 左侧：精选复盘大卡片 / 真实空状态 -->
      <article v-if="featuredReview" class="zh-card hero-card">
        <div class="hero-top">
          <span class="hero-kicker">
            <ZhIcon name="sparkle" :size="14" />
            <span>{{ featuredReview.pinned ? '置顶复盘精选' : '近期复盘记录' }} · {{ featuredReview.weekLabel || featuredReview.period }}</span>
          </span>
          <span class="hero-date-pill tnum">{{ featuredReview.date.replace(/-/g, '.') }}</span>
        </div>

        <h2 class="hero-title" @click="store.openReviewDetail(featuredReview.id)">
          {{ featuredReview.title }}
        </h2>

        <div class="hero-tags">
          <span class="zh-pill zh-pill-green">{{ featuredReview.period }}</span>
          <span class="zh-pill zh-pill-neutral">{{ featuredReview.topic }}</span>
          <span
            v-for="tag in featuredReview.tags.slice(0, 2)"
            :key="tag"
            class="zh-pill zh-pill-neutral"
          >
            {{ tag }}
          </span>
        </div>

        <p class="hero-excerpt">{{ featuredReview.excerpt }}</p>

        <!-- 内嵌核心行动项（可真实勾选，联动待办中心与统计） -->
        <div v-if="featuredReview.actions.length" class="hero-actions-box">
          <div class="actions-box-head">
            <span class="actions-box-title">
              <ZhIcon name="target" :size="15" />
              <span>核心行动项</span>
            </span>
            <span class="actions-box-stat tnum">
              {{ featuredReview.actions.filter(a => a.done).length }}/{{ featuredReview.actions.length }}
            </span>
          </div>
          <div class="actions-list">
            <label
              v-for="act in featuredReview.actions"
              :key="act.id"
              class="action-row"
              :class="{ done: act.done }"
            >
              <input
                type="checkbox"
                :checked="act.done"
                @change="store.toggleActionItem(act.id, featuredReview.id)"
              />
              <span class="custom-check">
                <ZhIcon v-if="act.done" name="check" :size="12" />
              </span>
              <span class="action-text">{{ act.text }}</span>
            </label>
          </div>
        </div>

        <div class="hero-footer">
          <div class="hero-meta tnum">
            <span><ZhIcon name="calendar" :size="14" /> {{ featuredReview.date.replace(/-/g, '.') }}</span>
            <span><ZhIcon name="clock" :size="14" /> {{ featuredReview.readMinutes }} 分钟阅读</span>
            <span>{{ featuredReview.wordCount }} 字</span>
          </div>
          <button type="button" class="hero-read-more" @click="store.openReviewDetail(featuredReview.id)">
            <span>阅读全文</span>
            <ZhIcon name="arrow-right" :size="15" />
          </button>
        </div>
      </article>

      <EmptyState
        v-else
        icon="pen"
        :title="homeFilter === '全部' ? '还没有复盘记录' : `暂无「${homeFilter}」记录`"
        description="从今天的一件小事开始，记录事实、提炼规律并写下明天可执行的一步。"
      >
        <template #actions>
          <button v-if="homeFilter !== '全部'" type="button" class="zh-btn-soft" @click="homeFilter = '全部'">
            查看全部周期
          </button>
          <button type="button" class="zh-btn-primary" @click="store.openNewReviewModal()">
            <ZhIcon name="plus" :size="15" />
            <span>写第一篇复盘</span>
          </button>
        </template>
      </EmptyState>

      <!-- 右侧：真实动态复盘打卡月历卡 -->
      <aside class="zh-card calendar-card">
        <div class="cal-head">
          <div class="cal-nav">
            <button type="button" class="cal-step" aria-label="上个月" @click="shiftMonth(-1)">
              <ZhIcon name="chevron-left" :size="15" />
            </button>
            <button
              type="button"
              class="cal-title-btn tnum"
              :class="{ active: showMonthPicker }"
              title="点击快速选择年份与月份"
              @click="openMonthPicker"
            >
              <span>{{ calYear }}.{{ String(calMonth).padStart(2, '0') }}</span>
              <ZhIcon name="chevron-down" :size="13" />
            </button>
            <button type="button" class="cal-step" aria-label="下个月" @click="shiftMonth(1)">
              <ZhIcon name="chevron-right" :size="15" />
            </button>
          </div>
          <div class="cal-head-right">
            <button v-if="!isCurrentTodayMonth || selectedCalDate !== store.todayStr.value" type="button" class="cal-today-btn" @click="jumpBackToday">
              回今天
            </button>
            <span class="streak-pill tnum">
              {{ store.streaks.value.current > 0 ? `连续 ${store.streaks.value.current} 天` : '今日待打卡' }}
            </span>
          </div>
        </div>

        <!-- 一步直达的年月宫格快选器 -->
        <div v-if="showMonthPicker" class="ym-picker-card">
          <div class="ym-year-row">
            <button type="button" class="cal-step" @click="pickerYear -= 1">
              <ZhIcon name="chevron-left" :size="14" />
            </button>
            <strong class="tnum">{{ pickerYear }} 年</strong>
            <button type="button" class="cal-step" @click="pickerYear += 1">
              <ZhIcon name="chevron-right" :size="14" />
            </button>
          </div>
          <div class="ym-months-grid tnum">
            <button
              v-for="m in 12"
              :key="m"
              type="button"
              class="ym-month-btn"
              :class="{ active: pickerYear === calYear && m === calMonth }"
              @click="selectYearMonth(m)"
            >
              {{ m }} 月
            </button>
          </div>
        </div>

        <div class="cal-weekdays">
          <span v-for="w in weekdays" :key="w">{{ w }}</span>
        </div>

        <div class="cal-grid">
          <button
            v-for="cell in calendarCells"
            :key="cell.key"
            type="button"
            class="cal-cell tnum"
            :class="[
              `lv-${cell.level}`,
              {
                'is-outside': !cell.inCurrentMonth,
                'is-today': cell.isToday,
                'is-selected': cell.isSelected,
                'is-future': cell.isFuture,
                'has-review': cell.reviewCount > 0 || cell.noteCount > 0
              }
            ]"
            :title="`${cell.key}：${cell.reviewCount} 篇复盘，${cell.noteCount} 条知识笔记`"
            @click="onClickDay(cell)"
          >
            <span class="cal-num">{{ cell.day }}</span>
            <i v-if="cell.reviewCount > 0 || cell.noteCount > 0" class="cal-dot" />
          </button>
        </div>

        <!-- 选中日快捷明细与直达入口 -->
        <div class="cal-selected-box">
          <div class="cal-selected-head tnum">
            <strong>{{ selectedDaySummary.dateStr }}</strong>
            <span>{{ selectedDaySummary.dayReviews.length }} 复盘 · {{ selectedDaySummary.dayNotes.length }} 笔记</span>
          </div>
          <div class="cal-selected-actions">
            <button
              v-if="selectedDaySummary.dayReviews.length > 0"
              type="button"
              class="cal-mini-btn primary"
              @click="store.openReviewDetail(selectedDaySummary.dayReviews[0].id)"
            >
              读当日复盘
            </button>
            <button
              v-else
              type="button"
              class="cal-mini-btn primary"
              @click="store.openNewReviewModal({ date: selectedDaySummary.dateStr })"
            >
              + 当日复盘
            </button>
            <button
              v-if="selectedDaySummary.dayNotes.length > 0"
              type="button"
              class="cal-mini-btn"
              @click="store.openNoteDetail(selectedDaySummary.dayNotes[0].id, false)"
            >
              读当日笔记
            </button>
            <button
              v-else
              type="button"
              class="cal-mini-btn"
              @click="quickCreateNoteForSelectedDay"
            >
              + 当日笔记
            </button>
          </div>
        </div>

        <div class="cal-legend">
          <span><i class="lg-dot deep" />深度复盘</span>
          <span><i class="lg-dot note" />轻量随笔</span>
          <span><i class="lg-dot empty" />点击补写</span>
        </div>

        <div class="cal-foot tnum">
          <span>本月已记录 {{ monthCheckedCount }} 天</span>
          <span>
            {{ store.actionCompletionRate.value !== null ? `行动达成 ${store.actionCompletionRate.value}%` : '暂无行动项' }}
          </span>
        </div>
      </aside>
    </section>

    <!-- 底部 4 栏精选卡片（3 张主题速览 + 1 张专注计时卡） -->
    <section class="bottom-grid">
      <article
        v-for="item in highlightTopics"
        :key="item.topic"
        class="zh-card zh-card-interactive topic-card"
        @click="latestForTopic(item.topic) ? store.openReviewDetail(latestForTopic(item.topic)!.id) : store.navigateTo('reviews', { topic: item.topic })"
      >
        <div class="topic-card-top">
          <span class="topic-icon">
            <ZhIcon :name="item.icon" :size="17" />
          </span>
          <span class="zh-pill zh-pill-green tnum">{{ store.topicCounts.value[item.topic] }} 篇</span>
        </div>
        <div class="topic-card-kicker">{{ item.topic }} · {{ item.en }}</div>
        <h3 class="topic-card-title">
          {{ latestForTopic(item.topic)?.title ?? `尚未记录${item.topic}` }}
        </h3>
        <p class="topic-card-desc">
          {{ latestForTopic(item.topic)?.excerpt ?? '点击进入该主题，沉淀你的思考与可复用原则。' }}
        </p>
        <div class="topic-card-tags">
          <span
            v-for="tag in (latestForTopic(item.topic)?.tags ?? []).slice(0, 2)"
            :key="tag"
            class="mini-tag"
          >
            #{{ tag }}
          </span>
        </div>
      </article>

      <!-- 第 4 张：专注计时卡 -->
      <article class="zh-card focus-card" aria-label="首页专注计时">
        <div class="promo-top">
          <span class="promo-icon">
            <ZhIcon name="timer" :size="18" />
          </span>
          <span class="promo-kicker">{{ store.isTimerActive.value ? store.activeTimer.value.activeTaskText : '自由计时' }}</span>
          <button type="button" class="promo-link-btn" @click="store.navigateTo('focus')">
            待办 →
          </button>
        </div>
        <div class="promo-timer-row">
          <button type="button" class="promo-clock tnum" title="打开计时面板" @click="store.openTimer()">{{ focusFormatted }}</button>
          <span class="focus-state">{{ !store.isTimerActive.value ? '待开始' : store.isTimerDuePromptVisible.value ? '已到时' : store.activeTimer.value.paused ? '已暂停' : store.activeTimer.value.mode === 'stopwatch' ? '正计时' : '倒计时' }}</span>
        </div>
        <TimerActions v-if="store.isTimerActive.value"/>
        <button v-else type="button" class="promo-play-btn" @click="store.openTimer()">
          <ZhIcon name="play" :size="14"/>开始专注
        </button>
        <p class="promo-desc tnum">今日累计 {{ duration(store.todayFocusSeconds.value) }} · 已完成 {{ store.todayFocusSessionsCount.value }} 次</p>
        <button
          type="button"
          class="promo-copy-pill"
          :disabled="!featuredReview"
          @click="featuredReview && store.copyMarkdown(featuredReview)"
        >
          <span class="promo-pill-text">
            {{ featuredReview ? `复制 Markdown · ${featuredReview.slug}` : '暂无可导出的复盘' }}
          </span>
          <ZhIcon name="copy" :size="14" />
        </button>
      </article>
    </section>
  </div>
</template>

<style scoped>
.page-home {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.welcome-bar {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.welcome-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.welcome-mark {
  width: 30px;
  height: 30px;
  border-radius: 10px;
  background: var(--zh-accent-soft);
  color: var(--zh-accent);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.page-title {
  font-size: var(--zh-title-xl);
  font-weight: 700;
  color: var(--zh-ink);
  letter-spacing: -0.01em;
  line-height: 1.25;
}

.page-subtitle {
  margin-top: 6px;
  font-size: 13px;
  color: var(--zh-muted);
}

.page-subtitle strong {
  color: var(--zh-ink-secondary);
  font-weight: 600;
}

.filter-strip {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}

/* 中部 65 / 35 非对称双栏 */
.hero-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.72fr) minmax(308px, 1fr);
  gap: 20px;
  align-items: stretch;
}

.hero-card {
  padding: 26px 28px;
  background: var(--zh-grad-hero);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.hero-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.hero-kicker {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--zh-accent-deep);
}

.hero-date-pill {
  padding: 4px 11px;
  border-radius: 999px;
  background: var(--zh-accent-soft);
  color: var(--zh-accent-deep);
  font-size: 12px;
  font-weight: 600;
}

.hero-title {
  font-size: 22px;
  font-weight: 700;
  line-height: 1.36;
  color: var(--zh-ink);
  cursor: pointer;
  transition: color 140ms ease;
}

.hero-title:hover {
  color: var(--zh-accent);
}

.hero-tags {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}

.hero-excerpt {
  font-size: 14px;
  line-height: 1.7;
  color: var(--zh-ink-secondary);
}

.hero-actions-box {
  margin-top: 2px;
  padding: 14px 17px;
  border-radius: 14px;
  background: var(--zh-field);
  border: 1px solid var(--zh-border);
}

.actions-box-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.actions-box-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--zh-ink);
}

.actions-box-title svg {
  color: var(--zh-accent);
}

.actions-box-stat {
  font-size: 12px;
  font-weight: 600;
  color: var(--zh-accent-deep);
  background: var(--zh-accent-soft);
  padding: 2px 8px;
  border-radius: 999px;
}

.actions-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.action-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13.5px;
  color: var(--zh-ink);
  cursor: pointer;
  user-select: none;
}

.action-row input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.custom-check {
  width: 18px;
  height: 18px;
  border-radius: 6px;
  border: 1.5px solid var(--zh-border-strong);
  background: var(--zh-panel);
  display: grid;
  place-items: center;
  flex-shrink: 0;
  color: var(--zh-on-accent);
  transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
}

.action-row.done .custom-check {
  background: var(--zh-accent);
  border-color: var(--zh-accent);
}

.action-row.done .action-text {
  color: var(--zh-muted);
  text-decoration: line-through;
}

.hero-footer {
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--zh-divider);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.hero-meta {
  display: flex;
  align-items: center;
  gap: 14px;
  font-size: 12.5px;
  color: var(--zh-muted);
  flex-wrap: wrap;
}

.hero-meta span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.hero-read-more {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: none;
  background: transparent;
  color: var(--zh-accent-deep);
  font-size: 13px;
  font-weight: 600;
  padding: 4px 8px;
  border-radius: 8px;
  transition: background-color 140ms ease, transform 140ms ease;
}

.hero-read-more:hover {
  background: var(--zh-accent-soft);
  transform: translateX(2px);
}

/* 右侧月历打卡卡片 */
.calendar-card {
  padding: 20px 20px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.cal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.cal-nav {
  display: flex;
  align-items: center;
  gap: 6px;
}

.cal-head-right {
  display: flex;
  align-items: center;
  gap: 6px;
}

.cal-today-btn {
  padding: 3px 8px;
  border-radius: 999px;
  border: 1px solid var(--zh-border);
  background: var(--zh-field);
  color: var(--zh-ink-secondary);
  font-size: 11px;
  font-weight: 600;
}

.cal-today-btn:hover {
  border-color: var(--zh-accent);
  color: var(--zh-accent-deep);
}

.cal-step {
  width: 26px;
  height: 26px;
  border-radius: 8px;
  border: 1px solid var(--zh-border);
  background: var(--zh-field);
  color: var(--zh-ink-secondary);
  display: grid;
  place-items: center;
}

.cal-step:hover {
  background: var(--zh-hover);
  color: var(--zh-ink);
}

.cal-title {
  font-size: 14.5px;
  font-weight: 700;
  color: var(--zh-ink);
}

.streak-pill {
  padding: 3px 9px;
  border-radius: 999px;
  background: var(--zh-accent-soft);
  color: var(--zh-accent-deep);
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
}

.cal-weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  text-align: center;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--zh-muted);
}

.cal-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 6px;
}

.cal-empty {
  height: 36px;
}

.cal-cell {
  position: relative;
  height: 36px;
  border-radius: 10px;
  border: 1px solid transparent;
  background: var(--zh-tile-muted);
  color: var(--zh-ink-secondary);
  font-size: 12.5px;
  font-weight: 600;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  transition: transform 130ms ease, background-color 140ms ease, border-color 140ms ease;
}

.cal-cell:hover {
  transform: translateY(-1px);
  border-color: var(--zh-accent);
}

.cal-cell.lv-1 { background: var(--zh-heat-1); color: var(--zh-ink); }
.cal-cell.lv-2 { background: var(--zh-heat-2); color: var(--zh-ink); }
.cal-cell.lv-3 { background: var(--zh-heat-3); color: #ffffff; }
.cal-cell.lv-4 { background: var(--zh-heat-4); color: #ffffff; }

.cal-cell.is-future {
  background: transparent;
  border-color: var(--zh-border);
  color: var(--zh-subtle);
}

.cal-cell.is-today {
  background: var(--zh-accent) !important;
  color: var(--zh-on-accent) !important;
  box-shadow: 0 6px 14px -3px rgba(82, 163, 102, 0.45);
}

.cal-dot {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.78;
}

.cal-legend {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 11.5px;
  color: var(--zh-muted);
}

.cal-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.lg-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}
.lg-dot.deep { background: var(--zh-heat-4); }
.lg-dot.note { background: var(--zh-heat-2); }
.lg-dot.empty { background: var(--zh-tile-muted); border: 1px solid var(--zh-border-strong); }

.cal-foot {
  margin-top: auto;
  padding-top: 10px;
  border-top: 1px solid var(--zh-divider);
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--zh-muted);
}

/* 底部 4 列卡片 */
.bottom-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.topic-card {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  cursor: pointer;
}

.topic-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.topic-icon {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: var(--zh-field);
  color: var(--zh-accent);
  display: grid;
  place-items: center;
}

.topic-card-kicker {
  font-size: 11.5px;
  color: var(--zh-muted);
  margin-top: 2px;
}

.topic-card-title {
  font-size: 15px;
  font-weight: 700;
  color: var(--zh-ink);
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.topic-card-desc {
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--zh-ink-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.topic-card-tags {
  margin-top: auto;
  padding-top: 6px;
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.mini-tag {
  font-size: 11.5px;
  color: var(--zh-accent-deep);
  font-weight: 500;
}

/* 专注计时卡 */
.focus-card {
  padding: 18px;
  background: linear-gradient(145deg, var(--zh-accent-soft), var(--zh-panel) 85%);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.promo-top, .promo-timer-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.promo-icon {
  width: 30px;
  height: 30px;
  border-radius: 10px;
  background: var(--zh-panel);
  color: var(--zh-accent-deep);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.promo-link-btn, .promo-clock {
  border: none;
  background: transparent;
  padding: 0;
  white-space: nowrap;
  color: var(--zh-accent-deep);
  font-weight: 600;
  font-size: 12px;
}

.promo-kicker {
  flex: 1;
  font-size: 14px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.promo-clock { font-size: 30px; color: var(--zh-ink); letter-spacing: -.025em; }
.promo-clock:hover { color: var(--zh-accent-deep); }
.focus-state { color: var(--zh-muted); font-size: 12px; white-space: nowrap; }
.promo-play-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 36px;
  border: none;
  border-radius: 11px;
  background: var(--zh-accent);
  color: var(--zh-on-accent);
  font-size: 13px;
  font-weight: 600;
}
.promo-play-btn:hover { background: var(--zh-accent-hover); }

.promo-desc {
  font-size: 12px;
  line-height: 1.55;
  color: var(--zh-ink-secondary);
}

.promo-copy-pill {
  margin-top: auto;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 11px;
  background: var(--zh-panel);
  border: 1px solid var(--zh-border);
  font-size: 11.5px;
  color: var(--zh-ink-secondary);
  box-shadow: 0 4px 12px -4px rgba(34, 46, 112, 0.14);
}

.promo-copy-pill:hover:not(:disabled) {
  color: var(--zh-ink);
}

.promo-pill-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--zh-font-mono);
}

.space-overview-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 10px 14px;
  border-radius: 14px;
  background: var(--zh-panel);
  border: 1px solid var(--zh-border);
}

.space-badge-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid var(--zh-accent-ring);
  background: var(--zh-accent-soft);
  color: var(--zh-accent-deep);
  font-size: 12px;
  font-weight: 600;
}

.space-metrics {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.space-metric-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--zh-border);
  background: var(--zh-field);
  color: var(--zh-ink-secondary);
  font-size: 12px;
  transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
}

.space-metric-chip:hover {
  border-color: var(--zh-accent-ring);
  color: var(--zh-ink);
}

.space-metric-chip.warn {
  border-color: rgba(217, 119, 6, 0.35);
  background: rgba(245, 158, 11, 0.1);
  color: var(--zh-warning);
}

.inline-conflict-link {
  border: none;
  background: transparent;
  padding: 0 2px;
  color: var(--zh-warning);
  font-size: inherit;
  font-weight: 600;
  cursor: pointer;
}

.inline-conflict-link:hover {
  text-decoration: underline;
}

.cal-title-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border: 1px solid transparent;
  border-radius: 9px;
  background: transparent;
  font-size: 16px;
  font-weight: 700;
  color: var(--zh-ink);
  transition: background-color 140ms ease, border-color 140ms ease;
}

.cal-title-btn:hover,
.cal-title-btn.active {
  background: var(--zh-accent-soft);
  border-color: var(--zh-accent-ring);
  color: var(--zh-accent-deep);
}

.ym-picker-card {
  margin-bottom: 12px;
  padding: 12px;
  border-radius: 14px;
  background: var(--zh-field);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ym-year-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13.5px;
  color: var(--zh-ink);
}

.ym-months-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}

.ym-month-btn {
  height: 30px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: var(--zh-panel);
  color: var(--zh-ink-secondary);
  font-size: 12px;
  font-weight: 500;
}

.ym-month-btn:hover {
  border-color: var(--zh-accent-ring);
  color: var(--zh-ink);
}

.ym-month-btn.active {
  background: var(--zh-accent);
  color: var(--zh-on-accent);
  font-weight: 700;
}

.cal-jump-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}

.cal-jump-input {
  flex: 1;
  height: 32px;
  font-size: 12px;
  padding: 0 10px;
}

.cal-jump-ok {
  height: 32px;
  padding: 0 12px;
  font-size: 12px;
}

.cal-cell.is-outside {
  opacity: 0.42;
}

.cal-cell.is-selected {
  outline: 2px solid var(--zh-accent);
  outline-offset: -2px;
  animation: zh-check-pop 240ms var(--zh-ease-tactile);
}

.cal-cell:active {
  transform: scale(0.92);
}

.action-row.done .custom-check {
  animation: zh-check-pop 280ms var(--zh-ease-tactile);
}

.cal-selected-box {
  margin-top: 12px;
  padding: 12px;
  border-radius: 12px;
  background: var(--zh-field);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.cal-selected-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--zh-ink-secondary);
}

.cal-selected-head strong {
  color: var(--zh-ink);
}

.cal-selected-actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.cal-mini-btn {
  flex: 1;
  min-width: 90px;
  height: 28px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid var(--zh-border);
  background: var(--zh-panel);
  color: var(--zh-ink-secondary);
  font-size: 12px;
  font-weight: 500;
}

.cal-mini-btn.primary {
  background: var(--zh-accent-soft);
  border-color: var(--zh-accent-ring);
  color: var(--zh-accent-deep);
}

@media (max-width: 1220px) {
  .bottom-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 1024px) {
  .hero-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .bottom-grid {
    grid-template-columns: 1fr;
  }
  .hero-card {
    padding: 20px;
  }
}
</style>
