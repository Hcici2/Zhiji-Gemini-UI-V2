<script setup lang="ts">
import { computed, ref } from 'vue'
import ZhIcon from '../components/ZhIcon.vue'
import EmptyState from '../components/EmptyState.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { askConfirm } from '../composables/useConfirmDialog'
import type { WebBookmark } from '../types'

const store = useZhijiStore()

const keyword = ref('')
const selectedCat = ref('全部')
const readingBookmark = ref<WebBookmark | null>(null)
const showForm = ref(false)
const editingId = ref<string | null>(null)

const formName = ref('')
const formUrl = ref('')
const formCategory = ref('效率工具')
const formDesc = ref('')
const formNoteBody = ref('')
const formTags = ref('')

const categories = computed(() => {
  const set = new Set<string>(['全部', '效率工具', '技术文档', '设计灵感', '生活实验', '文献资料'])
  for (const b of store.bookmarks.value) set.add(b.category)
  return [...set]
})

const filteredBookmarks = computed(() => {
  const q = keyword.value.trim().toLowerCase()
  return [...store.bookmarks.value]
    .filter(b => {
      if (selectedCat.value !== '全部' && b.category !== selectedCat.value) return false
      if (q && !`${b.name} ${b.domain} ${b.description} ${b.noteBody} ${b.tags.join(' ')}`.toLowerCase().includes(q)) {
        return false
      }
      return true
    })
    .sort((a, b) => (Boolean(a.pinned) === Boolean(b.pinned) ? b.createdAt.localeCompare(a.createdAt) : a.pinned ? -1 : 1))
})

function openCreateForm() {
  editingId.value = null
  formName.value = ''
  formUrl.value = ''
  formCategory.value = '效率工具'
  formDesc.value = ''
  formNoteBody.value = ''
  formTags.value = ''
  showForm.value = true
}

function openEditForm(bm: WebBookmark) {
  editingId.value = bm.id
  formName.value = bm.name
  formUrl.value = bm.url
  formCategory.value = bm.category
  formDesc.value = bm.description
  formNoteBody.value = bm.noteBody
  formTags.value = bm.tags.join('，')
  showForm.value = true
}

function submitBookmark() {
  if (!formName.value.trim() && !formUrl.value.trim()) {
    store.showToast('请至少填写网站名称或网址', 'warning')
    return
  }
  store.saveBookmark({
    id: editingId.value ?? undefined,
    name: formName.value,
    url: formUrl.value,
    category: formCategory.value,
    description: formDesc.value,
    noteBody: formNoteBody.value,
    tags: formTags.value.split(/[,，\s]+/).filter(Boolean)
  })
  showForm.value = false
  store.showToast(editingId.value ? '网站收藏已更新' : '已添加至网站与工具库', 'success')
}

function openExternalUrl(bm: WebBookmark) {
  if (bm.status !== 'valid' || !bm.url) {
    store.showToast('该条目尚未填写有效网址，可先点击“阅读说明”查看笔记', 'warning')
    return
  }
  const href = bm.url.startsWith('http') ? bm.url : `https://${bm.url}`
  window.open(href, '_blank', 'noopener,noreferrer')
}

async function handleDelete(bm: WebBookmark) {
  const ok = await askConfirm({
    title: '移除网站收藏',
    message: `确定移除网站收藏「${bm.name}」吗？`,
    confirmText: '确认移除',
    tone: 'danger'
  })
  if (!ok) return
  if (readingBookmark.value?.id === bm.id) readingBookmark.value = null
  store.deleteBookmark(bm.id)
  store.showToast('已移除该网站收藏', 'info')
}

const mobileSearchOpen = ref(false)

function toggleBmSearch() {
  const next = !mobileSearchOpen.value
  mobileSearchOpen.value = next
  if (next) showForm.value = false
}

function handleOpenCreate() {
  mobileSearchOpen.value = false
  openCreateForm()
}
</script>

<template>
  <div class="page-bookmarks">
    <header class="page-header">
      <div>
        <h1 class="page-title">网站与工具</h1>
      </div>
      <div class="bm-header-actions">
        <button
          type="button"
          class="zh-icon-btn bm-mobile-search-btn"
          :class="{ active: mobileSearchOpen || !!keyword.trim() }"
          aria-label="搜索网站"
          @click="toggleBmSearch"
        >
          <ZhIcon name="search" :size="16" />
        </button>
        <button type="button" class="zh-btn-primary bm-create-btn" @click="handleOpenCreate">
          <ZhIcon name="plus" :size="15" /> <span class="bm-create-label">新增网站收藏</span>
        </button>
      </div>
    </header>

    <!-- 筛选与搜索 -->
    <section class="filter-bar">
      <div class="cat-tabs">
        <button
          v-for="cat in categories"
          :key="cat"
          type="button"
          class="zh-filter-chip"
          :class="{ active: selectedCat === cat }"
          @click="selectedCat = cat"
        >
          {{ cat }}
        </button>
      </div>
      <div class="search-box" :class="{ 'mobile-search-visible': mobileSearchOpen || !!keyword.trim() }">
        <ZhIcon name="search" :size="15" />
        <input v-model="keyword" type="search" placeholder="搜索网站名称、域名或说明…" />
      </div>
    </section>

    <!-- 新建/编辑表单（桌面端内联，移动端自动升格为底部弹层） -->
    <div v-if="showForm" class="bm-form-sheet-wrap" @click.self="showForm = false">
      <section class="zh-card form-card">
        <div class="bm-mobile-sheet-top">
          <div class="mobile-sheet-grabber" />
          <div class="mobile-sheet-header">
            <h3>{{ editingId ? '编辑网站收藏' : '新增网站与工具' }}</h3>
            <button type="button" class="sheet-close-btn" aria-label="关闭" @click="showForm = false">
              <ZhIcon name="close" :size="16" />
            </button>
          </div>
        </div>
        <h3 class="bm-desktop-form-title">{{ editingId ? '编辑网站收藏' : '新增网站与工具' }}</h3>
        <div class="form-grid">
          <input v-model="formName" type="text" class="zh-input" placeholder="网站或工具名称…" />
          <input v-model="formUrl" type="url" class="zh-input" placeholder="网址（可留空，无网址仍可读说明）…" />
          <input v-model="formCategory" type="text" class="zh-input" placeholder="分类（如：效率工具）…" />
          <input v-model="formTags" type="text" class="zh-input" placeholder="标签（逗号分隔）…" />
        </div>
        <input v-model="formDesc" type="text" class="zh-input" placeholder="一句话摘要…" />
        <textarea v-model="formNoteBody" class="zh-input" rows="3" placeholder="详细使用说明、踩坑笔记或收藏理由…" />
        <div style="display: flex; gap: 8px; justify-content: flex-end;">
          <button type="button" class="zh-btn-soft" @click="showForm = false">取消</button>
          <button type="button" class="zh-btn-primary" @click="submitBookmark">保存收藏</button>
        </div>
      </section>
    </div>

    <!-- 网站说明阅读抽屉 -->
    <section v-if="readingBookmark" class="zh-card reader-card">
      <div class="reader-head">
        <div>
          <span class="zh-pill zh-pill-green">{{ readingBookmark.category }}</span>
          <h2 class="reader-title">{{ readingBookmark.name }}</h2>
          <p class="muted tnum">来源域名：{{ readingBookmark.domain }} · 收集于 {{ readingBookmark.createdAt }}</p>
        </div>
        <div style="display: flex; gap: 8px;">
          <button
            v-if="readingBookmark.status === 'valid'"
            type="button"
            class="zh-btn-primary"
            @click="openExternalUrl(readingBookmark)"
          >
            <ZhIcon name="external-link" :size="14" /> 访问外部网站
          </button>
          <button type="button" class="zh-btn-soft" @click="readingBookmark = null">关闭说明</button>
        </div>
      </div>
      <p class="reader-body">{{ readingBookmark.noteBody || readingBookmark.description || '暂无补充说明。' }}</p>
    </section>

    <EmptyState
      v-if="filteredBookmarks.length === 0"
      icon="globe"
      title="没有匹配的网站与工具"
      description="你可以清除搜索关键词，或新增一条常用工具收藏。"
    >
      <template #actions>
        <button type="button" class="zh-btn-soft" @click="keyword = ''; selectedCat = '全部'">重置筛选</button>
        <button type="button" class="zh-btn-primary" @click="openCreateForm">新增网站收藏</button>
      </template>
    </EmptyState>

    <!-- 卡片网格 -->
    <section v-else class="bm-grid">
      <article v-for="bm in filteredBookmarks" :key="bm.id" class="zh-card bm-card">
        <div class="bm-top">
          <span class="domain-pill">
            <ZhIcon name="globe" :size="13" />
            <span>{{ bm.domain }}</span>
          </span>
          <div style="display: flex; gap: 4px; align-items: center;">
            <span v-if="bm.status === 'no-url'" class="zh-pill warn-pill">无有效网址</span>
            <button type="button" class="icon-mini" :class="{ active: bm.pinned }" title="置顶" @click="store.togglePinBookmark(bm.id)">
              <ZhIcon name="pin" :size="13" />
            </button>
            <button type="button" class="icon-mini" title="编辑" @click="openEditForm(bm)">
              <ZhIcon name="pen" :size="13" />
            </button>
            <button type="button" class="icon-mini" title="移除" @click="handleDelete(bm)">
              <ZhIcon name="trash" :size="13" />
            </button>
          </div>
        </div>

        <h3 class="bm-title">{{ bm.name }}</h3>
        <p class="bm-desc">{{ bm.description || '点击下方“阅读说明”查看收藏备注。' }}</p>

        <div class="bm-tags">
          <span class="zh-pill zh-pill-neutral">{{ bm.category }}</span>
          <span v-for="t in bm.tags.slice(0, 3)" :key="t" class="mini-tag">#{{ t }}</span>
        </div>

        <div class="bm-actions">
          <button
            v-if="bm.status === 'valid'"
            type="button"
            class="zh-btn-primary sm-btn"
            @click="openExternalUrl(bm)"
          >
            <ZhIcon name="external-link" :size="13" /> 访问网站
          </button>
          <button
            type="button"
            :class="bm.status === 'valid' ? 'zh-btn-soft sm-btn' : 'zh-btn-primary sm-btn'"
            @click="readingBookmark = bm"
          >
            <ZhIcon name="book" :size="13" /> 阅读说明
          </button>
          <button
            v-if="bm.linkedNoteId"
            type="button"
            class="icon-mini"
            style="margin-left: auto;"
            title="打开关联知识笔记"
            @click="store.openNoteDetail(bm.linkedNoteId, false)"
          >
            <ZhIcon name="link" :size="14" />
          </button>
        </div>
      </article>
    </section>
  </div>
</template>

<style scoped>
.page-bookmarks { display: flex; flex-direction: column; gap: 16px; }
.page-header { display: flex; align-items: flex-end; justify-content: space-between; gap: 14px; flex-wrap: wrap; }
.page-title { font-size: var(--zh-title-xl); font-weight: 700; color: var(--zh-ink); }
.page-subtitle { margin-top: 4px; font-size: 13px; color: var(--zh-muted); }

.filter-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.cat-tabs { display: flex; gap: 6px; flex-wrap: wrap; }
.search-box { display: flex; align-items: center; gap: 8px; padding: 0 12px; height: 36px; width: 260px; border-radius: 10px; border: 1px solid var(--zh-border); background: var(--zh-panel); color: var(--zh-muted); }
.search-box input { flex: 1; border: none; outline: none; background: transparent; font-size: 13px; color: var(--zh-ink); }

.form-card, .reader-card { padding: 18px 20px; display: flex; flex-direction: column; gap: 10px; }
.form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.reader-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.reader-title { margin-top: 6px; font-size: 18px; font-weight: 700; }
.reader-body { font-size: 14px; line-height: 1.75; color: var(--zh-ink-secondary); white-space: pre-wrap; }
.muted { font-size: 12px; color: var(--zh-muted); }

.bm-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.bm-card { padding: 18px; display: flex; flex-direction: column; gap: 10px; }
.bm-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.domain-pill { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: var(--zh-ink-secondary); font-family: var(--zh-font-mono); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.warn-pill { background: rgba(245, 158, 11, 0.14); color: var(--zh-warning); }
.icon-mini { border: none; background: transparent; color: var(--zh-muted); padding: 4px; border-radius: 6px; }
.icon-mini.active { color: var(--zh-accent); background: var(--zh-accent-soft); }
.bm-title { font-size: 15.5px; font-weight: 700; color: var(--zh-ink); }
.bm-desc { font-size: 13px; color: var(--zh-ink-secondary); line-height: 1.6; }
.bm-tags { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.mini-tag { font-size: 11.5px; color: var(--zh-muted); }
.bm-actions { margin-top: auto; padding-top: 10px; border-top: 1px solid var(--zh-border); display: flex; gap: 8px; flex-wrap: wrap; }
.sm-btn { height: 32px; padding: 0 11px; font-size: 12px; }

.bm-header-actions { display: flex; align-items: center; gap: 8px; }
.bm-mobile-search-btn, .bm-mobile-sheet-top { display: none; }

@media (max-width: 1100px) { .bm-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 768px) {
  .bm-mobile-search-btn { display: inline-flex !important; }
  .bm-create-label { display: none; }
  .bm-create-btn { width: 44px; height: 44px; padding: 0 !important; justify-content: center; }
  .search-box:not(.mobile-search-visible) { display: none !important; }
  .bm-grid, .form-grid { grid-template-columns: 1fr; }
  .search-box { width: 100%; }
  .bm-desktop-form-title { display: none; }
  .bm-mobile-sheet-top { display: flex; flex-direction: column; gap: 8px; }
  .bm-form-sheet-wrap {
    position: fixed;
    inset: 0;
    z-index: 65;
    background: rgba(12, 20, 15, 0.42);
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
    display: flex;
    align-items: flex-end;
    justify-content: center;
  }
  .bm-form-sheet-wrap .form-card {
    width: 100%;
    max-height: 85vh;
    overflow-y: auto;
    border-radius: 28px 28px 0 0 !important;
    padding: 12px 16px calc(24px + env(safe-area-inset-bottom, 0px)) !important;
    animation: iosSheetUp 220ms cubic-bezier(0.32, 0.72, 0, 1);
  }
}
</style>
