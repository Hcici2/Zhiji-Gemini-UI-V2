<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ZhIcon from '../components/ZhIcon.vue'
import EmptyState from '../components/EmptyState.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { getDaysInMonth, parseLocalDate } from '../utils/date'
import type { ReviewPeriod, ReviewTopic } from '../types'

const store = useZhijiStore()

const homeFilter = ref<ReviewPeriod | '全部'>('全部')
const filterOptions: (ReviewPeriod | '全部')[] = ['全部', '日复盘', '周复盘', '月度总结', '年度复盘']

// 动态初始化为当前真实本地年月（UI-01 修复）
const initDate = parseLocalDate(store.todayStr.value)
const calYear = ref(initDate.getFullYear())
const calMonth = ref(initDate.getMonth() + 1)
const weekdays = ['一', '二', '三', '四', '五', '六', '日']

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

const calendarCells = computed(() => {
  const firstDate = new Date(calYear.value, calMonth.value - 1, 1, 12, 0, 0)
  const startOffset = (firstDate.getDay() + 6) % 7
  const daysInMonth = getDaysInMonth(calYear.value, calMonth.value)
  const today = store.todayStr.value
  const cells: {
    key: string
    day: number | null
    level: 0 | 1 | 2 | 3 | 4
    isToday: boolean
    isFuture: boolean
    reviewCount: number
    reviewId?: string
  }[] = []

  for (let i = 0; i < startOffset; i++) {
    cells.push({
      key: `empty-${i}`,
      day: null,
      level: 0,
      isToday: false,
      isFuture: false,
      reviewCount: 0
    })
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${calYear.value}-${String(calMonth.value).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    const dayReviews = store.reviewsByDate.value.get(dateStr) ?? []
    cells.push({
      key: dateStr,
      day: d,
      level: store.getDateActivityLevel(dateStr),
      isToday: dateStr === today,
      isFuture: dateStr > today,
      reviewCount: dayReviews.length,
      reviewId: dayReviews[0]?.id
    })
  }
  return cells
})

const monthCheckedCount = computed(() =>
  calendarCells.value.filter(c => c.day !== null && c.reviewCount > 0).length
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
}

function onClickDay(cell: { key: string; day: number | null; reviewId?: string }) {
  if (!cell.day) return
  if (cell.reviewId) {
    store.openReviewDetail(cell.reviewId)
  } else {
    store.openNewReviewModal({ date: cell.key })
  }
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
          已沉淀 <strong>{{ store.reviews.value.length }}</strong> 篇复盘 ·
          待办 <strong>{{ store.pendingActionsCount.value }}</strong> 项 ·
          今日有效专注 <strong>{{ store.todayFocusMinutes.value }}</strong> 分钟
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
            <h3 class="cal-title tnum">{{ calYear }}.{{ String(calMonth).padStart(2, '0') }}</h3>
            <button type="button" class="cal-step" aria-label="下个月" @click="shiftMonth(1)">
              <ZhIcon name="chevron-right" :size="15" />
            </button>
          </div>
          <div class="cal-head-right">
            <button v-if="!isCurrentTodayMonth" type="button" class="cal-today-btn" @click="jumpBackToday">
              回今天
            </button>
            <span class="streak-pill tnum">
              {{ store.streaks.value.current > 0 ? `连续 ${store.streaks.value.current} 天` : '今日待打卡' }}
            </span>
          </div>
        </div>

        <div class="cal-weekdays">
          <span v-for="w in weekdays" :key="w">{{ w }}</span>
        </div>

        <div class="cal-grid">
          <template v-for="cell in calendarCells" :key="cell.key">
            <span v-if="cell.day === null" class="cal-empty" />
            <button
              v-else
              type="button"
              class="cal-cell tnum"
              :class="[
                `lv-${cell.level}`,
                {
                  'is-today': cell.isToday,
                  'is-future': cell.isFuture,
                  'has-review': cell.reviewCount > 0
                }
              ]"
              :title="cell.reviewCount > 0 ? `${cell.key}：共 ${cell.reviewCount} 篇复盘，点击阅读` : `${cell.key}：点击补写复盘`"
              @click="onClickDay(cell)"
            >
              <span class="cal-num">{{ cell.day }}</span>
              <i v-if="cell.reviewCount > 0" class="cal-dot" />
            </button>
          </template>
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

    <!-- 底部 4 栏精选卡片（3 张主题速览 + 1 张蓝紫弥散渐变专注与快捷卡） -->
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

      <!-- 第 4 张：蓝紫弥散渐变快捷专注卡 -->
      <article class="zh-card promo-lavender-card">
        <div class="promo-top">
          <span class="promo-icon">
            <ZhIcon name="timer" :size="18" />
          </span>
          <button type="button" class="promo-link-btn" @click="store.navigateTo('focus')">
            待办与专注 →
          </button>
        </div>
        <div class="promo-kicker">专注计时 · Quick Focus</div>
        <div class="promo-timer-row">
          <span class="promo-clock tnum">{{ focusFormatted }}</span>
          <button type="button" class="promo-play-btn" @click="store.toggleStartOrPauseTimer()">
            <ZhIcon :name="store.activeTimer.value.running ? 'pause' : 'play'" :size="14" />
            <span>{{ store.activeTimer.value.running ? '暂停' : store.activeTimer.value.paused ? '继续' : '开始专注' }}</span>
          </button>
        </div>
        <p class="promo-desc tnum">
          今日已完成 <strong>{{ store.todayFocusSessionsCount.value }}</strong> 次计时（共 {{ store.todayFocusMinutes.value }} 分钟），切页不中断。
        </p>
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
  transition: all 140ms ease;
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

/* 蓝紫弥散渐变卡 */
.promo-lavender-card {
  padding: 20px;
  background: var(--zh-grad-lavender);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.promo-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.promo-icon {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.72);
  color: #4f5bd5;
  display: grid;
  place-items: center;
}

[data-theme="dark"] .promo-icon {
  background: rgba(255, 255, 255, 0.1);
  color: #a8b4ff;
}

.promo-link-btn {
  border: none;
  background: transparent;
  font-size: 12px;
  font-weight: 600;
  color: #4f5bd5;
}

[data-theme="dark"] .promo-link-btn {
  color: #b7c1ff;
}

.promo-kicker {
  font-size: 12px;
  font-weight: 600;
  color: var(--zh-ink);
}

.promo-timer-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: 2px 0;
}

.promo-clock {
  font-size: 24px;
  font-weight: 700;
  color: var(--zh-ink);
  letter-spacing: -0.02em;
}

.promo-play-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 12px;
  border: none;
  border-radius: 999px;
  background: var(--zh-accent);
  color: var(--zh-on-accent);
  font-size: 12px;
  font-weight: 600;
  box-shadow: 0 4px 12px -2px rgba(82, 163, 102, 0.4);
}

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
