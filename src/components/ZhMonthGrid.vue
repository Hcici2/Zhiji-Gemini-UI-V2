<script setup lang="ts">
import { computed, ref } from 'vue'
import ZhIcon from './ZhIcon.vue'
const props = defineProps<{ year:number; month:number; maxMonth?:string }>()
const emit = defineEmits<{ close: []; select: [year:number, month:number] }>()
const pickerYear = ref(props.year)
const yearPage = ref<number | null>(null)
const firstYear = computed(() => Math.min(2000, props.year))
const lastYear = computed(() => props.maxMonth ? Number(props.maxMonth.slice(0,4)) : Math.max(2099, props.year))
const pageSize = 12
const pageEnd = computed(() => (yearPage.value ?? pickerYear.value) + pageSize - 1)

function showYears(start: number) {
  yearPage.value = Math.max(firstYear.value, Math.min(start, lastYear.value - pageSize + 1))
}

function movePicker(direction: number) {
  if (yearPage.value === null) pickerYear.value += direction
  else showYears(yearPage.value + direction * pageSize)
}

function pickYear(value: number) {
  pickerYear.value = value
  yearPage.value = null
}
</script>

<template>
  <div class="picker-body">
    <div class="picker-head">
      <button type="button" class="picker-title" :aria-label="yearPage === null ? '选择年份' : '返回月份'"
        @click="yearPage === null ? showYears(pickerYear - 5) : yearPage = null">
        <span aria-live="polite">{{ yearPage === null ? pickerYear + '年' : yearPage + ' – ' + pageEnd }}</span>
        <ZhIcon name="chevron-down" :class="{ flipped: yearPage !== null }" :size="16"/>
      </button>
      <button type="button" :aria-label="yearPage === null ? '上一年' : '上一组年份'"
        :disabled="(yearPage ?? pickerYear) <= firstYear" @click="movePicker(-1)">
        <ZhIcon name="chevron-left" :size="18"/>
      </button>
      <button type="button" :aria-label="yearPage === null ? '下一年' : '下一组年份'"
        :disabled="(yearPage === null ? pickerYear : pageEnd) >= lastYear" @click="movePicker(1)">
        <ZhIcon name="chevron-right" :size="18"/>
      </button>
      <button type="button" aria-label="关闭" @click="emit('close')"><ZhIcon name="close" :size="18"/></button>
    </div>
    <div v-if="yearPage !== null" class="picker-grid" role="group" aria-label="年份">
      <button type="button" v-for="n in pageSize" :key="n" :aria-pressed="pickerYear === yearPage + n - 1"
        :disabled="yearPage + n - 1 > lastYear"
        @click="pickYear(yearPage + n - 1)">{{ yearPage + n - 1 }}</button>
    </div>
    <div v-else class="picker-grid" role="group" aria-label="月份">
      <button type="button" v-for="m in 12" :key="m" :aria-pressed="year === pickerYear && m === month"
        :disabled="!!maxMonth && pickerYear === lastYear && m > Number(maxMonth.slice(5))"
        @click="emit('select', pickerYear, m)">{{ m }}月</button>
    </div>
  </div>
</template>

<style scoped>
.picker-body button { background:transparent; border:0; color:var(--zh-ink); padding:0; }
.picker-body { font-variant-numeric:tabular-nums; }
.picker-head { display: flex; align-items: center; padding-bottom: 9px; border-bottom: 1px solid var(--zh-divider); }
.picker-head button { display: flex; align-items: center; justify-content: center; width: 38px; height: 38px; border-radius: 50%; color: var(--zh-muted); }
.picker-head .picker-title {
  gap: 5px;
  width: auto;
  padding: 0 4px;
  margin-right: auto;
  border-radius: 12px;
  font-size: 15px;
  font-weight: 650;
  color: var(--zh-accent-deep);
}
.flipped { transform: rotate(180deg); }
.picker-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px; margin-top: 10px; }
.picker-grid button { height: 40px; border-radius: 12px; font-size: 14px; font-weight: 500; }
.picker-grid button[aria-pressed=true] { background: var(--zh-accent); color: var(--zh-on-accent); font-weight: 650; }

button:disabled { opacity:.35; }
button:active:not(:disabled) { transform:scale(.96); }
@media(hover:hover) { button:enabled:not([aria-pressed=true]):hover { background:var(--zh-accent-soft); } }
@media(max-width:768px) {
 .picker-grid button { height:44px; font-size:15px; }
 .picker-head button:not(.picker-title) { height:44px; width:42px; }
 .picker-head .picker-title { min-height:44px; font-size:14px; }
}
</style>
