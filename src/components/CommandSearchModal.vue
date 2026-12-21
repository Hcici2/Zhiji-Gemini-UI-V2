<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import ZhIcon from './ZhIcon.vue'
import { useZhijiStore } from '../store/useZhijiStore'

const store = useZhijiStore()
const query = ref('')
const inputEl = ref<HTMLInputElement | null>(null)

watch(
  () => store.commandSearchOpen.value,
  async open => {
    if (open) {
      query.value = ''
      await nextTick()
      inputEl.value?.focus()
    }
  }
)

const matchedReviews = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return store.sortedReviews.value.slice(0, 6)
  return store.sortedReviews.value.filter(r =>
    `${r.title} ${r.excerpt} ${r.insight} ${r.topic} ${r.period} ${r.tags.join(' ')}`
      .toLowerCase()
      .includes(q)
  )
})

const matchedTasks = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return []
  return store.allActions.value
    .filter(a => a.text.toLowerCase().includes(q))
    .slice(0, 4)
})

function openItem(id: string) {
  store.commandSearchOpen.value = false
  store.openReviewDetail(id)
}

function handleEsc(e: KeyboardEvent) {
  if (e.isComposing) return
  store.commandSearchOpen.value = false
}
</script>

<template>
  <Teleport to="body">
    <div v-if="store.commandSearchOpen.value" class="cmd-overlay" @click.self="store.commandSearchOpen.value = false">
      <div class="zh-card cmd-dialog" role="dialog" aria-modal="true" aria-label="全局快速搜索">
        <div class="cmd-input-row">
          <ZhIcon name="search" :size="17" />
          <input
            ref="inputEl"
            v-model="query"
            type="text"
            placeholder="搜索复盘标题、核心洞察、标签或待办任务…"
            @keydown.esc="handleEsc"
          />
          <kbd class="zh-kbd">ESC</kbd>
        </div>

        <div class="cmd-quick-bar">
          <button type="button" class="quick-pill" @click="store.commandSearchOpen.value = false; store.openNewReviewModal()">
            <ZhIcon name="plus" :size="13" /> 写新复盘
          </button>
          <button type="button" class="quick-pill" @click="store.commandSearchOpen.value = false; store.toggleTheme()">
            <ZhIcon :name="store.preferences.value.theme === 'light' ? 'moon' : 'sun'" :size="13" /> 切换深浅主题
          </button>
          <button type="button" class="quick-pill" @click="store.commandSearchOpen.value = false; store.navigateTo('focus')">
            <ZhIcon name="timer" :size="13" /> 待办与专注
          </button>
          <button type="button" class="quick-pill" @click="store.commandSearchOpen.value = false; store.navigateTo('analytics')">
            <ZhIcon name="chart" :size="13" /> 成长数据
          </button>
        </div>

        <div class="cmd-results">
          <div class="cmd-section-label">
            {{ query.trim() ? `复盘结果（${matchedReviews.length}）` : '近期复盘与置顶精选' }}
          </div>

          <button
            v-for="item in matchedReviews"
            :key="item.id"
            type="button"
            class="cmd-row"
            @click="openItem(item.id)"
          >
            <div class="cmd-row-main">
              <div class="cmd-row-title">{{ item.title }}</div>
              <div class="cmd-row-sub tnum">{{ item.topic }} · {{ item.period }} · {{ item.date }}</div>
            </div>
            <span class="cmd-row-arrow"><ZhIcon name="arrow-right" :size="14" /></span>
          </button>

          <template v-if="matchedTasks.length">
            <div class="cmd-section-label">相关待办任务（{{ matchedTasks.length }}）</div>
            <button
              v-for="task in matchedTasks"
              :key="task.id"
              type="button"
              class="cmd-row"
              @click="store.commandSearchOpen.value = false; store.navigateTo('focus')"
            >
              <div class="cmd-row-main">
                <div class="cmd-row-title">{{ task.text }}</div>
                <div class="cmd-row-sub">{{ task.done ? '已完成' : '待完成' }} · {{ task.sourceTitle }}</div>
              </div>
              <span class="cmd-row-arrow"><ZhIcon name="check-square" :size="14" /></span>
            </button>
          </template>

          <div v-if="matchedReviews.length === 0 && matchedTasks.length === 0" class="cmd-empty">
            没有找到包含「{{ query }}」的复盘或待办记录
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.cmd-overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 25, 19, 0.42);
  backdrop-filter: blur(4px);
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding: 12vh 18px 24px;
  z-index: var(--zh-z-command);
}

.cmd-dialog {
  width: min(610px, 100%);
  overflow: hidden;
  box-shadow: var(--zh-overlay-shadow);
}

.cmd-input-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 15px 18px;
  border-bottom: 1px solid var(--zh-divider);
  color: var(--zh-muted);
}

.cmd-input-row input {
  flex: 1;
  border: none;
  outline: none;
  background: transparent;
  font-size: 15px;
  color: var(--zh-ink);
}

.cmd-quick-bar {
  display: flex;
  gap: 8px;
  padding: 10px 16px;
  background: var(--zh-field);
  border-bottom: 1px solid var(--zh-divider);
  flex-wrap: wrap;
}

.quick-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid var(--zh-border);
  background: var(--zh-panel);
  color: var(--zh-ink-secondary);
  font-size: 12px;
  font-weight: 500;
}

.quick-pill:hover {
  border-color: var(--zh-accent);
  color: var(--zh-accent-deep);
}

.cmd-results {
  max-height: 360px;
  overflow-y: auto;
  padding: 10px 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.cmd-section-label {
  padding: 6px 8px 4px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--zh-muted);
}

.cmd-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  padding: 10px 12px;
  border: none;
  border-radius: 11px;
  background: transparent;
  text-align: left;
}

.cmd-row:hover {
  background: var(--zh-accent-soft);
}

.cmd-row-main {
  min-width: 0;
}

.cmd-row-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--zh-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cmd-row-sub {
  margin-top: 2px;
  font-size: 12px;
  color: var(--zh-muted);
}

.cmd-row-arrow {
  color: var(--zh-accent);
  flex-shrink: 0;
}

.cmd-empty {
  padding: 28px 12px;
  text-align: center;
  font-size: 13px;
  color: var(--zh-muted);
}
</style>
