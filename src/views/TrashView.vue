<script setup lang="ts">
import { computed, ref } from 'vue'
import ZhIcon from '../components/ZhIcon.vue'
import EmptyState from '../components/EmptyState.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import type { TrashEntry } from '../types'

const store = useZhijiStore()

const activeTab = ref<'all' | 'notes' | 'attachments' | 'tasks'>('all')
const selectedIds = ref<string[]>([])
const confirmPurgeIds = ref<string[] | null>(null)

const noteTrashCount = computed(
  () => store.trashItems.value.filter(i => i.kind === 'note' || i.kind === 'review').length
)
const attTrashCount = computed(() => store.trashItems.value.filter(i => i.kind === 'attachment').length)
const taskTrashCount = computed(() => store.trashItems.value.filter(i => i.kind === 'task').length)

const filteredTrash = computed(() =>
  store.trashItems.value.filter(i => {
    if (activeTab.value === 'notes') return i.kind === 'note' || i.kind === 'review'
    if (activeTab.value === 'attachments') return i.kind === 'attachment'
    if (activeTab.value === 'tasks') return i.kind === 'task'
    return true
  })
)

function kindBadge(kind: TrashEntry['kind']) {
  if (kind === 'note') return '知识笔记'
  if (kind === 'review') return '个人复盘'
  if (kind === 'attachment') return '独立附件'
  return '待办任务'
}

function toggleSelect(id: string) {
  if (selectedIds.value.includes(id)) {
    selectedIds.value = selectedIds.value.filter(x => x !== id)
  } else {
    selectedIds.value.push(id)
  }
}

function selectAllVisible() {
  selectedIds.value = filteredTrash.value.map(i => i.id)
}

function restoreSelected() {
  const ids = [...selectedIds.value]
  for (const id of ids) {
    store.restoreTrashEntry(id)
  }
  selectedIds.value = []
}

function requestPurge(ids: string[]) {
  if (!ids.length) return
  confirmPurgeIds.value = [...ids]
}

function executePurge() {
  if (!confirmPurgeIds.value) return
  const count = confirmPurgeIds.value.length
  store.permanentlyDeleteTrashItems(confirmPurgeIds.value)
  selectedIds.value = selectedIds.value.filter(id => !confirmPurgeIds.value!.includes(id))
  confirmPurgeIds.value = null
  store.showToast(`已永久删除 ${count} 项记录（不可恢复）`, 'info')
}
</script>

<template>
  <div class="page-trash">
    <header class="page-header">
      <div>
        <h1 class="page-title">回收站</h1>
        <p class="page-subtitle">
          {{ store.currentWorkspaceInfo.value.label }} · 区分笔记/复盘保留策略与独立附件回收站，永久删除前必须二次确认
        </p>
      </div>
      <div class="policy-note">
        <ZhIcon name="info" :size="14" />
        <span>
          笔记与复盘：{{ store.preferences.value.autoPurgeTrashNotes30d ? '已开启满 30 天自动清除' : '当前为手动永久删除' }} ·
          附件：始终保留至手动永久删除
        </span>
      </div>
    </header>

    <!-- 分类标签与批量控制 -->
    <section class="trash-toolbar">
      <div class="tab-row">
        <button type="button" class="zh-filter-chip" :class="{ active: activeTab === 'all' }" @click="activeTab = 'all'; selectedIds = []">
          全部 <span class="chip-count">{{ store.trashItems.value.length }}</span>
        </button>
        <button type="button" class="zh-filter-chip" :class="{ active: activeTab === 'notes' }" @click="activeTab = 'notes'; selectedIds = []">
          笔记与复盘 <span class="chip-count">{{ noteTrashCount }}</span>
        </button>
        <button type="button" class="zh-filter-chip" :class="{ active: activeTab === 'attachments' }" @click="activeTab = 'attachments'; selectedIds = []">
          附件回收站 <span class="chip-count">{{ attTrashCount }}</span>
        </button>
        <button type="button" class="zh-filter-chip" :class="{ active: activeTab === 'tasks' }" @click="activeTab = 'tasks'; selectedIds = []">
          任务回收站 <span class="chip-count">{{ taskTrashCount }}</span>
        </button>
      </div>

      <div v-if="filteredTrash.length" class="bulk-actions">
        <button type="button" class="zh-btn-soft sm-btn" @click="selectAllVisible">全选当前</button>
        <button v-if="selectedIds.length" type="button" class="zh-btn-soft sm-btn" @click="selectedIds = []">取消选择</button>
        <button type="button" class="zh-btn-primary sm-btn" :disabled="!selectedIds.length" @click="restoreSelected">
          恢复所选 ({{ selectedIds.length }})
        </button>
        <button type="button" class="zh-btn-danger sm-btn" :disabled="!selectedIds.length" @click="requestPurge(selectedIds)">
          永久删除所选
        </button>
      </div>
    </section>

    <!-- 永久删除明确确认条（可安全取消） -->
    <section v-if="confirmPurgeIds" class="zh-card purge-guard" role="alertdialog">
      <div>
        <strong>确认永久删除这 {{ confirmPurgeIds.length }} 项内容？</strong>
        <p>永久删除后将无法找回原正文或附件文件；若只是误触，点击“取消”即可完整保留。</p>
      </div>
      <div style="display: flex; gap: 8px;">
        <button type="button" class="zh-btn-soft sm-btn" @click="confirmPurgeIds = null">取消保留</button>
        <button type="button" class="zh-btn-danger sm-btn" @click="executePurge">确认永久删除</button>
      </div>
    </section>

    <EmptyState
      v-if="filteredTrash.length === 0"
      icon="trash"
      title="当前回收站为空"
      description="删除的知识笔记、复盘、附件和待办会先安全暂存在这里，支持随时恢复原关联与标签。"
    />

    <section v-else class="trash-list">
      <article v-for="item in filteredTrash" :key="item.id" class="zh-card trash-row">
        <input
          type="checkbox"
          :checked="selectedIds.includes(item.id)"
          @change="toggleSelect(item.id)"
        />
        <div class="trash-main">
          <div class="trash-title-row">
            <span class="zh-pill" :class="item.kind === 'attachment' ? 'zh-pill-amber' : 'zh-pill-green'">
              {{ kindBadge(item.kind) }}
            </span>
            <h3>{{ item.title }}</h3>
            <span class="policy-tag">
              {{ item.retentionRule === 'manual-only' ? '仅手动永久删除' : '遵循笔记保留策略' }}
            </span>
          </div>
          <p class="trash-summary">{{ item.summary }}</p>
          <div class="trash-meta tnum">
            <span>来源：{{ item.sourceLabel }}</span>
            <span>移入时间：{{ item.deletedAt }}</span>
            <span>{{ item.relationHint }}</span>
          </div>
        </div>
        <div class="trash-btns">
          <button type="button" class="zh-btn-primary sm-btn" @click="store.restoreTrashEntry(item.id)">
            <ZhIcon name="rotate" :size="13" /> 恢复
          </button>
          <button type="button" class="zh-btn-danger sm-btn" @click="requestPurge([item.id])">
            永久删除
          </button>
        </div>
      </article>
    </section>
  </div>
</template>

<style scoped>
.page-trash { display: flex; flex-direction: column; gap: 16px; }
.page-header { display: flex; align-items: flex-end; justify-content: space-between; gap: 14px; flex-wrap: wrap; }
.page-title { font-size: var(--zh-title-xl); font-weight: 700; color: var(--zh-ink); }
.page-subtitle { margin-top: 4px; font-size: 13px; color: var(--zh-muted); }

.policy-note { display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border-radius: 10px; background: var(--zh-panel); border: 1px solid var(--zh-border); font-size: 12px; color: var(--zh-ink-secondary); }

.trash-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.tab-row, .bulk-actions { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.chip-count { margin-left: 4px; font-size: 11px; opacity: 0.78; }

.purge-guard { padding: 14px 18px; border-color: rgba(220, 38, 38, 0.4); background: rgba(220, 38, 38, 0.06); display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.purge-guard p { margin-top: 4px; font-size: 12.5px; color: var(--zh-ink-secondary); }

.trash-list { display: flex; flex-direction: column; gap: 12px; }
.trash-row { padding: 16px 18px; display: flex; align-items: flex-start; gap: 14px; }
.trash-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.trash-title-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.trash-title-row h3 { font-size: 15px; font-weight: 700; color: var(--zh-ink); }
.policy-tag { font-size: 11px; padding: 2px 7px; border-radius: 999px; background: var(--zh-panel-soft); border: 1px solid var(--zh-border); color: var(--zh-muted); }
.trash-summary { font-size: 13px; color: var(--zh-ink-secondary); }
.trash-meta { display: flex; gap: 14px; flex-wrap: wrap; font-size: 12px; color: var(--zh-muted); }
.trash-btns { display: flex; gap: 6px; flex-shrink: 0; }
.sm-btn { height: 32px; padding: 0 11px; font-size: 12px; }

@media (max-width: 720px) {
  .trash-row { flex-direction: column; }
  .trash-btns { width: 100%; justify-content: flex-end; }
}
</style>
