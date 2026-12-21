<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ZhIcon from '../components/ZhIcon.vue'
import EmptyState from '../components/EmptyState.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import type { ReviewPeriod, ReviewTopic } from '../types'

const store = useZhijiStore()

const currentPage = ref(1)
const pageSize = 6

const periodTabs: (ReviewPeriod | '全部')[] = ['全部', '日复盘', '周复盘', '月度总结', '年度复盘']
const topicOptions: (ReviewTopic | '全部')[] = ['全部', '项目复盘', '读书笔记', '思维模型', '生活实验', '收集箱']

const filters = store.reviewFilters

const filteredReviews = computed(() => {
  const q = filters.value.keyword.trim().toLowerCase()
  const list = store.reviews.value.filter(r => {
    if (filters.value.topic !== '全部' && r.topic !== filters.value.topic) return false
    if (filters.value.period !== '全部' && r.period !== filters.value.period) return false
    if (filters.value.tag && !r.tags.includes(filters.value.tag)) return false
    if (q) {
      const hay = `${r.title} ${r.excerpt} ${r.insight} ${r.tags.join(' ')}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })

  return [...list].sort((a, b) => {
    if (a.pinned && !b.pinned) return -1
    if (!a.pinned && b.pinned) return 1
    if (filters.value.sortBy === 'oldest') return a.date.localeCompare(b.date)
    if (filters.value.sortBy === 'readMinutes') return b.readMinutes - a.readMinutes
    return b.date.localeCompare(a.date)
  })
})

watch(
  filters,
  () => {
    currentPage.value = 1
  },
  { deep: true }
)

const totalPages = computed(() => Math.max(1, Math.ceil(filteredReviews.value.length / pageSize)))

const paginatedReviews = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return filteredReviews.value.slice(start, start + pageSize)
})

const groupedTimeline = computed(() => {
  const map = new Map<string, typeof filteredReviews.value>()
  for (const r of filteredReviews.value) {
    const monthKey = `${r.date.slice(0, 4)} 年 ${Number(r.date.slice(5, 7))} 月`
    if (!map.has(monthKey)) map.set(monthKey, [])
    map.get(monthKey)!.push(r)
  }
  return [...map.entries()]
})

function periodBadgeClass(period: ReviewPeriod) {
  if (period === '周复盘') return 'zh-pill-green'
  if (period === '日复盘') return 'zh-pill-teal'
  if (period === '月度总结') return 'zh-pill-purple'
  return 'zh-pill-amber'
}

function periodCount(p: ReviewPeriod | '全部') {
  if (p === '全部') return store.reviews.value.length
  return store.periodCounts.value[p] ?? 0
}

function resetFilters() {
  filters.value.keyword = ''
  filters.value.period = '全部'
  filters.value.topic = '全部'
  filters.value.tag = ''
}
</script>

<template>
  <div class="page-library">
    <!-- 顶部标题与本地视图切换（不再重复全局搜索与新建主按钮） -->
    <header class="page-header">
      <div>
        <h1 class="page-title">
          {{ filters.topic === '全部' ? '个人复盘' : `个人复盘 · ${filters.topic}` }}
        </h1>
        <p class="page-subtitle tnum">
          沉淀每日、每周、每月与年度反思 · 当前结果 <strong>{{ filteredReviews.length }}</strong> / {{ store.reviews.value.length }} 篇
        </p>
      </div>

      <div class="header-tools">
        <div class="inline-search">
          <ZhIcon name="search" :size="15" />
          <input
            v-model="filters.keyword"
            type="search"
            placeholder="在复盘中筛选标题或正文…"
            aria-label="在个人复盘中筛选"
          />
        </div>

        <!-- 三视图切换：卡片 / 列表 / 时间轴 -->
        <div class="view-switcher" role="group" aria-label="视图切换">
          <button
            type="button"
            :class="{ active: store.libraryDisplayMode.value === 'grid' }"
            @click="store.libraryDisplayMode.value = 'grid'"
          >
            <ZhIcon name="grid" :size="14" />
            <span>卡片</span>
          </button>
          <button
            type="button"
            :class="{ active: store.libraryDisplayMode.value === 'list' }"
            @click="store.libraryDisplayMode.value = 'list'"
          >
            <ZhIcon name="list" :size="14" />
            <span>列表</span>
          </button>
          <button
            type="button"
            :class="{ active: store.libraryDisplayMode.value === 'timeline' }"
            @click="store.libraryDisplayMode.value = 'timeline'"
          >
            <ZhIcon name="timeline" :size="14" />
            <span>时间轴</span>
          </button>
        </div>
      </div>
    </header>

    <!-- 筛选栏 -->
    <div class="filter-bar">
      <div class="period-tabs">
        <button
          v-for="p in periodTabs"
          :key="p"
          type="button"
          class="zh-filter-chip"
          :class="{ active: filters.period === p }"
          @click="filters.period = p"
        >
          <span>{{ p }}</span>
          <span class="chip-count">{{ periodCount(p) }}</span>
        </button>

        <button
          v-if="filters.tag"
          type="button"
          class="active-tag-pill"
          @click="filters.tag = ''"
        >
          <span>#{{ filters.tag }}</span>
          <ZhIcon name="close" :size="12" />
        </button>
      </div>

      <div class="filter-selects">
        <label class="select-pill">
          <span>排序：</span>
          <select v-model="filters.sortBy">
            <option value="latest">最新发布</option>
            <option value="oldest">最早发布</option>
            <option value="readMinutes">阅读时长</option>
          </select>
        </label>
        <label class="select-pill">
          <span>主题：</span>
          <select v-model="filters.topic">
            <option v-for="t in topicOptions" :key="t" :value="t">{{ t === '全部' ? '全部主题' : t }}</option>
          </select>
        </label>
      </div>
    </div>

    <!-- 空状态 -->
    <EmptyState
      v-if="filteredReviews.length === 0"
      icon="calendar"
      :title="store.reviews.value.length === 0 ? '个人复盘还是空的' : '没有符合当前筛选条件的复盘'"
      :description="store.reviews.value.length === 0 ? '写下你的第一篇每日或周度复盘，系统会自动为你串联日历与成长记录。' : '你可以逐项清除筛选条件，或直接新建一篇新复盘。'"
    >
      <template #actions>
        <button v-if="store.reviews.value.length > 0" type="button" class="zh-btn-soft" @click="resetFilters">
          清除全部筛选
        </button>
        <button type="button" class="zh-btn-primary" @click="store.openNewReviewModal({ topic: filters.topic === '全部' ? undefined : filters.topic })">
          <ZhIcon name="plus" :size="15" />
          <span>写新复盘</span>
        </button>
      </template>
    </EmptyState>

    <!-- 视图 1：3 列卡片网格 -->
    <section v-else-if="store.libraryDisplayMode.value === 'grid'" class="cards-grid">
      <article
        v-for="item in paginatedReviews"
        :key="item.id"
        class="zh-card zh-card-interactive review-card"
        :class="{ pinned: item.pinned }"
        @click="store.openReviewDetail(item.id)"
      >
        <div class="card-top">
          <span class="zh-pill" :class="periodBadgeClass(item.period)">
            <ZhIcon v-if="item.pinned" name="pin" :size="11" />
            <span>{{ item.pinned ? `置顶 · ${item.period}` : item.period }}</span>
          </span>
          <span class="card-date tnum">{{ item.date.replace(/-/g, '.') }}</span>
        </div>

        <h2 class="card-title">{{ item.title }}</h2>
        <p class="card-excerpt">{{ item.excerpt }}</p>

        <div class="card-tags">
          <button
            v-for="tag in item.tags.slice(0, 3)"
            :key="tag"
            type="button"
            class="tag-chip"
            @click.stop="filters.tag = tag"
          >
            #{{ tag }}
          </button>
        </div>

        <div class="card-foot tnum">
          <span class="meta-item"><ZhIcon name="clock" :size="13" /> {{ item.readMinutes }} 分钟 · {{ item.wordCount }} 字</span>
          <span class="meta-item">
            <ZhIcon name="check-square" :size="13" />
            {{ item.actions.filter(a => a.done).length }}/{{ item.actions.length }}
          </span>
        </div>
      </article>
    </section>

    <!-- 视图 2：紧凑列表 -->
    <section v-else-if="store.libraryDisplayMode.value === 'list'" class="list-stack">
      <article
        v-for="item in paginatedReviews"
        :key="item.id"
        class="zh-card zh-card-interactive list-row"
        @click="store.openReviewDetail(item.id)"
      >
        <div class="list-main">
          <div class="list-badges">
            <span class="zh-pill" :class="periodBadgeClass(item.period)">{{ item.period }}</span>
            <span class="zh-pill zh-pill-neutral">{{ item.topic }}</span>
            <span v-if="item.pinned" class="zh-pill zh-pill-green">置顶</span>
            <span class="card-date tnum">{{ item.date }}</span>
          </div>
          <h2 class="list-title">{{ item.title }}</h2>
          <p class="list-excerpt">{{ item.excerpt }}</p>
        </div>
        <div class="list-side">
          <div class="list-stat tnum">{{ item.wordCount }} 字 · {{ item.readMinutes }} 分钟</div>
          <div class="list-btns">
            <button type="button" class="zh-icon-btn" title="置顶/取消置顶" @click.stop="store.togglePinReview(item.id)">
              <ZhIcon name="pin" :size="15" />
            </button>
            <button type="button" class="zh-icon-btn" title="编辑复盘" @click.stop="store.openEditReviewModal(item.id)">
              <ZhIcon name="pen" :size="15" />
            </button>
          </div>
        </div>
      </article>
    </section>

    <!-- 视图 3：时间轴 -->
    <section v-else class="timeline-wrap">
      <div v-for="[monthLabel, items] in groupedTimeline" :key="monthLabel" class="timeline-group">
        <div class="timeline-month">{{ monthLabel }}</div>
        <div class="timeline-items">
          <article
            v-for="item in items"
            :key="item.id"
            class="timeline-item"
            @click="store.openReviewDetail(item.id)"
          >
            <div class="timeline-rail">
              <span class="timeline-dot" />
            </div>
            <div class="zh-card zh-card-interactive timeline-card">
              <div class="timeline-head">
                <span class="card-date tnum">{{ item.date }}</span>
                <span class="zh-pill" :class="periodBadgeClass(item.period)">{{ item.period }}</span>
                <span class="zh-pill zh-pill-neutral">{{ item.topic }}</span>
              </div>
              <h3>{{ item.title }}</h3>
              <p>{{ item.insight || item.excerpt }}</p>
            </div>
          </article>
        </div>
      </div>
    </section>

    <!-- 分页器 -->
    <footer v-if="filteredReviews.length > 0 && store.libraryDisplayMode.value !== 'timeline'" class="pagination-bar">
      <span class="pagination-info tnum">
        显示 {{ (currentPage - 1) * pageSize + 1 }} - {{ Math.min(currentPage * pageSize, filteredReviews.length) }} 篇 · 共 {{ filteredReviews.length }} 篇
      </span>
      <div class="pagination-controls">
        <button type="button" class="page-btn" :disabled="currentPage <= 1" @click="currentPage--">
          <ZhIcon name="chevron-left" :size="14" />
        </button>
        <button
          v-for="n in totalPages"
          :key="n"
          type="button"
          class="page-btn tnum"
          :class="{ active: currentPage === n }"
          @click="currentPage = n"
        >
          {{ n }}
        </button>
        <button type="button" class="page-btn" :disabled="currentPage >= totalPages" @click="currentPage++">
          <ZhIcon name="chevron-right" :size="14" />
        </button>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.page-library {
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
  line-height: 1.25;
}

.page-subtitle {
  margin-top: 4px;
  font-size: 13px;
  color: var(--zh-muted);
}

.header-tools {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.inline-search {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  width: 220px;
  padding: 0 12px;
  border-radius: var(--zh-radius-md);
  background: var(--zh-panel);
  border: 1px solid var(--zh-border);
  color: var(--zh-muted);
  box-shadow: var(--zh-shadow-xs);
}

.inline-search input {
  border: none;
  outline: none;
  background: transparent;
  width: 100%;
  font-size: 13px;
  color: var(--zh-ink);
}

.view-switcher {
  display: inline-flex;
  padding: 3px;
  border-radius: var(--zh-radius-md);
  background: var(--zh-field);
  border: 1px solid var(--zh-border);
  gap: 2px;
}

.view-switcher button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 10px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--zh-muted);
  font-size: 12.5px;
  font-weight: 500;
}

.view-switcher button.active {
  background: var(--zh-panel);
  color: var(--zh-accent-deep);
  font-weight: 600;
  box-shadow: var(--zh-shadow-xs);
}

.filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.period-tabs {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.active-tag-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid var(--zh-accent);
  background: var(--zh-accent-soft);
  color: var(--zh-accent-deep);
  font-size: 12.5px;
  font-weight: 600;
}

.filter-selects {
  display: flex;
  align-items: center;
  gap: 8px;
}

.select-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 34px;
  padding: 0 12px;
  border-radius: 10px;
  background: var(--zh-panel);
  border: 1px solid var(--zh-border);
  font-size: 12.5px;
  color: var(--zh-muted);
}

.select-pill select {
  border: none;
  outline: none;
  background: transparent;
  color: var(--zh-ink);
  font-weight: 600;
  font-size: 12.5px;
  cursor: pointer;
}

.select-pill option {
  background: var(--zh-panel);
  color: var(--zh-ink);
}

.cards-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}

.review-card {
  padding: 22px;
  display: flex;
  flex-direction: column;
  gap: 11px;
  cursor: pointer;
  min-height: 236px;
}

.review-card.pinned {
  background: var(--zh-grad-hero);
}

.card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.card-date {
  font-size: 12px;
  color: var(--zh-muted);
}

.card-title {
  font-size: 16.5px;
  font-weight: 700;
  line-height: 1.4;
  color: var(--zh-ink);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-excerpt {
  font-size: 13px;
  line-height: 1.65;
  color: var(--zh-ink-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.tag-chip {
  padding: 3px 9px;
  border-radius: 999px;
  border: none;
  background: var(--zh-field);
  color: var(--zh-ink-secondary);
  font-size: 11.5px;
  font-weight: 500;
}

.tag-chip:hover {
  background: var(--zh-accent-soft);
  color: var(--zh-accent-deep);
}

.card-foot {
  margin-top: auto;
  padding-top: 10px;
  border-top: 1px solid var(--zh-divider);
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--zh-muted);
}

.meta-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.list-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.list-row {
  padding: 18px 22px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  cursor: pointer;
}

.list-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.list-badges {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.list-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--zh-ink);
}

.list-excerpt {
  font-size: 13px;
  color: var(--zh-ink-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.list-side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 10px;
  flex-shrink: 0;
}

.list-stat {
  font-size: 12px;
  color: var(--zh-muted);
}

.list-btns {
  display: flex;
  gap: 6px;
}

.timeline-wrap {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.timeline-month {
  font-size: 15px;
  font-weight: 700;
  color: var(--zh-ink);
  margin-bottom: 12px;
}

.timeline-items {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.timeline-item {
  display: flex;
  gap: 16px;
  cursor: pointer;
}

.timeline-rail {
  width: 18px;
  display: flex;
  flex-direction: column;
  align-items: center;
  position: relative;
}

.timeline-rail::after {
  content: '';
  position: absolute;
  top: 20px;
  bottom: -18px;
  width: 2px;
  background: var(--zh-divider);
}

.timeline-item:last-child .timeline-rail::after {
  display: none;
}

.timeline-dot {
  width: 12px;
  height: 12px;
  margin-top: 14px;
  border-radius: 50%;
  background: var(--zh-accent);
  box-shadow: 0 0 0 4px var(--zh-accent-soft);
  z-index: 1;
}

.timeline-card {
  flex: 1;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.timeline-head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.timeline-card h3 {
  font-size: 16px;
  font-weight: 700;
  color: var(--zh-ink);
}

.timeline-card p {
  font-size: 13px;
  color: var(--zh-ink-secondary);
}

.pagination-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 6px;
  flex-wrap: wrap;
  gap: 12px;
}

.pagination-info {
  font-size: 12.5px;
  color: var(--zh-muted);
}

.pagination-controls {
  display: flex;
  align-items: center;
  gap: 6px;
}

.page-btn {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  border: 1px solid var(--zh-border);
  background: var(--zh-panel);
  color: var(--zh-ink-secondary);
  font-size: 13px;
  font-weight: 600;
  display: grid;
  place-items: center;
}

.page-btn:hover:not(:disabled) {
  background: var(--zh-hover);
  color: var(--zh-ink);
}

.page-btn.active {
  background: var(--zh-accent);
  border-color: var(--zh-accent);
  color: var(--zh-on-accent);
  box-shadow: 0 4px 12px -3px rgba(82, 163, 102, 0.4);
}

@media (max-width: 1120px) {
  .cards-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 680px) {
  .cards-grid {
    grid-template-columns: 1fr;
  }
  .inline-search {
    width: 100%;
  }
  .list-row {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
