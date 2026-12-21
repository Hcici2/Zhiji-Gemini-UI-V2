<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import AppSidebar from './components/AppSidebar.vue'
import AppTopbar from './components/AppTopbar.vue'
import StorageAlertBanner from './components/StorageAlertBanner.vue'
import PagePlaceholder from './components/PagePlaceholder.vue'
import ReviewEditorModal from './components/ReviewEditorModal.vue'
import CommandSearchModal from './components/CommandSearchModal.vue'
import DashboardHome from './views/DashboardHome.vue'
import ReviewLibrary from './views/ReviewLibrary.vue'
import ReviewDetail from './views/ReviewDetail.vue'
import GrowthAnalytics from './views/GrowthAnalytics.vue'
import TasksFocusView from './views/TasksFocusView.vue'
import SettingsView from './views/SettingsView.vue'
import { useZhijiStore } from './store/useZhijiStore'

const store = useZhijiStore()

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

  // Escape：优先关闭全局搜索或移动端抽屉（编辑器内部独立拦截未保存保护）
  if (e.key === 'Escape') {
    if (store.commandSearchOpen.value) {
      store.commandSearchOpen.value = false
    } else if (store.sidebarMobileOpen.value) {
      store.sidebarMobileOpen.value = false
    }
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleGlobalKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleGlobalKeydown)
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

          <!-- 已完成并持续迭代的页面 -->
          <DashboardHome v-if="store.activePage.value === 'home'" />
          <ReviewLibrary v-else-if="store.activePage.value === 'reviews'" />
          <ReviewDetail v-else-if="store.activePage.value === 'detail'" />
          <TasksFocusView v-else-if="store.activePage.value === 'focus'" />
          <GrowthAnalytics v-else-if="store.activePage.value === 'analytics'" />
          <SettingsView v-else-if="store.activePage.value === 'settings'" />

          <!-- UI-04 阶段新页面：诚实清晰标注开发中，不跳转错误页、不伪造已实现 -->
          <PagePlaceholder
            v-else-if="store.activePage.value === 'knowledge'"
            icon="library"
            title="我的知识库"
            stage-label="UI-04 规划开发中"
            summary="作为长期高频阅读与沉淀的核心工作台，这里将整合收集箱筛选、置顶、保存常用筛选、批量整理、知识详情编辑与历史版本恢复。"
            :planned-items="[
              '整合收集箱筛选、置顶视图与最近 7 天视图',
              '分类、多标签、日期范围与常用筛选保存',
              '多视图切换、批量改分类与批量追加标签',
              '独立知识阅读详情：专注阅读、正文查找与历史版本'
            ]"
          />

          <PagePlaceholder
            v-else-if="store.activePage.value === 'bookmarks'"
            icon="globe"
            title="网站与工具"
            stage-label="UI-04 规划开发中"
            summary="专注整理优质网站、常用工具与在线参考资料，严格区分“阅读笔记说明”与“主动访问外部链接”，不与置顶或星标体系混淆。"
            :planned-items="[
              '展示来源域名、名称、说明摘要与分类标签',
              '独立操作入口：查看关联说明 vs 显式打开网址',
              '无有效网址或失效链接的温和提示与可编辑修复',
              '与我的知识库双向关联，支持快速检索'
            ]"
          />

          <PagePlaceholder
            v-else-if="store.activePage.value === 'attachments'"
            icon="paperclip"
            title="附件管理"
            stage-label="UI-04 规划开发中"
            summary="统一管理图片、PDF、文档与视频等跨模块资料，清晰区分“解除笔记引用”与“移入附件回收站 / 删除原件”。"
            :planned-items="[
              '网格 / 列表双视图，按类型、大小与是否关联筛选',
              '图片与可预览文档原件查看、下载与批量打包',
              '明确展示来源笔记，支持关联已有记录或解除引用',
              '独立原件缺失、未传输与校验失败状态提示'
            ]"
          />

          <PagePlaceholder
            v-else-if="store.activePage.value === 'trash'"
            icon="trash"
            title="回收站"
            stage-label="UI-04 规划开发中"
            summary="统一承接已删除笔记与已删除附件的安全缓冲空间，清晰说明不同对象的保留规则与永久删除影响范围。"
            :planned-items="[
              '严格区分笔记回收与附件回收的独立保留规则',
              '展示对象来源、移入时间与可恢复状态',
              '支持单条与批量恢复，完整保留关联与历史',
              '永久删除前展示明确数量、范围与不可逆确认'
            ]"
          />

          <PagePlaceholder
            v-else-if="store.activePage.value === 'account'"
            icon="user"
            title="个人账号与多端同步"
            stage-label="UI-04 规划开发中"
            summary="以普通用户易懂的方式管理本地资料空间、统一账号登录、已授权设备与同步状态，隐藏底层服务器地址与同步协议细节。"
            :planned-items="[
              '纯本地资料空间与统一账号空间严格隔离不串数据',
              '展示最近成功同步时间、离线待同步与同步冲突',
              '已授权设备查看、撤销授权与安全退出流程',
              '支持局域网配对状态与仅无线网络传输附件选项'
            ]"
          />
        </div>
      </main>
    </div>

    <ReviewEditorModal />
    <CommandSearchModal />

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
