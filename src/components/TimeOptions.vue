<script setup lang="ts">
import type { TimerMode } from '../types'
const mode = defineModel<TimerMode>('mode', { required: true })
const minutes = defineModel<number>('minutes', { required: true })
defineProps<{ setup?: boolean }>()
</script>

<template>
  <div class="options">
    <div class="todo-segment" role="group" aria-label="计时方式">
      <button :aria-pressed="mode === 'stopwatch'" @click="mode = 'stopwatch'">正计时</button>
      <button :aria-pressed="mode === 'countdown'" @click="mode = 'countdown'">倒计时</button>
    </div>
    <template v-if="!setup || mode === 'countdown'">
      <label>{{ setup ? '本次时长' : '每日目标' }}
        <span><input type="number" inputmode="numeric" :min="mode === 'countdown' ? 1 : 0" max="1440"
          v-model.number="minutes" placeholder="不限" @blur="minutes = Number(minutes) || 0"> 分钟</span>
      </label>
      <div class="presets">
        <button v-for="n in (mode === 'countdown' ? [15,30,45,60] : [0,15,30,45,60])" :key="n"
          :aria-pressed="minutes === n" @click="minutes = n">{{ n ? n + ' 分' : '不限' }}</button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.options { display:grid; gap:12px; text-align:left; }
.options label, .presets { display:flex; align-items:center; justify-content:space-between; gap:6px; }
.options span { color:var(--zh-muted); font-size:14px; }
.options input { width:78px; background:var(--zh-field); border:none; color:var(--zh-ink); padding:9px; border-radius:10px; text-align:center; font-size:16px; }
.presets button { flex:1; min-height:36px; background:var(--zh-field); border-radius:10px; font-size:13px; }
.presets button[aria-pressed=true] { background:var(--zh-accent-soft); color:var(--zh-accent-deep); font-weight:650; }
</style>
