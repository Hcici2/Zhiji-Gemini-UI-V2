<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ZhIcon, { type ZhIconName } from './ZhIcon.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { triggerHaptic } from '../services/native/mobileBridge'
import type { NavPage } from '../types'

const store = useZhijiStore()
const quickSheetOpen = ref(false)
const quickNoteTitle = ref('')
const quickTaskText = ref('')

const tabs: { id: NavPage; label: string; icon: ZhIconName }[] = [
  { id: 'home', label: '首页', icon: 'home' },
  { id: 'knowledge', label: '知识库', icon: 'book' },
  { id: 'focus', label: '待办专注', icon: 'timer' },
  { id: 'reviews', label: '复盘', icon: 'library' },
  { id: 'mine', label: '我的', icon: 'user' }
]

const isMineActive = computed(() =>
  ['mine', 'analytics', 'bookmarks', 'attachments', 'trash', 'account', 'settings'].includes(
    store.activePage.value
  )
)

const showFab = computed(
  () => !quickSheetOpen.value && ['home', 'knowledge', 'focus', 'reviews'].includes(store.activePage.value)
)

// 详情页与全屏编辑器自带底部大拇指操作栏，隐藏主底栏坞以避免双层叠压（符合 iOS 原生 HIG）
const hideBottomDock = computed(() =>
  ['note-detail', 'detail', 'review-editor'].includes(store.activePage.value)
)

watch(
  () => store.editorModalOpen.value,
  opened => {
    if (opened) quickSheetOpen.value = false
  }
)

function isTabActive(id: NavPage) {
  if (id === 'mine') return isMineActive.value
  if (id === 'knowledge') return store.activePage.value === 'knowledge' || store.activePage.value === 'note-detail'
  if (id === 'reviews') return store.activePage.value === 'reviews' || store.activePage.value === 'detail'
  return store.activePage.value === id
}

function handleTabClick(id: NavPage) {
  void triggerHaptic('light')
  quickSheetOpen.value = false
  store.navigateTo(id)
}

function openQuickSheet() {
  void triggerHaptic('medium')
  quickSheetOpen.value = true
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
    <!-- 单手悬浮速记按钮（仅在核心工作页显示，不遮挡「我的」与设置页） -->
    <button
      v-if="showFab"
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
          <div class="sheet-head">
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

    <!-- 底部 5 Tab 导航栏（详情/编辑子页自动让位给底部大拇指操作栏） -->
    <nav v-if="!hideBottomDock" class="mobile-bottom-bar" aria-label="移动端主导航">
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

  /* iOS 26 标志性悬浮 Liquid Glass 液态玻璃底栏坞 */
  .mobile-bottom-bar {
    position: fixed;
    left: 14px;
    right: 14px;
    bottom: calc(10px + env(safe-area-inset-bottom, 0px));
    z-index: 25;
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 2px;
    padding: 5px;
    border-radius: 32px;
    background: var(--ios-glass-surface, rgba(252, 254, 252, 0.74));
    border: 0.5px solid var(--ios-glass-edge, rgba(20, 40, 28, 0.09));
    box-shadow: var(--ios-glass-shadow, 0 10px 30px -6px rgba(15, 32, 21, 0.14)),
      inset 0 1px 0 var(--ios-glass-rim, rgba(255, 255, 255, 0.85));
    backdrop-filter: saturate(200%) blur(28px);
    -webkit-backdrop-filter: saturate(200%) blur(28px);
  }

  .mobile-tab-btn {
    min-height: 50px;
    border: none;
    background: transparent;
    color: var(--zh-muted);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    font-size: 10.5px;
    font-weight: 500;
    letter-spacing: 0.01em;
    border-radius: 26px;
    transition: color 180ms ease, background-color 220ms var(--ios-spring-snappy),
      transform 180ms var(--ios-spring-bounce);
  }

  .mobile-tab-btn:active {
    transform: scale(0.88);
  }

  .mobile-tab-btn.active {
    color: var(--zh-accent);
    background: var(--ios-active-pill, rgba(47, 125, 77, 0.13));
    font-weight: 650;
  }

  .mobile-tab-btn.active :deep(svg) {
    transform: scale(1.06);
  }

  /* 配套悬浮液态镜面 + 速记球 */
  .mobile-fab {
    position: fixed;
    right: 18px;
    bottom: calc(84px + env(safe-area-inset-bottom, 0px));
    z-index: 26;
    width: 52px;
    height: 52px;
    border-radius: 999px;
    border: 0.5px solid rgba(255, 255, 255, 0.35);
    background: linear-gradient(145deg, var(--zh-accent), var(--zh-accent-deep, #1f5c37));
    color: #fff;
    display: grid;
    place-items: center;
    box-shadow: 0 10px 26px -4px rgba(31, 92, 55, 0.42), inset 0 1.5px 0 rgba(255, 255, 255, 0.38);
    transition: transform 180ms var(--ios-spring-bounce), box-shadow 180ms ease;
  }

  .mobile-fab:active {
    transform: scale(0.88);
  }

  .mobile-sheet-backdrop {
    position: fixed;
    inset: 0;
    z-index: 55;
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

  .sheet-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .sheet-head h3 {
    margin: 0;
    font-size: 16px;
    font-weight: 700;
    color: var(--zh-ink);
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
