<script setup lang="ts">
import { computed, ref } from 'vue'
import ZhIcon, { type ZhIconName } from './ZhIcon.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { triggerHaptic } from '../services/native/mobileBridge'
import type { NavPage } from '../types'

const store = useZhijiStore()
const mineSheetOpen = ref(false)
const quickSheetOpen = ref(false)
const quickNoteTitle = ref('')
const quickTaskText = ref('')

const tabs: { id: NavPage | 'mine'; label: string; icon: ZhIconName }[] = [
  { id: 'home', label: '首页', icon: 'home' },
  { id: 'knowledge', label: '知识库', icon: 'book' },
  { id: 'focus', label: '待办专注', icon: 'timer' },
  { id: 'reviews', label: '复盘', icon: 'library' },
  { id: 'mine', label: '我的', icon: 'user' }
]

const minePages: { id: NavPage; label: string; desc: string; icon: ZhIconName }[] = [
  { id: 'analytics', label: '成长数据', desc: '53 周热力图与趋势', icon: 'chart' },
  { id: 'bookmarks', label: '网站与工具', desc: '高频网址收藏', icon: 'globe' },
  { id: 'attachments', label: '附件管理', desc: '原件与引用关系', icon: 'paperclip' },
  { id: 'trash', label: '回收站', desc: '已删笔记/任务/附件', icon: 'trash' },
  { id: 'account', label: '账号与同步', desc: '多端双向实时同步', icon: 'cloud' },
  { id: 'settings', label: '设置中心', desc: '主题、备份与安全锁', icon: 'settings' }
]

const isMineActive = computed(() =>
  ['analytics', 'bookmarks', 'attachments', 'trash', 'account', 'settings'].includes(store.activePage.value)
)

function isTabActive(id: NavPage | 'mine') {
  if (id === 'mine') return mineSheetOpen.value || isMineActive.value
  if (id === 'knowledge') return store.activePage.value === 'knowledge' || store.activePage.value === 'note-detail'
  if (id === 'reviews') return store.activePage.value === 'reviews' || store.activePage.value === 'detail'
  return store.activePage.value === id
}

function handleTabClick(id: NavPage | 'mine') {
  void triggerHaptic('light')
  quickSheetOpen.value = false
  if (id === 'mine') {
    mineSheetOpen.value = !mineSheetOpen.value
    return
  }
  mineSheetOpen.value = false
  store.navigateTo(id)
}

function goMinePage(page: NavPage) {
  void triggerHaptic('light')
  mineSheetOpen.value = false
  store.navigateTo(page)
}

function openQuickSheet() {
  void triggerHaptic('medium')
  mineSheetOpen.value = false
  quickSheetOpen.value = !quickSheetOpen.value
}

function submitQuickNote() {
  const text = quickNoteTitle.value.trim()
  if (!text) return
  store.saveKnowledgeNote({
    title: text.slice(0, 48),
    body: text,
    category: '收集箱',
    tags: ['移动速记'],
    archiveDate: store.todayStr.value
  })
  quickNoteTitle.value = ''
  quickSheetOpen.value = false
  void triggerHaptic('success')
  store.showToast('已速记至知识库收集箱', 'success')
}

function submitQuickTask() {
  const text = quickTaskText.value.trim()
  if (!text) return
  store.addStandaloneTask(text, {
    dueDate: store.todayStr.value,
    priority: '普通',
    plannedMinutes: 25
  })
  quickTaskText.value = ''
  quickSheetOpen.value = false
  void triggerHaptic('success')
  store.showToast('已添加至今日待办', 'success')
}

function openNewReview() {
  quickSheetOpen.value = false
  store.openNewReviewModal()
}
</script>

<template>
  <!-- 仅在移动端视口（<= 768px）显示底部 5 Tab 导航与单手悬浮速记按钮 -->
  <div class="mobile-nav-root">
    <!-- 单手悬浮速记按钮（抽屉展开时自动收起避免遮挡） -->
    <button
      v-if="!quickSheetOpen && !mineSheetOpen"
      type="button"
      class="mobile-fab"
      aria-label="快速记录"
      @click="openQuickSheet"
    >
      <ZhIcon name="plus" :size="22" />
    </button>

    <!-- 单手速记上拉抽屉 -->
    <Transition name="sheet-slide">
      <div v-if="quickSheetOpen" class="mobile-sheet-backdrop" @click.self="quickSheetOpen = false">
        <div class="mobile-sheet-card">
          <div class="sheet-handle" />
          <div class="mine-head">
            <h3>随时速记</h3>
            <button type="button" class="sheet-close-btn" aria-label="关闭速记" @click="quickSheetOpen = false">
              <ZhIcon name="close" :size="16" />
            </button>
          </div>
          <div class="quick-row">
            <input
              v-model="quickNoteTitle"
              type="text"
              class="zh-input quick-input"
              placeholder="记一条闪念进收集箱..."
              @keydown.enter="submitQuickNote"
            />
            <button type="button" class="zh-btn-primary quick-go" @click="submitQuickNote">存入</button>
          </div>
          <div class="quick-row">
            <input
              v-model="quickTaskText"
              type="text"
              class="zh-input quick-input"
              placeholder="加一条今日待办..."
              @keydown.enter="submitQuickTask"
            />
            <button type="button" class="zh-btn-soft quick-go" @click="submitQuickTask">添加</button>
          </div>
          <button type="button" class="zh-btn-soft sheet-full-btn" @click="openNewReview">
            <ZhIcon name="pen" :size="15" />
            <span>写一篇今日复盘</span>
          </button>
        </div>
      </div>
    </Transition>

    <!-- 「我的」功能聚合上拉抽屉 -->
    <Transition name="sheet-slide">
      <div v-if="mineSheetOpen" class="mobile-sheet-backdrop" @click.self="mineSheetOpen = false">
        <div class="mobile-sheet-card">
          <div class="sheet-handle" />
          <div class="mine-head">
            <h3>更多空间与设置</h3>
            <span class="zh-pill zh-pill-green">{{ store.currentWorkspaceInfo.value.label }}</span>
          </div>
          <div class="mine-grid">
            <button
              v-for="item in minePages"
              :key="item.id"
              type="button"
              class="mine-tile"
              :class="{ active: store.activePage.value === item.id }"
              @click="goMinePage(item.id)"
            >
              <span class="mine-icon">
                <ZhIcon :name="item.icon" :size="18" />
              </span>
              <strong>{{ item.label }}</strong>
              <span class="mine-desc">{{ item.desc }}</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- 底部 5 Tab 导航栏（适配 iOS Home Bar 安全区） -->
    <nav class="mobile-bottom-bar" aria-label="移动端主导航">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        type="button"
        class="mobile-tab-btn"
        :class="{ active: isTabActive(tab.id) }"
        @click="handleTabClick(tab.id)"
      >
        <ZhIcon :name="tab.icon" :size="20" />
        <span>{{ tab.label }}</span>
      </button>
    </nav>
  </div>
</template>

<style scoped>
.mobile-nav-root {
  display: none;
}

@media (max-width: 768px) {
  .mobile-nav-root {
    display: block;
  }

  .mobile-bottom-bar {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 950;
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    padding: 6px 6px calc(6px + env(safe-area-inset-bottom, 0px));
    background: var(--zh-popover-bg, var(--zh-panel));
    border-top: 1px solid var(--zh-border);
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
  }

  .mobile-tab-btn {
    min-height: 48px;
    border: none;
    background: transparent;
    color: var(--zh-muted);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    font-size: 11px;
    font-weight: 500;
    border-radius: 12px;
    transition: color 150ms ease, background 150ms ease;
  }

  .mobile-tab-btn.active {
    color: var(--zh-accent-deep);
    background: var(--zh-accent-soft);
    font-weight: 700;
  }

  .mobile-fab {
    position: fixed;
    right: 16px;
    bottom: calc(74px + env(safe-area-inset-bottom, 0px));
    z-index: 960;
    width: 52px;
    height: 52px;
    border-radius: 999px;
    border: none;
    background: var(--zh-accent);
    color: #fff;
    display: grid;
    place-items: center;
    box-shadow: 0 10px 26px rgba(31, 92, 55, 0.32);
    transition: transform 180ms var(--zh-ease-spring), background 180ms ease;
  }

  .mobile-fab.open {
    transform: rotate(90deg);
    background: var(--zh-ink);
  }

  .mobile-sheet-backdrop {
    position: fixed;
    inset: 0;
    z-index: 940;
    background: rgba(15, 23, 18, 0.32);
    backdrop-filter: blur(4px);
    display: flex;
    align-items: flex-end;
  }

  .mobile-sheet-card {
    width: 100%;
    padding: 10px 18px calc(78px + env(safe-area-inset-bottom, 0px));
    border-radius: 22px 22px 0 0;
    background: var(--zh-popover-bg, var(--zh-panel));
    border-top: 1px solid var(--zh-border);
    backdrop-filter: blur(20px);
    -webkit-backdrop-filter: blur(20px);
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .sheet-handle {
    width: 36px;
    height: 4px;
    border-radius: 999px;
    background: var(--zh-border-strong, var(--zh-border));
    margin: 0 auto 2px;
  }

  .mobile-sheet-card h3 {
    margin: 0;
    font-size: 16px;
    font-weight: 700;
    color: var(--zh-ink);
  }

  .mine-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .sheet-close-btn {
    width: 34px;
    height: 34px;
    border-radius: 999px;
    border: 1px solid var(--zh-border);
    background: var(--zh-field);
    color: var(--zh-muted);
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .mine-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .mine-tile {
    text-align: left;
    padding: 13px;
    border-radius: 14px;
    border: 1.5px solid transparent;
    background: var(--zh-field);
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-height: 82px;
  }

  .mine-tile.active {
    border-color: var(--zh-accent);
    background: var(--zh-accent-soft);
  }

  .mine-icon {
    color: var(--zh-accent-deep);
    display: inline-flex;
  }

  .mine-tile strong {
    font-size: 13.5px;
    color: var(--zh-ink);
  }

  .mine-desc {
    font-size: 11.5px;
    color: var(--zh-muted);
  }

  .quick-row {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  .quick-input {
    flex: 1;
    min-height: 44px;
    font-size: 14px;
  }

  .quick-go {
    min-height: 44px;
    padding: 0 16px;
    flex-shrink: 0;
  }

  .sheet-full-btn {
    min-height: 44px;
    width: 100%;
    justify-content: center;
  }

  .sheet-slide-enter-active,
  .sheet-slide-leave-active {
    transition: opacity 160ms ease;
  }
  .sheet-slide-enter-active .mobile-sheet-card,
  .sheet-slide-leave-active .mobile-sheet-card {
    transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .sheet-slide-enter-from,
  .sheet-slide-leave-to {
    opacity: 0;
  }
  .sheet-slide-enter-from .mobile-sheet-card,
  .sheet-slide-leave-to .mobile-sheet-card {
    transform: translateY(24px);
  }
}
</style>
