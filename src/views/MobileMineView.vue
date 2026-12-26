<script setup lang="ts">
import { computed } from 'vue'
import ZhIcon, { type ZhIconName } from '../components/ZhIcon.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { getSavedCloudSession } from '../services/api/zhijiApiClient'
import { triggerHaptic } from '../services/native/mobileBridge'
import type { NavPage } from '../types'

const store = useZhijiStore()
const cloudSession = computed(() => getSavedCloudSession())

const displayName = computed(
  () => cloudSession.value?.user.displayName || store.preferences.value.userName || '知己用户'
)

const avatarLetter = computed(() => displayName.value.slice(0, 1))

const taskDoneRate = computed(() => {
  const all = store.allActions.value
  if (!all.length) return '0%'
  const done = all.filter(t => t.done).length
  return `${Math.round((done / all.length) * 100)}%`
})

interface MineMenuItem {
  id: NavPage
  label: string
  desc: string
  icon: ZhIconName
  badge?: string
}

const dataGroup = computed<MineMenuItem[]>(() => [
  {
    id: 'analytics',
    label: '成长数据',
    desc: '53 周年度热力图与成长趋势',
    icon: 'chart',
    badge: `连续 ${store.streaks.value.current} 天`
  },
  {
    id: 'bookmarks',
    label: '网站与工具',
    desc: '高频效率网址与灵感收藏',
    icon: 'globe',
    badge: `${store.bookmarks.value.length} 项`
  },
  {
    id: 'attachments',
    label: '附件管理',
    desc: '图片、文档原件与笔记引用',
    icon: 'paperclip',
    badge: `${store.attachments.value.length} 个`
  },
  {
    id: 'trash',
    label: '回收站',
    desc: '恢复已删笔记、任务与附件',
    icon: 'trash',
    badge: store.trashItems.value.length ? `${store.trashItems.value.length} 条` : '空'
  }
])

const systemGroup = computed<MineMenuItem[]>(() => [
  {
    id: 'account',
    label: '账号与多端同步',
    desc: '资料空间、云端实时同步与设备管理',
    icon: 'cloud',
    badge: cloudSession.value ? '已连接' : '本机离线'
  },
  {
    id: 'settings',
    label: '设置中心',
    desc: '浅深主题、阅读排版、加密备份与安全锁',
    icon: 'settings',
    badge: store.preferences.value.theme === 'dark' ? '深色' : '浅色'
  }
])

function openPage(page: NavPage) {
  void triggerHaptic('light')
  store.navigateTo(page)
}
</script>

<template>
  <div class="page-mine">
    <!-- 顶部个人空间与云端同步状态卡 -->
    <button type="button" class="zh-card profile-card" @click="openPage('account')">
      <div class="profile-avatar">{{ avatarLetter }}</div>
      <div class="profile-main">
        <div class="profile-name-row">
          <strong>{{ displayName }}</strong>
          <span class="zh-pill" :class="cloudSession ? 'zh-pill-green' : 'zh-pill-neutral'">
            {{ cloudSession ? '云端同步中' : '本机空间' }}
          </span>
        </div>
        <p class="profile-sub">
          {{ cloudSession ? cloudSession.user.email : store.currentWorkspaceInfo.value.label }}
        </p>
      </div>
      <ZhIcon name="chevron-right" :size="18" class="row-arrow" />
    </button>

    <!-- 真实成长数据概览条 -->
    <section class="zh-card stats-strip tnum">
      <button type="button" class="stat-cell" @click="openPage('knowledge')">
        <strong>{{ store.knowledgeNotes.value.length }}</strong>
        <span>知识笔记</span>
      </button>
      <div class="stat-divider" />
      <button type="button" class="stat-cell" @click="openPage('reviews')">
        <strong>{{ store.reviews.value.length }}</strong>
        <span>个人复盘</span>
      </button>
      <div class="stat-divider" />
      <button type="button" class="stat-cell" @click="openPage('focus')">
        <strong>{{ taskDoneRate }}</strong>
        <span>待办达成</span>
      </button>
    </section>

    <!-- 分组一：成长与资料 -->
    <section class="mine-group">
      <h2 class="group-label">成长与资料</h2>
      <div class="zh-card list-card">
        <button
          v-for="item in dataGroup"
          :key="item.id"
          type="button"
          class="mine-row"
          @click="openPage(item.id)"
        >
          <span class="row-icon">
            <ZhIcon :name="item.icon" :size="18" />
          </span>
          <div class="row-body">
            <strong>{{ item.label }}</strong>
            <span>{{ item.desc }}</span>
          </div>
          <span v-if="item.badge" class="row-badge tnum">{{ item.badge }}</span>
          <ZhIcon name="chevron-right" :size="16" class="row-arrow" />
        </button>
      </div>
    </section>

    <!-- 分组二：同步与系统 -->
    <section class="mine-group">
      <h2 class="group-label">同步与系统</h2>
      <div class="zh-card list-card">
        <button
          v-for="item in systemGroup"
          :key="item.id"
          type="button"
          class="mine-row"
          @click="openPage(item.id)"
        >
          <span class="row-icon">
            <ZhIcon :name="item.icon" :size="18" />
          </span>
          <div class="row-body">
            <strong>{{ item.label }}</strong>
            <span>{{ item.desc }}</span>
          </div>
          <span v-if="item.badge" class="row-badge">{{ item.badge }}</span>
          <ZhIcon name="chevron-right" :size="16" class="row-arrow" />
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.page-mine {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.profile-card {
  width: 100%;
  text-align: left;
  padding: 18px 16px;
  display: flex;
  align-items: center;
  gap: 14px;
  cursor: pointer;
}

.profile-avatar {
  width: 50px;
  height: 50px;
  border-radius: 16px;
  background: var(--zh-accent);
  color: #fff;
  font-size: 20px;
  font-weight: 700;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.profile-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.profile-name-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.profile-name-row strong {
  font-size: 17px;
  color: var(--zh-ink);
}

.profile-sub {
  margin: 0;
  font-size: 12.5px;
  color: var(--zh-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.stats-strip {
  padding: 12px 6px;
  display: grid;
  grid-template-columns: 1fr 1px 1fr 1px 1fr;
  align-items: center;
}

.stat-cell {
  border: none;
  background: transparent;
  padding: 6px 4px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  cursor: pointer;
}

.stat-cell strong {
  font-size: 19px;
  font-weight: 700;
  color: var(--zh-ink);
}

.stat-cell span {
  font-size: 11.5px;
  color: var(--zh-muted);
}

.stat-divider {
  width: 1px;
  height: 26px;
  background: var(--zh-border);
}

.mine-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.group-label {
  margin: 0 0 0 14px;
  font-size: 12.5px;
  font-weight: 500;
  letter-spacing: 0.02em;
  color: var(--zh-muted);
}

.list-card {
  padding: 2px 0;
  overflow: hidden;
}

.mine-row {
  position: relative;
  width: 100%;
  min-height: 56px;
  padding: 11px 16px;
  border: none;
  background: transparent;
  display: flex;
  align-items: center;
  gap: 13px;
  text-align: left;
  cursor: pointer;
  transition: background 120ms ease;
}

/* Apple SwiftUI InsetGrouped 经典缩进式发丝分割线（从文字左侧对齐，不穿透图标） */
.mine-row:not(:last-child)::after {
  content: '';
  position: absolute;
  left: 61px;
  right: 0;
  bottom: 0;
  height: 0.5px;
  background: var(--zh-divider, var(--zh-border));
}

.mine-row:active {
  background: var(--zh-field);
}

.row-icon {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: var(--zh-accent-soft);
  color: var(--zh-accent);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.row-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.row-body strong {
  font-size: 14.5px;
  font-weight: 600;
  color: var(--zh-ink);
}

.row-body span {
  font-size: 12px;
  color: var(--zh-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.row-badge {
  font-size: 12px;
  color: var(--zh-muted);
  flex-shrink: 0;
}

.row-arrow {
  color: var(--zh-subtle, var(--zh-muted));
  flex-shrink: 0;
}
</style>
