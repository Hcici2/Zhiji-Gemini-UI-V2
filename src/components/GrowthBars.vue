<script setup lang="ts">
import { computed } from 'vue'
import { duration } from '../utils/planTime'

const props = defineProps<{ days:number[] }>()
const max = computed(() => Math.max(1,...props.days))
const peak = computed(() => props.days.indexOf(max.value)+1)
</script>

<template>
  <div v-if="peak" class="daily-bars" role="img" :aria-label="'每日计划用时，' + peak + ' 日最多，' + duration(max)">
    <div class="samples" aria-hidden="true">
      <i v-for="(amount,i) of days" :key="i" :title="amount ? (i+1) + ' 日 · ' + duration(amount) : undefined"
        :class="{ used:amount,peak:amount===max }" :style="{ height:amount/max*100+'%' }"/>
    </div>
    <div class="scale tnum" aria-hidden="true"><span>1日</span><span>15日</span><span>{{ days.length }}日</span></div>
  </div>
</template>

<style scoped>
.daily-bars { display:grid; gap:6px; }
.samples,.scale { display:flex; justify-content:space-between; align-items:end; gap:clamp(3px,.45vw,6px); }
.samples { height:var(--chart-height,76px); }
.samples i { flex:1; min-width:2px; min-height:4px; background:var(--zh-divider); border-radius:4px; }
.samples .used { min-height:8px; background:color-mix(in srgb,var(--zh-accent) 66%,var(--zh-panel)); }
.samples .peak { background:var(--zh-accent); }
.scale { color:var(--zh-muted); font-size:12px; font-weight:400; }
</style>
