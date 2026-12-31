<script setup lang="ts">
import { computed } from 'vue'
import { clock } from '../utils/planTime'
import { useZhijiStore } from '../store/useZhijiStore'
import { syncState, timerOffer as offer } from '../services/sync/autoSyncEngine'
import { receiveTimer, retryTransfer, transferring } from '../services/sync/timerTransfer'

const store=useZhijiStore()
const pending=store.timerTransfer
const mine=computed(()=>offer.value?.sender===syncState.cloud.value?.deviceId)
</script>

<template>
  <section v-if="pending || (syncState.active.value && offer)" class="zh-card handoff" aria-label="计时转交">
    <template v-if="pending">
      <div>
        <strong>{{ pending.phase==='send' ? '计时已暂停，等待转交' : '已接收，等待同步确认' }}</strong>
        <small>{{ transferring ? '正在确认…' : '请使用原账号联网重试' }}</small>
      </div>
      <button :disabled="transferring" @click="retryTransfer(store)">重试</button>
    </template>
    <template v-else-if="offer">
      <div>
        <strong>{{ offer.title }}</strong>
        <small>{{ mine ? '等待其他设备接收' : '来自'+(offer.deviceName || '其他设备') }} · 已计时 {{ clock(offer.seconds) }}</small>
      </div>
      <button class="receive-transfer" :disabled="transferring" @click="receiveTimer(store)">{{ mine ? '取回计时' : '接收计时' }}</button>
    </template>
  </section>
</template>

<style scoped>
.handoff { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:16px 18px; }
.handoff div { min-width:0; display:grid; gap:5px; }
strong { font-size:16px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
small { font-size:13px; color:var(--zh-muted); overflow-wrap:anywhere; }
button { flex:none; min-height:44px; padding:0 16px; border:0; border-radius:24px; background:var(--zh-accent-soft); color:var(--zh-accent-deep); font-weight:600; }
button:hover { background:var(--zh-accent-soft-hover); }
button:disabled { opacity:.6; }
</style>
