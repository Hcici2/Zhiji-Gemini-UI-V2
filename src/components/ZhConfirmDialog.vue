<template>
  <Teleport to="body">
    <Transition name="zh-confirm-fade">
      <div
        v-if="state.open"
        class="zh-confirm-backdrop"
        role="presentation"
        @click.self="resolveConfirm(false)"
      >
        <div
          class="zh-confirm-card"
          role="alertdialog"
          aria-modal="true"
          :aria-labelledby="titleId"
          :aria-describedby="descId"
        >
          <div class="zh-confirm-head">
            <span class="zh-confirm-icon" :class="{ danger: state.tone === 'danger' }">
              <ZhIcon :name="state.tone === 'danger' ? 'alert' : 'info'" :size="18" />
            </span>
            <h3 :id="titleId" class="zh-confirm-title">{{ state.title }}</h3>
          </div>

          <p :id="descId" class="zh-confirm-message">{{ state.message }}</p>

          <div class="zh-confirm-actions">
            <button
              ref="cancelBtnRef"
              type="button"
              class="zh-btn zh-btn-ghost zh-confirm-btn"
              @click="resolveConfirm(false)"
            >
              {{ state.cancelText }}
            </button>
            <button
              ref="confirmBtnRef"
              type="button"
              class="zh-btn zh-confirm-btn"
              :class="state.tone === 'danger' ? 'zh-btn-danger' : 'zh-btn-primary'"
              @click="resolveConfirm(true)"
            >
              {{ state.confirmText }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import ZhIcon from './ZhIcon.vue'
import { useConfirmDialogState } from '../composables/useConfirmDialog'

const { state, resolveConfirm } = useConfirmDialogState()
const cancelBtnRef = ref<HTMLButtonElement | null>(null)
const confirmBtnRef = ref<HTMLButtonElement | null>(null)
const titleId = 'zh-confirm-dialog-title'
const descId = 'zh-confirm-dialog-desc'

function onKeydown(e: KeyboardEvent) {
  if (!state.open) return
  if (e.key === 'Escape') {
    e.preventDefault()
    resolveConfirm(false)
  } else if (e.key === 'Enter' && document.activeElement !== cancelBtnRef.value) {
    e.preventDefault()
    resolveConfirm(true)
  }
}

watch(
  () => state.open,
  async (opened) => {
    if (!opened) return
    await nextTick()
    if (state.tone === 'danger') {
      cancelBtnRef.value?.focus()
    } else {
      confirmBtnRef.value?.focus()
    }
  }
)

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<style scoped>
.zh-confirm-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1400;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(15, 23, 18, 0.36);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
}

.zh-confirm-card {
  width: min(420px, 100%);
  padding: 22px 22px 18px;
  border-radius: 18px;
  background: var(--zh-popover-bg, var(--zh-panel));
  border: 1px solid var(--zh-border);
  box-shadow: 0 20px 48px rgba(15, 23, 18, 0.22);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.zh-confirm-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.zh-confirm-icon {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--zh-accent-soft);
  color: var(--zh-accent);
  flex-shrink: 0;
}

.zh-confirm-icon.danger {
  background: var(--zh-danger-soft);
  color: var(--zh-danger);
}

.zh-confirm-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--zh-ink);
  line-height: 1.35;
}

.zh-confirm-message {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.65;
  color: var(--zh-ink-2);
  white-space: pre-line;
}

.zh-confirm-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 4px;
}

.zh-confirm-btn {
  min-height: 38px;
  min-width: 84px;
  padding: 0 16px;
}

.zh-btn-danger {
  background: var(--zh-danger);
  color: #fff;
  border: 1px solid transparent;
}

.zh-btn-danger:hover {
  filter: brightness(0.95);
}

.zh-confirm-fade-enter-active,
.zh-confirm-fade-leave-active {
  transition: opacity 0.16s ease;
}

.zh-confirm-fade-enter-active .zh-confirm-card,
.zh-confirm-fade-leave-active .zh-confirm-card {
  transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.16s ease;
}

.zh-confirm-fade-enter-from,
.zh-confirm-fade-leave-to {
  opacity: 0;
}

.zh-confirm-fade-enter-from .zh-confirm-card,
.zh-confirm-fade-leave-to .zh-confirm-card {
  transform: translateY(6px) scale(0.98);
  opacity: 0;
}

@media (max-width: 640px) {
  .zh-confirm-btn {
    min-height: 44px;
    flex: 1;
  }
}
</style>
