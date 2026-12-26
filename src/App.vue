<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppSidebar from './components/AppSidebar.vue'
import AppTopbar from './components/AppTopbar.vue'
import StorageAlertBanner from './components/StorageAlertBanner.vue'
import ReviewEditorModal from './components/ReviewEditorModal.vue'
import CommandSearchModal from './components/CommandSearchModal.vue'
import ShortcutsHelpModal from './components/ShortcutsHelpModal.vue'
import ZhConfirmDialog from './components/ZhConfirmDialog.vue'
import MobileBottomNav from './components/MobileBottomNav.vue'
import DashboardHome from './views/DashboardHome.vue'
import ReviewLibrary from './views/ReviewLibrary.vue'
import ReviewDetail from './views/ReviewDetail.vue'
import GrowthAnalytics from './views/GrowthAnalytics.vue'
import TasksFocusView from './views/TasksFocusView.vue'
import SettingsView from './views/SettingsView.vue'
import KnowledgeBaseView from './views/KnowledgeBaseView.vue'
import KnowledgeDetailView from './views/KnowledgeDetailView.vue'
import BookmarksView from './views/BookmarksView.vue'
import AttachmentsView from './views/AttachmentsView.vue'
import TrashView from './views/TrashView.vue'
import AccountSyncView from './views/AccountSyncView.vue'
import MobileMineView from './views/MobileMineView.vue'
import { useZhijiStore } from './store/useZhijiStore'
import { useConfirmDialogState } from './composables/useConfirmDialog'
import { startAutoSyncEngine } from './services/sync/autoSyncEngine'
import {
  listenDesktopQuickCapture,
  sendSystemNotification,
  syncDesktopCloseToTray
} from './services/native/desktopBridge'
import {
  cancelFocusEndNotification,
  scheduleFocusEndNotification,
  syncMobileStatusBar,
  triggerHaptic
} from './services/native/mobileBridge'

const store = useZhijiStore()
const { state: confirmState } = useConfirmDialogState()
const shortcutsOpen = ref(false)
const navTransitionName = ref<'ios-push' | 'ios-pop' | 'ios-tab'>('ios-tab')
let stopAutoSync: (() => void) | null = null
let unlistenQuickCapture: (() => void) | null = null

const ROOT_TABS = new Set(['home', 'knowledge', 'focus', 'reviews', 'mine'])

watch(
  () => store.activePage.value,
  (next, prev) => {
    if (!prev || next === prev) return
    const nextIsRoot = ROOT_TABS.has(next)
    const prevIsRoot = ROOT_TABS.has(prev)
    if (!nextIsRoot && prevIsRoot) {
      navTransitionName.value = 'ios-push'
    } else if (nextIsRoot && !prevIsRoot) {
      navTransitionName.value = 'ios-pop'
    } else {
      navTransitionName.value = 'ios-tab'
    }
  }
)

function handleGlobalKeydown(e: KeyboardEvent) {
  if (e.isComposing) return

  // Ctrl/Cmd + K：全局搜索
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    if (!store.editorModalOpen.value) {
      store.commandSearchOpen.value = !store.commandSearchOpen.value
    }
    return
  }

  // Ctrl/Cmd + B：桌面侧栏折叠/展开
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
    e.preventDefault()
    store.toggleSidebarCollapsed()
    return
  }

  // Alt + N：快速写新复盘
  if (e.altKey && e.key.toLowerCase() === 'n') {
    e.preventDefault()
    if (!store.editorModalOpen.value) {
      store.openNewReviewModal()
    }
    return
  }

  // Shift + ?：快捷键速查（非输入态）
  if (e.key === '?' && !['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName ?? '')) {
    e.preventDefault()
    shortcutsOpen.value = !shortcutsOpen.value
    return
  }

  // Escape：若全局确认弹窗打开则交由确认弹窗优先处理，避免一次 Esc 关闭两层浮层
  if (e.key === 'Escape') {
    if (confirmState.open) return
    if (shortcutsOpen.value) {
      shortcutsOpen.value = false
    } else if (store.commandSearchOpen.value) {
      store.commandSearchOpen.value = false
    } else if (store.sidebarMobileOpen.value) {
      store.sidebarMobileOpen.value = false
    }
  }
}

watch(
  () => store.preferences.value.closeWindowBehavior,
  behavior => {
    void syncDesktopCloseToTray(behavior === 'tray-keep-timer')
  },
  { immediate: true }
)

watch(
  () => store.preferences.value.theme,
  theme => {
    void syncMobileStatusBar(theme)
  },
  { immediate: true }
)

watch(
  () => [
    store.activeTimer.value.running,
    store.activeTimer.value.mode,
    store.activeTimer.value.targetMinutes,
    store.activeTimer.value.accumulatedSec,
    store.activeTimer.value.segmentStartedAt
  ],
  ([running, mode]) => {
    if (running && mode === 'countdown') {
      const remainingSec = Math.max(0, store.timerTargetSeconds.value - store.timerElapsedSeconds.value)
      if (remainingSec > 2) {
        void scheduleFocusEndNotification(
          '知己专注倒计时已到点',
          `任务「${store.activeTimer.value.activeTaskText || '专注时段'}」已达到目标时长`,
          Date.now() + remainingSec * 1000
        )
      }
    } else {
      void cancelFocusEndNotification()
    }
  }
)

watch(
  () => store.isTimerDuePromptVisible.value,
  (due, prev) => {
    if (due && !prev) {
      void triggerHaptic('success')
      void sendSystemNotification(
        '知己专注计时已完成',
        `任务「${store.activeTimer.value.activeTaskText || '专注时段'}」已达到目标时长，可选择结束记录或继续超时专注。`
      )
    }
  }
)

function handlePopState() {
  if (store.isSubPage.value) {
    store.goBack()
  }
}

function updateMobileKeyboardState() {
  if (window.innerWidth > 768) {
    document.documentElement.classList.remove('mobile-kb-open')
    return
  }
  const vv = window.visualViewport
  const shrunk = vv ? vv.height < window.innerHeight * 0.78 : false
  const activeTag = (document.activeElement as HTMLElement | null)?.tagName ?? ''
  const isTextFocus = ['INPUT', 'TEXTAREA'].includes(activeTag)
  document.documentElement.classList.toggle('mobile-kb-open', shrunk || isTextFocus)
}

function handleMobileFocusIn(e: FocusEvent) {
  if (window.innerWidth > 768) return
  const target = e.target as HTMLElement | null
  if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) {
    document.documentElement.classList.add('mobile-kb-open')
    window.setTimeout(() => {
      target.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }, 180)
  }
}

function handleMobileFocusOut() {
  window.setTimeout(updateMobileKeyboardState, 120)
}

onMounted(() => {
  window.addEventListener('keydown', handleGlobalKeydown)
  window.addEventListener('popstate', handlePopState)
  window.addEventListener('focusin', handleMobileFocusIn)
  window.addEventListener('focusout', handleMobileFocusOut)
  window.visualViewport?.addEventListener('resize', updateMobileKeyboardState)
  stopAutoSync = startAutoSyncEngine(store)
  void listenDesktopQuickCapture(() => {
    store.navigateTo('knowledge')
    store.showToast('已通过全局快捷键呼出知己', 'info')
  }).then(unlisten => {
    unlistenQuickCapture = unlisten
  })
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleGlobalKeydown)
  window.removeEventListener('popstate', handlePopState)
  window.removeEventListener('focusin', handleMobileFocusIn)
  window.removeEventListener('focusout', handleMobileFocusOut)
  window.visualViewport?.removeEventListener('resize', updateMobileKeyboardState)
  document.documentElement.classList.remove('mobile-kb-open')
  stopAutoSync?.()
  unlistenQuickCapture?.()
})
</script>

<template>
  <div class="zhiji-app-shell">
    <AppSidebar />

    <div class="zhiji-main-column">
      <AppTopbar />

      <main class="zhiji-workspace">
        <div class="workspace-inner">
          <StorageAlertBanner />

          <!-- 全量 14 个页面路由（移动端自动带 iOS Push / Pop / Tab 弹簧转场） -->
          <Transition :name="navTransitionName" mode="out-in">
            <DashboardHome v-if="store.activePage.value === 'home'" key="home" />
            <KnowledgeBaseView v-else-if="store.activePage.value === 'knowledge'" key="knowledge" />
            <KnowledgeDetailView v-else-if="store.activePage.value === 'note-detail'" key="note-detail" />
            <BookmarksView v-else-if="store.activePage.value === 'bookmarks'" key="bookmarks" />
            <AttachmentsView v-else-if="store.activePage.value === 'attachments'" key="attachments" />
            <ReviewLibrary v-else-if="store.activePage.value === 'reviews'" key="reviews" />
            <ReviewDetail v-else-if="store.activePage.value === 'detail'" key="detail" />
            <ReviewEditorModal v-else-if="store.activePage.value === 'review-editor'" key="review-editor" />
            <TasksFocusView v-else-if="store.activePage.value === 'focus'" key="focus" />
            <GrowthAnalytics v-else-if="store.activePage.value === 'analytics'" key="analytics" />
            <TrashView v-else-if="store.activePage.value === 'trash'" key="trash" />
            <SettingsView v-else-if="store.activePage.value === 'settings'" key="settings" />
            <AccountSyncView v-else-if="store.activePage.value === 'account'" key="account" />
            <MobileMineView v-else-if="store.activePage.value === 'mine'" key="mine" />
          </Transition>
        </div>
      </main>
    </div>

    <CommandSearchModal />
    <ShortcutsHelpModal :open="shortcutsOpen" @close="shortcutsOpen = false" />
    <ZhConfirmDialog />
    <MobileBottomNav />

    <!-- 全局轻提示 Toast -->
    <Transition name="toast-fade">
      <div v-if="store.toastMessage.value" class="zh-toast" :class="`tone-${store.toastTone.value}`" role="status">
        <span class="toast-dot" />
        <span>{{ store.toastMessage.value }}</span>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.zhiji-app-shell {
  display: flex;
  min-height: 100vh;
  background: var(--zh-bg);
}

.zhiji-main-column {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.zhiji-workspace {
  flex: 1;
  min-width: 0;
  padding: 22px clamp(16px, 2.8vw, 36px) 44px;
}

.workspace-inner {
  max-width: 1240px;
  margin: 0 auto;
}

.zh-toast {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: var(--zh-z-toast);
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 11px 18px;
  border-radius: 999px;
  background: var(--zh-panel-elevated);
  color: var(--zh-ink);
  border: 1px solid var(--zh-border-strong);
  box-shadow: var(--zh-overlay-shadow);
  font-size: 13px;
  font-weight: 600;
}

.toast-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--zh-accent);
  box-shadow: 0 0 0 4px var(--zh-accent-soft);
}

.zh-toast.tone-warning .toast-dot {
  background: var(--zh-warning);
  box-shadow: 0 0 0 4px var(--zh-warning-soft);
}

.zh-toast.tone-error .toast-dot {
  background: var(--zh-danger);
  box-shadow: 0 0 0 4px var(--zh-danger-soft);
}

.zh-toast.tone-info .toast-dot {
  background: var(--zh-info);
  box-shadow: 0 0 0 4px var(--zh-info-soft);
}

.toast-fade-enter-active,
.toast-fade-leave-active {
  transition: opacity 180ms ease, transform 180ms ease;
}

.toast-fade-enter-from,
.toast-fade-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

@media (max-width: 768px) {
  .zhiji-workspace {
    padding-bottom: calc(var(--zh-mobile-bar-height) + 28px);
  }
  .zh-toast {
    left: 16px;
    right: 16px;
    bottom: calc(var(--zh-mobile-bar-height) + 12px);
    justify-content: center;
  }
}
</style>
