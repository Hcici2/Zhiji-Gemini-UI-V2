<script setup lang="ts">
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import ZhIcon from '../components/ZhIcon.vue'
import ZhSelect from '../components/ZhSelect.vue'
import ZhDatePicker from '../components/ZhDatePicker.vue'
import ZhMarkdownView from '../components/ZhMarkdownView.vue'
import EmptyState from '../components/EmptyState.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { askConfirm } from '../composables/useConfirmDialog'
import { useBatchOutsideDismiss } from '../composables/useMobileOutsideClose'
import { shiftDateStr } from '../utils/date'
import type { KnowledgeViewMode, KnowledgeNote } from '../types'
import { isProject } from '../utils/project'
import { readStorageJson, writeStorageJson } from '../services/storageService'

const store = useZhijiStore()

type SliceTab = 'all' | 'inbox' | 'projects' | 'results' | 'pinned' | 'recent7d' | 'conflicts'

const activeSlice = ref<SliceTab>('all')
const creatingProject = ref(false)
const projectName = ref('')
const projectError = ref(false)
const projects = computed(() => store.knowledgeNotes.value.filter(isProject))
const index = computed(() => {
  const notes = new Map(store.knowledgeNotes.value.map(n => [n.id,n]))
  const children = new Map<string,KnowledgeNote[]>()
  const results = new Map<string,KnowledgeNote[]>()
  for (const n of projects.value) {
    const parentId = n.project.parentId
    if (parentId && notes.get(parentId)?.project) {
      children.set(parentId,[...children.get(parentId) ?? [],n])
    }
    for (const id of n.project.noteIds) {
      if (notes.has(id) && n.project.records?.[id]?.resultAt) results.set(id,[...results.get(id) ?? [],n])
    }
  }
  return { notes, children, results }
})
function projectCaption(n: KnowledgeNote) {
  const data = n.project
  if (!data) return ''
  const count = index.value.children.get(n.id)?.length
  const parent = data.parentId && index.value.notes.get(data.parentId)
  return (parent ? parent.title + ' / ' : '') + (count ? count + ' 个子项目 · 本层 ' : '') +
    data.noteIds.filter(id => index.value.notes.has(id)).length + ' 份资料 · ' +
    data.todoIds.filter(id => store.todoHabits.value.some(t => t.id === id)).length + ' 项计划'
}
const projectCount = computed(() => projects.value.filter(n =>
  !n.project.parentId || !index.value.notes.has(n.project.parentId)).length)
const resultCovers = computed(() => {
  const images = new Map(store.attachments.value.filter(a => a.fileType === 'image'
    && a.previewDataUrl?.startsWith('data:image/')).map(a => [a.id, a.previewDataUrl]))
  const covers = new Map<string,string>()
  for (const id of index.value.results.keys()) {
    const image = index.value.notes.get(id)?.attachmentIds.map(file => images.get(file)).find(Boolean)
    if (image) covers.set(id,image)
  }
  return covers
})
watch(store.currentWorkspace, () => {
  creatingProject.value = projectError.value = false
  projectName.value = ''
})
function createProject() {
  if (!projectName.value.trim()) return
  const created = store.createProject(projectName.value)
  if (!created) { projectError.value = true; return }
  projectName.value = ''
  creatingProject.value = projectError.value = false
  resetAllFilters()
  activeSlice.value = 'projects'
  store.openKnowledge(created.id)
}
const phone = window.matchMedia('(max-width:768px)')
const mobile = ref(phone.matches)
function resize() { mobile.value = phone.matches }
phone.addEventListener('change',resize)
onBeforeUnmount(() => phone.removeEventListener('change',resize))
const modeKey = computed(() => 'zhiji-library-mode:' + store.currentWorkspace.value + (mobile.value ? ':mobile' : ':desktop'))
const mode = ref<KnowledgeViewMode>('cards')
watch(modeKey, key => {
  const saved = readStorageJson<KnowledgeViewMode>(key).data
  mode.value = saved === 'table' || (!mobile.value && saved === 'split') ? saved : 'cards'
}, {immediate:true})
const viewMode = computed({
  get: () => mode.value,
  set: (value:KnowledgeViewMode) => {
    mode.value = value
    if (!writeStorageJson(modeKey.value, value).ok) store.showToast('本次已切换，浏览偏好未保存','info')
  }
})
const selectedCategory = ref<string>('全部')
const selectedTag = ref<string>('')
const keyword = ref<string>('')
const sortBy = ref<'latest' | 'oldest' | 'updated' | 'title'>('latest')
const dateFrom = ref<string>('')
const dateTo = ref<string>('')
const visibleLimit = ref(6)

function getMatchSnippet(body: string, fallbackExcerpt: string): string {
  const q = keyword.value.trim()
  if (!q) return fallbackExcerpt
  const idx = body.toLowerCase().indexOf(q.toLowerCase())
  if (idx < 0) return fallbackExcerpt
  const start = Math.max(0, idx - 24)
  const end = Math.min(body.length, idx + q.length + 64)
  const snippet = body.slice(start, end).replace(/\s+/g, ' ').trim()
  return `${start > 0 ? '…' : ''}${snippet}${end < body.length ? '…' : ''}`
}

// 批量操作
const batchMode = ref(false)
const selectedIds = ref<string[]>([])
const batchTargetCat = ref('')
const batchTargetDate = ref(store.todayStr.value)
const batchAppendTag = ref('')

useBatchOutsideDismiss(batchMode, '.kb-card, .kb-list-row', () => {
  batchMode.value = false
  selectedIds.value = []
})

// 分类与标签集中管理
const showCategoryMgr = ref(false)
const newCatName = ref('')
const renameOldCat = ref('')
const renameNewCat = ref('')
const renameOldTag = ref('')
const renameNewTag = ref('')
const removeTagTarget = ref('')

// 常用筛选与高级筛选抽屉（移动端全部工具互斥显隐）
const showAdvancedFilter = ref(false)
const showSaveFilter = ref(false)
const newFilterName = ref('')
const mobileSearchOpen = ref(false)

function toggleKbSearch() {
  const next = !mobileSearchOpen.value
  mobileSearchOpen.value = next
  if (next) {
    showAdvancedFilter.value = false
    showCategoryMgr.value = false
    batchMode.value = false
    selectedIds.value = []
  }
}

function toggleKbFilter() {
  const next = !showAdvancedFilter.value
  showAdvancedFilter.value = next
  if (next) {
    mobileSearchOpen.value = false
    showCategoryMgr.value = false
    batchMode.value = false
    selectedIds.value = []
  }
}

function toggleKbCategoryMgr() {
  const next = !showCategoryMgr.value
  showCategoryMgr.value = next
  if (next) {
    mobileSearchOpen.value = false
    showAdvancedFilter.value = false
    batchMode.value = false
    selectedIds.value = []
  }
}

function toggleKbBatch() {
  const next = !batchMode.value
  batchMode.value = next
  selectedIds.value = []
  if (next) {
    mobileSearchOpen.value = false
    showAdvancedFilter.value = false
    showCategoryMgr.value = false
  }
}

const activeFilterCount = computed(() => {
  let c = 0
  if (selectedCategory.value !== '全部') c++
  if (selectedTag.value) c++
  if (dateFrom.value || dateTo.value) c++
  if (sortBy.value !== 'latest') c++
  return c
})

const recent7dCutoff = computed(() => shiftDateStr(store.todayStr.value, -6))

const knowledgeSavedFilters = computed(() =>
  [...store.savedFilters.value]
    .filter(f => f.scope === 'knowledge')
    .sort((a, b) => (a.pinned === b.pinned ? a.order - b.order : a.pinned ? -1 : 1))
)

const allTags = computed(() => {
  const map = new Map<string, number>()
  for (const n of store.knowledgeNotes.value) {
    for (const t of n.tags) map.set(t, (map.get(t) ?? 0) + 1)
  }
  return [...map.entries()].sort((a, b) => b[1] - a[1])
})

const categoryFilterOptions = computed(() => [
  { value: '全部', label: '全部分类' },
  ...store.knowledgeCategories.value.map(c => ({ value: c, label: c }))
])
const sortOptions = [
  { value: 'latest', label: '最新归档' },
  { value: 'oldest', label: '最早归档' },
  { value: 'updated', label: '最近修改' },
  { value: 'title', label: '标题排序' }
]
const renameCatOptions = computed(() =>
  store.knowledgeCategories.value.filter(x => x !== '收集箱').map(c => ({ value: c, label: c }))
)
const batchCatOptions = computed(() => [
  { value: '', label: '保持原分类' },
  ...store.knowledgeCategories.value.map(c => ({ value: c, label: `移至 ${c}` }))
])
const renameTagOptions = computed(() =>
  allTags.value.map(([t, c]) => ({ value: t, label: `#${t} (${c})` }))
)
const removeTagOptions = computed(() =>
  allTags.value.map(([t, c]) => ({ value: t, label: `#${t}（影响 ${c} 篇）` }))
)

const filteredNotes = computed(() => {
  const q = keyword.value.trim().toLowerCase()
  const list = store.knowledgeNotes.value.filter(n => {
    if (activeSlice.value === 'inbox' && n.category !== '收集箱') return false
    if (activeSlice.value === 'projects') {
      if (!n.project) return false
      if (n.project.parentId && index.value.notes.has(n.project.parentId) &&
          !q && selectedCategory.value === '全部' && !selectedTag.value && !dateFrom.value && !dateTo.value) return false
    }
    if (activeSlice.value === 'results' && !index.value.results.has(n.id)) return false
    if (activeSlice.value === 'pinned' && !n.pinned) return false
    if (activeSlice.value === 'recent7d' && n.archiveDate < recent7dCutoff.value) return false
    if (activeSlice.value === 'conflicts' && !n.conflict) return false
    if (selectedCategory.value !== '全部' && n.category !== selectedCategory.value) return false
    if (selectedTag.value && !n.tags.includes(selectedTag.value)) return false
    if (dateFrom.value && n.archiveDate < dateFrom.value) return false
    if (dateTo.value && n.archiveDate > dateTo.value) return false
    if (q) {
      const hay = [n.title, n.body, n.category, ...n.tags, n.sourceUrl, n.project?.next?.text,
        ...index.value.results.get(n.id)?.map(p => p.title) ?? []].join(' ').toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })

  return [...list].sort((a, b) => {
    if (a.pinned && !b.pinned) return -1
    if (!a.pinned && b.pinned) return 1
    if (sortBy.value === 'oldest') return a.archiveDate.localeCompare(b.archiveDate)
    if (sortBy.value === 'updated') return b.updatedAt.localeCompare(a.updatedAt)
    if (sortBy.value === 'title') return store.getNoteDisplayTitle(a).localeCompare(store.getNoteDisplayTitle(b), 'zh-CN')
    return b.archiveDate.localeCompare(a.archiveDate)
  })
})

const previewNote = computed(
  () => filteredNotes.value.find(n => n.id === store.selectedNoteId.value) ?? filteredNotes.value[0] ?? null
)

const displayedNotes = computed(() => filteredNotes.value.slice(0, visibleLimit.value))
const remainingNotesCount = computed(() => Math.max(0, filteredNotes.value.length - visibleLimit.value))

function createNewNote() {
  if (activeSlice.value === 'projects') { creatingProject.value = true; return }
  const created = store.saveKnowledgeNote({
    title: '',
    body: '',
    category: activeSlice.value === 'inbox' ? '收集箱' : selectedCategory.value === '全部' ? '收集箱' : selectedCategory.value,
    tags: selectedTag.value ? [selectedTag.value] : [],
    archiveDate: store.todayStr.value
  })
  store.showToast('已创建新知识笔记并进入编辑页', 'success')
  store.openNoteDetail(created.id, false)
}

function toggleSelect(id: string) {
  if (selectedIds.value.includes(id)) {
    selectedIds.value = selectedIds.value.filter(x => x !== id)
  } else {
    selectedIds.value.push(id)
  }
}

function applyBatchUpdate() {
  if (!selectedIds.value.length) return
  store.batchUpdateNotes(selectedIds.value, {
    category: batchTargetCat.value || undefined,
    archiveDate: batchTargetDate.value || undefined,
    appendTag: batchAppendTag.value.trim() || undefined
  })
  store.showToast(`已批量整理 ${selectedIds.value.length} 条知识记录`, 'success')
  selectedIds.value = []
  batchAppendTag.value = ''
}

async function batchMoveToTrash() {
  if (!selectedIds.value.length) return
  const ok = await askConfirm({
    title: '批量移入回收站',
    message: `确定将选中的 ${selectedIds.value.length} 条笔记移入回收站吗？移入后仍可在回收站恢复。`,
    confirmText: '移入回收站',
    tone: 'danger'
  })
  if (!ok) return
  for (const id of [...selectedIds.value]) {
    store.moveNoteToTrash(id)
  }
  store.showToast(`已将 ${selectedIds.value.length} 条笔记移入回收站`, 'info')
  selectedIds.value = []
}

function handleCreateCategory() {
  if (!store.createCategory(newCatName.value)) {
    store.showToast('分类名称不能为空或已存在', 'warning')
    return
  }
  store.showToast(`已新建分类「${newCatName.value.trim()}」`, 'success')
  newCatName.value = ''
}

function handleRenameCategory() {
  const count = store.renameCategory(renameOldCat.value, renameNewCat.value)
  if (!renameNewCat.value.trim() || renameOldCat.value === '收集箱') {
    store.showToast('收集箱为系统默认视图不可改名，请填写有效新名称', 'warning')
    return
  }
  store.showToast(`分类已改名，同步更新 ${count} 条关联笔记`, 'success')
  renameOldCat.value = ''
  renameNewCat.value = ''
}

async function handleRenameTag() {
  if (!renameOldTag.value || !renameNewTag.value.trim()) {
    store.showToast('请选择原标签并填写新名称', 'warning')
    return
  }
  const affected = store.knowledgeNotes.value.filter(n => n.tags.includes(renameOldTag.value)).length
  const ok = await askConfirm({
    title: '批量重命名标签',
    message: `确定将标签 #${renameOldTag.value} 改名为 #${renameNewTag.value.trim()} 吗？将同步更新 ${affected} 条关联笔记。`,
    confirmText: '确认改名'
  })
  if (!ok) return
  const count = store.renameTag(renameOldTag.value, renameNewTag.value)
  if (selectedTag.value === renameOldTag.value) selectedTag.value = renameNewTag.value.trim()
  store.showToast(`标签已改名，已同步更新 ${count} 条笔记`, 'success')
  renameOldTag.value = ''
  renameNewTag.value = ''
}

async function handleRemoveTag() {
  if (!removeTagTarget.value) return
  const affected = store.knowledgeNotes.value.filter(n => n.tags.includes(removeTagTarget.value)).length
  const ok = await askConfirm({
    title: '批量移除标签',
    message: `确定从全部笔记中移除标签 #${removeTagTarget.value} 吗？预计影响 ${affected} 条笔记（不删除笔记正文）。`,
    confirmText: '确认移除',
    tone: 'danger'
  })
  if (!ok) return
  const count = store.removeTag(removeTagTarget.value)
  if (selectedTag.value === removeTagTarget.value) selectedTag.value = ''
  store.showToast(`已从 ${count} 条笔记移除标签 #${removeTagTarget.value}`, 'info')
  removeTagTarget.value = ''
}

function saveCurrentFilter() {
  const name = newFilterName.value.trim()
  if (!name) return
  store.saveSearchFilter({
    name,
    scope: 'knowledge',
    keyword: keyword.value,
    category: selectedCategory.value,
    tags: selectedTag.value ? [selectedTag.value] : [],
    datePreset: dateFrom.value || dateTo.value ? 'custom' : 'all',
    dateFrom: dateFrom.value,
    dateTo: dateTo.value,
    sortBy: sortBy.value,
    pinned: false
  })
  newFilterName.value = ''
  showSaveFilter.value = false
  store.showToast(`已保存常用搜索「${name}」`, 'success')
}

function applySavedFilter(id: string) {
  const f = store.savedFilters.value.find(item => item.id === id)
  if (!f) return
  keyword.value = f.keyword
  selectedCategory.value = f.category || '全部'
  selectedTag.value = f.tags[0] || ''
  dateFrom.value = f.dateFrom || ''
  dateTo.value = f.dateTo || ''
  if (f.sortBy === 'latest' || f.sortBy === 'oldest' || f.sortBy === 'updated' || f.sortBy === 'title') {
    sortBy.value = f.sortBy
  }
  store.showToast(`已载入常用搜索「${f.name}」`, 'info')
}

function resetAllFilters() {
  activeSlice.value = 'all'
  selectedCategory.value = '全部'
  selectedTag.value = ''
  keyword.value = ''
  dateFrom.value = ''
  dateTo.value = ''
}
watch(store.libraryRequest, tab => {
  if (!tab) return
  resetAllFilters()
  activeSlice.value = tab
  batchMode.value = false
  store.libraryRequest.value = null
}, { immediate:true })
</script>

<template>
  <div class="page-kb">
    <header class="page-header">
      <div>
        <h1 class="page-title">{{ activeSlice === 'projects' ? '项目文件夹' : activeSlice === 'results' ? '项目成果' : '全部资料' }}</h1>
        <p class="page-subtitle tnum">
          {{ store.currentWorkspaceInfo.value.label }} ·
          <span v-if="activeSlice === 'projects'">{{ projectCount }} 个项目 · {{ projects.length - projectCount }} 个子项目</span>
          <span v-else-if="activeSlice === 'results'">{{ index.results.size }} 份成果</span>
          <span v-else>共 <strong>{{ store.knowledgeNotes.value.length }}</strong> 条记录</span>
        </p>
      </div>
      <div class="header-actions">
        <button
          type="button"
          class="zh-icon-btn kb-mobile-search-btn"
          :class="{ active: mobileSearchOpen || !!keyword.trim() }"
          title="搜索笔记"
          aria-label="搜索笔记"
          @click="toggleKbSearch"
        >
          <ZhIcon name="search" :size="16" />
        </button>
        <button
          type="button"
          class="zh-icon-btn kb-mobile-filter-icon"
          :class="{ active: showAdvancedFilter || activeFilterCount > 0 }"
          title="筛选与排序"
          aria-label="筛选与排序"
          @click="toggleKbFilter"
        >
          <ZhIcon name="filter" :size="16" />
          <span v-if="activeFilterCount > 0" class="icon-badge-dot tnum">{{ activeFilterCount }}</span>
        </button>
        <button
          type="button"
          class="zh-icon-btn"
          :class="{ active: showCategoryMgr }"
          title="分类与标签管理"
          aria-label="分类与标签管理"
          @click="toggleKbCategoryMgr"
        >
          <ZhIcon name="folder" :size="16" />
        </button>
        <button
          type="button"
          class="zh-icon-btn"
          data-batch-toggle
          :class="{ active: batchMode }"
          :title="batchMode ? '退出批量整理' : '批量整理笔记'"
          aria-label="批量整理笔记"
          @click="toggleKbBatch"
        >
          <ZhIcon name="check-square" :size="16" />
        </button>
        <button v-if="mobile" type="button" class="zh-icon-btn" :aria-label="viewMode === 'table' ? '切换为卡片' : '切换为列表'"
          @click="viewMode = viewMode === 'table' ? 'cards' : 'table'"><ZhIcon :name="viewMode === 'table' ? 'grid' : 'list'"/></button>
        <button type="button" class="zh-btn-primary kb-create-btn" @click="createNewNote" :aria-label="activeSlice === 'projects' ? '新建项目' : '新建笔记'">
          <ZhIcon name="plus" :size="15" />
          <span class="kb-create-label">{{ activeSlice === 'projects' ? '新建项目' : '新建笔记' }}</span>
        </button>
      </div>
    </header>

    <!-- 继续上次有效阅读条（主动关闭后不再强制重开） -->
    <section v-if="store.lastReadNote.value && activeSlice === 'all'" class="resume-read-bar">
      <div class="resume-left">
        <ZhIcon name="book" :size="14" />
        <span>上次阅读：<strong>{{ store.getNoteDisplayTitle(store.lastReadNote.value) }}</strong></span>
      </div>
      <div style="display: flex; gap: 6px;">
        <button type="button" class="zh-btn-primary sm-btn" @click="store.openNoteDetail(store.lastReadNote.value.id, false)">
          继续阅读
        </button>
        <button type="button" class="zh-icon-btn sm-icon" title="关闭提示" @click="store.markLastReadNote(null)">
          <ZhIcon name="close" :size="13" />
        </button>
      </div>
    </section>

    <!-- 统一单行工具栏：视图切片 + 紧凑搜索 + 折叠筛选 + 纯图标视图切换 -->
    <section class="slice-bar">
      <div class="slice-tabs">
        <button type="button" class="zh-filter-chip" :class="{ active: activeSlice === 'all' }" @click="activeSlice = 'all'">
          全部 <span class="chip-count">{{ store.knowledgeNotes.value.length }}</span>
        </button>
        <button type="button" class="zh-filter-chip" :class="{ active: activeSlice === 'inbox' }" @click="activeSlice = 'inbox'">
          <ZhIcon name="inbox" :size="13" /> 收集箱 <span class="chip-count">{{ store.inboxNotesCount.value }}</span>
        </button>
        <button type="button" class="zh-filter-chip" :class="{ active: activeSlice === 'projects' }" @click="activeSlice = 'projects'">
          <ZhIcon name="folder" :size="14"/> 项目 <span class="chip-count">{{ projectCount }}</span>
        </button>
        <button type="button" class="zh-filter-chip" :class="{ active: activeSlice === 'results' }" @click="activeSlice = 'results'">
          <ZhIcon name="bookmark" :size="14"/> 成果 <span class="chip-count">{{ index.results.size }}</span>
        </button>
        <button type="button" class="zh-filter-chip" :class="{ active: activeSlice === 'pinned' }" @click="activeSlice = 'pinned'">
          <ZhIcon name="pin" :size="13" /> 已置顶 <span class="chip-count">{{ store.pinnedNotesCount.value }}</span>
        </button>
        <button type="button" class="zh-filter-chip" :class="{ active: activeSlice === 'recent7d' }" @click="activeSlice = 'recent7d'">
          近 7 天
        </button>
        <button
          v-if="store.conflictNotesCount.value > 0"
          type="button"
          class="zh-filter-chip warn-chip"
          :class="{ active: activeSlice === 'conflicts' }"
          @click="activeSlice = 'conflicts'"
        >
          <ZhIcon name="git-merge" :size="13" /> 冲突 <span class="chip-count">{{ store.conflictNotesCount.value }}</span>
        </button>
      </div>

      <div class="toolbar-right" :class="{ 'mobile-search-visible': mobileSearchOpen || !!keyword.trim() }">
        <div class="search-wrap compact">
          <ZhIcon name="search" :size="14" />
          <input v-model="keyword" type="search" placeholder="搜索笔记…" aria-label="搜索知识库" />
        </div>

        <button
          type="button"
          class="zh-btn-soft filter-toggle-btn"
          :class="{ active: showAdvancedFilter || activeFilterCount > 0 }"
          @click="toggleKbFilter"
        >
          <ZhIcon name="filter" :size="14" />
          <span>筛选</span>
          <span v-if="activeFilterCount > 0" class="filter-dot tnum">{{ activeFilterCount }}</span>
        </button>

        <div class="view-switcher" role="group" aria-label="切换视图">
          <button type="button" :class="{ active: viewMode === 'cards' }" title="卡片视图" @click="viewMode = 'cards'">
            <ZhIcon name="grid" :size="14" />
          </button>
          <button type="button" :class="{ active: viewMode === 'split' }" title="分栏预览" @click="viewMode = 'split'">
            <ZhIcon name="panel-left" :size="14" />
          </button>
          <button type="button" :class="{ active: viewMode === 'table' }" title="紧凑列表" @click="viewMode = 'table'">
            <ZhIcon name="list" :size="14" />
          </button>
        </div>
      </div>
    </section>

    <form v-if="activeSlice === 'projects' && creatingProject" class="zh-card project-create" @submit.prevent="createProject">
      <input class="zh-input" v-model="projectName" placeholder="项目名称" aria-label="项目名称" maxlength="80" required/>
      <button type="button" class="zh-btn-soft" @click="creatingProject = false">取消</button>
      <button type="submit" class="zh-btn-primary" :disabled="!projectName.trim()">{{ projectError ? '重试' : '创建' }}</button>
      <span v-if="projectError" role="alert">保存失败，名称已保留，请检查存储空间。</span>
    </form>

    <!-- 已激活条件轻量展示条（折叠时也能一眼看清当前筛选，可一键点掉） -->
    <div v-if="activeFilterCount > 0" class="active-filters-strip">
      <span v-if="selectedCategory !== '全部'" class="zh-pill zh-pill-green">
        分类：{{ selectedCategory }}
        <button type="button" class="pill-x" aria-label="清除分类筛选" @click="selectedCategory = '全部'">×</button>
      </span>
      <span v-if="selectedTag" class="zh-pill zh-pill-green">
        #{{ selectedTag }}
        <button type="button" class="pill-x" aria-label="清除标签筛选" @click="selectedTag = ''">×</button>
      </span>
      <span v-if="dateFrom || dateTo" class="zh-pill zh-pill-neutral tnum">
        {{ dateFrom || '不限' }} ~ {{ dateTo || '不限' }}
        <button type="button" class="pill-x" aria-label="清除日期筛选" @click="dateFrom = ''; dateTo = ''">×</button>
      </span>
      <span v-if="sortBy !== 'latest'" class="zh-pill zh-pill-neutral">
        排序：{{ sortOptions.find(s => s.value === sortBy)?.label }}
        <button type="button" class="pill-x" aria-label="恢复默认排序" @click="sortBy = 'latest'">×</button>
      </span>
      <button type="button" class="zh-btn-ghost sm-btn" @click="resetAllFilters">清除全部</button>
    </div>

    <!-- 可展开的高级筛选与常用搜索抽屉（桌面端内联展开，移动端自动切换为底部弹层） -->
    <div v-if="showAdvancedFilter" class="kb-filter-sheet-wrap" @click.self="showAdvancedFilter = false">
      <section class="zh-card filter-panel">
        <div class="mobile-only-sheet-top">
          <div class="mobile-sheet-grabber" />
          <div class="mobile-sheet-header">
            <h3>筛选与排序</h3>
            <button type="button" class="sheet-close-btn" aria-label="关闭筛选" @click="showAdvancedFilter = false">
              <ZhIcon name="close" :size="16" />
            </button>
          </div>
        </div>
        <div class="filter-row">
          <ZhSelect v-model="selectedCategory" :options="categoryFilterOptions" aria-label="按分类筛选" min-width="128px" />
          <ZhSelect v-model="sortBy" :options="sortOptions" aria-label="排序方式" min-width="124px" />
          <ZhDatePicker v-model="dateFrom" placeholder="起始日期" min-width="136px" />
          <span class="muted">至</span>
          <ZhDatePicker v-model="dateTo" placeholder="结束日期" min-width="136px" />
          <button type="button" class="zh-btn-soft sm-btn" @click="showSaveFilter = !showSaveFilter">
            <ZhIcon name="bookmark" :size="13" /> 保存筛选
          </button>
          <button v-if="activeFilterCount > 0" type="button" class="zh-btn-ghost sm-btn desktop-only-reset" @click="resetAllFilters">重置</button>
        </div>

        <div v-if="showSaveFilter" class="inline-bar">
          <input
            v-model="newFilterName"
            type="text"
            class="zh-input sm-input"
            placeholder="命名常用筛选…"
            @keydown.enter.prevent="saveCurrentFilter"
          />
          <button type="button" class="zh-btn-primary sm-btn" @click="saveCurrentFilter">保存</button>
          <button type="button" class="zh-btn-soft sm-btn" @click="showSaveFilter = false">取消</button>
        </div>

        <div class="meta-chips-row">
          <div v-if="knowledgeSavedFilters.length" class="saved-group">
            <span class="muted">常用：</span>
            <span v-for="sf in knowledgeSavedFilters" :key="sf.id" class="saved-chip">
              <button type="button" class="saved-name-btn" @click="applySavedFilter(sf.id); showAdvancedFilter = false">
                <ZhIcon v-if="sf.pinned" name="pin" :size="11" /> {{ sf.name }}
              </button>
              <span class="saved-hover-acts">
                <button type="button" title="前移" @click="store.moveSavedFilterOrder(sf.id, -1)">‹</button>
                <button type="button" title="后移" @click="store.moveSavedFilterOrder(sf.id, 1)">›</button>
                <button type="button" title="置顶" @click="store.togglePinSavedFilter(sf.id)"><ZhIcon name="pin" :size="11" /></button>
                <button type="button" title="移除" @click="store.removeSavedFilter(sf.id)">×</button>
              </span>
            </span>
          </div>

          <div v-if="allTags.length" class="tag-group">
            <span class="muted">标签：</span>
            <button
              v-for="[tag, count] in allTags.slice(0, 8)"
              :key="tag"
              type="button"
              class="tag-pill"
              :class="{ active: selectedTag === tag }"
              @click="selectedTag = selectedTag === tag ? '' : tag"
            >
              #{{ tag }} <em class="tnum">{{ count }}</em>
            </button>
          </div>
        </div>

        <div class="mobile-only-sheet-foot mobile-sheet-footer">
          <button type="button" class="zh-btn-soft" @click="resetAllFilters">重置条件</button>
          <button type="button" class="zh-btn-primary" @click="showAdvancedFilter = false">完成 ({{ filteredNotes.length }})</button>
        </div>
      </section>
    </div>

    <!-- 分类与标签集中管理面板（桌面端内联，移动端自动升格为底部弹层） -->
    <div v-if="showCategoryMgr" class="kb-mgr-sheet-wrap" @click.self="showCategoryMgr = false">
      <section class="zh-card mgr-panel">
        <div class="mobile-only-sheet-top">
          <div class="mobile-sheet-grabber" />
          <div class="mobile-sheet-header">
            <h3>分类与标签管理</h3>
            <button type="button" class="sheet-close-btn" aria-label="关闭" @click="showCategoryMgr = false">
              <ZhIcon name="close" :size="16" />
            </button>
          </div>
        </div>
        <div class="mgr-row">
          <strong>新建分类：</strong>
          <input v-model="newCatName" type="text" class="zh-input sm-input" placeholder="输入新分类名…" />
          <button type="button" class="zh-btn-primary sm-btn" @click="handleCreateCategory">添加</button>
        </div>
        <div class="mgr-row">
          <strong>重命名分类：</strong>
          <ZhSelect v-model="renameOldCat" :options="renameCatOptions" placeholder="选择原分类…" size="sm" min-width="150px" />
          <input v-model="renameNewCat" type="text" class="zh-input sm-input" placeholder="输入新名称…" />
          <button type="button" class="zh-btn-soft sm-btn" @click="handleRenameCategory">确认改名</button>
        </div>
        <div class="mgr-row">
          <strong>标签改名：</strong>
          <ZhSelect v-model="renameOldTag" :options="renameTagOptions" placeholder="选择已有标签…" size="sm" min-width="150px" />
          <input v-model="renameNewTag" type="text" class="zh-input sm-input" placeholder="输入新标签名…" />
          <button type="button" class="zh-btn-soft sm-btn" @click="handleRenameTag">批量改名</button>
        </div>
        <div class="mgr-row">
          <strong>移除标签：</strong>
          <ZhSelect v-model="removeTagTarget" :options="removeTagOptions" placeholder="选择要移除的标签…" size="sm" min-width="170px" />
          <button type="button" class="zh-btn-danger sm-btn" :disabled="!removeTagTarget" @click="handleRemoveTag">确认移除标签</button>
        </div>
      </section>
    </div>

    <!-- 批量整理工具条（移动端固定在屏幕底部弹出，不挤压列表） -->
    <section v-if="batchMode" class="batch-toolbar mobile-bottom-batch-dock">
      <div class="batch-dock-head">
        <span class="tnum">已选择 <strong>{{ selectedIds.length }}</strong> 条</span>
        <button type="button" class="batch-dock-close" @click="batchMode = false; selectedIds = []">完成</button>
      </div>
      <button type="button" class="zh-btn-soft sm-btn" @click="selectedIds = filteredNotes.map(n => n.id)">全选结果</button>
      <button type="button" class="zh-btn-soft sm-btn" @click="selectedIds = []">清空</button>
      <ZhSelect v-model="batchTargetCat" :options="batchCatOptions" size="sm" min-width="140px" />
      <ZhDatePicker v-model="batchTargetDate" size="sm" placeholder="目标归档日" min-width="134px" />
      <input v-model="batchAppendTag" type="text" class="zh-input sm-input" placeholder="追加标签…" />
      <button type="button" class="zh-btn-primary sm-btn" :disabled="!selectedIds.length" @click="applyBatchUpdate">应用整理</button>
      <button type="button" class="zh-btn-danger sm-btn" :disabled="!selectedIds.length" @click="batchMoveToTrash">移入回收站</button>
    </section>

    <!-- 读取失败态（明确区分“读取失败”与“空内容”，绝不误导用户重建资料） -->
    <section v-if="store.simulatedReadError.value" class="zh-card read-error-card" role="alert">
      <div class="read-err-icon"><ZhIcon name="alert" :size="24" /></div>
      <div>
        <h3>资料空间读取失败（非空空间）</h3>
        <p class="muted">{{ store.simulatedReadError.value }}</p>
        <p class="muted">你的原有笔记不会被覆盖或清空，请点击下方按钮重试读取。</p>
      </div>
      <button
        type="button"
        class="zh-btn-primary sm-btn"
        @click="store.triggerSimulatedReadError(null); store.showToast('重新读取资料空间成功', 'success')"
      >
        <ZhIcon name="refresh" :size="14" /> 重试读取
      </button>
    </section>

    <EmptyState v-else-if="activeSlice === 'projects' && !projects.length" icon="folder" title="还没有项目"
      description="把一件事的想法、资料和计划放在一起，随时接着做。">
      <template #actions>
        <button v-if="!creatingProject" class="zh-btn-primary" @click="createNewNote"><ZhIcon name="plus"/>新建项目</button>
      </template>
    </EmptyState>
    <EmptyState v-else-if="activeSlice === 'results' && !index.results.size" icon="bookmark" title="还没有项目成果"
      description="进入项目，点击一份资料旁的书签，就能在这里找到原件。">
      <template #actions><button class="zh-btn-soft" @click="resetAllFilters(); activeSlice = 'projects'">查看项目</button></template>
    </EmptyState>
    <!-- 空状态 -->
    <EmptyState
      v-else-if="filteredNotes.length === 0"
      icon="library"
      :title="store.knowledgeNotes.value.length === 0 ? '当前空间还没有知识记录' : '没有符合当前条件的知识记录'"
      description="保留当前生效筛选，你可以逐项清除或新建一条笔记。"
    >
      <template #actions>
        <button v-if="store.knowledgeNotes.value.length > 0" type="button" class="zh-btn-soft" @click="resetAllFilters">
          清除全部筛选
        </button>
        <button type="button" class="zh-btn-primary" @click="createNewNote">
          <ZhIcon name="plus" :size="15" /> {{ activeSlice === 'projects' ? '新建项目' : '新建笔记' }}
        </button>
      </template>
    </EmptyState>

    <!-- 视图 1：卡片网格 -->
    <section v-else-if="viewMode === 'cards'" class="kb-cards-grid">
      <article
        v-for="note in displayedNotes"
        :key="note.id"
        class="zh-card zh-card-interactive kb-card"
        @click="!batchMode ? store.openKnowledge(note.id) : toggleSelect(note.id)"
        @keydown.enter.self="!batchMode ? store.openKnowledge(note.id) : toggleSelect(note.id)" tabindex="0"
      >
        <div class="kb-card-top">
          <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
            <input
              v-if="batchMode"
              type="checkbox"
              :checked="selectedIds.includes(note.id)"
              @click.stop
              @change="toggleSelect(note.id)"
            />
            <span class="zh-pill zh-pill-green">{{ note.category }}</span>
            <span v-if="note.pinned" class="zh-pill zh-pill-neutral">已置顶</span>
            <span v-if="note.conflict" class="zh-pill conflict-pill">有冲突待裁决</span>
          </div>
          <button
            type="button"
            class="pin-btn"
            :class="{ active: note.pinned }"
            title="置顶/取消置顶"
            @click.stop="store.togglePinNote(note.id)"
          >
            <ZhIcon name="pin" :size="14" />
          </button>
        </div>

        <img v-if="activeSlice === 'results' && resultCovers.has(note.id)" class="result-image" :src="resultCovers.get(note.id)" alt=""/>
        <h3 class="kb-card-title"><ZhIcon v-if="note.project" name="folder" :size="16"/> {{ store.getNoteDisplayTitle(note) }}</h3>
        <p v-if="note.project" class="kb-card-excerpt">{{ projectCaption(note) }}</p>
        <p v-else-if="note.body && note.body.trim() !== note.title" class="kb-card-excerpt">{{ getMatchSnippet(note.body, note.body.startsWith(note.title) ? note.body.slice(note.title.length).trim().slice(0,120) : note.excerpt) }}</p>
        <p v-if="note.project?.next" class="next-preview">下一步 · {{ note.project.next.text }}</p>
        <div v-if="activeSlice === 'projects' && index.children.has(note.id) && !batchMode" class="project-links">
          <button v-for="child in index.children.get(note.id)" :key="child.id" @click.stop="store.openKnowledge(child.id)">
            <ZhIcon name="folder" :size="15"/>{{ child.title }} <ZhIcon name="chevron-right" :size="14"/>
          </button>
        </div>
        <div v-if="activeSlice === 'results' && !batchMode" class="project-links">
          <button v-for="owner in index.results.get(note.id)" :key="owner.id" @click.stop="store.openKnowledge(owner.id)">
            <ZhIcon name="bookmark" :size="14"/>{{ owner.title }}
          </button>
        </div>

        <div class="kb-card-tags" v-if="note.tags.length">
          <span v-for="t in note.tags.slice(0, 3)" :key="t" class="mini-tag">#{{ t }}</span>
        </div>

        <div class="kb-card-foot tnum">
          <span v-if="note.project">更新于 {{ note.updatedAt }}</span>
          <span v-else>{{ note.archiveDate }} · {{ note.wordCount }} 字</span>
          <span class="kb-rel-badges">
            <span v-if="note.linkedNoteIds.length"><ZhIcon name="link" :size="12" /> {{ note.linkedNoteIds.length }}</span>
            <span v-if="note.attachmentIds.length"><ZhIcon name="paperclip" :size="12" /> {{ note.attachmentIds.length }}</span>
          </span>
        </div>
      </article>
    </section>

    <!-- 视图 2：双栏预览 -->
    <section v-else-if="viewMode === 'split'" class="kb-split-layout">
      <div class="zh-card split-list">
        <button
          v-for="note in filteredNotes"
          :key="note.id"
          type="button"
          class="split-row"
          :class="{ active: previewNote?.id === note.id }"
          @click="store.selectedNoteId.value = note.id"
        >
          <div class="split-row-title">{{ store.getNoteDisplayTitle(note) }}</div>
          <div class="split-row-meta tnum">{{ note.category }} · {{ note.archiveDate }} · {{ note.wordCount }} 字</div>
        </button>
      </div>
      <article v-if="previewNote" class="zh-card split-preview">
        <div class="split-preview-head">
          <div>
            <span class="zh-pill zh-pill-green">{{ previewNote.category }}</span>
            <h2 class="split-preview-title">{{ store.getNoteDisplayTitle(previewNote) }}</h2>
          </div>
          <button type="button" class="zh-btn-primary" @click="store.openKnowledge(previewNote.id)">
            {{ previewNote.project ? '进入项目' : '进入专注阅读 / 编辑' }}
          </button>
        </div>
        <p v-if="previewNote.project">{{ projectCaption(previewNote) }}</p>
        <ZhMarkdownView :content="previewNote.body" compact />
      </article>
    </section>

    <!-- 视图 3：紧凑列表 -->
    <section v-else class="zh-card kb-table">
      <div
        v-for="note in filteredNotes"
        :key="note.id"
        class="kb-list-row"
        tabindex="0" @keydown.enter.self="!batchMode ? store.openKnowledge(note.id) : toggleSelect(note.id)"
        @click="!batchMode ? store.openKnowledge(note.id) : toggleSelect(note.id)"
      >
        <input
          v-if="batchMode"
          type="checkbox"
          :checked="selectedIds.includes(note.id)"
          @click.stop
          @change="toggleSelect(note.id)"
        />
        <strong class="kb-list-title">{{ store.getNoteDisplayTitle(note) }}</strong>
        <span class="zh-pill zh-pill-green">{{ note.category }}</span>
        <span v-if="note.conflict" class="zh-pill conflict-pill">待裁决</span>
        <span class="kb-list-meta tnum">{{ note.project ? projectCaption(note) : note.archiveDate + ' · ' + note.wordCount + ' 字' }}</span>
        <span v-if="activeSlice === 'results'" class="kb-list-meta">{{ index.results.get(note.id)?.map(owner => owner.title).join(' · ') }}</span>
      </div>
    </section>

    <!-- 加载更多 / 翻页提示 -->
    <div v-if="remainingNotesCount > 0 && viewMode === 'cards'" class="load-more-row">
      <span class="muted tnum">已展示 {{ displayedNotes.length }} / {{ filteredNotes.length }} 条（剩余 {{ remainingNotesCount }} 条）</span>
      <button type="button" class="zh-btn-soft sm-btn" @click="visibleLimit += 6">加载更多</button>
      <button type="button" class="zh-btn-soft sm-btn" @click="visibleLimit = filteredNotes.length">显示全部</button>
    </div>
  </div>
</template>

<style scoped>
.project-links { display:flex; flex-wrap:wrap; gap:6px; }
.project-links button { display:flex; align-items:center; gap:6px; border:0; padding:8px 10px; border-radius:12px; background:var(--zh-accent-soft); color:var(--zh-accent-deep); font-size:14px; overflow-wrap:anywhere; text-align:left; }
.project-links svg { flex:none; }
.result-image { width:100%; aspect-ratio:2; object-fit:cover; border-radius:14px; }
.next-preview { font-size:14px; line-height:1.5; color:var(--zh-ink); }
.kb-card,.kb-list-row { overflow-wrap:anywhere; min-width:0; }
.project-create { display:flex; align-items:center; flex-wrap:wrap; gap:8px; padding:14px; }
.project-create input { flex:1; min-width:110px; }
.project-create [role=alert] { color:var(--zh-danger); flex-basis:100%; }
.kb-card-title svg { color:var(--zh-accent-deep); vertical-align:middle; }
.page-kb { display: flex; flex-direction: column; gap: 16px; }
.page-header { display: flex; align-items: flex-end; justify-content: space-between; gap: 14px; flex-wrap: wrap; }
.page-title { font-size: var(--zh-title-xl); font-weight: 700; color: var(--zh-ink); }
.page-subtitle { margin-top: 4px; font-size: 13px; color: var(--zh-muted); }
.header-actions { display: flex; gap: 8px; flex-wrap: wrap; }

.resume-read-bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding: 10px 14px; border-radius: 12px; background: var(--zh-panel); border: 1px solid var(--zh-accent-ring); font-size: 13px; color: var(--zh-ink-secondary); }
.resume-left { display: inline-flex; align-items: center; gap: 7px; color: var(--zh-ink); }

.slice-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.slice-tabs { display: flex; gap: 8px; flex-wrap: wrap; }
.warn-chip { border-color: rgba(217, 119, 6, 0.4); color: var(--zh-warning); }
.chip-count { margin-left: 4px; font-size: 11px; opacity: 0.78; }

.toolbar-right { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.search-wrap.compact { flex: none; width: 190px; min-width: 150px; height: 34px; border-radius: var(--zh-radius-pill); background: var(--zh-panel); }
.filter-toggle-btn { height: 34px; padding: 0 12px; font-size: 12.5px; }
.filter-toggle-btn.active { background: var(--zh-accent-soft); border-color: var(--zh-accent-ring); color: var(--zh-accent-deep); }
.filter-dot { min-width: 17px; height: 17px; padding: 0 5px; border-radius: 999px; background: var(--zh-accent); color: var(--zh-on-accent); font-size: 11px; display: inline-flex; align-items: center; justify-content: center; }
.active-filters-strip { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.pill-x { border: none; background: transparent; color: inherit; cursor: pointer; padding: 0 0 0 4px; font-size: 13px; }
.sm-icon { width: 30px; height: 30px; }
.saved-hover-acts { display: none; align-items: center; border-left: 1px solid var(--zh-border); }
.saved-chip:hover .saved-hover-acts { display: inline-flex; }

.view-switcher { display: inline-flex; padding: 3px; border-radius: 10px; background: var(--zh-panel); border: 1px solid var(--zh-border); gap: 2px; }
.view-switcher button { display: inline-flex; align-items: center; gap: 4px; border: none; background: transparent; padding: 5px 10px; border-radius: 7px; font-size: 12px; color: var(--zh-ink-secondary); }
.view-switcher button.active { background: var(--zh-accent-soft); color: var(--zh-accent-deep); font-weight: 600; }

.filter-panel, .mgr-panel { padding: 14px 16px; display: flex; flex-direction: column; gap: 10px; }
.filter-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.search-wrap { flex: 1; min-width: 220px; display: flex; align-items: center; gap: 8px; padding: 0 12px; height: 36px; border-radius: 10px; border: 1px solid var(--zh-border); background: var(--zh-field); color: var(--zh-muted); }
.search-wrap :deep(svg) { flex-shrink: 0; }
.search-wrap input { flex: 1; min-width: 0; border: none; outline: none; background: transparent; font-size: 13px; color: var(--zh-ink); }
.f-select { height: 36px; width: 126px; font-size: 12.5px; }
.f-date { height: 36px; width: 134px; font-size: 12px; }
.muted { font-size: 12px; color: var(--zh-muted); }

.meta-chips-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.saved-group, .tag-group { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.saved-chip { display: inline-flex; align-items: center; border-radius: 999px; border: 1px solid var(--zh-border); background: var(--zh-field); overflow: hidden; }
.saved-chip button { border: none; background: transparent; padding: 3px 7px; font-size: 12px; color: var(--zh-ink-secondary); display: inline-flex; align-items: center; gap: 3px; }
.tag-pill { border: 1px solid var(--zh-border); background: var(--zh-panel); border-radius: 999px; padding: 3px 9px; font-size: 12px; color: var(--zh-ink-secondary); }
.tag-pill.active { background: var(--zh-accent-soft); border-color: var(--zh-accent-ring); color: var(--zh-accent-deep); font-weight: 600; }
.tag-pill em { font-style: normal; opacity: 0.7; margin-left: 2px; }

.inline-bar, .mgr-row, .batch-toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 12.5px; }
.batch-toolbar { padding: 10px 14px; border-radius: 12px; background: var(--zh-accent-soft); border: 1px solid var(--zh-accent-ring); }
.sm-input { height: 32px; width: 156px; font-size: 12px; padding: 0 9px; }
.sm-btn { height: 32px; padding: 0 11px; font-size: 12px; }

.kb-cards-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.kb-card { padding: 20px; display: flex; flex-direction: column; gap: 12px; cursor: pointer; }
.kb-card-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.conflict-pill { background: rgba(245, 158, 11, 0.16); color: var(--zh-warning); }
.pin-btn { border: none; background: transparent; color: var(--zh-muted); padding: 4px; border-radius: 7px; }
.pin-btn.active { color: var(--zh-accent); background: var(--zh-accent-soft); }
.kb-card-title { font-size: 15.5px; font-weight: 700; color: var(--zh-ink); line-height: 1.4; }
.kb-card-excerpt { font-size: 13px; color: var(--zh-ink-secondary); line-height: 1.6; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.kb-card-tags { display: flex; gap: 6px; flex-wrap: wrap; }
.mini-tag { font-size: 11.5px; color: var(--zh-muted); }
.kb-card-foot { margin-top: auto; padding-top: 8px; border-top: 1px solid var(--zh-border); display: flex; align-items: center; justify-content: space-between; font-size: 12px; color: var(--zh-muted); }
.kb-rel-badges { display: inline-flex; gap: 8px; align-items: center; }
.kb-rel-badges span { display: inline-flex; align-items: center; gap: 3px; }

.kb-split-layout { display: grid; grid-template-columns: 320px minmax(0, 1fr); gap: 16px; }
.split-list { padding: 10px; display: flex; flex-direction: column; gap: 6px; max-height: 620px; overflow-y: auto; }
.split-row { text-align: left; border: 1px solid transparent; background: transparent; padding: 10px 12px; border-radius: 10px; }
.split-row:hover { background: var(--zh-hover); }
.split-row.active { background: var(--zh-accent-soft); border-color: var(--zh-accent-ring); }
.split-row-title { font-size: 13.5px; font-weight: 600; color: var(--zh-ink); }
.split-row-meta { font-size: 11.5px; color: var(--zh-muted); margin-top: 4px; }
.split-preview { padding: 20px 22px; display: flex; flex-direction: column; gap: 12px; }
.split-preview-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.split-preview-title { margin-top: 6px; font-size: 18px; font-weight: 700; color: var(--zh-ink); }
.split-body { white-space: pre-wrap; font-family: inherit; font-size: 14px; line-height: 1.75; color: var(--zh-ink-secondary); }

.kb-table { padding: 8px 12px; display: flex; flex-direction: column; }
.kb-list-row { display: flex; align-items: center; gap: 10px; padding: 11px 8px; border-bottom: 1px solid var(--zh-border); cursor: pointer; }
.kb-list-row:last-child { border-bottom: none; }
.kb-list-row:hover { background: var(--zh-hover); border-radius: 8px; }
.kb-list-title { flex: 1; font-size: 14px; color: var(--zh-ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kb-list-meta { font-size: 12px; color: var(--zh-muted); }

.read-error-card { padding: 24px; display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; border-color: rgba(220, 38, 38, 0.35); background: rgba(220, 38, 38, 0.05); }
.read-err-icon { width: 44px; height: 44px; border-radius: 12px; background: rgba(220, 38, 38, 0.12); color: var(--zh-danger); display: grid; place-items: center; flex-shrink: 0; }
.load-more-row { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 8px 0; flex-wrap: wrap; }

.mobile-only-sheet-top,
.mobile-only-sheet-foot,
.kb-mobile-search-btn,
.kb-mobile-filter-icon {
  display: none;
}

.kb-mobile-filter-icon {
  position: relative;
}

.icon-badge-dot {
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

@media (hover: none) {
  .saved-hover-acts {
    display: inline-flex;
  }
}

@media (max-width: 1100px) { .kb-cards-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 780px) {
  .kb-cards-grid, .kb-split-layout { grid-template-columns: 1fr; }
}
@media (max-width: 768px) {
  .kb-mobile-search-btn,
  .kb-mobile-filter-icon {
    display: inline-flex !important;
  }

  .kb-create-label { display:none; }
  .project-links button { min-height:44px; }
  .page-kb .header-actions { justify-content:space-between; width:100% !important; gap:4px !important; }
  .page-kb .slice-tabs button { padding-inline:12px; min-height:44px; }
  .slice-tabs .chip-count { display:none; }
  .page-kb .slice-tabs { gap:6px !important; }
  .page-kb .slice-tabs button svg { display:none; }
  .page-kb .header-actions .zh-icon-btn { flex-shrink:0; }

  .kb-create-btn {
    width: 44px;
    height: 44px;
    padding: 0 !important;
    flex: none !important;
    justify-content: center;
  }

  /* 移动端隐藏桌面端分栏/表格视图切换，统一卡片阅读体验 */
  .view-switcher {
    display: none !important;
  }

  .toolbar-right:not(.mobile-search-visible) {
    display: none !important;
  }

  .toolbar-right {
    width: 100%;
    flex-wrap: nowrap;
  }

  .toolbar-right .filter-toggle-btn {
    display: none !important;
  }

  .search-wrap.compact {
    flex: 1;
    width: auto;
    min-width: 0;
  }

  /* 分类与标签管理升格为底部弹层 */
  .kb-mgr-sheet-wrap {
    position: fixed;
    inset: 0;
    z-index: 65;
    background: rgba(12, 20, 15, 0.42);
    display: flex;
    align-items: flex-end;
    justify-content: center;
  }

  .kb-mgr-sheet-wrap .mgr-panel {
    width: 100%;
    max-height: 82vh;
    overflow-y: auto;
    border-radius: 28px 28px 0 0 !important;
    padding: 12px 16px calc(24px + env(safe-area-inset-bottom, 0px)) !important;
    animation: iosSheetUp 220ms cubic-bezier(0.32, 0.72, 0, 1);
  }

  /* 筛选条件收进底部弹层 */
  .kb-filter-sheet-wrap {
    position: fixed;
    inset: 0;
    z-index: 65;
    background: rgba(12, 20, 15, 0.42);
    display: flex;
    align-items: flex-end;
    justify-content: center;
  }

  .kb-filter-sheet-wrap .filter-panel {
    width: 100%;
    max-height: 82vh;
    overflow-y: auto;
    border-radius: 26px 26px 0 0 !important;
    padding: 12px 18px calc(22px + env(safe-area-inset-bottom, 0px)) !important;
    gap: 14px;
    animation: iosSheetUp 220ms cubic-bezier(0.32, 0.72, 0, 1);
  }

  .mobile-only-sheet-top {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .mobile-only-sheet-foot {
    display: flex !important;
  }

  .desktop-only-reset {
    display: none;
  }

  .kb-filter-sheet-wrap .filter-row {
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
  }

  .saved-hover-acts {
    display: inline-flex;
  }

  .saved-chip button {
    min-height: 36px;
    padding: 4px 9px;
  }

  /* 列表优先显示标题，分类和日期为第二行。 */
  .kb-list-row {
    flex-wrap:wrap;
    gap: 6px 10px;
    padding: 12px 4px;
  }

  .kb-list-title {
    flex-basis:calc(100% - 32px);
    font-weight:600;
  }

  /* 分类与标签管理面板：移动端改为单列规整分段卡片，杜绝错行杂乱 */
  .mgr-panel {
    padding: var(--m-sp-16, 16px) !important;
    gap: var(--m-sp-16, 16px) !important;
  }

  .mgr-row {
    flex-direction: column;
    align-items: stretch;
    gap: var(--m-sp-8, 8px);
    padding-bottom: var(--m-sp-16, 16px);
    border-bottom: 0.5px solid var(--zh-divider);
  }

  .mgr-row:last-child {
    padding-bottom: 0;
    border-bottom: none;
  }

  .mgr-row > strong {
    font-size: 13px;
    font-weight: 600;
    color: var(--zh-muted);
  }

  .mgr-row .sm-input,
  .mgr-row .zh-select,
  .mgr-row button {
    width: 100% !important;
    min-width: 0 !important;
    justify-content: center;
  }

  /* 批量整理面板：移动端改为严格 2 列规整网格（选中计数占满行 + 控件两两对齐） */
  .batch-toolbar {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--m-sp-8, 8px);
    padding: var(--m-sp-16, 16px);
    border-radius: var(--m-r-16, 16px);
  }

  .batch-toolbar > span {
    grid-column: 1 / -1;
    font-size: 13.5px;
    color: var(--zh-ink);
  }

  .batch-toolbar .sm-input {
    grid-column: 1 / -1;
    width: 100% !important;
    min-width: 0 !important;
  }

  .batch-toolbar .zh-select,
  .batch-toolbar .zh-dp,
  .batch-toolbar > button {
    width: 100% !important;
    min-width: 0 !important;
    justify-content: center;
  }
}
</style>
