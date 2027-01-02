<script setup lang="ts">
import CaptureHub from './components/CaptureHub.vue'
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, reactive, ref, watch, type Component } from 'vue'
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
import TasksFocusView from './views/TasksFocusView.vue'
import PlanTimer from './components/PlanTimer.vue'
import KnowledgeBaseView from './views/KnowledgeBaseView.vue'
import KnowledgeDetailView from './views/KnowledgeDetailView.vue'
import BookmarksView from './views/BookmarksView.vue'
import AttachmentsView from './views/AttachmentsView.vue'
import TrashView from './views/TrashView.vue'
import { useZhijiStore } from './store/useZhijiStore'
import { useConfirmDialogState } from './composables/useConfirmDialog'
import { startAutoSyncEngine } from './services/sync/autoSyncEngine'
import {
  listenDesktopQuickCapture,
  sendSystemNotification,
  syncDesktopCloseToTray
} from './services/native/desktopBridge'
import {
  onClockAction,
  syncClockNotification,
  syncMobileStatusBar,
  triggerHaptic
} from './services/native/mobileBridge'

const MobileMineView = defineAsyncComponent(() => import('./views/MobileMineView.vue'))
const GrowthAnalytics = defineAsyncComponent(() => import('./views/GrowthAnalytics.vue'))
const AccountSyncView = defineAsyncComponent(() => import('./views/AccountSyncView.vue'))
const SettingsView = defineAsyncComponent(() => import('./views/SettingsView.vue'))
const ProjectFolder = defineAsyncComponent(() => import('./views/ProjectFolder.vue'))
const store = useZhijiStore()
const { state: confirmState } = useConfirmDialogState()
const shortcutsOpen = ref(false)
const navTransitionName = ref<'ios-push' | 'ios-pop' | 'ios-tab'>('ios-tab')
let stopAutoSync: (() => void) | null = null
let unlistenQuickCapture: (() => void) | null = null

const ROOT_TABS = new Set(['home', 'knowledge', 'focus', 'reviews', 'mine'])
const visitedRootTabs = reactive(new Set<string>(['home']))

const SUBPAGE_COMPONENTS: Record<string, Component> = {
  'note-detail': KnowledgeDetailView,
  bookmarks: BookmarksView,
  attachments: AttachmentsView,
  detail: ReviewDetail,
  'review-editor': ReviewEditorModal,
  analytics: GrowthAnalytics,
  trash: TrashView,
  storage: defineAsyncComponent(() => import('./views/StorageView.vue')),
  settings: SettingsView,
  account: AccountSyncView
}

const isRootTabActive = computed(() => ROOT_TABS.has(store.activePage.value))
const activeSubpageComponent = computed(() => SUBPAGE_COMPONENTS[store.activePage.value] ?? null)

watch(
  () => store.activePage.value,
  next => {
    if (ROOT_TABS.has(next)) {
      visitedRootTabs.add(next)
    }
  },
  { immediate: true }
)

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
  if (e.isComposing || e.defaultPrevented) return
  if (document.querySelector('.lock-overlay')) return
  // 让当前浮层先处理按键，避免在原生选择框或计时面板上再打开全局浮层。
  if (document.querySelector('dialog[open]:not(.cmd-overlay)')) return
  if (store.commandSearchOpen.value && !(e.key === 'Escape' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'))) return
  if ((store.timerPanel.value || confirmState.open || shortcutsOpen.value) && e.key !== 'Escape') return

  // Ctrl/Cmd + K：全局搜索
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    if (!store.editorModalOpen.value) {
      store.commandSearchOpen.value = !store.commandSearchOpen.value
    }
    return
  }

  // Ctrl/Cmd + B：桌面侧栏折叠/展开
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b' &&
    !(e.target as HTMLElement)?.closest?.('input,textarea,[contenteditable=true]')) {
    e.preventDefault()
    store.toggleSidebarCollapsed()
    return
  }

  if (e.altKey && e.key.toLowerCase()==='j') {
    e.preventDefault()
    store.quickSheetOpen.value=true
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
    if (store.timerPanel.value) {
      store.timerPanel.value = null
      return
    }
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

const removeClockListener = onClockAction(({ session, action }) => {
  if (!store.isTimerActive.value || String(store.activeTimer.value.sessionStartedAt) !== session) return
  if (action === 'finish') return store.settleTimer()
  if (action === 'pause') store.pauseTimer()
  if (action === 'resume' && store.activeTimer.value.paused) store.startTimer()
  store.openTimer()
})
onBeforeUnmount(removeClockListener)

watch(() => {
  const t = store.activeTimer.value
  return [t.sessionStartedAt, t.segmentStartedAt, t.running, t.paused, t.duePromptDismissed, t.targetSeconds]
}, () => {
  syncClockNotification(store.activeTimer.value, store.timerElapsedSeconds.value, store.timerTargetSeconds.value)
}, { immediate: true })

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
  if (store.activePage.value === 'reviews' && store.reviewArchiveOpen.value) {
    store.showReviewArchive(false)
    return
  }
  if (store.activePage.value === 'knowledge' && store.currentProject.value) {
    store.closeProject()
    return
  }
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
  const editing = document.activeElement?.matches('textarea, input:not([type=checkbox],[type=radio],[type=range],[type=file],[readonly]), [contenteditable=true]')
  // 在电脑上把窗口缩窄，输入框仍有焦点也不会弹出软键盘。
  const touchInput=window.matchMedia('(pointer: coarse)').matches
  document.documentElement.classList.toggle('mobile-kb-open', shrunk || (touchInput && !!editing))
}

function handleMobileFocusIn(e: FocusEvent) {
  if (window.innerWidth > 768) return
  const target = e.target as HTMLElement | null
  if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) {
    updateMobileKeyboardState()
    window.setTimeout(() => {
      if (document.activeElement === target) target.scrollIntoView({ block: 'nearest' })
    }, 180)
  }
}

function handleMobileFocusOut() {
  window.setTimeout(updateMobileKeyboardState, 120)
}

const SHEET_BACKDROP_SELECTOR =
  '.mobile-sheet-overlay, .mobile-sheet-backdrop, .timer-sheet-wrap.is-mobile-open, .task-edit-sheet-wrap, .quick-plan-sheet-wrap, .bm-form-sheet-wrap, .kb-filter-sheet-wrap, .kb-mgr-sheet-wrap, .cmd-overlay, .sc-overlay, .lock-overlay, .ztp-backdrop'
const SHEET_SCROLLABLE_SELECTOR =
  '.mobile-sheet-panel, .mobile-sheet-card, .timer-card, .task-detail-drawer, .quick-plan-opts, .form-card, .filter-panel, .mgr-panel, .cmd-results, .ztp-col-list, .ztp-panel'

function handleSheetWheelGuard(e: WheelEvent) {
  if (window.innerWidth > 768) return
  const openBackdrop = [...document.querySelectorAll(SHEET_BACKDROP_SELECTOR)].find(el => el.getClientRects().length)
  if (!openBackdrop) return
  const target = e.target as HTMLElement | null
  const panel = target?.closest(SHEET_SCROLLABLE_SELECTOR) as HTMLElement | null
  if (!panel || !openBackdrop.contains(panel)) {
    e.preventDefault()
    return
  }
  const canScrollUp = panel.scrollTop > 0
  const canScrollDown = panel.scrollTop + panel.clientHeight < panel.scrollHeight - 1
  if ((e.deltaY < 0 && !canScrollUp) || (e.deltaY > 0 && !canScrollDown)) {
    e.preventDefault()
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleGlobalKeydown)
  window.addEventListener('popstate', handlePopState)
  window.addEventListener('focusin', handleMobileFocusIn)
  window.addEventListener('focusout', handleMobileFocusOut)
  window.addEventListener('wheel', handleSheetWheelGuard, { passive: false })
  window.visualViewport?.addEventListener('resize', updateMobileKeyboardState)
  stopAutoSync = startAutoSyncEngine(store)
  void listenDesktopQuickCapture(() => {
    if (!document.querySelector('.lock-overlay,dialog[open]')) store.quickSheetOpen.value=true
  }).then(unlisten => {
    unlistenQuickCapture = unlisten
  })
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleGlobalKeydown)
  window.removeEventListener('popstate', handlePopState)
  window.removeEventListener('focusin', handleMobileFocusIn)
  window.removeEventListener('focusout', handleMobileFocusOut)
  window.removeEventListener('wheel', handleSheetWheelGuard)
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

      <main class="zhiji-workspace" :class="{ 'todo-workspace': store.activePage.value === 'focus' }">
        <div class="workspace-inner">
          <StorageAlertBanner />

          <!-- 5 大主 Tab 首次访问后常驻 DOM（v-show 零卸载重建秒切，对齐微信 / Ionic 原生体验） -->
          <DashboardHome v-if="visitedRootTabs.has('home')" v-show="store.activePage.value === 'home'" />
          <KnowledgeBaseView v-if="visitedRootTabs.has('knowledge')" v-show="store.activePage.value === 'knowledge' && !store.currentProject.value" />
          <ProjectFolder v-if="store.currentProject.value" v-show="store.activePage.value === 'knowledge'"
            :key="store.currentProject.value.id" :project="store.currentProject.value" />
          <TasksFocusView v-if="visitedRootTabs.has('focus')" v-show="store.activePage.value === 'focus'" />
          <ReviewLibrary v-if="visitedRootTabs.has('reviews')" v-show="store.activePage.value === 'reviews'" />
          <MobileMineView v-if="visitedRootTabs.has('mine')" v-show="store.activePage.value === 'mine'" />

          <!-- 二级子页按需挂载（轻量 GPU 推入/返回转场） -->
          <Transition :name="navTransitionName">
            <component :is="activeSubpageComponent" v-if="!isRootTabActive && activeSubpageComponent" :key="store.activePage.value" />
          </Transition>
        </div>
      </main>
    </div>

    <CommandSearchModal />
    <ShortcutsHelpModal :open="shortcutsOpen" @close="shortcutsOpen = false" />
    <ZhConfirmDialog />
    <MobileBottomNav />
    <CaptureHub/>
    <PlanTimer />

    <!-- 全局轻提示 Toast -->
    <Transition name="toast-fade">
      <div v-if="store.toastMessage.value" class="zh-toast" :data-above-bar="['knowledge','note-detail','detail'].includes(store.activePage.value)" :class="`tone-${store.toastTone.value}`" role="status">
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
  pointer-events:none;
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
    padding-inline: 0;
    padding-top: 0;
    padding-bottom: calc(var(--zh-mobile-bar-height) + 28px);
  }
  .zh-toast[data-above-bar=true] {
    top:auto !important;
    bottom:calc(92px + env(safe-area-inset-bottom,0px)) !important;
  }
  .zh-toast {
    left: 16px;
    right: 16px;
    bottom: calc(var(--zh-mobile-bar-height) + 12px);
    justify-content: center;
  }
}
</style>
