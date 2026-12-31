<script setup lang="ts">
import { computed } from 'vue'
import type { FocusSessionLog } from '../types'
import { useZhijiStore } from '../store/useZhijiStore'
import { askConfirm } from '../composables/useConfirmDialog'
import { formatDateTimeShort, formatDurationExact } from '../utils/date'

const store=useZhijiStore()
const current=computed(()=>store.overlaps.value[0])
function time(row:FocusSessionLog) {
  const start=formatDateTimeShort(row.startedAt)
  const end=formatDateTimeShort(row.endedAt)
  return start+' – '+(start.slice(0,10)===end.slice(0,10) ? end.slice(11) : end)
}
async function resolve(both:boolean) {
  const row=current.value
  if (!row) return
  const strategy=both ? 'keep-both' : row.exact ? 'mark-deduped' : 'discard-overlap'
  const duration=both ? row.log.effectiveSeconds : row.exact ? row.seconds : 0
  if (!await askConfirm({
    title:both ? '这些用时分别计入？' : duration ? '扣除重叠用时？' : '这条记录不计用时？',
    message:'「'+row.log.taskText+'」将计入 '+formatDurationExact(duration)+'。保留原有的成果、下一步和打卡状态。',
    confirmText:'确认更新'
  })) return
  store.resolveFocusSessionConflict(row.signature,strategy)
}
</script>

<template>
  <section v-if="current" class="overlap-review zh-card" aria-label="重叠用时核对">
    <header>有 {{ store.overlaps.value.length }} 条用时需要核对</header>
    <div class="item" v-for="row in current.prior" :key="row.id">
      <b>{{ row.taskText }}</b>
      <span>{{ time(row) }} · 已计入 {{ formatDurationExact(row.effectiveSeconds) }}</span>
    </div>
    <div class="item">
      <b>{{ current.log.taskText }}</b>
      <span>{{ time(current.log) }} · {{ formatDurationExact(current.log.effectiveSeconds) }} 暂未计入</span>
    </div>
    <p v-if="current.exact">与已计入的工作重叠 {{ formatDurationExact(current.log.effectiveSeconds-current.seconds) }}。暂停期间不算重叠。</p>
    <p v-else>旧记录缺少暂停位置，无法准确扣除。请核对是否为同一次工作。</p>
    <div class="choices">
      <button class="zh-btn-primary" @click="resolve(false)">{{ current.exact && current.seconds ? '只计剩余 '+formatDurationExact(current.seconds) : '后者不计时' }}</button>
      <button class="zh-btn-soft" @click="resolve(true)">{{ current.prior.length>1 ? '全部计入' : '两条都计入' }}</button>
    </div>
  </section>
</template>

<style scoped>
.overlap-review { padding:18px; display:grid; gap:12px; overflow-wrap:anywhere; }
header { font-weight:650; color:var(--zh-accent-deep); }
.item { display:grid; gap:4px; font-size:15px; }
.item span,p { font-size:13px; line-height:1.6; color:var(--zh-muted); margin:0; }
.choices { display:flex; gap:8px; flex-wrap:wrap; }
.choices button { min-height:44px; }
</style>
