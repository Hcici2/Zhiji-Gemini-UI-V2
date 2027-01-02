<script setup lang="ts">
import { computed } from 'vue'
import ZhIcon, { type ZhIconName } from './ZhIcon.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import type { NavPage } from '../types'

const store = useZhijiStore()
const tabs: { id: NavPage; label: string; icon: ZhIconName }[] = [
  { id: 'home', label: '今天', icon: 'home' },
  { id: 'focus', label: '计划', icon: 'check-square' },
  { id: 'knowledge', label: '知识库', icon: 'book' },
  { id: 'reviews', label: '复盘', icon: 'history' },
  { id: 'mine', label: '我的', icon: 'user' }
]

const isMineActive = computed(() =>
  ['mine', 'analytics', 'bookmarks', 'attachments', 'trash', 'storage', 'account', 'settings'].includes(
    store.activePage.value
  )
)

// 详情和全屏编辑器自带操作栏，隐藏主导航以免叠压。
const hideBottomDock = computed(() =>
  ['note-detail', 'detail', 'review-editor'].includes(store.activePage.value)
)

function isTabActive(id: NavPage) {
  if (id === 'mine') return isMineActive.value
  if (id === 'knowledge') return store.activePage.value === 'knowledge' || store.activePage.value === 'note-detail'
  if (id === 'reviews') return store.activePage.value === 'reviews' || store.activePage.value === 'detail'
  return store.activePage.value === id
}

function handleTabClick(id: NavPage) {
  if (id === 'knowledge' && store.activePage.value === id && store.currentProject.value) return store.closeProject(true)
  if (id === 'knowledge' && store.currentProject.value) return store.openLibrary()
  if (store.activePage.value === id) return
  store.navigateTo(id)
}

</script>

<template>
  <!-- 移动端五项主导航 -->
  <div class="mobile-nav-root">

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
}
</style>
