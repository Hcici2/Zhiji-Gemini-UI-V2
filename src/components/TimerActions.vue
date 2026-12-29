<script setup lang="ts">
import ZhIcon from './ZhIcon.vue'
import { useZhijiStore } from '../store/useZhijiStore'

defineProps<{ compact?: boolean }>()
const store = useZhijiStore()
const { activeTimer, isTimerDuePromptVisible: due } = store
</script>

<template>
  <div v-if="store.isTimerActive.value" class="timer-actions" :class="{ compact }">
    <button type="button" class="toggle" @click="store.toggleStartOrPauseTimer()">
      <ZhIcon :name="activeTimer.running ? 'pause' : 'play'" :size="14"/>
      {{ activeTimer.running ? '暂停' : due ? '继续加时' : '继续' }}
    </button>
    <button type="button" class="end" title="结束计时并查看本次用时" @click="store.settleTimer()">
      <ZhIcon name="stop" :size="14"/>结束
    </button>
  </div>
</template>

<style scoped>
.timer-actions { display:flex; gap:8px; align-items:center; }
.timer-actions button {
  flex:1; display:inline-flex; align-items:center; justify-content:center; gap:5px;
  padding:0 12px; height:36px; border:1px solid transparent; border-radius:11px;
  font-size:13px; font-weight:600; white-space:nowrap;
}
.toggle { background:var(--zh-accent); color:var(--zh-on-accent); }
.toggle:hover { background:var(--zh-accent-hover); }
.timer-actions .end { background:var(--zh-panel); border-color:var(--zh-border); color:var(--zh-ink-secondary); }
.end:hover { color:var(--zh-danger); background:var(--zh-field); }
.compact { gap:4px; }
.compact button { height:30px; padding:0 9px; font-size:12px; border-radius:99px; }
.compact .toggle { background:transparent; color:var(--zh-accent-deep); }
.compact .toggle:hover { background:var(--zh-accent-soft-hover); }
</style>
