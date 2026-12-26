<script setup lang="ts">
import { computed, ref } from 'vue'
import ZhIcon from '../components/ZhIcon.vue'
import ZhSelect from '../components/ZhSelect.vue'
import ZhMarkdownView from '../components/ZhMarkdownView.vue'
import EmptyState from '../components/EmptyState.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { askConfirm } from '../composables/useConfirmDialog'
import { useBatchOutsideDismiss } from '../composables/useMobileOutsideClose'
import { getSavedCloudSession, uploadCloudAttachment } from '../services/api/zhijiApiClient'
import type { AttachmentFile, AttachmentKind } from '../types'

const store = useZhijiStore()

const keyword = ref('')
const kindFilter = ref<AttachmentKind | 'all'>('all')
const linkFilter = ref<'all' | 'linked' | 'orphan'>('all')
const sortBy = ref<'time' | 'name' | 'size'>('time')
const displayMode = ref<'grid' | 'list'>('grid')
const previewItem = ref<AttachmentFile | null>(null)
const linkTargetNoteId = ref<string>('')
const batchMode = ref(false)
const selectedAttIds = ref<string[]>([])
const showMobileFilter = ref(false)
const mobileSearchOpen = ref(false)

function toggleAttSearch() {
  const next = !mobileSearchOpen.value
  mobileSearchOpen.value = next
  if (next) {
    showMobileFilter.value = false
    batchMode.value = false
    selectedAttIds.value = []
  }
}

function toggleAttFilter() {
  const next = !showMobileFilter.value
  showMobileFilter.value = next
  if (next) {
    mobileSearchOpen.value = false
    batchMode.value = false
    selectedAttIds.value = []
  }
}

function toggleAttBatch() {
  const next = !batchMode.value
  batchMode.value = next
  selectedAttIds.value = []
  if (next) {
    mobileSearchOpen.value = false
    showMobileFilter.value = false
  }
}

useBatchOutsideDismiss(batchMode, '.att-card, .att-list-row', () => {
  batchMode.value = false
  selectedAttIds.value = []
})

const activeFilterCount = computed(() => {
  let c = 0
  if (kindFilter.value !== 'all') c++
  if (linkFilter.value !== 'all') c++
  if (sortBy.value !== 'time') c++
  return c
})

function resetAttFilters() {
  kindFilter.value = 'all'
  linkFilter.value = 'all'
  sortBy.value = 'time'
}

function toggleAttSelect(id: string) {
  if (selectedAttIds.value.includes(id)) {
    selectedAttIds.value = selectedAttIds.value.filter(x => x !== id)
  } else {
    selectedAttIds.value.push(id)
  }
}

function batchDownloadManifest() {
  const chosen = store.attachments.value.filter(a => selectedAttIds.value.includes(a.id))
  if (!chosen.length) return
  const lines = [
    `# 知己附件批量打包清单（${store.todayStr.value}）`,
    `共 ${chosen.length} 个文件：`,
    '',
    ...chosen.map((a, i) => `${i + 1}. ${a.fileName} | ${formatSize(a.sizeBytes)} | ${statusLabel(a.syncStatus)} | ${a.checksum}`)
  ]
  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `zhiji-attachments-batch-${store.todayStr.value}.txt`
  a.click()
  URL.revokeObjectURL(url)
  store.showToast(`已打包导出 ${chosen.length} 个附件清单`, 'success')
}

async function batchMoveToTrash() {
  if (!selectedAttIds.value.length) return
  const ok = await askConfirm({
    title: '批量移入附件回收站',
    message: `确定将选中的 ${selectedAttIds.value.length} 个附件移入附件回收站吗？可随时在回收站手动恢复。`,
    confirmText: '移入回收站',
    tone: 'danger'
  })
  if (!ok) return
  const ids = [...selectedAttIds.value]
  for (const id of ids) {
    if (previewItem.value?.id === id) previewItem.value = null
    store.moveAttachmentToTrash(id)
  }
  selectedAttIds.value = []
  store.showToast(`已将 ${ids.length} 个附件移入附件回收站`, 'info')
}

const kindOptions = [
  { value: 'all', label: '全部类型' },
  { value: 'image', label: '图片' },
  { value: 'pdf', label: 'PDF 文档' },
  { value: 'doc', label: '文本 / 文档' },
  { value: 'video', label: '视频' },
  { value: 'other', label: '其他文件' }
]
const linkStatusOptions = [
  { value: 'all', label: '全部关联状态' },
  { value: 'linked', label: '已关联笔记' },
  { value: 'orphan', label: '未关联文件' }
]
const sortOptions = [
  { value: 'time', label: '最新上传' },
  { value: 'name', label: '按文件名' },
  { value: 'size', label: '按文件大小' }
]
const noteSelectOptions = computed(() =>
  store.knowledgeNotes.value.map(n => ({ value: n.id, label: store.getNoteDisplayTitle(n) }))
)

const filteredAttachments = computed(() => {
  const q = keyword.value.trim().toLowerCase()
  const list = store.attachments.value.filter(a => {
    if (kindFilter.value !== 'all' && a.fileType !== kindFilter.value) return false
    if (linkFilter.value === 'linked' && a.linkedNoteIds.length === 0) return false
    if (linkFilter.value === 'orphan' && a.linkedNoteIds.length > 0) return false
    if (q && !`${a.fileName} ${a.mimeType} ${a.checksum}`.toLowerCase().includes(q)) return false
    return true
  })
  return [...list].sort((a, b) => {
    if (sortBy.value === 'name') return a.fileName.localeCompare(b.fileName, 'zh-CN')
    if (sortBy.value === 'size') return b.sizeBytes - a.sizeBytes
    return b.uploadedAt.localeCompare(a.uploadedAt)
  })
})

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

function kindIcon(kind: AttachmentKind) {
  if (kind === 'image') return 'image'
  if (kind === 'video') return 'video'
  if (kind === 'pdf' || kind === 'doc') return 'file-text'
  return 'file'
}

function statusLabel(status: AttachmentFile['syncStatus']) {
  if (status === 'ready') return '原件可用'
  if (status === 'waiting-wifi') return '等待 Wi-Fi 传输'
  if (status === 'missing') return '原件缺失'
  return '校验失败'
}

function noteTitle(id: string) {
  const n = store.knowledgeNotes.value.find(item => item.id === id)
  return n ? store.getNoteDisplayTitle(n) : '已移出笔记'
}

async function handleUploadFiles(e: Event) {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  for (const f of files) {
    let kind: AttachmentKind = 'other'
    if (f.type.startsWith('image/')) kind = 'image'
    else if (f.type.startsWith('video/')) kind = 'video'
    else if (f.type === 'application/pdf' || f.name.endsWith('.pdf')) kind = 'pdf'
    else if (f.type.startsWith('text/') || /\.(md|txt|json)$/i.test(f.name)) kind = 'doc'

    let previewDataUrl: string | undefined
    let previewText: string | undefined
    if (kind === 'image' && f.size < 2 * 1024 * 1024) {
      previewDataUrl = await new Promise<string | undefined>(resolve => {
        const reader = new FileReader()
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : undefined)
        reader.onerror = () => resolve(undefined)
        reader.readAsDataURL(f)
      })
    } else if (kind === 'doc' && f.size < 512 * 1024) {
      previewText = (await f.text()).slice(0, 1200)
    }

    let cloudHint = ''
    const cloudSession = getSavedCloudSession()
    if (cloudSession && f.size <= 15 * 1024 * 1024) {
      try {
        const buf = await f.arrayBuffer()
        const bytes = new Uint8Array(buf)
        let bin = ''
        const chunk = 0x8000
        for (let i = 0; i < bytes.length; i += chunk) {
          bin += String.fromCharCode(...bytes.subarray(i, Math.min(i + chunk, bytes.length)))
        }
        const uploaded = await uploadCloudAttachment({
          fileName: f.name,
          mimeType: f.type || 'application/octet-stream',
          dataBase64: btoa(bin)
        })
        cloudHint = uploaded.deduplicated ? '（云端秒传去重）' : '（已同步云端原件）'
      } catch {
        // 离线或服务不可达时静默保留本地附件
      }
    }

    store.addAttachmentFile({
      fileName: f.name,
      fileType: kind,
      mimeType: f.type || 'application/octet-stream',
      sizeBytes: f.size,
      previewDataUrl,
      previewText
    })
    if (cloudHint && files.length === 1) {
      store.showToast(`已上传「${f.name}」${cloudHint}`, 'success')
    }
  }
  if (files.length > 1) store.showToast(`已上传 ${files.length} 个附件至当前空间`, 'success')
  else if (files.length === 1 && !getSavedCloudSession()) store.showToast(`已上传 1 个附件至当前空间`, 'success')
  input.value = ''
}

function downloadAttachment(att: AttachmentFile) {
  if (att.syncStatus === 'missing') {
    store.showToast('原件当前缺失，请先从源设备同步或备份恢复', 'error')
    return
  }
  if (att.syncStatus === 'waiting-wifi') {
    store.showToast('该附件设置为仅 Wi-Fi 传输，尚未下载到本地', 'warning')
    return
  }
  const content = att.previewText ?? `知己附件原件占位导出：${att.fileName} (${att.checksum})`
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = att.fileName
  a.click()
  URL.revokeObjectURL(url)
  store.showToast(`已触发原件获取：${att.fileName}`, 'success')
}

function bindPreviewToNote() {
  if (!previewItem.value || !linkTargetNoteId.value) return
  store.linkAttachmentToNote(previewItem.value.id, linkTargetNoteId.value)
  linkTargetNoteId.value = ''
  store.showToast('已关联至目标笔记', 'success')
}

async function handleMoveToTrash(att: AttachmentFile) {
  const hint = att.linkedNoteIds.length
    ? `该文件当前被 ${att.linkedNoteIds.length} 篇笔记引用，移入回收站后引用将解除，但仍可在回收站手动恢复。`
    : '确定将此文件移入附件回收站吗？附件回收站不会自动永久删除。'
  const ok = await askConfirm({
    title: '移入附件回收站',
    message: hint,
    confirmText: '移入回收站',
    tone: 'danger'
  })
  if (!ok) return
  if (previewItem.value?.id === att.id) previewItem.value = null
  store.moveAttachmentToTrash(att.id)
  store.showToast('已移入附件回收站', 'info')
}

async function handleCleanupOrphans() {
  const count = store.orphanAttachmentsCount.value
  if (count === 0) {
    store.showToast('当前没有未关联任何笔记的无引用附件', 'info')
    return
  }
  const ok = await askConfirm({
    title: '清理未关联附件',
    message: `检测到 ${count} 个无活跃笔记引用的附件，确定全部移入附件回收站吗？（可随时恢复）`,
    confirmText: '全部移入回收站',
    tone: 'danger'
  })
  if (!ok) return
  const moved = store.cleanupOrphanAttachments()
  store.showToast(`已将 ${moved} 个未关联附件移入附件回收站`, 'success')
}
</script>

<template>
  <div class="page-att">
    <header class="page-header">
      <div>
        <h1 class="page-title">附件管理</h1>
        <p class="page-subtitle tnum">
          共 <strong>{{ store.attachments.value.length }}</strong> 个文件 · 未关联 <strong>{{ store.orphanAttachmentsCount.value }}</strong> 个
        </p>
      </div>
      <div class="header-actions">
        <button
          type="button"
          class="zh-icon-btn att-mobile-icon"
          :class="{ active: mobileSearchOpen || !!keyword.trim() }"
          aria-label="搜索附件"
          @click="toggleAttSearch"
        >
          <ZhIcon name="search" :size="16" />
        </button>
        <button
          type="button"
          class="zh-icon-btn att-mobile-icon att-filter-icon-btn"
          :class="{ active: showMobileFilter || activeFilterCount > 0 }"
          aria-label="筛选附件"
          @click="toggleAttFilter"
        >
          <ZhIcon name="filter" :size="16" />
          <span v-if="activeFilterCount > 0" class="att-icon-badge tnum">{{ activeFilterCount }}</span>
        </button>
        <button type="button" class="zh-btn-soft att-batch-btn" data-batch-toggle :class="{ active: batchMode }" @click="toggleAttBatch">
          <ZhIcon name="check-square" :size="14" /> <span class="att-desktop-label">{{ batchMode ? '退出批量' : '批量处理' }}</span>
        </button>
        <button type="button" class="zh-btn-soft att-orphan-btn" @click="handleCleanupOrphans">
          <ZhIcon name="archive" :size="14" /> <span class="att-desktop-label">清理无引用 ({{ store.orphanAttachmentsCount.value }})</span>
        </button>
        <label class="zh-btn-primary upload-btn">
          <ZhIcon name="upload" :size="15" />
          <span class="att-desktop-label">添加本地附件</span>
          <input type="file" multiple hidden @change="handleUploadFiles" />
        </label>
      </div>
    </header>

    <section v-if="batchMode" class="batch-strip mobile-bottom-batch-dock">
      <div class="batch-dock-head">
        <span class="tnum">已选 <strong>{{ selectedAttIds.length }}</strong> 个文件</span>
        <button type="button" class="batch-dock-close" @click="batchMode = false; selectedAttIds = []">完成</button>
      </div>
      <button type="button" class="zh-btn-soft sm-btn" @click="selectedAttIds = filteredAttachments.map(a => a.id)">全选结果</button>
      <button type="button" class="zh-btn-soft sm-btn" @click="selectedAttIds = []">清空</button>
      <button type="button" class="zh-btn-primary sm-btn" :disabled="!selectedAttIds.length" @click="batchDownloadManifest">
        批量打包导出
      </button>
      <button type="button" class="zh-btn-danger sm-btn" :disabled="!selectedAttIds.length" @click="batchMoveToTrash">
        移入附件回收站
      </button>
    </section>

    <!-- 筛选栏（桌面端内联下拉，移动端按需点击右上角搜索图标展开） -->
    <section class="zh-card filter-bar" :class="{ 'mobile-search-visible': mobileSearchOpen || !!keyword.trim() }">
      <div class="search-wrap">
        <ZhIcon name="search" :size="15" />
        <input v-model="keyword" type="search" placeholder="按文件名、类型或校验标识搜索…" />
      </div>
      <button
        type="button"
        class="zh-btn-soft mobile-att-filter-btn"
        :class="{ active: showMobileFilter || activeFilterCount > 0 }"
        @click="showMobileFilter = true"
      >
        <ZhIcon name="filter" :size="14" />
        <span>筛选</span>
        <span v-if="activeFilterCount > 0" class="att-filter-badge tnum">{{ activeFilterCount }}</span>
      </button>
      <div class="desktop-att-filters">
        <ZhSelect v-model="kindFilter" :options="kindOptions" aria-label="按类型筛选" min-width="124px" />
        <ZhSelect v-model="linkFilter" :options="linkStatusOptions" aria-label="按关联状态筛选" min-width="144px" />
        <ZhSelect v-model="sortBy" :options="sortOptions" aria-label="排序方式" min-width="124px" />
        <div class="view-switcher">
          <button type="button" :class="{ active: displayMode === 'grid' }" @click="displayMode = 'grid'">
            <ZhIcon name="grid" :size="14" />
          </button>
          <button type="button" :class="{ active: displayMode === 'list' }" @click="displayMode = 'list'">
            <ZhIcon name="list" :size="14" />
          </button>
        </div>
      </div>
    </section>

    <!-- 已选筛选条件可一键点掉的小标签 -->
    <div v-if="activeFilterCount > 0" class="att-active-chips">
      <span v-if="kindFilter !== 'all'" class="zh-pill zh-pill-green">
        类型：{{ kindOptions.find(k => k.value === kindFilter)?.label }}
        <button type="button" class="pill-x" aria-label="清除类型筛选" @click="kindFilter = 'all'">×</button>
      </span>
      <span v-if="linkFilter !== 'all'" class="zh-pill zh-pill-green">
        {{ linkStatusOptions.find(l => l.value === linkFilter)?.label }}
        <button type="button" class="pill-x" aria-label="清除关联状态筛选" @click="linkFilter = 'all'">×</button>
      </span>
      <span v-if="sortBy !== 'time'" class="zh-pill zh-pill-neutral">
        排序：{{ sortOptions.find(s => s.value === sortBy)?.label }}
        <button type="button" class="pill-x" aria-label="恢复默认排序" @click="sortBy = 'time'">×</button>
      </span>
      <button type="button" class="zh-btn-ghost sm-btn" @click="resetAttFilters">清除全部</button>
    </div>

    <!-- 移动端底部筛选弹层 -->
    <div v-if="showMobileFilter" class="mobile-sheet-overlay" @click.self="showMobileFilter = false">
      <div class="mobile-sheet-panel">
        <div class="mobile-sheet-grabber" />
        <div class="mobile-sheet-header">
          <h3>筛选附件</h3>
          <button type="button" class="sheet-close-btn" aria-label="关闭筛选" @click="showMobileFilter = false">
            <ZhIcon name="close" :size="16" />
          </button>
        </div>
        <div class="att-sheet-field">
          <span class="muted">文件类型</span>
          <ZhSelect v-model="kindFilter" :options="kindOptions" aria-label="按类型筛选" min-width="100%" />
        </div>
        <div class="att-sheet-field">
          <span class="muted">关联状态</span>
          <ZhSelect v-model="linkFilter" :options="linkStatusOptions" aria-label="按关联状态筛选" min-width="100%" />
        </div>
        <div class="att-sheet-field">
          <span class="muted">排序方式</span>
          <ZhSelect v-model="sortBy" :options="sortOptions" aria-label="排序方式" min-width="100%" />
        </div>
        <div class="mobile-sheet-footer">
          <button type="button" class="zh-btn-soft" @click="resetAttFilters">重置</button>
          <button type="button" class="zh-btn-primary" @click="showMobileFilter = false">完成 ({{ filteredAttachments.length }})</button>
        </div>
      </div>
    </div>

    <!-- 预览与引用管理抽屉 -->
    <section v-if="previewItem" class="zh-card preview-panel">
      <div class="preview-head">
        <div>
          <h3>{{ previewItem.fileName }}</h3>
          <p class="muted tnum">
            {{ formatSize(previewItem.sizeBytes) }} · {{ previewItem.uploadedAt }} · {{ statusLabel(previewItem.syncStatus) }} · {{ previewItem.checksum }}
          </p>
        </div>
        <div style="display: flex; gap: 8px;">
          <button type="button" class="zh-btn-primary sm-btn" @click="downloadAttachment(previewItem)">
            <ZhIcon name="download" :size="13" /> 获取原件
          </button>
          <button type="button" class="zh-btn-soft sm-btn" @click="previewItem = null">关闭预览</button>
        </div>
      </div>

      <div class="preview-stage">
        <img v-if="previewItem.syncStatus === 'ready' && previewItem.previewDataUrl" :src="previewItem.previewDataUrl" :alt="previewItem.fileName" class="preview-img" />
        <div v-else-if="previewItem.syncStatus === 'ready' && previewItem.previewText" class="preview-text">
          <ZhMarkdownView :content="previewItem.previewText" compact />
        </div>
        <div v-else class="preview-fallback">
          <ZhIcon :name="kindIcon(previewItem.fileType)" :size="26" />
          <p v-if="previewItem.syncStatus === 'waiting-wifi'">该原件设置为仅 Wi-Fi 传输，尚未到达本机（不报传输成功）。</p>
          <p v-else-if="previewItem.syncStatus === 'missing'">本地未找到原件文件，可等待跨端同步或从备份恢复。</p>
          <p v-else>当前文件类型暂不支持内嵌预览（缺少预览不代表文件已损坏，仍可点击“获取原件”）。</p>
        </div>
      </div>

      <div class="preview-links">
        <div class="links-list">
          <strong>引用该附件的笔记：</strong>
          <template v-if="previewItem.linkedNoteIds.length">
            <span v-for="nid in previewItem.linkedNoteIds" :key="nid" class="link-chip">
              <button type="button" @click="store.openNoteDetail(nid, false)">{{ noteTitle(nid) }}</button>
              <button type="button" title="仅解除引用（不删文件）" @click="store.unlinkAttachmentFromNote(previewItem.id, nid)">×</button>
            </span>
          </template>
          <span v-else class="muted">
            当前无活跃引用{{ previewItem.historicalRefNoteTitle ? `（${previewItem.historicalRefNoteTitle}）` : '' }}
          </span>
        </div>
        <div class="link-add">
          <ZhSelect v-model="linkTargetNoteId" :options="noteSelectOptions" placeholder="关联到已有笔记…" size="sm" min-width="210px" />
          <button type="button" class="zh-btn-soft sm-btn" :disabled="!linkTargetNoteId" @click="bindPreviewToNote">建立引用</button>
        </div>
      </div>
    </section>

    <EmptyState
      v-if="filteredAttachments.length === 0"
      icon="paperclip"
      title="没有匹配的附件文件"
      description="你可以上传新的图片、PDF 或文档，或清除当前筛选条件。"
    >
      <template #actions>
        <button type="button" class="zh-btn-soft" @click="keyword = ''; kindFilter = 'all'; linkFilter = 'all'">重置筛选</button>
      </template>
    </EmptyState>

    <!-- 网格视图 -->
    <section v-else-if="displayMode === 'grid'" class="att-grid">
      <article v-for="att in filteredAttachments" :key="att.id" class="zh-card att-card">
        <div class="att-thumb" @click="batchMode ? toggleAttSelect(att.id) : (previewItem = att)">
          <input
            v-if="batchMode"
            type="checkbox"
            class="att-check"
            :checked="selectedAttIds.includes(att.id)"
            @click.stop
            @change="toggleAttSelect(att.id)"
          />
          <img v-if="att.previewDataUrl && att.syncStatus === 'ready'" :src="att.previewDataUrl" :alt="att.fileName" />
          <div v-else class="thumb-icon">
            <ZhIcon :name="kindIcon(att.fileType)" :size="28" />
          </div>
          <span class="status-badge" :class="att.syncStatus">{{ statusLabel(att.syncStatus) }}</span>
        </div>

        <div class="att-body">
          <h3 class="att-name" :title="att.fileName">{{ att.fileName }}</h3>
          <div class="att-meta tnum">{{ formatSize(att.sizeBytes) }} · {{ att.uploadedAt }}</div>
          <div class="att-ref">
            <span v-if="att.linkedNoteIds.length" class="zh-pill zh-pill-green">已关联 {{ att.linkedNoteIds.length }} 篇</span>
            <span v-else class="zh-pill zh-pill-neutral">未关联</span>
          </div>
        </div>

        <div class="att-foot">
          <button type="button" class="zh-btn-soft sm-btn" @click="previewItem = att">
            <ZhIcon name="eye" :size="13" /> 预览详情
          </button>
          <div style="margin-left: auto; display: flex; gap: 4px;">
            <button type="button" class="icon-del" title="获取原件" @click="downloadAttachment(att)">
              <ZhIcon name="download" :size="14" />
            </button>
            <button type="button" class="icon-del" title="移入附件回收站" @click="handleMoveToTrash(att)">
              <ZhIcon name="trash" :size="14" />
            </button>
          </div>
        </div>
      </article>
    </section>

    <!-- 列表视图 -->
    <section v-else class="zh-card att-list">
      <div v-for="att in filteredAttachments" :key="att.id" class="att-list-row">
        <input
          v-if="batchMode"
          type="checkbox"
          :checked="selectedAttIds.includes(att.id)"
          @change="toggleAttSelect(att.id)"
        />
        <ZhIcon :name="kindIcon(att.fileType)" :size="16" />
        <strong class="att-list-name" @click="previewItem = att">{{ att.fileName }}</strong>
        <span class="zh-pill zh-pill-neutral tnum">{{ formatSize(att.sizeBytes) }}</span>
        <span class="status-inline" :class="att.syncStatus">{{ statusLabel(att.syncStatus) }}</span>
        <span class="muted tnum">{{ att.linkedNoteIds.length ? `${att.linkedNoteIds.length} 篇引用` : '未关联' }}</span>
        <button type="button" class="zh-btn-soft sm-btn" @click="previewItem = att">详情</button>
        <button type="button" class="icon-del" @click="handleMoveToTrash(att)"><ZhIcon name="trash" :size="14" /></button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.page-att { display: flex; flex-direction: column; gap: 16px; }
.page-header { display: flex; align-items: flex-end; justify-content: space-between; gap: 14px; flex-wrap: wrap; }
.page-title { font-size: var(--zh-title-xl); font-weight: 700; color: var(--zh-ink); }
.page-subtitle { margin-top: 4px; font-size: 13px; color: var(--zh-muted); }
.header-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.upload-btn { cursor: pointer; }

.filter-bar { padding: 12px 14px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.search-wrap { flex: 1; min-width: 200px; display: flex; align-items: center; gap: 8px; padding: 0 12px; height: 36px; border-radius: 10px; border: 1px solid var(--zh-border); background: var(--zh-field); color: var(--zh-muted); }
.search-wrap input { flex: 1; border: none; outline: none; background: transparent; font-size: 13px; color: var(--zh-ink); }
.f-sel { height: 36px; width: 130px; font-size: 12.5px; }
.view-switcher { display: inline-flex; padding: 3px; border-radius: 9px; border: 1px solid var(--zh-border); background: var(--zh-field); }
.view-switcher button { border: none; background: transparent; padding: 5px 8px; border-radius: 6px; color: var(--zh-muted); }
.view-switcher button.active { background: var(--zh-accent-soft); color: var(--zh-accent-deep); }

.preview-panel { padding: 18px 20px; display: flex; flex-direction: column; gap: 12px; }
.preview-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.preview-stage { border-radius: 14px; background: var(--zh-field); padding: 16px; display: flex; justify-content: center; }
.preview-img { max-width: 100%; max-height: 280px; border-radius: 8px; }
.preview-text { width: 100%; white-space: pre-wrap; font-family: inherit; font-size: 13px; line-height: 1.7; color: var(--zh-ink-secondary); }
.preview-fallback { padding: 24px; text-align: center; color: var(--zh-muted); display: flex; flex-direction: column; align-items: center; gap: 8px; font-size: 13px; }
.preview-links { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; font-size: 12.5px; }
.links-list, .link-add { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.link-chip { display: inline-flex; align-items: center; border-radius: 999px; background: var(--zh-accent-soft); border: 1px solid var(--zh-accent-ring); overflow: hidden; }
.link-chip button { border: none; background: transparent; padding: 3px 8px; font-size: 12px; color: var(--zh-accent-deep); }

.att-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.att-card { overflow: hidden; display: flex; flex-direction: column; }
.att-thumb { position: relative; height: 148px; background: var(--zh-field); display: flex; align-items: center; justify-content: center; cursor: pointer; overflow: hidden; }
.att-thumb img { width: 100%; height: 100%; object-fit: cover; }
.thumb-icon { color: var(--zh-accent); }
.status-badge { position: absolute; right: 8px; top: 8px; font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 999px; background: var(--zh-panel); border: 1px solid var(--zh-border); }
.status-badge.waiting-wifi, .status-inline.waiting-wifi { color: var(--zh-warning); }
.status-badge.missing, .status-inline.missing { color: var(--zh-danger); }
.status-badge.ready, .status-inline.ready { color: var(--zh-accent-deep); }

.att-body { padding: 14px 16px 10px; display: flex; flex-direction: column; gap: 6px; }
.att-name { font-size: 14px; font-weight: 700; color: var(--zh-ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.att-meta { font-size: 12px; color: var(--zh-muted); }
.att-foot { margin-top: auto; padding: 10px 16px 14px; border-top: 1px solid var(--zh-border); display: flex; align-items: center; gap: 6px; }
.icon-del { margin-left: auto; border: none; background: transparent; color: var(--zh-muted); padding: 6px; border-radius: 7px; }
.icon-del:hover { color: var(--zh-danger); background: rgba(220, 38, 38, 0.08); }

.att-list { padding: 8px 14px; display: flex; flex-direction: column; }
.att-list-row { display: flex; align-items: center; gap: 10px; padding: 10px 4px; border-bottom: 1px solid var(--zh-border); font-size: 13px; }
.att-list-row:last-child { border-bottom: none; }
.att-list-name { flex: 1; cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.status-inline { font-size: 12px; font-weight: 600; }

.sm-field { height: 32px; font-size: 12px; padding: 0 8px; width: 180px; }
.sm-btn { height: 30px; padding: 0 10px; font-size: 12px; }
.muted { font-size: 12px; color: var(--zh-muted); }

.batch-strip { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 10px 14px; border-radius: 12px; background: var(--zh-accent-soft); border: 1px solid var(--zh-accent-ring); font-size: 12.5px; }
.att-check { position: absolute; left: 10px; top: 10px; width: 16px; height: 16px; z-index: 2; }

.desktop-att-filters { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.mobile-att-filter-btn { display: none; }
.att-filter-badge { min-width: 18px; height: 18px; padding: 0 5px; border-radius: 999px; background: var(--zh-accent); color: #fff; font-size: 11px; display: inline-flex; align-items: center; justify-content: center; }
.att-active-chips { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.pill-x { border: none; background: transparent; color: inherit; cursor: pointer; padding: 0 0 0 4px; font-size: 13px; }
.att-sheet-field { display: flex; flex-direction: column; gap: 6px; }

.att-mobile-icon { display: none; }
.att-filter-icon-btn { position: relative; }
.att-icon-badge { position: absolute; top: 2px; right: 2px; min-width: 16px; height: 16px; padding: 0 4px; border-radius: 999px; background: var(--zh-accent); color: #fff; font-size: 10px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; }

@media (max-width: 1100px) { .att-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 768px) {
  .att-mobile-icon { display: inline-flex !important; }
  .att-desktop-label { display: none; }
  .att-orphan-btn { display: none !important; }
  .att-batch-btn, .upload-btn { width: 44px; height: 44px; padding: 0 !important; flex: none !important; justify-content: center; }
  .page-att .header-actions { width: auto !important; }
  .filter-bar:not(.mobile-search-visible) { display: none !important; }
  .att-grid { grid-template-columns: 1fr; }
  .att-thumb { height: auto; aspect-ratio: 16 / 9; }
  .att-thumb img { width: 100%; height: 100%; object-fit: cover; }
  .preview-img { width: 100%; height: auto; max-height: 260px; object-fit: contain; }
  .desktop-att-filters { display: none !important; }
  .mobile-att-filter-btn { display: none !important; }
  .filter-bar { flex-wrap: nowrap; }
  .search-wrap { min-width: 0; }
  .att-list-row { flex-direction: column; align-items: flex-start; gap: 8px; padding: 16px 8px; }
  .batch-strip {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--m-sp-8, 8px);
    padding: var(--m-sp-16, 16px);
    border-radius: var(--m-r-16, 16px);
  }
  .batch-strip > span {
    grid-column: 1 / -1;
    font-size: 13.5px;
  }
  .batch-strip > button {
    width: 100%;
    justify-content: center;
  }
}
</style>
