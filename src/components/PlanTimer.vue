<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { clock, duration } from '../utils/planTime'
import { askConfirm } from '../composables/useConfirmDialog'
import TodoGlyph from './TodoGlyph.vue'
import ZhIcon from './ZhIcon.vue'
import TimeOptions from './TimeOptions.vue'
import type { TimerMode } from '../types'

const store = useZhijiStore()
const { activeTimer: t, timerPanel: panel, timerElapsedSeconds: elapsed, isTimerDuePromptVisible: due,
  timerRemainingSeconds: remaining, timerOvertimeSeconds: overtime, timerTargetSeconds: target, todayStr: today } = store
const setup = computed(() => panel.value === 'setup')
const finish = computed(() => panel.value === 'finish')
const plan = computed(() => setup.value ? store.timerPlan.value : store.activePlan.value)
const day = computed(() => store.liveSession.value?.date ?? today.value)
const total = computed(() => plan.value ? store.planSeconds(plan.value.id, day.value) : store.todayFocusSeconds.value)
const mode = ref<TimerMode>('stopwatch')
const minutes = ref(25)
const goal = computed(() => (plan.value?.timing?.goalMinutes ?? 0) * 60)
const left = computed(() => Math.max(0, goal.value - total.value))
const useLeft = ref(false)
const hasLeft = computed(() => mode.value === 'countdown' && left.value > 0 && left.value < goal.value)
const seconds = computed(() => useLeft.value && hasLeft.value ? left.value : minutes.value * 60)
const invalid = computed(() => mode.value === 'countdown' && !(useLeft.value && hasLeft.value) &&
  (!Number.isInteger(minutes.value) || minutes.value < 1 || minutes.value > 1440))
const countdown = computed(() => setup.value ? mode.value === 'countdown' : t.value.mode === 'countdown')
const display = computed(() => {
  if (setup.value) return clock(countdown.value && !invalid.value ? seconds.value : 0)
  if (finish.value || !countdown.value) return clock(elapsed.value)
  return overtime.value ? '+' + clock(overtime.value) : clock(remaining.value)
})
const progress = computed(() => {
  if (setup.value) return countdown.value ? 1 : 0
  if (countdown.value) return finish.value || overtime.value ? 1 : remaining.value / target.value
  return goal.value ? Math.min(1, total.value / goal.value) : (elapsed.value % 60) / 60
})
const canCheck = computed(() => plan.value && !plan.value.completedDates[day.value] &&
  store.isTodoHabitScheduledOnDate(plan.value, day.value))
const auto = computed(() => plan.value?.timing?.autoCheck && goal.value && total.value >= goal.value)
const available = computed(() => store.getTodoHabitsForDate(today.value).filter(item => item.timing && !item.endedManually))
const choosing = ref(false)
watch([panel, store.timerPlan], ([value]) => {
  choosing.value = false
  if (value !== 'setup') return
  mode.value = plan.value?.timing?.mode ?? 'countdown'
  minutes.value = plan.value?.timing?.goalMinutes || 25
  useLeft.value = true
}, { immediate: true })
function start() {
  if (invalid.value) return
  if (store.startTimer({
    todoId: plan.value?.id, taskText: plan.value?.title, mode: mode.value,
    targetMinutes: Math.ceil(seconds.value / 60), targetSeconds: seconds.value
  })) panel.value = 'running'
}
async function discard() {
  if (await askConfirm({title:'放弃本次计时', message:'本次用时将不会保存。', confirmText:'放弃', tone:'danger'})) store.resetTimer()
}
</script>

<template>
  <Teleport to="body">
    <div v-if="store.isTimerActive.value && !panel" class="plan-mini">
      <button class="jump" @click="store.openTimer()"><span>{{ t.activeTaskText }}</span><b>{{ display }}</b></button>
      <button :aria-label="t.running ? '暂停计时' : '继续计时'" @click="store.toggleStartOrPauseTimer()"><ZhIcon :name="t.running ? 'pause' : 'play'"/></button>
      <button aria-label="结束计时" @click="store.settleTimer()"><ZhIcon name="stop"/></button>
    </div>
    <div v-if="panel" class="todo-shade time-shade" @click.self="panel = null" @keydown.esc="panel = null">
      <section class="todo-dialog timer" role="dialog" aria-modal="true" aria-label="计时">
        <header>
          <button aria-label="收起计时" @click="panel = null"><ZhIcon name="chevron-down"/></button>
          <strong>{{ finish ? '本次用时' : setup ? '开始计时' : countdown ? '倒计时' : '正计时' }}</strong>
          <button v-if="setup && available.length" @click="choosing = !choosing">{{ choosing ? '返回' : '关联' }}</button>
        </header>
        <div v-if="choosing" class="plan-list">
          <h2>选择今日计划</h2>
          <button @click="store.timerPlan.value = null; choosing = false"><ZhIcon name="timer"/>自由计时</button>
          <button v-for="option in available" :key="option.id" @click="store.timerPlan.value = option; choosing = false">
            <TodoGlyph :icon="option.icon"/>{{ option.title }}
          </button>
        </div>
        <template v-else>
        <div class="subject">
          <span v-if="plan" :style="{ background: plan.color + '20' }"><TodoGlyph :icon="plan.icon"/></span>
          <h2>{{ plan?.title ?? (setup ? '自由计时' : t.activeTaskText) }}</h2>
        </div>
        <div class="ring">
          <svg viewBox="0 0 240 240" aria-hidden="true">
            <circle cx="120" cy="120" r="114"/>
            <circle cx="120" cy="120" r="114" pathLength="100" stroke-dasharray="100" :stroke-dashoffset="100 * (1 - progress)"/>
          </svg>
          <b>{{ display }}</b>
          <small>{{ finish ? '有效用时' : setup ? countdown ? '倒计时' : '正计时' : due ? '时间到，已暂停' : t.paused ? '已暂停' : overtime ? '超时计时中' : '正在计时' }}</small>
        </div>
        <p>{{ day === today ? '今日累计' : day }} <strong>{{ duration(total) }}</strong>
          <template v-if="goal"> · 目标 {{ duration(goal) }}</template>
        </p>
        <div class="controls">
          <template v-if="setup">
            <TimeOptions v-model:mode="mode" v-model:minutes="minutes" setup @update:minutes="useLeft = false"/>
            <button v-if="hasLeft" class="secondary" :aria-pressed="useLeft" @click="useLeft = !useLeft">
              {{ useLeft ? '✓ ' : '' }}继续今日目标 · 剩余 {{ duration(left) }}
            </button>
            <button class="primary" :disabled="invalid" @click="start">{{ invalid ? '请设置 1 至 1440 分钟' : '开始计时' }}</button>
          </template>
          <template v-else-if="finish">
            <button v-if="canCheck && elapsed" class="primary" @click="store.finishTimerSession(true)">保存并{{ plan?.kind === 'habit' ? '打卡' : '完成' }}</button>
            <button v-if="!auto || !canCheck || !elapsed" :class="canCheck && elapsed ? 'secondary' : 'primary'" @click="store.finishTimerSession()">{{ elapsed ? '仅保存用时' : '结束（不足一秒）' }}</button>
            <button class="plain" @click="panel = 'running'">返回计时</button>
            <button v-if="elapsed" class="plain danger" @click="discard">放弃本次记录</button>
          </template>
          <template v-else>
            <p v-if="countdown">本次已用 {{ duration(elapsed) }}</p>
            <div class="actions">
              <button class="secondary" @click="store.settleTimer()"><ZhIcon name="stop" :size="16"/> 结束</button>
              <button class="primary" @click="store.toggleStartOrPauseTimer()"><ZhIcon :name="t.running ? 'pause' : 'play'" :size="16"/>{{ t.running ? '暂停' : due ? '继续加时' : '继续' }}</button>
            </div>
          </template>
        </div>
        </template>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.time-shade { z-index: calc(var(--zh-z-modal) + 1); }
.timer { width: min(94vw, 418px); text-align:center; font-size:15px; font-variant-numeric:tabular-nums; }
header { display:grid; grid-template-columns: 48px 1fr 48px; align-items:center; }
header button { height:40px; display:grid; place-items:center; color:var(--zh-muted); }
.plan-list { display:grid; margin-top:20px; gap:10px; }
.plan-list button { display:flex; align-items:center; gap:12px; background:var(--zh-field); border-radius:14px; text-align:left; padding:16px; overflow-wrap:anywhere; }
.subject { display:flex; justify-content:center; align-items:center; gap:10px; margin:18px auto; }
.subject span { flex:none; display:grid; place-items:center; width:40px; height:40px; border-radius:50%; font-size:22px; }
h2 { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.ring { position:relative; width:min(63vw, 30dvh, 254px); aspect-ratio:1; margin:22px auto; display:flex; flex-direction:column; justify-content:center; align-items:center; gap:8px; }
.ring svg { position:absolute; inset:0; width:100%; fill:none; stroke:var(--zh-accent-soft); stroke-width:7; transform:rotate(-90deg); }
.ring circle + circle { stroke:var(--zh-accent); stroke-linecap:round; }
.ring b { font-size:min(9vw,4.5dvh,38px); font-weight:600; letter-spacing:-.04em; }
p, small { color:var(--zh-muted); font-size:14px; }
p strong, .jump b { color:var(--zh-accent-deep); }
.controls { margin:24px auto 0; display:grid; gap:12px; max-width:350px; }
.actions { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
.primary,.secondary,.plain { display:flex; align-items:center; justify-content:center; gap:8px; height:48px; border-radius:16px; font-weight:600; }
.primary { background:var(--zh-accent); color:var(--zh-on-accent); }
.primary:disabled { opacity:.55; }
.secondary { background:var(--zh-field); }
.secondary[aria-pressed=true] { background:var(--zh-accent-soft); color:var(--zh-accent-deep); }
.plain { height:36px; color:var(--zh-muted); font-weight:400; }
.danger { color:var(--zh-danger); }
.plan-mini { display:none; }
@media(max-width:768px) {
 .timer { width:100%; max-height:100dvh; height:100dvh; border-radius:0; background:linear-gradient(var(--zh-accent-soft),transparent 45%),var(--zh-panel); padding:calc(12px + env(safe-area-inset-top)) 22px calc(22px + env(safe-area-inset-bottom)); }
 .subject { margin-top:4dvh; }
 .ring { margin:4dvh auto; }
 .controls { margin-top:5dvh; }
 .plan-mini { position:fixed; display:flex; align-items:center; z-index:19; left:16px; right:76px; bottom:calc(80px + env(safe-area-inset-bottom)); padding:4px 6px 4px 14px; background:var(--zh-panel); border-radius:24px; border:1px solid var(--zh-border); box-shadow:var(--zh-shadow-sm); }
 .plan-mini button { display:flex; justify-content:center; align-items:center; background:none; padding:0; width:38px; height:40px; color:var(--zh-accent-deep); border:none; }
 .plan-mini .jump { flex:1; min-width:0; gap:8px; margin-right:5px; font-size:14px; font-variant-numeric:tabular-nums; }
 .jump span { flex:1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; text-align:left; color:var(--zh-ink); }
 :global(body:has(.todo-sub) .plan-mini) { bottom:calc(10px + env(safe-area-inset-bottom)); right:16px; }
 :global(body:has(.plan-mini) .todo-sub .todo-scroll) { padding-bottom:76px; }
 :global(html.mobile-kb-open .plan-mini) { display:none; }
}
</style>
