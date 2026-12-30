<script setup lang="ts">
import { computed } from 'vue'
import ZhIcon, { type ZhIconName } from '../components/ZhIcon.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { getSavedCloudSession } from '../services/api/zhijiApiClient'
import type { NavPage } from '../types'
import { duration, periodRange, summarize } from '../utils/planTime'

const store = useZhijiStore()
const cloudSession = computed(() => getSavedCloudSession())

const displayName = computed(
  () => cloudSession.value?.user.displayName || store.preferences.value.userName || '知己用户'
)

const avatarLetter = computed(() => displayName.value.slice(0, 1))

const taskDoneRate = computed(() => {
  const todayList = store.getTodoHabitsForDate(store.todayStr.value)
  if (!todayList.length) return '未安排'
  const done = todayList.filter(t => Boolean(t.completedDates[store.todayStr.value])).length
  return `${done} / ${todayList.length}`
})
const savedMonth = computed(() => summarize(store.focusSessions.value, ...periodRange('月度总结',store.todayStr.value)))

interface MineMenuItem {
  id: NavPage
  label: string
  icon: ZhIconName
  badge?: string
}

const dataGroup = computed<MineMenuItem[]>(() => [
  {
    id: 'bookmarks',
    label: '网站与工具',
    icon: 'globe',
    badge: `${store.bookmarks.value.length} 项`
  },
  {
    id: 'attachments',
    label: '附件管理',
    icon: 'paperclip',
    badge: `${store.attachments.value.length} 个`
  },
  {
    id: 'trash',
    label: '回收站',
    icon: 'trash',
    badge: store.trashItems.value.length ? `${store.trashItems.value.length} 条` : '空'
  }
])

const systemGroup = computed<MineMenuItem[]>(() => [
  {
    id: 'account',
    label: '账号与多端同步',
    icon: 'cloud',
    badge: cloudSession.value ? '已连接' : '本机离线'
  },
  {
    id: 'settings',
    label: '设置中心',
    icon: 'settings',
    badge: store.preferences.value.theme === 'dark' ? '深色' : '浅色'
  }
])

function openPage(page: NavPage) {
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
            {{ cloudSession ? '已登录' : '本机空间' }}
          </span>
        </div>
        <p class="profile-sub">
          {{ cloudSession ? cloudSession.user.email : '离线优先 · 数据安全存于本机' }}
        </p>
      </div>
      <ZhIcon name="chevron-right" :size="18" class="row-arrow" />
    </button>

    <!-- 真实成长数据概览条 -->
    <section class="zh-card stats-strip tnum">
      <button type="button" class="stat-cell" @click="store.openLibrary()">
        <strong>{{ store.knowledgeNotes.value.length }}</strong>
        <span>知识笔记</span>
      </button>
      <div class="stat-divider" />
      <button type="button" class="stat-cell" @click="openPage('reviews')">
        <strong>{{ store.reviews.value.length }}</strong>
        <span>个人复盘</span>
      </button>
      <div class="stat-divider" />
      <button type="button" class="stat-cell" @click="store.openPlanDay()">
        <strong>{{ taskDoneRate }}</strong>
        <span>今日计划</span>
      </button>
    </section>

    <button class="zh-card mine-growth" @click="openPage('analytics')">
      <ZhIcon name="chart" :size="22"/>
      <span>成长数据<small>本月计划 {{ duration(savedMonth.total) }} · {{ savedMonth.count }} 段记录 · 连续复盘 {{ store.streaks.value.current }} 天</small></span>
      <ZhIcon name="chevron-right"/>
    </button>
    <!-- 分组一：成长与资料 -->
    <section class="mine-group">
      <h2 class="group-label">我的资料</h2>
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
          </div>
          <span v-if="item.badge" class="row-badge">{{ item.badge }}</span>
          <ZhIcon name="chevron-right" :size="16" class="row-arrow" />
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.mine-growth { display:flex; width:100%; align-items:center; text-align:left; gap:14px; padding:var(--zh-content-pad); color:var(--zh-accent-deep); }
.mine-growth span { flex:1; font-weight:600; font-size:17px; }
.mine-growth small { display:block; font-size:14px; font-weight:400; color:var(--zh-muted); margin-top:6px; }
@media(min-width:960px) {
  .page-mine.page-mine { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:20px; align-items:start; }
  .mine-growth { grid-column:1/-1; }
}
.page-mine {
  display: flex;
  flex-direction: column;
  gap: var(--m-sp-16, 16px);
}

.profile-card {
  width: 100%;
  text-align: left;
  padding: var(--m-sp-16, 16px);
  display: flex;
  align-items: center;
  gap: var(--m-sp-12, 12px);
  cursor: pointer;
}

.profile-avatar {
  width: var(--m-size-48, 48px);
  height: var(--m-size-48, 48px);
  border-radius: var(--m-r-12, 12px);
  background: var(--zh-accent);
  color: var(--zh-on-accent);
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
  gap: var(--m-sp-4, 4px);
}

.profile-name-row {
  display: flex;
  align-items: center;
  gap: var(--m-sp-8, 8px);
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
  padding: var(--m-sp-12, 12px) var(--m-sp-8, 8px);
  display: grid;
  grid-template-columns: 1fr 1px 1fr 1px 1fr;
  align-items: center;
}

.stat-cell {
  border: none;
  background: transparent;
  padding: var(--m-sp-8, 8px) var(--m-sp-4, 4px);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--m-sp-4, 4px);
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
  height: var(--m-size-24, 24px);
  background: var(--zh-border);
}

.mine-group {
  display: flex;
  flex-direction: column;
  gap: var(--m-sp-8, 8px);
}

.group-label {
  margin: 0 0 0 var(--m-sp-16, 16px);
  font-size: 12.5px;
  font-weight: 500;
  letter-spacing: 0.02em;
  color: var(--zh-muted);
}

.list-card {
  padding: var(--m-sp-4, 4px) 0;
  overflow: hidden;
}

.mine-row {
  position: relative;
  width: 100%;
  min-height: 52px;
  padding: var(--m-sp-12, 12px) var(--m-sp-16, 16px);
  border: none;
  background: transparent;
  display: flex;
  align-items: center;
  gap: var(--m-sp-12, 12px);
  text-align: left;
  cursor: pointer;
  transition: background 120ms ease;
}

/* Apple SwiftUI InsetGrouped 缩进分割线（16px 左内边距 + 32px 图标 + 12px 间距 = 60px 精准对齐文字左基线） */
.mine-row:not(:last-child)::after {
  content: '';
  position: absolute;
  left: 60px;
  right: 0;
  bottom: 0;
  height: 0.5px;
  background: var(--zh-divider, var(--zh-border));
}

.mine-row:active {
  background: var(--zh-field);
}

.row-icon {
  width: var(--m-size-32, 32px);
  height: var(--m-size-32, 32px);
  border-radius: var(--m-r-8, 8px);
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
