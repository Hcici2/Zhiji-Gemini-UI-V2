<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import ZhIcon from './ZhIcon.vue'

export interface SelectOption {
  value: string | number
  label: string
}

const props = withDefaults(
  defineProps<{
    modelValue: string | number
    options: (SelectOption | string)[]
    placeholder?: string
    size?: 'md' | 'sm'
    disabled?: boolean
    ariaLabel?: string
    minWidth?: string
  }>(),
  {
    placeholder: '请选择…',
    size: 'md',
    disabled: false,
    ariaLabel: '下拉选择',
    minWidth: '120px'
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: any]
}>()

const open = ref(false)
const rootEl = ref<HTMLElement | null>(null)

const normalizedOptions = computed<SelectOption[]>(() =>
  props.options.map(opt => (typeof opt === 'string' ? { value: opt, label: opt } : opt))
)

const selectedLabel = computed(() => {
  const found = normalizedOptions.value.find(o => o.value === props.modelValue)
  return found ? found.label : props.placeholder
})

function toggle() {
  if (props.disabled) return
  open.value = !open.value
}

function choose(val: string | number) {
  emit('update:modelValue', val)
  open.value = false
}

function onDocClick(e: MouseEvent) {
  if (open.value && rootEl.value && !rootEl.value.contains(e.target as Node)) {
    open.value = false
  }
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && open.value) {
    e.stopPropagation()
    open.value = false
  }
}

onMounted(() => {
  document.addEventListener('mousedown', onDocClick)
  document.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onDocClick)
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div
    ref="rootEl"
    class="zh-select-root"
    :class="[`size-${size}`, { 'is-open': open, 'is-disabled': disabled }]"
    :style="{ minWidth }"
  >
    <button
      type="button"
      class="zh-select-trigger"
      :disabled="disabled"
      :aria-label="ariaLabel"
      :aria-expanded="open"
      aria-haspopup="listbox"
      @click="toggle"
    >
      <span class="zh-select-label">{{ selectedLabel }}</span>
      <span class="zh-select-arrow">
        <ZhIcon name="chevron-down" :size="14" />
      </span>
    </button>

    <Transition name="zh-pop">
      <div v-if="open" class="zh-select-menu" role="listbox">
        <button
          v-for="opt in normalizedOptions"
          :key="String(opt.value)"
          type="button"
          class="zh-select-option"
          :class="{ selected: opt.value === modelValue }"
          role="option"
          :aria-selected="opt.value === modelValue"
          @click="choose(opt.value)"
        >
          <span class="opt-label">{{ opt.label }}</span>
          <ZhIcon v-if="opt.value === modelValue" name="check" :size="13" class="opt-check" />
        </button>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.zh-select-root {
  position: relative;
  display: inline-flex;
  max-width: 100%;
}

.zh-select-trigger {
  width: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: 36px;
  padding: 0 12px;
  border: 1px solid var(--zh-border);
  border-radius: var(--zh-radius-md);
  background: var(--zh-field);
  color: var(--zh-ink);
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  transition: border-color 140ms ease, background-color 140ms ease, box-shadow 140ms ease;
}

.size-sm .zh-select-trigger {
  height: 32px;
  padding: 0 10px;
  font-size: 12.5px;
  border-radius: 10px;
}

.zh-select-trigger:hover:not(:disabled) {
  background: var(--zh-field-hover);
  border-color: var(--zh-border-strong);
}

.is-open .zh-select-trigger {
  background: var(--zh-panel);
  border-color: var(--zh-accent);
  box-shadow: 0 0 0 3px var(--zh-accent-ring);
}

.zh-select-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.zh-select-arrow {
  display: inline-flex;
  align-items: center;
  color: var(--zh-muted);
  flex-shrink: 0;
  transition: transform 160ms ease;
}

.is-open .zh-select-arrow {
  transform: rotate(180deg);
  color: var(--zh-accent);
}

.zh-select-menu {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  min-width: 100%;
  max-width: 320px;
  max-height: 260px;
  overflow-y: auto;
  padding: 5px;
  border-radius: var(--zh-radius-md);
  background: var(--zh-glass-bg);
  backdrop-filter: blur(16px) saturate(140%);
  -webkit-backdrop-filter: blur(16px) saturate(140%);
  border: 1px solid var(--zh-border);
  box-shadow: var(--zh-overlay-shadow), inset 0 1px 0 var(--zh-glass-rim);
  z-index: var(--zh-z-popover);
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.zh-select-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  padding: 7px 10px;
  border: none;
  border-radius: var(--zh-radius-sm);
  background: transparent;
  color: var(--zh-ink-secondary);
  font-size: 13px;
  text-align: left;
  white-space: nowrap;
  transition: background-color 120ms ease, color 120ms ease;
}

.zh-select-option:hover {
  background: var(--zh-hover);
  color: var(--zh-ink);
}

.zh-select-option.selected {
  background: var(--zh-accent-soft);
  color: var(--zh-accent-deep);
  font-weight: 600;
}

.opt-label {
  overflow: hidden;
  text-overflow: ellipsis;
}

.opt-check {
  color: var(--zh-accent);
  flex-shrink: 0;
}

.zh-pop-enter-active,
.zh-pop-leave-active {
  transition: opacity 130ms ease, transform 130ms ease;
}

.zh-pop-enter-from,
.zh-pop-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@media (max-width: 768px) {
  .zh-select-trigger,
  .zh-select.is-sm .zh-select-trigger {
    min-height: var(--m-touch, 44px);
    height: auto;
    padding: 0 var(--m-sp-16, 16px);
    border-radius: var(--m-r-12, 12px);
    font-size: 15px;
  }
  /* 外圆角 24px - 内边距 8px = 内选项 16px（严格同心） */
  .zh-select-menu {
    position: fixed;
    left: var(--m-sp-16, 16px);
    right: var(--m-sp-16, 16px);
    top: auto;
    bottom: calc(var(--m-sp-16, 16px) + env(safe-area-inset-bottom, 0px));
    min-width: 0;
    max-width: none;
    max-height: 55dvh;
    padding: var(--m-sp-8, 8px);
    gap: var(--m-sp-4, 4px);
    border-radius: var(--m-r-24, 24px);
    background: var(--zh-panel);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    z-index: 1200;
    box-shadow: 0 20px 56px rgba(10, 22, 15, 0.34), 0 0 0 100vmax rgba(15, 25, 19, 0.36);
  }
  .zh-select-option {
    min-height: var(--m-touch, 44px);
    padding: var(--m-sp-8, 8px) var(--m-sp-16, 16px);
    font-size: 15px;
    border-radius: calc(var(--m-r-24, 24px) - var(--m-sp-8, 8px));
  }
  .zh-pop-enter-from,
  .zh-pop-leave-to {
    transform: translateY(14px);
  }
}
</style>
