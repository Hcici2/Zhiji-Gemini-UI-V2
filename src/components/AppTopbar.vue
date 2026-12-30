<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import TimerActions from './TimerActions.vue'
import ZhIcon from './ZhIcon.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import type { NavPage } from '../types'

import QuickCapture from './QuickCapture.vue'
const store = useZhijiStore()
const libraryHome = computed(() => store.activePage.value === 'knowledge' && !store.currentProject.value)
const capture = ref<HTMLDialogElement>()
const createMenuOpen = ref(false)
const createWrap = ref<HTMLElement | null>(null)

const pageMetaMap: Record<NavPage, { group: string; title: string }> = {
  home: { group: '知己空间', title: '今天' },
  knowledge: { group: '知识管理', title: '知识库' },
  'note-detail': { group: '知识管理', title: '资料详情' },
  bookmarks: { group: '知识管理', title: '网站与工具' },
  attachments: { group: '知识管理', title: '附件管理' },
  reviews: { group: '个人成长', title: '复盘' },
  detail: { group: '个人复盘', title: '复盘详情' },
  'review-editor': { group: '个人复盘', title: '写复盘' },
  focus: { group: '个人成长', title: '计划' },
  analytics: { group: '个人成长', title: '成长数据' },
  trash: { group: '系统', title: '回收站' },
  settings: { group: '系统', title: '设置中心' },
  account: { group: '账号与同步', title: '个人账号' },
  mine: { group: '知己空间', title: '我的' }
}

const currentMeta = computed(() => pageMetaMap[store.activePage.value])

const liveTimerText = computed(() => {
  const sec =
    store.activeTimer.value.mode === 'countdown'
      ? store.timerOvertimeSeconds.value > 0
        ? store.timerOvertimeSeconds.value
        : store.timerRemainingSeconds.value
      : store.timerElapsedSeconds.value
  const m = Math.floor(sec / 60)
  const s = sec % 60
  const prefix = store.activeTimer.value.mode === 'countdown' && store.timerOvertimeSeconds.value > 0 ? '+' : ''
  return `${prefix}${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
})

function onDocClick(e: MouseEvent) {
  if (createWrap.value && !createWrap.value.contains(e.target as Node)) {
    createMenuOpen.value = false
  }
}

onMounted(() => document.addEventListener('click', onDocClick))
onBeforeUnmount(() => document.removeEventListener('click', onDocClick))

function quickNewReview() {
  createMenuOpen.value = false
  store.openNewReviewModal()
}

function quickGoFocus() {
  createMenuOpen.value = false
  store.openTodoEditor()
}

function quickGoKnowledge() {
  createMenuOpen.value = false
  const created = store.saveKnowledgeNote({
    title: '',
    body: '',
    category: '收集箱',
    tags: [],
    archiveDate: store.todayStr.value
  })
  store.openNoteDetail(created.id, false)
  store.showToast('已在收集箱新建知识笔记', 'success')
}
function handleMobileBack() {
  store.goBack()
}
</script>

<template>
  <header class="zh-topbar" :class="{ 'is-todo-mobile-hidden': ['focus','home'].includes(store.activePage.value) || libraryHome }">
    <div class="topbar-left">
      <!-- 桌面端折叠侧栏按钮 -->
      <button
        type="button"
        class="zh-icon-btn desktop-collapse-btn"
        :title="store.preferences.value.sidebarCollapsed ? '展开侧边栏 (Ctrl+B)' : '收起侧边栏 (Ctrl+B)'"
        :aria-label="store.preferences.value.sidebarCollapsed ? '展开侧边栏' : '收起侧边栏'"
        @click="store.toggleSidebarCollapsed()"
      >
        <ZhIcon name="panel-left" :size="16" />
      </button>

      <!-- 移动端二级页面 SwiftUI 风格返回按钮（‹ 返回，主题色无框） -->
      <button
        v-if="store.isSubPage.value"
        type="button"
        class="mobile-back-btn"
        aria-label="返回上一级"
        @click="handleMobileBack"
      >
        <ZhIcon name="chevron-left" :size="20" />
        <span>返回</span>
      </button>

      <!-- 移动端/平板菜单按钮（子页面时由返回按钮替代，小屏一级 Tab 页隐藏） -->
      <button
        v-else
        type="button"
        class="zh-icon-btn mobile-menu-btn"
        aria-label="打开导航菜单"
        @click="store.sidebarMobileOpen.value = true"
      >
        <ZhIcon name="menu" :size="17" />
      </button>

      <!-- 面包屑 -->
      <div class="topbar-breadcrumb">
        <span class="crumb-group">{{ currentMeta.group }}</span>
        <span class="crumb-sep">/</span>
        <span class="crumb-title">{{ currentMeta.title }}</span>
        <span v-if="store.dataSourceMode.value === 'demo'" class="demo-badge" title="当前展示合成演示数据，可在设置中心清空或重置">
          演示数据
        </span>
      </div>
    </div>

    <div class="topbar-right">
      <!-- 跨页常驻活动计时控制条（仅在运行或暂停时显示） -->
      <div v-if="store.isTimerActive.value && store.activePage.value !== 'home'" class="live-timer-pill" role="group" aria-label="顶栏计时">
        <button type="button" class="timer-jump" title="查看计时" @click="store.openTimer()">
          <i class="timer-pulse" :class="{ paused: !store.activeTimer.value.running }" />
          <span class="tnum timer-digits">{{ liveTimerText }}</span>
          <span class="timer-task-short">{{ store.activeTimer.value.activeTaskText }}</span>
        </button>
        <TimerActions compact/>
      </div>

      <!-- 统一全局搜索与主题切换（移动端合体为 iOS 26 双联液态玻璃胶囊） -->
      <div class="ios-glass-action-group">
        <button v-if="!libraryHome" type="button" class="zh-search-trigger topbar-search" aria-label="搜索知识库、复盘、待办与附件…" @click="store.commandSearchOpen.value = true">
          <ZhIcon name="search" :size="15" />
          <span class="search-placeholder">搜索知识库、复盘、待办与附件…</span>
          <kbd class="zh-kbd">Ctrl K</kbd>
        </button>

        <!-- 统一全局新建入口 -->
        <div v-if="!libraryHome" ref="createWrap" class="create-wrap">
          <button
            type="button"
            class="zh-btn-primary topbar-create-btn"
            aria-haspopup="menu"
            :aria-expanded="createMenuOpen"
            @click="createMenuOpen = !createMenuOpen"
          >
            <ZhIcon name="plus" :size="15" />
            <span class="create-text">新建</span>
            <ZhIcon name="chevron-down" :size="13" />
          </button>

        <div v-if="createMenuOpen" class="zh-card create-menu" role="menu">
          <button type="button" class="menu-item" role="menuitem" @click="createMenuOpen = false; capture?.showModal()">
            <span class="menu-icon green"><ZhIcon name="inbox" :size="15" /></span>
            <div class="menu-copy"><strong>随时速记</strong><span>文字、链接与已有附件存入收集箱</span></div>
          </button>
          <button type="button" class="menu-item" role="menuitem" @click="quickNewReview">
            <span class="menu-icon green"><ZhIcon name="pen" :size="15" /></span>
            <div class="menu-copy">
              <strong>写新复盘</strong>
              <span>支持日/周/月/年模板与草稿保护</span>
            </div>
            <kbd class="zh-kbd">Alt N</kbd>
          </button>
          <button type="button" class="menu-item" role="menuitem" @click="quickGoFocus">
            <span class="menu-icon"><ZhIcon name="check-square" :size="15" /></span>
            <div class="menu-copy">
              <strong>新建待办 / 打卡</strong>
              <span>前往待办日历与打卡清单</span>
            </div>
          </button>
          <button type="button" class="menu-item" role="menuitem" @click="quickGoKnowledge">
            <span class="menu-icon green"><ZhIcon name="library" :size="15" /></span>
            <div class="menu-copy">
              <strong>新建知识笔记</strong>
              <span>支持收集箱、双向关联与专注写作</span>
            </div>
          </button>
        </div>
      </div>

      <!-- 统一主题切换入口 -->
        <button
          type="button"
          class="zh-icon-btn"
          :title="store.preferences.value.theme === 'light' ? '切换至深色模式' : '切换至浅色模式'"
          :aria-label="store.preferences.value.theme === 'light' ? '切换至深色模式' : '切换至浅色模式'"
          @click="store.toggleTheme()"
        >
          <ZhIcon :name="store.preferences.value.theme === 'light' ? 'moon' : 'sun'" :size="16" />
        </button>
      </div>
    </div>
  </header>
  <dialog ref="capture" class="capture-dialog zh-card" aria-label="随时速记" @keydown.esc.stop>
    <div class="capture-head"><strong>随时速记</strong>
      <button class="zh-icon-btn" aria-label="收起速记" @click="capture?.close()"><ZhIcon name="close"/></button>
    </div>
    <QuickCapture @saved="capture?.close()"/>
  </dialog>
</template>

<style scoped>
.capture-dialog { margin:auto; width:min(440px,94vw); color:var(--zh-ink); padding:20px; }
.capture-dialog:not([open]) { display:none; }
.capture-dialog::backdrop { background:rgba(15,30,19,.32); }
.capture-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:14px; }
.zh-topbar {
  position: sticky;
  top: 0;
  z-index: var(--zh-z-topbar);
  min-height: calc(var(--zh-topbar-height) + env(safe-area-inset-top, 0px));
  padding: env(safe-area-inset-top, 0px) clamp(16px, 2.8vw, 36px) 0;
  background: var(--zh-topbar-bg);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--zh-divider);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.topbar-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.mobile-menu-btn,
.mobile-back-btn {
  display: none;
}

.topbar-breadcrumb {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 13.5px;
  min-width: 0;
}

.crumb-group {
  color: var(--zh-muted);
  white-space: nowrap;
}

.crumb-sep {
  color: var(--zh-subtle);
}

.crumb-title {
  font-weight: 650;
  color: var(--zh-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.demo-badge {
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--zh-accent-soft);
  color: var(--zh-accent-deep);
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}

.topbar-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

/* 活动计时控制条 */
.live-timer-pill {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 3px 0 13px;
  border-radius: 999px;
  background: var(--zh-accent-soft);
  border: 1px solid var(--zh-accent-ring);
}

.timer-jump {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  border: none;
  background: transparent;
  padding: 0;
  color: var(--zh-accent-deep);
  font-size: 12.5px;
  font-weight: 600;
}

.timer-pulse {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--zh-accent);
  box-shadow: 0 0 0 3px rgba(82, 163, 102, 0.25);
}

.timer-pulse.paused {
  background: var(--zh-muted);
  box-shadow: none;
}

.timer-task-short {
  max-width: 110px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
  color: var(--zh-ink-secondary);
}

.search-placeholder { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
@media (min-width: 769px) and (max-width: 1260px) {
  .topbar-right:has(.live-timer-pill) .topbar-search { min-width: 0; max-width: 188px; }
  .topbar-right:has(.live-timer-pill) .zh-kbd { display: none; }
}

/* 新建菜单 */
.create-wrap {
  position: relative;
}

.create-menu {
  position: absolute;
  right: 0;
  top: calc(100% + 8px);
  width: 272px;
  padding: 6px;
  z-index: var(--zh-z-popover);
  box-shadow: var(--zh-overlay-shadow);
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 9px 10px;
  border: none;
  border-radius: 11px;
  background: transparent;
  text-align: left;
  transition: background-color 130ms ease;
}

.menu-item:hover {
  background: var(--zh-hover);
}

.menu-item.muted {
  opacity: 0.72;
}

.menu-icon {
  width: 32px;
  height: 32px;
  border-radius: 9px;
  background: var(--zh-field);
  color: var(--zh-ink-secondary);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.menu-icon.green {
  background: var(--zh-accent-soft);
  color: var(--zh-accent);
}

.menu-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.menu-copy strong {
  font-size: 13px;
  color: var(--zh-ink);
}

.menu-copy span {
  font-size: 11.5px;
  color: var(--zh-muted);
}

@media (max-width: 1260px) {
  .timer-task-short { display:none; }
}
@media (max-width: 960px) {
  .desktop-collapse-btn {
    display: none;
  }
  .mobile-menu-btn {
    display: inline-flex;
  }
  .topbar-right:has(.live-timer-pill) .topbar-search { width:36px; justify-content:center; padding:0; }
  .topbar-right:has(.live-timer-pill) .search-placeholder { display:none; }
}

.ios-glass-action-group {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

@media (max-width: 768px) {
  .live-timer-pill { display:none; }
  .zh-topbar.is-todo-mobile-hidden {
    display: none;
  }
  .zh-topbar {
    background: var(--ios-glass-surface, rgba(252, 254, 252, 0.96));
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    transform: translateZ(0);
    border-bottom: 0.5px solid var(--zh-border);
  }
  .create-wrap {
    display: none;
  }
  .mobile-menu-btn {
    display: none;
  }
  /* iOS 26 Liquid Glass 返回胶囊（40px 高度档位 + 4/8px 间距） */
  .mobile-back-btn {
    display: inline-flex;
    align-items: center;
    gap: var(--m-sp-4, 4px);
    height: var(--m-size-40, 40px);
    padding: 0 var(--m-sp-12, 12px) 0 var(--m-sp-8, 8px);
    border-radius: var(--m-r-pill, 999px);
    border: 0.5px solid var(--ios-glass-edge);
    background: var(--ios-glass-pill);
    box-shadow: 0 2px 10px -2px rgba(15, 32, 21, 0.08), inset 0 1px 0 var(--ios-glass-rim);
    color: var(--zh-accent);
    font-size: 14.5px;
    font-weight: 600;
    letter-spacing: -0.01em;
    white-space: nowrap;
    flex-shrink: 0;
    cursor: pointer;
    transition: opacity 140ms ease, transform 160ms var(--ios-spring-bounce);
  }
  .mobile-back-btn:active {
    opacity: 0.7;
    transform: scale(0.93);
  }
  .crumb-title {
    font-size: 17px;
    font-weight: 650;
    letter-spacing: -0.02em;
  }
  /* iOS 26 双联液态玻璃操作胶囊（4px 内边距 + 32px 图标容器） */
  .ios-glass-action-group {
    gap: var(--m-sp-4, 4px);
    padding: var(--m-sp-4, 4px);
    border-radius: var(--m-r-pill, 999px);
    border: 0.5px solid var(--ios-glass-edge);
    background: var(--ios-glass-pill);
    box-shadow: 0 2px 10px -2px rgba(15, 32, 21, 0.08), inset 0 1px 0 var(--ios-glass-rim);
  }
  .topbar-right .zh-icon-btn,
  .topbar-right .topbar-search {
    border: none;
    background: transparent;
    box-shadow: none;
    color: var(--zh-accent);
    width: var(--m-size-32, 32px);
    height: var(--m-size-32, 32px);
    min-width: var(--m-size-32, 32px);
    min-height: var(--m-size-32, 32px);
    border-radius: var(--m-r-pill, 999px);
  }
}

@media (max-width: 720px) {
  .crumb-group,
  .crumb-sep,
  .demo-badge {
    display: none;
  }
  .topbar-search {
    min-width: 36px;
    width: 36px;
    padding: 0;
    justify-content: center;
  }
  .search-placeholder,
  .topbar-search .zh-kbd {
    display: none;
  }
  .create-text {
    display: none;
  }
  .topbar-create-btn {
    padding: 0 11px;
  }
}
</style>
