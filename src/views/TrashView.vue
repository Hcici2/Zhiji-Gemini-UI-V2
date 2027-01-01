<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ZhIcon from '../components/ZhIcon.vue'
import EmptyState from '../components/EmptyState.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import type { TrashEntry } from '../types'
import { syncState, queueTrashPurge, sharedTrashIds } from '../services/sync/autoSyncEngine'

const store = useZhijiStore()

const groups = [
  { id:'notes', label:'笔记与复盘', kinds:['note','review'] },
  { id:'plans', label:'计划与任务', kinds:['task','todo_habit'] },
  { id:'time', label:'用时', kinds:['focus_session'] },
  { id:'attachments', label:'附件', kinds:['attachment'] }
]
const activeTab = ref('all')
const selectedIds = ref<string[]>([])
const confirmPurgeIds = ref<string[] | null>(null)
const tabs = computed(() => groups.map(group => ({
  ...group, items:store.trashItems.value.filter(i => group.kinds.includes(i.kind))
})).filter(group => group.items.length))
const filteredTrash = computed(() => tabs.value.find(t => t.id === activeTab.value)?.items ?? store.trashItems.value)
watch(tabs, available => {
  if (!available.some(t => t.id === activeTab.value) || available.length < 2) activeTab.value = 'all'
  const visible = new Set(filteredTrash.value.map(t => t.id))
  selectedIds.value = selectedIds.value.filter(id => visible.has(id))
  if (confirmPurgeIds.value?.some(id => !visible.has(id))) confirmPurgeIds.value = null
})
function switchTab(id:string) {
  activeTab.value = id
  selectedIds.value = []
  confirmPurgeIds.value = null
}

function kindBadge(kind: TrashEntry['kind']) {
  if (kind === 'note') return '知识笔记'
  if (kind === 'review') return '个人复盘'
  if (kind === 'attachment') return '独立附件'
  if (kind === 'todo_habit') return '计划'
  if (kind === 'focus_session') return '用时记录'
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
  selectedIds.value = selectedIds.value.filter(id => !store.restoreTrashEntry(id))
}

function requestPurge(ids: string[]) {
  if (!ids.length) return
  confirmPurgeIds.value = [...ids]
}

async function executePurge() {
  if (!confirmPurgeIds.value) return
  const count = confirmPurgeIds.value.length
  const ids = confirmPurgeIds.value
  confirmPurgeIds.value = null
  if (syncState.busy.value) return store.showToast('同步中，请稍后再试','info')
  if (!await store.permanentlyDeleteTrashItems(ids,queueTrashPurge)) {
    store.showToast('清理未完成，请检查账号同步、待确认版本及本机存储','error')
    return
  }
  selectedIds.value = selectedIds.value.filter(id => !ids.includes(id))
  store.showToast(`已永久删除 ${count} 项记录（不可恢复）`, 'info')
}
</script>

<template>
  <div class="page-trash">
    <header class="page-header">
      <div>
        <h1 class="page-title">回收站</h1>
      </div>
      <div v-if="store.trashItems.value.length" class="policy-note">
        <ZhIcon name="info" :size="14" />
        <span>
          {{ syncState.active.value ? '标有「已同步」的记录可跨设备恢复' : '记录保留至手动清理' }}
        </span>
      </div>
    </header>

    <!-- 分类标签与批量控制 -->
    <section v-if="store.trashItems.value.length > 1" class="trash-toolbar">
      <div v-if="tabs.length > 1" class="tab-row">
        <button type="button" class="zh-filter-chip" :class="{ active: activeTab === 'all' }" @click="switchTab('all')">
          全部 <span class="chip-count">{{ store.trashItems.value.length }}</span>
        </button>
        <button v-for="tab in tabs" :key="tab.id" type="button" class="zh-filter-chip"
          :class="{active:activeTab === tab.id}" @click="switchTab(tab.id)">
          {{ tab.label }} <span class="chip-count">{{ tab.items.length }}</span>
        </button>
      </div>

      <div class="bulk-actions">
        <button type="button" class="zh-btn-soft sm-btn" @click="selectAllVisible">全选当前</button>
        <button v-if="selectedIds.length" type="button" class="zh-btn-soft sm-btn" @click="selectedIds = []">取消选择</button>
        <template v-if="selectedIds.length">
          <button type="button" class="zh-btn-primary sm-btn" @click="restoreSelected">
            恢复所选 ({{ selectedIds.length }})
          </button>
          <button type="button" class="zh-btn-danger sm-btn" @click="requestPurge(selectedIds)">
            永久删除所选
          </button>
        </template>
      </div>
    </section>

    <!-- 永久删除明确确认条（可安全取消） -->
    <section v-if="confirmPurgeIds" class="zh-card purge-guard" role="alertdialog">
      <div>
        <strong>确认永久删除这 {{ confirmPurgeIds.length }} 项内容？</strong>
        <p>清理后无法从回收站恢复。已同步的项目也会从其他设备的回收站移除。服务器原件需另行管理。</p>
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
      description="删除的资料、复盘、计划和用时会保留在这里。"
    />

    <section v-else class="trash-list">
      <article v-for="item in filteredTrash" :key="item.id" class="zh-card trash-row">
        <input
          v-if="store.trashItems.value.length > 1" type="checkbox" :aria-label="'选择' + item.title"
          :checked="selectedIds.includes(item.id)"
          @change="toggleSelect(item.id)"
        />
        <div class="trash-main">
          <div class="trash-title-row">
            <h3>{{ item.title }}</h3>
            <span class="zh-pill" :class="item.kind === 'attachment' ? 'zh-pill-amber' : 'zh-pill-green'">
              {{ item.kind === 'note' && 'project' in item.payload && item.payload.project ? '项目' : kindBadge(item.kind) }}
            </span>
            <span class="policy-tag">
              {{ sharedTrashIds.has(item.id) ? '已同步' : '本机' }}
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
.trash-title-row h3 { overflow-wrap: anywhere; font-size: 15px; font-weight: 700; color: var(--zh-ink); }
.policy-tag { font-size: 11px; padding: 2px 7px; border-radius: 999px; background: var(--zh-field); border: 1px solid var(--zh-border); color: var(--zh-muted); }
.trash-summary { font-size: 13px; color: var(--zh-ink-secondary); overflow-wrap:anywhere; }
.trash-meta { display: flex; gap: 14px; flex-wrap: wrap; font-size: 12px; color: var(--zh-muted); }
.trash-btns { display: flex; gap: 6px; flex-shrink: 0; }
.sm-btn { height: 32px; padding: 0 11px; font-size: 12px; }

@media (max-width: 768px) {
  .page-header > div:first-child { display:none; }
  .policy-note { background:none; padding:0; border:0; font-size:13px; }
  .trash-row { display:grid; grid-template-columns:auto minmax(0,1fr); gap:10px; padding:14px; }
  .trash-row input { margin-top:4px; width:18px; height:18px; }
  .trash-main:first-child,.trash-btns { grid-column:1/-1; }
  .trash-meta { gap:4px 10px; }
  .sm-btn { min-height:40px; }
  .trash-btns { width: 100%; justify-content: flex-end; }
}
</style>
