<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import ZhIcon from './ZhIcon.vue'
import { useZhijiStore } from '../store/useZhijiStore'

const store = useZhijiStore()
const query = ref('')
const inputEl = ref<HTMLInputElement | null>(null)
let previouslyFocused: HTMLElement | null = null

watch(
  () => store.commandSearchOpen.value,
  async open => {
    if (open) {
      previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null
      await nextTick()
      inputEl.value?.focus()
      inputEl.value?.select()
    } else if (previouslyFocused) {
      previouslyFocused.focus()
      previouslyFocused = null
    }
  }
)

watch(store.currentWorkspace, () => { query.value = '' })
const matchedNotes = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return store.knowledgeNotes.value.slice(0, 4)
  return store.knowledgeNotes.value
    .filter(n =>
      [n.title,n.body,n.category,...n.tags,n.sourceUrl,...n.marks?.map(m=>m.text) ?? []].join(' ').toLowerCase().includes(q)
    )
    .slice(0, 6)
})

const matchedReviews = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return store.sortedReviews.value.slice(0, 4)
  return store.sortedReviews.value
    .filter(r => {
      const secText = r.sections.map(s => `${s.heading} ${s.paragraphs.join(' ')}`).join(' ')
      return `${r.title} ${r.excerpt} ${r.insight} ${r.topic} ${r.period} ${r.tags.join(' ')} ${secText}`
        .toLowerCase()
        .includes(q)
    })
    .slice(0, 6)
})

const matchedBookmarks = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return []
  return store.bookmarks.value
    .filter(b => `${b.name} ${b.domain} ${b.description} ${b.tags.join(' ')}`.toLowerCase().includes(q))
    .slice(0, 4)
})

const matchedAttachments = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return []
  return store.attachments.value
    .filter(a => `${a.fileName} ${a.fileType} ${a.mimeType}`.toLowerCase().includes(q))
    .slice(0, 4)
})

const matchedTasks = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return []
  return store.todoHabits.value
    .filter(item => [item.title, item.note].join(' ').toLowerCase().includes(q))
    .slice(0, 4)
})

function openItem(id: string) {
  store.commandSearchOpen.value = false
  store.openReviewDetail(id)
}

function openNote(id: string) {
  store.commandSearchOpen.value = false
  store.openKnowledge(id)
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
            placeholder="搜索知识库、复盘全文、网站工具、附件或待办任务…"
            @keydown.esc="handleEsc"
          />
          <kbd class="zh-kbd">ESC</kbd>
        </div>

        <div class="cmd-quick-bar">
          <button type="button" class="quick-pill" @click="store.commandSearchOpen.value = false; store.navigateTo('knowledge')">
            <ZhIcon name="library" :size="13" /> 我的知识库
          </button>
          <button type="button" class="quick-pill" @click="store.commandSearchOpen.value = false; store.openNewReviewModal()">
            <ZhIcon name="plus" :size="13" /> 写新复盘
          </button>
          <button type="button" class="quick-pill" @click="store.commandSearchOpen.value = false; store.navigateTo('focus')">
            <ZhIcon name="check-square" :size="13" /> 计划
          </button>
          <button type="button" class="quick-pill" @click="store.commandSearchOpen.value = false; store.navigateTo('bookmarks')">
            <ZhIcon name="globe" :size="13" /> 网站与工具
          </button>
          <button type="button" class="quick-pill" @click="store.commandSearchOpen.value = false; store.toggleTheme()">
            <ZhIcon :name="store.preferences.value.theme === 'light' ? 'moon' : 'sun'" :size="13" /> 深浅主题
          </button>
        </div>

        <div class="cmd-results">
          <template v-if="matchedNotes.length">
            <div class="cmd-section-label">
              {{ query.trim() ? `知识库结果（${matchedNotes.length}）` : `当前空间知识库（${store.currentWorkspaceInfo.value.label}）` }}
            </div>
            <button
              v-for="note in matchedNotes"
              :key="note.id"
              type="button"
              class="cmd-row"
              @click="openNote(note.id)"
            >
              <div class="cmd-row-main">
                <div class="cmd-row-title">{{ store.getNoteDisplayTitle(note) }}</div>
                <div class="cmd-row-sub tnum">{{ note.category }} · {{ note.archiveDate }} · {{ note.wordCount }} 字</div>
              </div>
              <span class="cmd-row-arrow"><ZhIcon name="library" :size="14" /></span>
            </button>
          </template>

          <template v-if="matchedReviews.length">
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
          </template>

          <template v-if="matchedTasks.length">
            <div class="cmd-section-label">相关待办任务（{{ matchedTasks.length }}）</div>
            <button
              v-for="task in matchedTasks"
              :key="task.id"
              type="button"
              class="cmd-row"
              @click="store.commandSearchOpen.value = false; store.openPlanDay(task.startDate, task.id)"
            >
              <div class="cmd-row-main">
                <div class="cmd-row-title">{{ task.icon }} {{ task.title }}</div>
                <div class="cmd-row-sub">{{ task.kind === 'todo' ? '单日待办' : '重复打卡' }} · {{ task.startDate }}</div>
              </div>
              <span class="cmd-row-arrow"><ZhIcon name="check-square" :size="14" /></span>
            </button>
          </template>

          <template v-if="matchedBookmarks.length">
            <div class="cmd-section-label">网站与工具（{{ matchedBookmarks.length }}）</div>
            <button
              v-for="bm in matchedBookmarks"
              :key="bm.id"
              type="button"
              class="cmd-row"
              @click="store.commandSearchOpen.value = false; store.navigateTo('bookmarks')"
            >
              <div class="cmd-row-main">
                <div class="cmd-row-title">{{ bm.name }}</div>
                <div class="cmd-row-sub">{{ bm.domain }} · {{ bm.category }}</div>
              </div>
              <span class="cmd-row-arrow"><ZhIcon name="globe" :size="14" /></span>
            </button>
          </template>

          <template v-if="matchedAttachments.length">
            <div class="cmd-section-label">附件文件（{{ matchedAttachments.length }}）</div>
            <button
              v-for="att in matchedAttachments"
              :key="att.id"
              type="button"
              class="cmd-row"
              @click="store.commandSearchOpen.value = false; store.navigateTo('attachments')"
            >
              <div class="cmd-row-main">
                <div class="cmd-row-title">{{ att.fileName }}</div>
                <div class="cmd-row-sub">{{ att.fileType }} · {{ att.uploadedAt }}</div>
              </div>
              <span class="cmd-row-arrow"><ZhIcon name="paperclip" :size="14" /></span>
            </button>
          </template>

          <div
            v-if="matchedNotes.length === 0 && matchedReviews.length === 0 && matchedTasks.length === 0 && matchedBookmarks.length === 0 && matchedAttachments.length === 0"
            class="cmd-empty"
          >
            没有找到包含「{{ query }}」的记录，可清除关键词重试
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

@media (max-width: 768px) {
  .cmd-overlay {
    padding: calc(16px + env(safe-area-inset-top, 0px)) 12px 16px;
  }
  .cmd-dialog {
    max-height: 82dvh;
    display: flex;
    flex-direction: column;
  }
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

@media (max-width: 768px) {
  .cmd-dialog {
    width: calc(100vw - 32px);
    max-width: 100%;
    border-radius: var(--m-r-24, 24px);
  }
  .cmd-input-row .zh-kbd {
    display: none;
  }
  .cmd-quick-strip {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    padding: var(--m-sp-8, 8px) var(--m-sp-16, 16px);
    gap: var(--m-sp-8, 8px);
  }
  .cmd-quick-strip::-webkit-scrollbar {
    display: none;
  }
  .cmd-results {
    padding: var(--m-sp-8, 8px) var(--m-sp-16, 16px) var(--m-sp-16, 16px);
    gap: var(--m-sp-4, 4px);
  }
  .cmd-row {
    min-height: var(--m-touch, 44px);
    padding: var(--m-sp-8, 8px) var(--m-sp-12, 12px);
    border-radius: var(--m-r-12, 12px);
    gap: var(--m-sp-8, 8px);
  }
  .quick-pill {
    min-height: var(--m-size-40, 40px);
    padding: 0 var(--m-sp-16, 16px);
    flex-shrink: 0;
    white-space: nowrap;
  }
}
</style>
