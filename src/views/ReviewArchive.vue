<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ZhIcon from '../components/ZhIcon.vue'
import ZhSelect from '../components/ZhSelect.vue'
import ZhDatePicker from '../components/ZhDatePicker.vue'
import EmptyState from '../components/EmptyState.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import type { DateRangePreset, ReviewPeriod, ReviewTopic } from '../types'
import { shiftDateStr } from '../utils/date'

const store = useZhijiStore()

const currentPage = ref(1)
const pageSize = 6

const periodTabs: (ReviewPeriod | '全部')[] = ['全部', '日复盘', '周复盘', '月度总结', '年度复盘']
const topicOptions: (ReviewTopic | '全部')[] = ['全部', '项目复盘', '读书笔记', '思维模型', '生活实验', '收集箱']
const sortSelectOptions = [
  { value: 'latest', label: '最新发布' },
  { value: 'oldest', label: '最早发布' },
  { value: 'updated', label: '最近修改' },
  { value: 'title', label: '标题排序' },
  { value: 'readMinutes', label: '阅读时长' }
]
const topicSelectOptions = topicOptions.map(t => ({
  value: t,
  label: t === '全部' ? '全部主题' : t
}))
const datePresets: { key: DateRangePreset; label: string }[] = [
  { key: 'all', label: '不限日期' },
  { key: 'today', label: '今天' },
  { key: '7d', label: '近 7 天' },
  { key: '30d', label: '近 30 天' },
  { key: 'month', label: '本月' },
  { key: 'custom', label: '自定义' }
]

const filters = store.reviewFilters
const customPickerOpen = ref(false)
const draftDateFrom = ref(filters.value.dateFrom || '')
const draftDateTo = ref(filters.value.dateTo || '')
const customDateError = ref('')
const saveFilterName = ref('')
const showSaveFilterBox = ref(false)
const mobileFiltersOpen = ref(false)
const desktopFiltersOpen = ref(false)
const mobileSearchOpen = ref(false)

function toggleMobileSearch() {
  const next = !mobileSearchOpen.value
  mobileSearchOpen.value = next
  if (next) mobileFiltersOpen.value = false
}

function toggleMobileFilters() {
  const next = !mobileFiltersOpen.value
  mobileFiltersOpen.value = next
  if (next) mobileSearchOpen.value = false
}

const activeFilterCount = computed(() => {
  let c = 0
  if (filters.value.period !== '全部') c++
  if (filters.value.topic !== '全部') c++
  if (filters.value.tag) c++
  if (filters.value.dateFrom || filters.value.dateTo) c++
  if (filters.value.sortBy !== 'latest') c++
  return c
})

const reviewSavedFilters = computed(() =>
  [...store.savedFilters.value]
    .filter(f => f.scope === 'reviews')
    .sort((a, b) => (a.pinned === b.pinned ? a.order - b.order : a.pinned ? -1 : 1))
)

function selectDatePreset(preset: DateRangePreset) {
  if (preset === 'custom') {
    draftDateFrom.value = filters.value.dateFrom || shiftDateStr(store.todayStr.value, -30)
    draftDateTo.value = filters.value.dateTo || store.todayStr.value
    customDateError.value = ''
    customPickerOpen.value = true
    return
  }
  customPickerOpen.value = false
  filters.value.datePreset = preset
  if (preset === 'all') {
    filters.value.dateFrom = ''
    filters.value.dateTo = ''
  } else if (preset === 'today') {
    filters.value.dateFrom = store.todayStr.value
    filters.value.dateTo = store.todayStr.value
  } else if (preset === '7d') {
    filters.value.dateFrom = shiftDateStr(store.todayStr.value, -6)
    filters.value.dateTo = store.todayStr.value
  } else if (preset === '30d') {
    filters.value.dateFrom = shiftDateStr(store.todayStr.value, -29)
    filters.value.dateTo = store.todayStr.value
  } else if (preset === 'month') {
    filters.value.dateFrom = `${store.todayStr.value.slice(0, 7)}-01`
    filters.value.dateTo = store.todayStr.value
  }
}

function applyCustomDateRange() {
  if (!draftDateFrom.value || !draftDateTo.value) {
    customDateError.value = '请同时选择开始与结束日期'
    return
  }
  if (draftDateFrom.value > draftDateTo.value) {
    customDateError.value = '开始日期不能晚于结束日期，请调整后重试'
    return
  }
  filters.value.datePreset = 'custom'
  filters.value.dateFrom = draftDateFrom.value
  filters.value.dateTo = draftDateTo.value
  customDateError.value = ''
  customPickerOpen.value = false
}

function saveCurrentAsFilter() {
  const name = saveFilterName.value.trim()
  if (!name) return
  store.saveSearchFilter({
    name,
    scope: 'reviews',
    keyword: filters.value.keyword,
    category: filters.value.topic,
    tags: filters.value.tag ? [filters.value.tag] : [],
    datePreset: filters.value.datePreset || 'all',
    dateFrom: filters.value.dateFrom || '',
    dateTo: filters.value.dateTo || '',
    sortBy: filters.value.sortBy,
    pinned: false
  })
  saveFilterName.value = ''
  showSaveFilterBox.value = false
  store.showToast(`已保存常用筛选「${name}」`, 'success')
}

function applySavedFilter(id: string) {
  const f = store.savedFilters.value.find(item => item.id === id)
  if (!f) return
  filters.value.keyword = f.keyword
  filters.value.topic = (topicOptions.includes(f.category as ReviewTopic | '全部') ? f.category : '全部') as ReviewTopic | '全部'
  filters.value.tag = f.tags[0] || ''
  filters.value.datePreset = f.datePreset
  filters.value.dateFrom = f.dateFrom
  filters.value.dateTo = f.dateTo
  if (f.sortBy === 'latest' || f.sortBy === 'oldest' || f.sortBy === 'readMinutes' || f.sortBy === 'updated' || f.sortBy === 'title') {
    filters.value.sortBy = f.sortBy
  }
  store.showToast(`已套用筛选「${f.name}」`, 'info')
}

const filteredReviews = computed(() => {
  const q = filters.value.keyword.trim().toLowerCase()
  const from = filters.value.dateFrom || ''
  const to = filters.value.dateTo || ''
  const list = store.reviews.value.filter(r => {
    if (filters.value.topic !== '全部' && r.topic !== filters.value.topic) return false
    if (filters.value.period !== '全部' && r.period !== filters.value.period) return false
    if (filters.value.tag && !r.tags.includes(filters.value.tag)) return false
    if (from && r.date < from) return false
    if (to && r.date > to) return false
    if (q) {
      const sectionText = r.sections
        .map(s => `${s.heading} ${s.paragraphs.join(' ')} ${(s.subitems ?? []).map(sub => `${sub.title} ${sub.body}`).join(' ')}`)
        .join(' ')
      const hay = `${r.title} ${r.excerpt} ${r.insight} ${r.tags.join(' ')} ${sectionText}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })

  return [...list].sort((a, b) => {
    if (a.pinned && !b.pinned) return -1
    if (!a.pinned && b.pinned) return 1
    if (filters.value.sortBy === 'oldest') return a.date.localeCompare(b.date)
    if (filters.value.sortBy === 'updated') return (b.updatedAt || b.date).localeCompare(a.updatedAt || a.date)
    if (filters.value.sortBy === 'title') return a.title.localeCompare(b.title, 'zh-CN')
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
watch(totalPages, pages => { currentPage.value = Math.min(currentPage.value,pages) })
function preview(item:{title:string;excerpt:string}) {
  return item.excerpt.startsWith(item.title) ? item.excerpt.slice(item.title.length).trim() : item.excerpt
}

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
  filters.value.sortBy = 'latest'
  filters.value.keyword = ''
  filters.value.period = '全部'
  filters.value.topic = '全部'
  filters.value.tag = ''
  filters.value.datePreset = 'all'
  filters.value.dateFrom = ''
  filters.value.dateTo = ''
  customPickerOpen.value = false
}
</script>

<template>
  <div class="page-library">
    <button type="button" class="return-today" @click="store.showReviewArchive(false)">
      <ZhIcon name="arrow-left" :size="17"/> 返回今日复盘
    </button>
    <!-- 顶部标题与本地视图切换（不再重复全局搜索与新建主按钮） -->
    <header class="page-header">
      <div>
        <h1 class="page-title">
          {{ filters.topic === '全部' ? '历史复盘' : `复盘 · ${filters.topic}` }}
        </h1>
        <p v-if="filteredReviews.length !== store.reviews.value.length" class="page-subtitle tnum">
          当前结果 <strong>{{ filteredReviews.length }}</strong> / {{ store.reviews.value.length }} 篇
        </p>
      </div>

      <!-- 移动端右上角极简图标（搜索与筛选互斥，点击才展开，不常驻占屏） -->
      <div class="rev-mobile-header-icons">
        <button
          type="button"
          class="zh-icon-btn"
          :class="{ active: mobileSearchOpen || !!filters.keyword.trim() }"
          aria-label="筛选复盘"
          @click="toggleMobileSearch"
        >
          <ZhIcon name="search" :size="16" />
        </button>
        <button
          type="button"
          class="zh-icon-btn rev-filter-icon-btn"
          :class="{ active: mobileFiltersOpen || activeFilterCount > 0 }"
          aria-label="条件筛选"
          @click="toggleMobileFilters"
        >
          <ZhIcon name="filter" :size="16" />
          <span v-if="activeFilterCount > 0" class="rev-icon-badge tnum">{{ activeFilterCount }}</span>
        </button>
      </div>

      <div class="header-tools" :class="{ 'mobile-search-visible': mobileSearchOpen || !!filters.keyword.trim() }">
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

        <button
          type="button"
          class="zh-filter-chip mobile-filter-toggle"
          :class="{ active: desktopFiltersOpen || activeFilterCount > 0 }"
          :aria-expanded="desktopFiltersOpen"
          @click="desktopFiltersOpen = !desktopFiltersOpen"
        >
          <ZhIcon name="filter" :size="14" />
          <span>筛选</span>
          <span v-if="activeFilterCount > 0" class="mobile-filter-badge tnum">{{ activeFilterCount }}</span>
        </button>
      </div>
    </header>

    <!-- 移动端已激活筛选条件小标签（外部一眼看清，可一键点掉） -->
    <div v-if="activeFilterCount > 0" class="mobile-active-filter-chips">
      <span v-if="filters.period !== '全部'" class="zh-pill zh-pill-green">
        {{ filters.period }}
        <button type="button" class="pill-x" aria-label="清除周期筛选" @click="filters.period = '全部'">×</button>
      </span>
      <span v-if="filters.topic !== '全部'" class="zh-pill zh-pill-green">
        主题：{{ filters.topic }}
        <button type="button" class="pill-x" aria-label="清除主题筛选" @click="filters.topic = '全部'">×</button>
      </span>
      <span v-if="filters.tag" class="zh-pill zh-pill-green">
        #{{ filters.tag }}
        <button type="button" class="pill-x" aria-label="清除标签筛选" @click="filters.tag = ''">×</button>
      </span>
      <span v-if="filters.dateFrom || filters.dateTo" class="zh-pill zh-pill-neutral tnum">
        {{ filters.dateFrom || '不限' }} ~ {{ filters.dateTo || '不限' }}
        <button type="button" class="pill-x" aria-label="清除日期筛选" @click="selectDatePreset('all')">×</button>
      </span>
      <span v-if="filters.sortBy !== 'latest'" class="zh-pill zh-pill-neutral">
        排序：{{ sortSelectOptions.find(s => s.value === filters.sortBy)?.label }}
        <button type="button" class="pill-x" aria-label="恢复默认排序" @click="filters.sortBy = 'latest'">×</button>
      </span>
      <button type="button" class="zh-btn-ghost sm-btn" @click="resetFilters">清除全部</button>
    </div>

    <!-- 移动端底部筛选弹层（规则 2：筛选条件收进底部弹层） -->
    <div v-if="mobileFiltersOpen" class="mobile-sheet-overlay review-mobile-sheet" @click.self="mobileFiltersOpen = false">
      <div class="mobile-sheet-panel">
        <div class="mobile-sheet-grabber" />
        <div class="mobile-sheet-header">
          <h3>筛选复盘</h3>
          <button type="button" class="sheet-close-btn" aria-label="关闭筛选" @click="mobileFiltersOpen = false">
            <ZhIcon name="close" :size="16" />
          </button>
        </div>

        <div class="rev-sheet-group">
          <span class="saved-label">复盘周期</span>
          <div class="rev-sheet-chips">
            <button
              v-for="p in periodTabs"
              :key="`m-${p}`"
              type="button"
              class="zh-filter-chip"
              :class="{ active: filters.period === p }"
              @click="filters.period = p"
            >
              <span>{{ p }}</span>
              <span class="chip-count">{{ periodCount(p) }}</span>
            </button>
          </div>
        </div>

        <div class="rev-sheet-group">
          <span class="saved-label">主题与排序</span>
          <ZhSelect v-model="filters.topic" :options="topicSelectOptions" aria-label="按主题筛选" min-width="100%" />
          <ZhSelect v-model="filters.sortBy" :options="sortSelectOptions" aria-label="排序方式" min-width="100%" />
        </div>

        <div class="rev-sheet-group">
          <span class="saved-label">归档日期</span>
          <div class="rev-sheet-chips">
            <button
              v-for="dp in datePresets"
              :key="`md-${dp.key}`"
              type="button"
              class="date-chip"
              :class="{ active: (filters.datePreset || 'all') === dp.key }"
              @click="selectDatePreset(dp.key)"
            >
              {{ dp.label }}
            </button>
          </div>
          <div v-if="customPickerOpen" class="rev-sheet-custom-date">
            <ZhDatePicker v-model="draftDateFrom" placeholder="起始日期" min-width="100%" />
            <ZhDatePicker v-model="draftDateTo" placeholder="结束日期" min-width="100%" />
            <button type="button" class="zh-btn-primary sm-btn" @click="applyCustomDateRange">应用自定义日期</button>
            <span v-if="customDateError" class="err-hint">{{ customDateError }}</span>
          </div>
        </div>

        <div v-if="reviewSavedFilters.length" class="rev-sheet-group">
          <span class="saved-label">常用筛选</span>
          <div class="rev-sheet-chips">
            <button
              v-for="sf in reviewSavedFilters"
              :key="`ms-${sf.id}`"
              type="button"
              class="zh-filter-chip"
              @click="applySavedFilter(sf.id); mobileFiltersOpen = false"
            >
              {{ sf.name }}
            </button>
          </div>
        </div>

        <div class="mobile-sheet-footer">
          <button type="button" class="zh-btn-soft" @click="resetFilters">重置条件</button>
          <button type="button" class="zh-btn-primary" @click="mobileFiltersOpen = false">完成 ({{ filteredReviews.length }})</button>
        </div>
      </div>
    </div>

    <!-- 筛选栏 -->
    <div v-show="desktopFiltersOpen" class="filter-bar">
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
        <ZhSelect v-model="filters.sortBy" :options="sortSelectOptions" size="sm" aria-label="排序方式" min-width="116px" />
        <ZhSelect v-model="filters.topic" :options="topicSelectOptions" size="sm" aria-label="按主题筛选" min-width="116px" />
        <button type="button" class="save-filter-trigger" @click="showSaveFilterBox = !showSaveFilterBox">
          <ZhIcon name="bookmark" :size="13" />
          <span>保存筛选</span>
        </button>
      </div>
    </div>

    <!-- 日期范围与常用筛选条 -->
    <div v-show="desktopFiltersOpen" class="sub-filter-bar">
      <div class="date-preset-row">
        <button
          v-for="dp in datePresets"
          :key="dp.key"
          type="button"
          class="date-chip"
          :class="{ active: (filters.datePreset || 'all') === dp.key }"
          @click="selectDatePreset(dp.key)"
        >
          {{ dp.label }}
        </button>
        <span v-if="filters.dateFrom || filters.dateTo" class="date-range-badge tnum">
          {{ filters.dateFrom || '不限' }} ~ {{ filters.dateTo || '不限' }}
          <button type="button" class="clear-inline-btn" aria-label="清除日期" @click="selectDatePreset('all')">×</button>
        </span>
      </div>

      <div v-if="reviewSavedFilters.length" class="saved-filters-row">
        <span class="saved-label">常用：</span>
        <div v-for="sf in reviewSavedFilters" :key="sf.id" class="saved-pill">
          <button type="button" class="saved-apply" @click="applySavedFilter(sf.id)">
            <ZhIcon v-if="sf.pinned" name="pin" :size="11" />
            <span>{{ sf.name }}</span>
          </button>
          <button type="button" class="saved-act" title="置顶/取消" @click="store.togglePinSavedFilter(sf.id)">
            <ZhIcon name="pin" :size="11" />
          </button>
          <button type="button" class="saved-act" title="移除常用筛选（不删除复盘）" @click="store.removeSavedFilter(sf.id)">
            <ZhIcon name="close" :size="11" />
          </button>
        </div>
      </div>
    </div>

    <div v-if="desktopFiltersOpen && customPickerOpen" class="inline-popover-bar">
      <span class="muted">开始</span>
      <ZhDatePicker v-model="draftDateFrom" size="sm" placeholder="起始日期" min-width="136px" />
      <span class="muted">结束</span>
      <ZhDatePicker v-model="draftDateTo" size="sm" placeholder="结束日期" min-width="136px" />
      <button type="button" class="zh-btn-primary sm-btn" @click="applyCustomDateRange">应用范围</button>
      <button type="button" class="zh-btn-soft sm-btn" @click="customPickerOpen = false">取消（保留原范围）</button>
      <span v-if="customDateError" class="err-hint">{{ customDateError }}</span>
    </div>

    <div v-if="desktopFiltersOpen && showSaveFilterBox" class="inline-popover-bar">
      <input
        v-model="saveFilterName"
        type="text"
        class="zh-input sm-input wide"
        placeholder="为当前筛选命名（如：近30天项目复盘）…"
        @keydown.enter.prevent="saveCurrentAsFilter"
      />
      <button type="button" class="zh-btn-primary sm-btn" @click="saveCurrentAsFilter">保存</button>
      <button type="button" class="zh-btn-soft sm-btn" @click="showSaveFilterBox = false">取消</button>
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
        <p v-if="preview(item)" class="card-excerpt">{{ preview(item) }}</p>

        <div v-if="item.tags.length" class="card-tags">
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
          <span v-if="item.actions.length" class="meta-item">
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
          <p v-if="preview(item)" class="list-excerpt">{{ preview(item) }}</p>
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
              <p v-if="item.insight !== item.title || preview(item)">{{ item.insight && item.insight !== item.title ? item.insight : preview(item) }}</p>
            </div>
          </article>
        </div>
      </div>
    </section>

    <!-- 分页器 -->
    <footer v-if="totalPages > 1 && store.libraryDisplayMode.value !== 'timeline'" class="pagination-bar">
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
.return-today { display:flex; gap:6px; align-items:center; align-self:flex-start; min-height:44px; color:var(--zh-accent-deep); font-size:15px; border:0; background:transparent; padding:0; margin-top:env(safe-area-inset-top,0px); }
.page-library {
  max-width:1120px;
  margin:auto;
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

.save-filter-trigger {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0 11px;
  white-space: nowrap;
  flex-shrink: 0;
  border-radius: 999px;
  border: 1px solid var(--zh-border);
  background: var(--zh-panel);
  color: var(--zh-ink-secondary);
  font-size: 12px;
  font-weight: 500;
}

.save-filter-trigger:hover {
  border-color: var(--zh-accent-ring);
  color: var(--zh-accent-deep);
}

.sub-filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.date-preset-row,
.saved-filters-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.date-chip {
  height: 27px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid var(--zh-border);
  background: var(--zh-panel);
  color: var(--zh-ink-secondary);
  font-size: 12px;
}

.date-chip.active {
  background: var(--zh-accent-soft);
  border-color: var(--zh-accent-ring);
  color: var(--zh-accent-deep);
  font-weight: 600;
}

.date-range-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 9px;
  border-radius: 999px;
  background: var(--zh-field);
  border: 1px solid var(--zh-border);
  font-size: 11.5px;
  color: var(--zh-ink-secondary);
}

.clear-inline-btn {
  border: none;
  background: transparent;
  color: var(--zh-muted);
  cursor: pointer;
}

.saved-label {
  font-size: 12px;
  color: var(--zh-muted);
}

.saved-pill {
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  border: 1px solid var(--zh-border);
  background: var(--zh-panel);
  overflow: hidden;
}

.saved-apply {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: none;
  background: transparent;
  padding: 4px 8px;
  font-size: 12px;
  color: var(--zh-ink-secondary);
}

.saved-act {
  border: none;
  border-left: 1px solid var(--zh-border);
  background: transparent;
  padding: 4px 6px;
  color: var(--zh-muted);
}

.inline-popover-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  padding: 10px 14px;
  border-radius: 12px;
  background: var(--zh-panel);
  border: 1px solid var(--zh-border);
  font-size: 12.5px;
  color: var(--zh-ink-secondary);
}

.sm-input {
  height: 32px;
  padding: 0 10px;
  font-size: 12.5px;
  width: 150px;
}

.sm-input.wide {
  width: 260px;
}

.sm-btn {
  height: 32px;
  padding: 0 12px;
  font-size: 12px;
}

.err-hint {
  color: var(--zh-danger);
  font-size: 12px;
}

@media (max-width: 1120px) {
  .cards-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.mobile-filter-badge {
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--zh-accent);
  color: #fff;
  font-size: 11px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.mobile-filter-toggle.active .mobile-filter-badge {
  background: rgba(255, 255, 255, 0.28);
}

.mobile-active-filter-chips {
  display: flex;
  align-items:center;
  flex-wrap:wrap;
  gap:8px;
}
.header-tools .mobile-filter-toggle { display:inline-flex; }
.cards-grid:has(> :only-child) { grid-template-columns:minmax(0,740px); }

.pill-x {
  border: none;
  background: transparent;
  color: inherit;
  cursor: pointer;
  padding: 0 0 0 4px;
  font-size: 13px;
}

.review-mobile-sheet {
  display: none;
}

.rev-sheet-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.rev-sheet-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.rev-sheet-custom-date {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 4px;
}

.rev-mobile-header-icons {
  display: none;
}

.rev-filter-icon-btn {
  position: relative;
}

.rev-icon-badge {
  position: absolute;
  top: 2px;
  right: 2px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--zh-accent);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

@media (max-width: 768px) {
  .rev-mobile-header-icons {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .cards-grid {
    grid-template-columns: 1fr;
  }
  .header-tools:not(.mobile-search-visible) {
    display: none !important;
  }
  .header-tools {
    width: 100%;
    flex-wrap: nowrap;
  }
  .header-tools .mobile-filter-toggle {
    display: none !important;
  }
  .inline-search {
    flex: 1;
    width: auto;
    min-width: 0;
  }
  .view-switcher {
    display: none !important;
  }
  .list-row {
    flex-direction: column;
    align-items: flex-start;
  }
  .list-main {
    width: 100%;
    max-width: 100%;
  }
  .list-excerpt {
    white-space: normal;
    word-break: break-word;
  }
  .mobile-filter-toggle {
    display: inline-flex;
    flex-shrink: 0;
  }
  .mobile-active-filter-chips {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .review-mobile-sheet {
    display: flex;
  }
  /* 移动端筛选条件统一收进底部弹层，外部不堆叠内联筛选条 */
  .filter-bar,
  .sub-filter-bar {
    display: none !important;
  }
}

@media (min-width: 769px) {
  .mobile-filter-toggle {
    display: none;
  }
}
</style>
