<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import ZhIcon from './ZhIcon.vue'

const props = withDefaults(
  defineProps<{
    modelValue: string
    placeholder?: string
    title?: string
    size?: 'sm' | 'md'
    disabled?: boolean
    clearable?: boolean
  }>(),
  {
    placeholder: '选择时间',
    title: '选择时间',
    size: 'sm',
    disabled: false,
    clearable: true
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'))
const QUICK_PRESETS = ['09:00', '14:00', '19:30', '21:00']

const open = ref(false)
const triggerEl = ref<HTMLButtonElement | null>(null)
const popoverEl = ref<HTMLDivElement | null>(null)
const hourListEl = ref<HTMLDivElement | null>(null)
const minListEl = ref<HTMLDivElement | null>(null)

const draftHour = ref('09')
const draftMinute = ref('00')
const panelStyle = ref<Record<string, string>>({})

const displayLabel = computed(() => (props.modelValue && /^\d{2}:\d{2}$/.test(props.modelValue) ? props.modelValue : ''))

function parseOrDefault(val: string) {
  const m = /^(\d{2}):(\d{2})$/.exec((val || '').trim())
  if (m) {
    return { h: m[1], min: m[2] }
  }
  const now = new Date()
  return {
    h: String(now.getHours()).padStart(2, '0'),
    min: String(Math.floor(now.getMinutes() / 5) * 5).padStart(2, '0')
  }
}

function updatePosition() {
  if (typeof window === 'undefined' || window.innerWidth <= 768) {
    panelStyle.value = {}
    return
  }
  const rect = triggerEl.value?.getBoundingClientRect()
  if (!rect) return
  const width = 264
  const height = 344
  const spaceBelow = window.innerHeight - rect.bottom
  const top = spaceBelow >= height + 10 ? rect.bottom + 6 : Math.max(12, rect.top - height - 6)
  const left = Math.min(Math.max(12, rect.left), window.innerWidth - width - 12)
  panelStyle.value = {
    top: `${top}px`,
    left: `${left}px`,
    width: `${width}px`
  }
}

function scrollColumnsToSelected() {
  const scrollList = (el: HTMLDivElement | null, selector: string) => {
    if (!el) return
    const active = el.querySelector(selector) as HTMLElement | null
    if (!active) return
    el.scrollTop = Math.max(0, active.offsetTop - el.clientHeight / 2 + active.clientHeight / 2)
  }
  scrollList(hourListEl.value, '.ztp-item.active')
  scrollList(minListEl.value, '.ztp-item.active')
}

function toggleOpen() {
  if (props.disabled) return
  if (open.value) {
    open.value = false
    return
  }
  const parsed = parseOrDefault(props.modelValue)
  draftHour.value = parsed.h
  draftMinute.value = parsed.min
  updatePosition()
  open.value = true
  nextTick(() => {
    scrollColumnsToSelected()
  })
}

function applyPreset(preset: string) {
  const [h, m] = preset.split(':')
  draftHour.value = h
  draftMinute.value = m
  nextTick(() => scrollColumnsToSelected())
}

function applyNow() {
  const now = new Date()
  draftHour.value = String(now.getHours()).padStart(2, '0')
  draftMinute.value = String(now.getMinutes()).padStart(2, '0')
  nextTick(() => scrollColumnsToSelected())
}

function confirmPick() {
  emit('update:modelValue', `${draftHour.value}:${draftMinute.value}`)
  open.value = false
}

function clearPick() {
  emit('update:modelValue', '')
  open.value = false
}

function onDocPointerDown(e: PointerEvent) {
  if (!open.value) return
  if (typeof window !== 'undefined' && window.innerWidth <= 768) return
  const target = e.target as Node
  if (triggerEl.value?.contains(target) || popoverEl.value?.contains(target)) return
  open.value = false
}

function onKeyDown(e: KeyboardEvent) {
  if (e.key === 'Escape' && open.value) open.value = false
}

onMounted(() => {
  document.addEventListener('pointerdown', onDocPointerDown)
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('resize', updatePosition)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocPointerDown)
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('resize', updatePosition)
})
</script>

<template>
  <button
    ref="triggerEl"
    type="button"
    class="ztp-trigger tnum"
    :class="[`size-${size}`, { open, empty: !displayLabel, disabled }]"
    :disabled="disabled"
    @click="toggleOpen"
  >
    <span class="ztp-value">{{ displayLabel || placeholder }}</span>
    <ZhIcon name="timer" :size="15" class="ztp-icon" />
  </button>

  <Teleport to="body">
    <div v-if="open" class="ztp-backdrop" @click.self="open = false">
      <div
        ref="popoverEl"
        class="ztp-panel"
        :style="panelStyle"
        role="dialog"
        aria-modal="true"
        :aria-label="title"
      >
        <div class="ztp-mobile-head">
          <div class="mobile-sheet-grabber" />
          <div class="mobile-sheet-header">
            <h3>{{ title }}</h3>
            <button type="button" class="sheet-close-btn" aria-label="关闭时间选择" @click="open = false">
              <ZhIcon name="close" :size="16" />
            </button>
          </div>
        </div>

        <!-- 顶部大字时间预览 + 常用时间快捷胶囊 -->
        <div class="ztp-preview-box">
          <div class="ztp-digital tnum">
            <span class="ztp-digit">{{ draftHour }}</span>
            <span class="ztp-colon">:</span>
            <span class="ztp-digit">{{ draftMinute }}</span>
          </div>
          <div class="ztp-presets">
            <button
              v-for="p in QUICK_PRESETS"
              :key="p"
              type="button"
              class="ztp-preset-chip tnum"
              :class="{ active: `${draftHour}:${draftMinute}` === p }"
              @click="applyPreset(p)"
            >
              {{ p }}
            </button>
            <button type="button" class="ztp-preset-chip" @click="applyNow">此刻</button>
          </div>
        </div>

        <!-- 24 小时制双列滚轮（时 / 分） -->
        <div class="ztp-columns">
          <div class="ztp-col">
            <div class="ztp-col-label">小时</div>
            <div ref="hourListEl" class="ztp-col-list">
              <button
                v-for="h in HOURS"
                :key="h"
                type="button"
                class="ztp-item tnum"
                :class="{ active: draftHour === h }"
                @click="draftHour = h"
              >
                {{ h }} 时
              </button>
            </div>
          </div>
          <div class="ztp-col">
            <div class="ztp-col-label">分钟</div>
            <div ref="minListEl" class="ztp-col-list">
              <button
                v-for="m in MINUTES"
                :key="m"
                type="button"
                class="ztp-item tnum"
                :class="{ active: draftMinute === m }"
                @click="draftMinute = m"
              >
                {{ m }} 分
              </button>
            </div>
          </div>
        </div>

        <div class="ztp-foot">
          <button v-if="clearable" type="button" class="zh-btn-soft ztp-btn" @click="clearPick">清除</button>
          <button type="button" class="zh-btn-primary ztp-btn ztp-confirm" @click="confirmPick">确定</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.ztp-trigger {
  width: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  border-radius: 10px;
  border: 1px solid var(--zh-border);
  background: var(--zh-field);
  color: var(--zh-ink);
  font-size: 13px;
  font-weight: 500;
  padding: 0 12px;
  cursor: pointer;
  transition: border-color 140ms ease, background-color 140ms ease;
}

.ztp-trigger.size-sm {
  height: 34px;
}

.ztp-trigger.size-md {
  height: 40px;
}

.ztp-trigger.open {
  border-color: var(--zh-accent);
  background: var(--zh-panel);
}

.ztp-trigger.empty .ztp-value {
  color: var(--zh-muted);
  font-weight: 400;
}

.ztp-icon {
  color: var(--zh-muted);
  flex-shrink: 0;
}

.ztp-backdrop {
  position: fixed;
  inset: 0;
  z-index: 95;
  background: transparent;
}

.ztp-panel {
  position: fixed;
  border-radius: 16px;
  background: var(--zh-panel);
  border: 1px solid var(--zh-border-strong);
  box-shadow: var(--zh-overlay-shadow);
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ztp-mobile-head {
  display: none;
}

.ztp-preview-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 10px 8px;
  border-radius: 12px;
  background: var(--zh-field);
}

.ztp-digital {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 28px;
  font-weight: 700;
  color: var(--zh-ink);
  letter-spacing: 0.02em;
  line-height: 1.1;
}

.ztp-colon {
  color: var(--zh-accent);
}

.ztp-presets {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 6px;
}

.ztp-preset-chip {
  height: 26px;
  padding: 0 9px;
  border-radius: 999px;
  border: 1px solid var(--zh-border);
  background: var(--zh-panel);
  color: var(--zh-ink-secondary);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
}

.ztp-preset-chip.active {
  background: var(--zh-accent-soft);
  border-color: var(--zh-accent);
  color: var(--zh-accent-deep);
}

.ztp-columns {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.ztp-col {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.ztp-col-label {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--zh-muted);
  text-align: center;
}

.ztp-col-list {
  position: relative;
  height: 176px;
  overflow-y: auto;
  overscroll-behavior: contain;
  touch-action: pan-y;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 4px;
  border-radius: 12px;
  background: var(--zh-field);
}

.ztp-item {
  width: 100%;
  min-height: 34px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--zh-ink-secondary);
  font-size: 13.5px;
  font-weight: 500;
  cursor: pointer;
  flex-shrink: 0;
}

.ztp-item.active {
  background: var(--zh-accent);
  color: #fff;
  font-weight: 700;
}

.ztp-foot {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ztp-btn {
  flex: 1;
  justify-content: center;
}

@media (max-width: 768px) {
  .ztp-trigger.size-sm,
  .ztp-trigger.size-md {
    min-height: 44px;
    height: 44px;
    border-radius: 12px;
    font-size: 14.5px;
  }

  .ztp-backdrop {
    background: rgba(12, 20, 15, 0.45);
    display: flex;
    align-items: flex-end;
    justify-content: center;
    overscroll-behavior: contain;
    touch-action: none;
  }

  .ztp-panel {
    position: static;
    width: 100% !important;
    max-height: 82vh;
    border-radius: 28px 28px 0 0;
    border: none;
    border-top: 0.5px solid var(--ios-glass-edge, var(--zh-border));
    padding: 12px 16px calc(24px + env(safe-area-inset-bottom, 0px));
    gap: 14px;
    box-shadow: 0 -16px 40px rgba(0, 0, 0, 0.22);
    animation: iosSheetUp 180ms cubic-bezier(0.32, 0.72, 0, 1);
  }

  .ztp-mobile-head {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .ztp-digital {
    font-size: 32px;
  }

  .ztp-preset-chip {
    height: 32px;
    padding: 0 12px;
    font-size: 13px;
  }

  .ztp-col-list {
    height: 204px;
    padding: 6px;
  }

  .ztp-item {
    min-height: 40px;
    border-radius: 10px;
    font-size: 15px;
  }

  .ztp-btn {
    min-height: 44px;
  }
}
</style>
