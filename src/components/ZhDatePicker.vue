<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import ZhIcon from './ZhIcon.vue'
import ZhMonthGrid from './ZhMonthGrid.vue'
import { buildSixWeekMonthGrid, getLocalTodayStr, parseLocalDate } from '../utils/date'

const props = withDefaults(
  defineProps<{
    modelValue: string
    placeholder?: string
    size?: 'md' | 'sm'
    clearable?: boolean
    align?: 'left' | 'right'
    ariaLabel?: string
    minWidth?: string
  }>(),
  {
    placeholder: '选择日期',
    size: 'md',
    clearable: true,
    align: 'left',
    ariaLabel: '选择日期',
    minWidth: '132px'
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const open = ref(false)
const pickingMonth = ref(false)
const rootEl = ref<HTMLElement | null>(null)
const todayStr = getLocalTodayStr()

const initDate = parseLocalDate(props.modelValue || todayStr)
const viewYear = ref(initDate.getFullYear())
const viewMonth = ref(initDate.getMonth() + 1)
const weekdays = ['一', '二', '三', '四', '五', '六', '日']

watch(
  () => props.modelValue,
  val => {
    if (val) {
      const d = parseLocalDate(val)
      viewYear.value = d.getFullYear()
      viewMonth.value = d.getMonth() + 1
    }
  }
)

const cells = computed(() => buildSixWeekMonthGrid(viewYear.value, viewMonth.value))

const displayValue = computed(() => (props.modelValue ? props.modelValue.replace(/-/g, '/') : props.placeholder))

function changeMonth(year:number, month:number) {
  viewYear.value = year
  viewMonth.value = month
  pickingMonth.value = false
}

function toggle() {
  pickingMonth.value = false
  if (!open.value) {
    const base = parseLocalDate(props.modelValue || todayStr)
    viewYear.value = base.getFullYear()
    viewMonth.value = base.getMonth() + 1
  }
  open.value = !open.value
}

function shiftMonth(delta: number) {
  const d = new Date(viewYear.value, viewMonth.value - 1 + delta, 1, 12, 0, 0)
  viewYear.value = d.getFullYear()
  viewMonth.value = d.getMonth() + 1
}

function shiftYear(delta: number) {
  viewYear.value += delta
}

function selectDay(dateStr: string) {
  emit('update:modelValue', dateStr)
  open.value = false
}

function pickToday() {
  emit('update:modelValue', getLocalTodayStr())
  open.value = false
}

function clearDate() {
  emit('update:modelValue', '')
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
    class="zh-dp-root"
    :class="[`size-${size}`, { 'is-open': open }]"
    :style="{ minWidth }"
  >
    <button
      type="button"
      class="zh-dp-trigger tnum"
      :class="{ 'is-empty': !modelValue }"
      :aria-label="ariaLabel"
      :aria-expanded="open"
      @click="toggle"
    >
      <span class="zh-dp-text">{{ displayValue }}</span>
      <ZhIcon name="calendar" :size="14" class="zh-dp-icon" />
    </button>

    <Transition name="zh-pop">
      <div v-if="open" class="zh-dp-popover" :class="`align-${align}`" role="dialog" aria-label="日期选择日历">
        <ZhMonthGrid v-if="pickingMonth" :year="viewYear" :month="viewMonth"
          @select="changeMonth" @close="pickingMonth = false"/>
        <template v-else>
        <div class="dp-head">
          <div class="dp-nav-group">
            <button type="button" class="dp-step" title="上一年" @click="shiftYear(-1)">«</button>
            <button type="button" class="dp-step" title="上个月" @click="shiftMonth(-1)">
              <ZhIcon name="chevron-left" :size="14" />
            </button>
          </div>
          <button type="button" class="dp-title tnum" aria-label="快速选择年月" @click="pickingMonth = true">
            {{ viewYear }}年{{ viewMonth }}月 <ZhIcon name="chevron-down" :size="12"/>
          </button>
          <div class="dp-nav-group">
            <button type="button" class="dp-step" title="下个月" @click="shiftMonth(1)">
              <ZhIcon name="chevron-right" :size="14" />
            </button>
            <button type="button" class="dp-step" title="下一年" @click="shiftYear(1)">»</button>
          </div>
        </div>

        <div class="dp-weekdays">
          <span v-for="w in weekdays" :key="w">{{ w }}</span>
        </div>

        <div class="dp-grid">
          <button
            v-for="c in cells"
            :key="c.dateStr"
            type="button"
            class="dp-cell tnum"
            :class="{
              'is-outside': !c.inCurrentMonth,
              'is-today': c.dateStr === todayStr,
              'is-selected': c.dateStr === modelValue
            }"
            :aria-label="c.dateStr"
            :aria-pressed="modelValue === c.dateStr"
            @click="selectDay(c.dateStr)"
          >
            {{ c.day }}
          </button>
        </div>

        </template>
        <div class="dp-foot">
          <button v-if="clearable" type="button" class="dp-foot-btn" @click="clearDate">清除</button>
          <span v-else />
          <button type="button" class="dp-foot-btn primary" @click="pickToday">今天</button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.zh-dp-root {
  position: relative;
  display: inline-flex;
  max-width: 100%;
}

.zh-dp-trigger {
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

.size-sm .zh-dp-trigger {
  height: 32px;
  padding: 0 10px;
  font-size: 12.5px;
  border-radius: 10px;
}

.zh-dp-trigger.is-empty {
  color: var(--zh-muted);
  font-weight: 400;
}

.zh-dp-trigger:hover {
  background: var(--zh-field-hover);
  border-color: var(--zh-border-strong);
}

.is-open .zh-dp-trigger {
  background: var(--zh-panel);
  border-color: var(--zh-accent);
  box-shadow: 0 0 0 3px var(--zh-accent-ring);
}

.zh-dp-text {
  overflow: hidden;
  text-overflow: ellipsis;
}

.zh-dp-icon {
  color: var(--zh-muted);
  flex-shrink: 0;
}

.is-open .zh-dp-icon {
  color: var(--zh-accent);
}

.zh-dp-popover {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  width: 272px;
  padding: 16px;
  border-radius: var(--zh-radius-lg);
  background: var(--zh-glass-bg);
  backdrop-filter: blur(16px) saturate(140%);
  -webkit-backdrop-filter: blur(16px) saturate(140%);
  border: 1px solid var(--zh-border);
  box-shadow: var(--zh-overlay-shadow), inset 0 1px 0 var(--zh-glass-rim);
  z-index: var(--zh-z-popover);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.zh-dp-popover.align-right {
  left: auto;
  right: 0;
}

.dp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}

.dp-nav-group {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.dp-step {
  width: 26px;
  height: 26px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--zh-ink-secondary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
}

.dp-step:hover {
  background: var(--zh-hover);
  color: var(--zh-ink);
}

.dp-title {
  background:transparent;
  border:0;
  display:flex;
  align-items:center;
  gap:3px;
  padding:0;
  min-height:36px;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--zh-ink);
}

.dp-weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  text-align: center;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--zh-muted);
}

.dp-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 3px;
}

.dp-cell {
  height: 32px;
  border: 1px solid transparent;
  border-radius: 9px;
  background: transparent;
  color: var(--zh-ink);
  font-size: 12.5px;
  font-weight: 500;
  display: grid;
  place-items: center;
  transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
}

.dp-cell:hover {
  background: var(--zh-hover);
}

.dp-cell.is-outside {
  color: var(--zh-subtle);
}

.dp-cell.is-today {
  border-color: var(--zh-accent);
  color: var(--zh-accent-deep);
  font-weight: 700;
}

.dp-cell.is-selected {
  background: var(--zh-accent);
  border-color: var(--zh-accent);
  color: var(--zh-on-accent);
  font-weight: 700;
  box-shadow: 0 3px 10px -2px rgba(82, 163, 102, 0.45);
}

.dp-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 8px;
  border-top: 1px solid var(--zh-divider);
}

.dp-foot-btn {
  border: none;
  background: transparent;
  padding: 4px 10px;
  border-radius: 8px;
  font-size: 12.5px;
  color: var(--zh-muted);
}

.dp-foot-btn:hover {
  background: var(--zh-hover);
  color: var(--zh-ink);
}

.dp-foot-btn.primary {
  color: var(--zh-accent-deep);
  background: var(--zh-accent-soft);
  font-weight: 600;
}

.dp-foot-btn.primary:hover {
  background: var(--zh-accent-soft-hover);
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
  .zh-dp-trigger,
  .zh-dp.is-sm .zh-dp-trigger {
    min-height: var(--m-touch, 44px);
    height: auto;
    padding: 0 var(--m-sp-16, 16px);
    border-radius: var(--m-r-12, 12px);
    font-size: 15px;
  }
  .zh-dp-popover,
  .zh-dp-popover.align-right {
    position: fixed;
    left: 50%;
    top: 50%;
    right: auto;
    transform: translate(-50%, -50%);
    width: min(358px, calc(100vw - 32px));
    padding: var(--m-sp-16, 16px);
    gap: var(--m-sp-8, 8px);
    border-radius: var(--m-r-24, 24px);
    background: var(--zh-panel);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    z-index: 1200;
    box-shadow: 0 24px 60px rgba(10, 22, 15, 0.36), 0 0 0 100vmax rgba(15, 25, 19, 0.38);
  }
  .zh-dp-popover { max-height:92dvh; overflow:auto; }
  .dp-nav-group .dp-step[title$="年"] { display:none; }
  .dp-grid {
    gap: var(--m-sp-4, 4px);
  }
  .dp-cell {
    height: var(--m-size-40, 40px);
    border-radius: var(--m-r-8, 8px);
    font-size: 14px;
  }
  .dp-step {
    width: var(--m-size-40, 40px);
    height: var(--m-size-40, 40px);
  }
  .dp-foot-btn {
    min-height: var(--m-size-40, 40px);
    padding: 0 var(--m-sp-16, 16px);
    font-size: 14px;
  }
  .zh-pop-enter-from,
  .zh-pop-leave-to {
    transform: translate(-50%, -48%);
  }
}
</style>
