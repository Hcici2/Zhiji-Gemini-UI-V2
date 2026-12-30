<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ZhIcon, { type ZhIconName } from './ZhIcon.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import QuickCapture from './QuickCapture.vue'
import { triggerHaptic } from '../services/native/mobileBridge'
import type { NavPage } from '../types'

const store = useZhijiStore()
const quickSheetOpen = store.quickSheetOpen
const quickTaskText = ref('')

const tabs: { id: NavPage; label: string; icon: ZhIconName }[] = [
  { id: 'home', label: '今天', icon: 'home' },
  { id: 'focus', label: '计划', icon: 'check-square' },
  { id: 'knowledge', label: '知识库', icon: 'book' },
  { id: 'reviews', label: '复盘', icon: 'history' },
  { id: 'mine', label: '我的', icon: 'user' }
]

const isMineActive = computed(() =>
  ['mine', 'analytics', 'bookmarks', 'attachments', 'trash', 'account', 'settings'].includes(
    store.activePage.value
  )
)

const showFab = computed(
  () => !quickSheetOpen.value && !store.currentProject.value && store.activePage.value === 'knowledge'
)

// 详情和全屏编辑器自带操作栏，隐藏主导航以免叠压。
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
  quickSheetOpen.value = false
  if (id === 'knowledge' && store.activePage.value === id && store.currentProject.value) return store.closeProject(true)
  if (store.activePage.value === id) return
  store.navigateTo(id)
}

function openQuickSheet() {
  quickSheetOpen.value = true
}


function submitQuickTask() {
  const text = quickTaskText.value.trim()
  if (!text) return
  store.addTodoHabit({
    title: text,
    kind: 'todo',
    icon: '✅',
    color: '#52a366',
    repeatMode: 'once',
    startDate: store.todayStr.value,
    endDate: store.todayStr.value,
    isLongTerm: false
  })
  quickTaskText.value = ''
  quickSheetOpen.value = false
  void triggerHaptic('success')
}

function openNewReview() {
  quickSheetOpen.value = false
  store.openNewReviewModal()
}
</script>

<template>
  <!-- 移动端五项主导航和知识库速记 -->
  <div class="mobile-nav-root">
    <button
      v-if="showFab"
      type="button"
      class="mobile-fab"
      aria-label="快速记录"
      @click="openQuickSheet"
    >
      <ZhIcon name="pen" :size="22" />
    </button>

    <!-- 单手速记上拉抽屉 -->
    <Transition name="sheet-slide">
      <div v-show="quickSheetOpen" class="mobile-sheet-backdrop" @click.self="quickSheetOpen = false" @keydown.esc.stop="quickSheetOpen = false">
        <div class="mobile-sheet-card">
          <div class="sheet-handle" />
          <div class="sheet-head">
            <h3>随时速记</h3>
            <button type="button" class="sheet-close-btn" aria-label="关闭速记" @click="quickSheetOpen = false">
              <ZhIcon name="close" :size="16" />
            </button>
          </div>
          <QuickCapture @saved="quickSheetOpen = false"/>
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
        :aria-current="isTabActive(tab.id) ? 'page' : undefined"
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

  /* 底栏覆盖手势安全区，滚动时不透出正文。 */
  .mobile-bottom-bar {
    position: fixed;
    inset: auto 0 0;
    z-index: 25;
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: var(--m-sp-4, 4px);
    padding: 6px max(8px, env(safe-area-inset-right, 0px))
      calc(6px + env(safe-area-inset-bottom, 0px)) max(8px, env(safe-area-inset-left, 0px));
    background: var(--zh-panel);
    border-top: 1px solid var(--zh-border);
    box-shadow: 0 -3px 16px rgba(24, 56, 35, 0.035);
  }

  .mobile-tab-btn {
    min-height: var(--m-size-48, 48px);
    border: none;
    background: transparent;
    color: var(--zh-muted);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    font-size: 12px;
    font-weight: 500;
    letter-spacing: 0.01em;
    border-radius: 16px;
    transition: none;
  }

  .mobile-tab-btn:active {
    transform: scale(0.94);
  }

  .mobile-tab-btn.active {
    color: var(--zh-accent-deep);
    background: var(--zh-accent-soft);
    font-weight: 650;
  }

  .mobile-tab-btn.active :deep(svg) {
    transform: scale(1.06);
  }

  /* 知识库速记 */
  .mobile-fab {
    position: fixed;
    right: var(--m-sp-16, 16px);
    bottom: calc(80px + env(safe-area-inset-bottom, 0px));
    z-index: 26;
    width: var(--m-size-48, 48px);
    height: var(--m-size-48, 48px);
    border-radius: var(--m-r-pill, 999px);
    border: none;
    background: var(--zh-accent);
    color: var(--zh-on-accent);
    display: grid;
    place-items: center;
    box-shadow: 0 4px 14px -2px rgba(31, 92, 55, 0.34);
    transition: transform 180ms var(--ios-spring-bounce), box-shadow 180ms ease;
  }

  .mobile-fab:active {
    transform: scale(0.88);
  }

  .mobile-sheet-backdrop {
    position: fixed;
    inset: 0;
    z-index: 55;
    background: rgba(15, 23, 18, 0.42);
    display: flex;
    align-items: flex-end;
  }

  /* 外圆角 28px + 内边距 16px → 内部输入/按钮 12px 严格同心 */
  .mobile-sheet-card {
    max-height:90dvh;
    overflow:auto;
    touch-action:pan-y;
    width: 100%;
    padding: var(--m-sp-12, 12px) var(--m-sp-16, 16px) calc(80px + env(safe-area-inset-bottom, 0px));
    border-radius: var(--m-r-28, 28px) var(--m-r-28, 28px) 0 0;
    background: var(--zh-panel);
    border-top: 1px solid var(--zh-border);
    display: flex;
    flex-direction: column;
    gap: var(--m-sp-12, 12px);
  }

  .sheet-handle {
    width: var(--m-size-40, 40px);
    height: var(--m-sp-4, 4px);
    border-radius: var(--m-r-pill, 999px);
    background: var(--zh-border-strong, var(--zh-border));
    margin: 0 auto;
  }

  .sheet-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--m-sp-8, 8px);
  }

  .sheet-head h3 {
    margin: 0;
    font-size: 17px;
    font-weight: 700;
    color: var(--zh-ink);
  }

  .sheet-close-btn {
    width: var(--m-size-40, 40px);
    height: var(--m-size-40, 40px);
    border-radius: var(--m-r-pill, 999px);
    border: none;
    background: var(--zh-field);
    color: var(--zh-muted);
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .quick-row {
    display: flex;
    gap: var(--m-sp-8, 8px);
    align-items: center;
  }

  .quick-input {
    flex: 1;
    min-height: var(--m-touch, 44px);
    font-size: 16px;
  }

  .quick-go {
    min-height: var(--m-touch, 44px);
    padding: 0 var(--m-sp-16, 16px);
    flex-shrink: 0;
  }

  .sheet-full-btn {
    min-height: var(--m-touch, 44px);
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
