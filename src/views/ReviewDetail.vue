<script setup lang="ts">
import { computed, ref } from 'vue'
import ZhIcon from '../components/ZhIcon.vue'
import ZhDatePicker from '../components/ZhDatePicker.vue'
import EmptyState from '../components/EmptyState.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { askConfirm } from '../composables/useConfirmDialog'
import { formatDurationExact, shiftDateStr } from '../utils/date'

const store = useZhijiStore()

const review = computed(() => store.selectedReview.value)
const activeSectionId = ref<string>('')
const findQuery = ref('')

const currentIdx = computed(() =>
  review.value ? store.sortedReviews.value.findIndex(r => r.id === review.value!.id) : -1
)
const prevReview = computed(() =>
  currentIdx.value > 0 ? store.sortedReviews.value[currentIdx.value - 1] : null
)
const nextReview = computed(() =>
  currentIdx.value >= 0 && currentIdx.value < store.sortedReviews.value.length - 1
    ? store.sortedReviews.value[currentIdx.value + 1]
    : null
)

const findMatchCount = computed(() => {
  const q = findQuery.value.trim().toLowerCase()
  if (!q || !review.value) return 0
  const text = store.reviewToMarkdown(review.value).toLowerCase()
  return text.split(q).length - 1
})

const sameDayFocusSec = computed(() =>
  review.value ? store.focusSecondsByDate.value[review.value.date] ?? 0 : 0
)

const sameDayNotes = computed(() =>
  review.value ? store.knowledgeNotes.value.filter(n => n.archiveDate === review.value!.date) : []
)

const sameDayTasks = computed(() =>
  review.value
    ? store.allActions.value.filter(
        a => a.completedAt === review.value!.date || a.dueDate === review.value!.date
      )
    : []
)

function jumpReviewByDate(targetDate: string) {
  if (!targetDate) return
  const matched = store.reviewsByDate.value.get(targetDate)
  if (matched && matched.length > 0) {
    store.openReviewDetail(matched[0].id)
  } else {
    store.openNewReviewModal({ date: targetDate })
    store.showToast(`${targetDate} 暂无复盘记录，已为你打开该日新建窗口`, 'info')
  }
}

function downloadPlainText() {
  if (!review.value) return
  const plain = store.reviewToMarkdown(review.value).replace(/[#>*`]/g, '')
  const blob = new Blob([plain], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${review.value.date}-${review.value.slug}.txt`
  a.click()
  URL.revokeObjectURL(url)
  store.showToast(`已导出纯文本 ${review.value.date}-${review.value.slug}.txt`, 'success')
}

const tocItems = computed(() => {
  if (!review.value) return []
  const items: { id: string; label: string; children: string[] }[] = review.value.sections.map(sec => ({
    id: sec.id,
    label: sec.heading,
    children: (sec.subitems ?? []).map(s => s.title)
  }))
  if (review.value.actions.length) {
    items.push({ id: 'sec-actions', label: '行动项与闭环清单', children: [] })
  }
  return items
})

const linkedReviews = computed(() => {
  if (!review.value) return []
  const ids = review.value.linkedIds ?? []
  const direct = store.reviews.value.filter(r => ids.includes(r.id))
  if (direct.length > 0) return direct
  return store.reviews.value
    .filter(r => r.id !== review.value!.id && (r.topic === review.value!.topic || r.tags.some(t => review.value!.tags.includes(t))))
    .slice(0, 3)
})

function scrollToSection(id: string) {
  activeSectionId.value = id
  const el = document.getElementById(id)
  el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function goBack() {
  if (store.previousPage.value === 'analytics') return store.goBack()
  if (store.previousPage.value === 'reviews') {
    store.navigateTo('reviews')
  } else {
    store.navigateTo('home')
  }
}

function jumpByTag(tag: string) {
  store.navigateTo('reviews', { topic: '全部', period: '全部', tag })
}

async function copyShareLink() {
  if (!review.value) return
  const text = `zhiji://review/${review.value.slug}`
  try {
    await navigator.clipboard.writeText(text)
    store.showToast('已复制本地双链标识', 'success')
  } catch {
    store.showToast('双链标识：' + text, 'info')
  }
}

async function confirmDelete() {
  if (!review.value) return
  const ok = await askConfirm({
    title: '删除复盘文章',
    message: `确定要删除复盘《${review.value.title}》吗？删除后将从当前复盘库移除。`,
    confirmText: '确认删除',
    tone: 'danger'
  })
  if (ok) {
    store.deleteReview(review.value.id)
  }
}

const mobileMoreOpen = ref(false)
const mobileFindOpen = ref(false)
</script>

<template>
  <EmptyState
    v-if="!review"
    icon="book"
    title="当前没有选中的复盘文章"
    description="该记录可能已被删除，你可以返回个人复盘列表重新选择。"
  >
    <template #actions>
      <button type="button" class="zh-btn-primary" @click="store.navigateTo('reviews')">
        返回个人复盘
      </button>
    </template>
  </EmptyState>

  <div v-else class="page-detail">
    <!-- 页面操作栏（仅保留详情页上下文操作，不重复全局搜索和主题按钮） -->
    <header class="detail-topbar">
      <div>
        <button type="button" class="back-link" @click="goBack">
          <ZhIcon name="arrow-left" :size="15" />
          <span>返回{{ store.previousPage.value === 'reviews' ? '个人复盘' : store.previousPage.value === 'analytics' ? '成长数据' : '总览首页' }}</span>
        </button>
        <div class="breadcrumb tnum">{{ review.topic }} / {{ review.weekLabel || review.date }}</div>
      </div>

      <div class="topbar-actions">
        <div class="detail-find-box">
          <ZhIcon name="search" :size="13" />
          <input v-model="findQuery" type="search" placeholder="正文查找…" aria-label="在正文查找" />
          <span v-if="findQuery.trim()" class="find-badge tnum">{{ findMatchCount }} 处</span>
        </div>
        <button type="button" class="zh-btn-soft" @click="store.convertReviewToNote(review)">
          <ZhIcon name="library" :size="14" />
          <span>转为笔记</span>
        </button>
        <button type="button" class="zh-btn-soft" @click="store.openEditReviewModal(review.id)">
          <ZhIcon name="pen" :size="14" />
          <span>编辑复盘</span>
        </button>
        <button
          type="button"
          class="zh-icon-btn"
          :class="{ 'is-pinned': review.pinned }"
          :title="review.pinned ? '取消置顶' : '置顶复盘'"
          @click="store.togglePinReview(review.id)"
        >
          <ZhIcon name="pin" :size="16" />
        </button>
      </div>
    </header>

    <!-- 移动端按需展开的正文查找条 -->
    <div v-if="mobileFindOpen" class="mobile-find-bar">
      <ZhIcon name="search" :size="15" />
      <input v-model="findQuery" type="search" placeholder="在复盘正文中查找…" aria-label="在正文查找" />
      <span v-if="findQuery.trim()" class="find-badge tnum">{{ findMatchCount }} 处</span>
      <button type="button" class="sheet-close-btn" aria-label="关闭查找" @click="mobileFindOpen = false; findQuery = ''">
        <ZhIcon name="close" :size="14" />
      </button>
    </div>

    <!-- 70 / 30 阅读与右侧辅助双栏 -->
    <div class="detail-grid">
      <article class="zh-card reading-card">
        <div class="reading-kicker tnum">{{ review.topic }} / {{ review.weekLabel || review.date }}</div>

        <h1 class="reading-title">{{ review.title }}</h1>

        <div class="reading-meta tnum">
          <span class="zh-pill zh-pill-green">{{ review.period }}</span>
          <span class="zh-pill zh-pill-neutral">{{ review.topic }}</span>
          <span class="meta-chip"><ZhIcon name="calendar" :size="13" /> {{ review.date.replace(/-/g, '.') }}</span>
          <span class="meta-chip"><ZhIcon name="clock" :size="13" /> {{ review.readMinutes }} 分钟阅读</span>
          <span class="meta-chip">{{ review.wordCount }} 字</span>
        </div>

        <!-- 核心洞察绿色 Callout（采用正式线性图标，无 Emoji） -->
        <div v-if="review.insight" class="insight-callout">
          <div class="callout-bar" />
          <div class="callout-body">
            <span class="callout-head">
              <ZhIcon name="lightbulb" :size="15" />
              <strong>核心洞察</strong>
            </span>
            <p>{{ review.insight }}</p>
          </div>
        </div>

        <!-- 正文章节 -->
        <div class="reading-prose">
          <section
            v-for="sec in review.sections"
            :id="sec.id"
            :key="sec.id"
            class="prose-section"
          >
            <h2>{{ sec.heading }}</h2>
            <p v-for="(p, idx) in sec.paragraphs" :key="idx">{{ p }}</p>

            <div v-if="sec.subitems?.length" class="subitems-list">
              <div v-for="sub in sec.subitems" :key="sub.id || sub.title" class="subitem-block">
                <h3>{{ sub.title }}</h3>
                <p>{{ sub.body }}</p>
              </div>
            </div>
          </section>

          <!-- 可交互行动项 -->
          <section v-if="review.actions.length" id="sec-actions" class="prose-section">
            <h2>行动项与闭环清单</h2>
            <div class="detail-actions">
              <label
                v-for="act in review.actions"
                :key="act.id"
                class="detail-action-row"
                :class="{ done: act.done }"
              >
                <input
                  type="checkbox"
                  :checked="act.done"
                  @change="store.toggleActionItem(act.id, review.id)"
                />
                <span class="action-box">
                  <ZhIcon v-if="act.done" name="check" :size="12" />
                </span>
                <span class="action-label">{{ act.text }}</span>
                <span v-if="act.dueDate" class="action-due tnum">{{ act.dueDate.slice(5) }}</span>
              </label>
            </div>
          </section>
        </div>

        <footer class="reading-footer">
          <div class="reading-tags">
            <button
              v-for="tag in review.tags"
              :key="tag"
              type="button"
              class="prose-tag"
              @click="jumpByTag(tag)"
            >
              #{{ tag }}
            </button>
          </div>

          <button type="button" class="delete-link" @click="confirmDelete">
            <ZhIcon name="trash" :size="14" />
            <span>移入回收站</span>
          </button>
        </footer>

        <!-- 前后篇阅读切换 -->
        <nav v-if="prevReview || nextReview" class="prev-next-bar" aria-label="前后篇复盘">
          <button
            v-if="prevReview"
            type="button"
            class="pn-btn"
            @click="store.openReviewDetail(prevReview.id)"
          >
            <ZhIcon name="chevron-left" :size="15" />
            <span class="pn-text"><em>上一篇</em><strong>{{ prevReview.title }}</strong></span>
          </button>
          <span v-else />
          <button
            v-if="nextReview"
            type="button"
            class="pn-btn right"
            @click="store.openReviewDetail(nextReview.id)"
          >
            <span class="pn-text"><em>下一篇</em><strong>{{ nextReview.title }}</strong></span>
            <ZhIcon name="chevron-right" :size="15" />
          </button>
        </nav>
      </article>

      <!-- 右侧：粘性工具栏 -->
      <aside class="detail-rail">
        <section class="zh-card rail-card">
          <h3 class="rail-title">文章目录 · TOC</h3>
          <nav class="toc-nav" aria-label="文章目录">
            <div v-for="(item, idx) in tocItems" :key="item.id" class="toc-group">
              <button
                type="button"
                class="toc-link"
                :class="{ active: activeSectionId ? activeSectionId === item.id : idx === 0 }"
                @click="scrollToSection(item.id)"
              >
                {{ item.label }}
              </button>
              <div v-if="item.children.length" class="toc-sub">
                <span v-for="child in item.children" :key="child" class="toc-sub-item">
                  · {{ child }}
                </span>
              </div>
            </div>
          </nav>
        </section>

        <section class="zh-card rail-card">
          <div class="rail-head-row">
            <h3 class="rail-title">关联笔记 · 双链</h3>
            <span class="rail-count tnum">{{ linkedReviews.length }} 条</span>
          </div>

          <div v-if="linkedReviews.length" class="linked-list">
            <button
              v-for="rel in linkedReviews"
              :key="rel.id"
              type="button"
              class="linked-note-item"
              @click="store.openReviewDetail(rel.id)"
            >
              <ZhIcon name="link" :size="13" />
              <span>{{ rel.title }}</span>
            </button>
          </div>
          <p v-else class="rail-empty">暂无关联复盘，使用相同标签即可自动聚合。</p>

          <div v-if="review.tags.length" class="rail-tags">
            <button
              v-for="tag in review.tags"
              :key="tag"
              type="button"
              class="rail-tag-pill"
              @click="jumpByTag(tag)"
            >
              #{{ tag }}
            </button>
          </div>
        </section>

        <section class="zh-card rail-card">
          <div class="rail-head-row">
            <h3 class="rail-title">按日回顾快照 · {{ review.date }}</h3>
          </div>
          <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 10px;">
            <button type="button" class="export-btn" style="padding: 4px 8px; flex: none;" title="前一天" @click="jumpReviewByDate(shiftDateStr(review.date, -1))">‹</button>
            <ZhDatePicker
              :model-value="review.date"
              size="sm"
              :clearable="false"
              align="right"
              min-width="130px"
              style="flex: 1;"
              @update:model-value="val => jumpReviewByDate(val)"
            />
            <button type="button" class="export-btn" style="padding: 4px 8px; flex: none;" title="后一天" @click="jumpReviewByDate(shiftDateStr(review.date, 1))">›</button>
          </div>
          <div class="day-snap-row tnum">
            <span>当日有效专注</span>
            <strong>{{ sameDayFocusSec > 0 ? formatDurationExact(sameDayFocusSec) : '暂无计时' }}</strong>
          </div>
          <div class="day-snap-row tnum">
            <span>当日任务关联</span>
            <strong>{{ sameDayTasks.filter(t => t.done).length }}/{{ sameDayTasks.length }} 已完成</strong>
          </div>
          <div v-if="sameDayNotes.length" class="linked-list" style="margin-top: 8px">
            <button
              v-for="kn in sameDayNotes"
              :key="kn.id"
              type="button"
              class="linked-note-item"
              @click="store.openNoteDetail(kn.id, false)"
            >
              <ZhIcon name="library" :size="13" />
              <span>{{ store.getNoteDisplayTitle(kn) }}</span>
            </button>
          </div>
        </section>

        <section class="zh-card rail-card export-lavender-card">
          <h3 class="rail-title">导出与双链 · Export</h3>
          <p class="export-desc">
            支持复制 Markdown、导出 `.md` / 纯文本 `.txt` 或转为独立知识库笔记。
          </p>

          <button type="button" class="slug-box" @click="copyShareLink">
            <span class="slug-text">zhiji://review/{{ review.slug }}</span>
            <ZhIcon name="copy" :size="14" />
          </button>

          <div class="export-btns">
            <button type="button" class="export-btn primary" @click="store.copyMarkdown(review)">
              <ZhIcon name="copy" :size="14" />
              <span>复制 MD</span>
            </button>
            <button type="button" class="export-btn" @click="store.downloadMarkdown(review)">
              <ZhIcon name="download" :size="14" />
              <span>导出 .md</span>
            </button>
            <button type="button" class="export-btn" @click="downloadPlainText">
              <ZhIcon name="file-text" :size="14" />
              <span>导出 .txt</span>
            </button>
          </div>
        </section>
      </aside>
    </div>

    <!-- 移动端底部大拇指操作栏（规则 4：主操作露出 1-2 个，其余收进「更多」弹层） -->
    <div class="mobile-thumb-bar review-mobile-thumb-bar">
      <button type="button" class="zh-btn-primary thumb-primary" @click="store.openEditReviewModal(review.id)">
        <ZhIcon name="pen" :size="15" />
        <span>编辑复盘</span>
      </button>
      <button type="button" class="zh-btn-soft" @click="store.convertReviewToNote(review)">
        <ZhIcon name="library" :size="15" />
        <span>转笔记</span>
      </button>
      <button type="button" class="zh-btn-soft" aria-label="更多操作" @click="mobileMoreOpen = true">
        <ZhIcon name="more" :size="16" />
        <span>更多</span>
      </button>
    </div>

    <!-- 移动端「更多」底部操作弹层 -->
    <div v-if="mobileMoreOpen" class="mobile-sheet-overlay review-mobile-more-sheet" @click.self="mobileMoreOpen = false">
      <div class="mobile-sheet-panel">
        <div class="mobile-sheet-grabber" />
        <div class="mobile-sheet-header">
          <h3>更多操作</h3>
          <button type="button" class="sheet-close-btn" aria-label="关闭" @click="mobileMoreOpen = false">
            <ZhIcon name="close" :size="16" />
          </button>
        </div>
        <div class="mobile-action-sheet-list">
          <button type="button" class="mobile-action-sheet-item" @click="store.togglePinReview(review.id); mobileMoreOpen = false">
            <ZhIcon name="pin" :size="16" /> {{ review.pinned ? '取消置顶' : '置顶复盘' }}
          </button>
          <button type="button" class="mobile-action-sheet-item" @click="mobileFindOpen = !mobileFindOpen; mobileMoreOpen = false">
            <ZhIcon name="search" :size="16" /> 正文查找
          </button>
          <button type="button" class="mobile-action-sheet-item" @click="copyShareLink(); mobileMoreOpen = false">
            <ZhIcon name="copy" :size="16" /> 复制本地双链
          </button>
          <button type="button" class="mobile-action-sheet-item" @click="store.downloadMarkdown(review); mobileMoreOpen = false">
            <ZhIcon name="download" :size="16" /> 导出 Markdown
          </button>
          <button type="button" class="mobile-action-sheet-item danger" @click="mobileMoreOpen = false; confirmDelete()">
            <ZhIcon name="trash" :size="16" /> 删除复盘
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.page-detail {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.detail-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.back-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--zh-ink);
  font-size: 14px;
  font-weight: 600;
}

.back-link:hover {
  color: var(--zh-accent);
}

.breadcrumb {
  font-size: 12px;
  color: var(--zh-muted);
  margin-top: 2px;
}

.topbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.zh-icon-btn.is-pinned {
  color: var(--zh-accent);
  background: var(--zh-accent-soft);
  border-color: var(--zh-accent-ring);
}

.detail-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 292px;
  gap: 22px;
  align-items: start;
}

.reading-card {
  padding: 34px 40px 30px;
}

.reading-kicker {
  font-size: 12.5px;
  color: var(--zh-muted);
  margin-bottom: 10px;
}

.reading-title {
  font-size: clamp(22px, 2.3vw, 27px);
  font-weight: 700;
  line-height: 1.35;
  color: var(--zh-ink);
  letter-spacing: -0.01em;
}

.reading-meta {
  margin-top: 14px;
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--zh-divider);
}

.meta-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  color: var(--zh-muted);
}

.insight-callout {
  margin: 22px 0;
  display: flex;
  border-radius: 14px;
  overflow: hidden;
  background: var(--zh-accent-soft);
  border: 1px solid rgba(82, 163, 102, 0.16);
}

.callout-bar {
  width: 4px;
  background: var(--zh-accent);
  flex-shrink: 0;
}

.callout-body {
  padding: 14px 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.callout-head {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--zh-accent-deep);
}

.callout-body p {
  font-size: 14.5px;
  line-height: 1.72;
  color: var(--zh-ink);
}

.reading-prose {
  max-width: 680px;
  font-size: var(--zh-body);
  line-height: var(--zh-body-lh);
  color: var(--zh-ink-secondary);
}

.prose-section {
  margin-top: 26px;
  scroll-margin-top: 84px;
}

.prose-section h2 {
  font-size: 18px;
  font-weight: 700;
  color: var(--zh-ink);
  margin-bottom: 12px;
}

.prose-section p {
  margin-bottom: 12px;
}

.subitems-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 12px;
}

.subitem-block {
  padding: 14px 16px;
  border-radius: 13px;
  background: var(--zh-field);
  border: 1px solid var(--zh-border);
}

.subitem-block h3 {
  font-size: 14.5px;
  font-weight: 700;
  color: var(--zh-ink);
  margin-bottom: 6px;
}

.subitem-block p {
  margin: 0;
  font-size: 14px;
}

.detail-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.detail-action-row {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 11px 14px;
  border-radius: 12px;
  background: var(--zh-field);
  border: 1px solid var(--zh-border);
  cursor: pointer;
}

.detail-action-row:hover {
  background: var(--zh-hover);
  border-color: var(--zh-border-strong);
}

.detail-action-row input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.action-box {
  width: 19px;
  height: 19px;
  border-radius: 6px;
  border: 1.5px solid var(--zh-border-strong);
  background: var(--zh-panel);
  color: var(--zh-on-accent);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.detail-action-row.done .action-box {
  background: var(--zh-accent);
  border-color: var(--zh-accent);
}

.action-label {
  flex: 1;
  font-size: 14px;
  color: var(--zh-ink);
}

.detail-action-row.done .action-label {
  color: var(--zh-muted);
  text-decoration: line-through;
}

.action-due {
  font-size: 12px;
  color: var(--zh-muted);
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--zh-panel);
}

.reading-footer {
  margin-top: 28px;
  padding-top: 18px;
  border-top: 1px solid var(--zh-divider);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.reading-tags {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.prose-tag {
  border: none;
  background: transparent;
  padding: 2px 4px;
  font-size: 13px;
  font-weight: 500;
  color: var(--zh-accent-deep);
}

.prose-tag:hover {
  text-decoration: underline;
}

.delete-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: none;
  background: transparent;
  color: var(--zh-muted);
  font-size: 12.5px;
  padding: 5px 8px;
  border-radius: 8px;
}

.delete-link:hover {
  background: var(--zh-danger-soft);
  color: var(--zh-danger);
}

.detail-rail {
  position: sticky;
  top: calc(var(--zh-topbar-height) + 18px);
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.rail-card {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.rail-head-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}

.rail-title {
  font-size: 14.5px;
  font-weight: 700;
  color: var(--zh-ink);
}

.rail-count {
  font-size: 12px;
  color: var(--zh-muted);
}

.rail-empty {
  font-size: 12.5px;
  color: var(--zh-muted);
}

.toc-nav {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.toc-link {
  width: 100%;
  text-align: left;
  border: none;
  border-left: 2.5px solid transparent;
  background: transparent;
  padding: 6px 10px;
  border-radius: 0 9px 9px 0;
  font-size: 13px;
  font-weight: 500;
  color: var(--zh-ink-secondary);
}

.toc-link:hover {
  background: var(--zh-hover);
  color: var(--zh-ink);
}

.toc-link.active {
  border-left-color: var(--zh-accent);
  background: var(--zh-accent-soft);
  color: var(--zh-accent-deep);
  font-weight: 600;
}

.toc-sub {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 4px 0 2px 16px;
}

.toc-sub-item {
  font-size: 12px;
  color: var(--zh-muted);
  line-height: 1.45;
}

.linked-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.linked-note-item {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
  text-align: left;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid var(--zh-border);
  background: var(--zh-field);
  color: var(--zh-ink-secondary);
  font-size: 12.5px;
  font-weight: 500;
}

.linked-note-item:hover {
  background: var(--zh-accent-soft);
  color: var(--zh-accent-deep);
  border-color: var(--zh-accent-ring);
}

.linked-note-item span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rail-tags {
  display: flex;
  gap: 7px;
  flex-wrap: wrap;
}

.rail-tag-pill {
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--zh-border);
  background: var(--zh-panel);
  color: var(--zh-ink-secondary);
  font-size: 12px;
}

.rail-tag-pill:hover {
  background: var(--zh-accent-soft);
  color: var(--zh-accent-deep);
  border-color: var(--zh-accent-ring);
}

.export-lavender-card {
  background: var(--zh-grad-lavender);
}

.export-desc {
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--zh-ink-secondary);
}

.slug-box {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 12px;
  border-radius: 11px;
  background: var(--zh-panel);
  border: 1px solid var(--zh-border);
  color: var(--zh-ink-secondary);
  font-size: 12px;
  box-shadow: 0 4px 12px -4px rgba(34, 46, 112, 0.14);
}

.slug-text {
  font-family: var(--zh-font-mono);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.export-btns {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.export-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 34px;
  border-radius: 10px;
  border: 1px solid var(--zh-border);
  background: var(--zh-panel);
  color: var(--zh-ink);
  font-size: 12px;
  font-weight: 600;
}

.export-btn:hover {
  background: var(--zh-hover);
}

.export-btn.primary {
  background: var(--zh-accent);
  border-color: var(--zh-accent);
  color: var(--zh-on-accent);
}

.detail-find-box {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 10px;
  border-radius: 10px;
  border: 1px solid var(--zh-border);
  background: var(--zh-panel);
  color: var(--zh-muted);
}

.detail-find-box input {
  border: none;
  outline: none;
  background: transparent;
  width: 120px;
  font-size: 12.5px;
  color: var(--zh-ink);
}

.find-badge {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--zh-accent-soft);
  color: var(--zh-accent-deep);
}

.prev-next-bar {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--zh-border);
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.pn-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  border-radius: 12px;
  border: none;
  background: var(--zh-field);
  color: var(--zh-ink);
  text-align: left;
  transition: background-color 140ms ease;
}

.pn-btn.right {
  justify-content: flex-end;
  text-align: right;
}

.pn-btn:hover {
  background: var(--zh-field-hover);
}

.pn-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.pn-text em {
  font-style: normal;
  font-size: 11px;
  color: var(--zh-muted);
}

.pn-text strong {
  font-size: 12.5px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.day-snap-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12.5px;
  color: var(--zh-ink-secondary);
  padding: 5px 0;
  border-bottom: 1px dashed var(--zh-border);
}

.day-snap-row strong {
  color: var(--zh-ink);
}

@media (max-width: 1080px) {
  .detail-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .reading-card,
  .detail-rail,
  .rail-card {
    min-width: 0;
    max-width: 100%;
  }
  .rail-card button,
  .rail-card code {
    max-width: 100%;
    overflow-wrap: anywhere;
    word-break: break-all;
    white-space: normal;
  }
  .detail-rail {
    position: static;
  }
}

.review-mobile-thumb-bar,
.review-mobile-more-sheet,
.mobile-find-bar {
  display: none;
}

@media (max-width: 768px) {
  .topbar-actions {
    display: none !important;
  }
  .review-mobile-thumb-bar {
    display: flex !important;
  }
  .review-mobile-more-sheet {
    display: flex !important;
  }
  .mobile-find-bar {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 12px;
    border-radius: 14px;
    background: var(--zh-panel);
    border: 0.5px solid var(--zh-border);
  }
  .mobile-find-bar input {
    flex: 1;
    min-width: 0;
    border: none;
    outline: none;
    background: transparent;
    color: var(--zh-ink);
  }
  .reading-card {
    padding: 22px 18px;
  }
}
</style>
