<script setup lang="ts">
import ZhIcon, { type ZhIconName } from './ZhIcon.vue'
import { useZhijiStore } from '../store/useZhijiStore'

defineProps<{
  icon: ZhIconName
  title: string
  stageLabel: string
  summary: string
  plannedItems: string[]
}>()

const store = useZhijiStore()
</script>

<template>
  <div class="placeholder-wrap">
    <section class="zh-card placeholder-hero">
      <div class="placeholder-top">
        <span class="placeholder-icon">
          <ZhIcon :name="icon" :size="24" />
        </span>
        <span class="zh-pill zh-pill-amber">{{ stageLabel }}</span>
      </div>

      <h2 class="placeholder-title">{{ title }}</h2>
      <p class="placeholder-summary">{{ summary }}</p>

      <div class="planned-box">
        <div class="planned-head">已对齐 Codex 业务文档的规划能力（待后续阶段正式实现，当前不假装已接入）</div>
        <ul class="planned-list">
          <li v-for="item in plannedItems" :key="item">
            <ZhIcon name="check" :size="14" />
            <span>{{ item }}</span>
          </li>
        </ul>
      </div>

      <div class="placeholder-actions">
        <button type="button" class="zh-btn-primary" @click="store.navigateTo('home')">
          <ZhIcon name="home" :size="15" />
          <span>返回总览首页</span>
        </button>
        <button type="button" class="zh-btn-soft" @click="store.navigateTo('reviews')">
          <ZhIcon name="calendar" :size="15" />
          <span>前往个人复盘</span>
        </button>
        <button type="button" class="zh-btn-soft" @click="store.navigateTo('focus')">
          <ZhIcon name="check-square" :size="15" />
          <span>前往待办与专注</span>
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.placeholder-wrap {
  max-width: 760px;
  margin: 12px auto 0;
}

.placeholder-hero {
  padding: 32px 34px;
  background: var(--zh-grad-hero);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.placeholder-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.placeholder-icon {
  width: 48px;
  height: 48px;
  border-radius: 15px;
  background: var(--zh-accent-soft);
  color: var(--zh-accent);
  display: grid;
  place-items: center;
}

.placeholder-title {
  font-size: 22px;
  font-weight: 700;
  color: var(--zh-ink);
}

.placeholder-summary {
  font-size: 14px;
  line-height: 1.7;
  color: var(--zh-ink-secondary);
}

.planned-box {
  margin-top: 4px;
  padding: 18px 20px;
  border-radius: 14px;
  background: var(--zh-field);
  border: 1px solid var(--zh-border);
}

.planned-head {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--zh-muted);
  margin-bottom: 12px;
}

.planned-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 18px;
}

.planned-list li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 13.5px;
  color: var(--zh-ink);
  line-height: 1.5;
}

.planned-list li svg {
  color: var(--zh-accent);
  margin-top: 3px;
  flex-shrink: 0;
}

.placeholder-actions {
  margin-top: 8px;
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

@media (max-width: 640px) {
  .placeholder-hero {
    padding: 24px 20px;
  }
  .planned-list {
    grid-template-columns: 1fr;
  }
}
</style>
