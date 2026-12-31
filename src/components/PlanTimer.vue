<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { clock, duration } from '../utils/planTime'
import { askConfirm } from '../composables/useConfirmDialog'
import { canSendTimer, sendTimer, transferring } from '../services/sync/timerTransfer'
import TodoGlyph from './TodoGlyph.vue'
import ZhIcon from './ZhIcon.vue'
import TimeOptions from './TimeOptions.vue'
import TimerOverview from './TimerOverview.vue'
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
const available = computed(() => store.getTodoHabitsForDate(today.value).filter(item => !item.endedManually))
const choosing = ref(false)
const dialog = ref<HTMLElement>()
let opener: HTMLElement | null = null
watch(panel, async (value, previous) => {
  if (!previous && document.activeElement instanceof HTMLElement) opener = document.activeElement
  await nextTick()
  if (value) dialog.value?.focus({ preventScroll:true })
  else opener?.focus({ preventScroll:true })
})
function handleKey(event: KeyboardEvent) {
  if (event.key === 'Tab') {
    const nodes = Array.from(dialog.value?.querySelectorAll<HTMLElement>('button:enabled, input:enabled, textarea:enabled') ?? [])
      .filter(el => el.getClientRects().length)
    const first = nodes[0], last = nodes[nodes.length - 1]
    if (event.shiftKey && (event.target === first || event.target === dialog.value)) {
      event.preventDefault()
      last?.focus()
    } else if (!event.shiftKey && event.target === last) {
      event.preventDefault()
      first?.focus()
    }
  }
  if (event.code === 'Space' && event.target === dialog.value && panel.value === 'running') {
    event.preventDefault()
    if (!event.repeat) store.toggleStartOrPauseTimer()
  }
}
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
    <div v-if="store.isTimerActive.value && !panel && store.activePage.value !== 'home'" class="plan-mini">
      <button class="jump" @click="store.openTimer()"><span>{{ t.activeTaskText }}</span><b>{{ display }}</b></button>
      <button :aria-label="t.running ? '暂停计时' : '继续计时'" @click="store.toggleStartOrPauseTimer()"><ZhIcon :name="t.running ? 'pause' : 'play'"/></button>
      <button aria-label="结束计时" @click="store.settleTimer()"><ZhIcon name="stop"/></button>
    </div>
    <div v-if="panel" class="todo-shade time-shade" @click.self="panel = null" @keydown.esc.stop="panel = null">
      <section ref="dialog" class="todo-dialog timer" role="dialog" aria-modal="true" aria-label="计时"
        tabindex="-1" @keydown="handleKey" :class="{ choosing, setup, finish }">
        <header>
          <button aria-label="收起计时" title="收起计时 (Esc)" @click="panel = null">
            <ZhIcon name="chevron-down"/><span class="desktop">{{ setup ? '关闭' : '收起' }}</span>
          </button>
          <strong>{{ finish ? '本次用时' : setup ? '开始计时' : countdown ? '倒计时' : '正计时' }}</strong>
          <button class="mobile" v-if="setup && available.length" @click="choosing = !choosing">{{ choosing ? '返回' : '关联' }}</button>
        </header>
        <div class="clock-face">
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
        </div>
        <aside v-if="setup" class="settings">
          <div class="plan-list">
            <h2>选择今日计划</h2>
            <div class="links">
              <button :aria-pressed="!plan" @click="store.timerPlan.value = null; choosing = false">
                <ZhIcon name="timer"/><span>自由计时</span><ZhIcon v-if="!plan" name="check" :size="16"/>
              </button>
              <button v-for="option in available" :key="option.id" :aria-pressed="plan?.id === option.id"
                @click="store.timerPlan.value = option; choosing = false">
                <TodoGlyph :icon="option.icon"/><span class="option-name">{{ option.title }}</span>
                <ZhIcon v-if="plan?.id === option.id" name="check" :size="16"/>
              </button>
            </div>
            <p v-if="!available.length" class="plan-hint">今天没有安排，可以直接开始自由计时。</p>
          </div>
          <div class="configuration">
            <h2 class="desktop">计时方式</h2>
            <TimeOptions v-model:mode="mode" v-model:minutes="minutes" setup @update:minutes="useLeft = false"/>
            <button v-if="hasLeft" class="secondary" :aria-pressed="useLeft" @click="useLeft = !useLeft">
              {{ useLeft ? '✓ ' : '' }}继续今日目标 · 剩余 {{ duration(left) }}
            </button>
          </div>
        </aside>
        <aside v-else-if="finish && elapsed" class="settings notes">
          <label>本次成果
            <textarea v-model="t.outcome" class="zh-input" rows="2" maxlength="600" placeholder="做完了什么？（选填）"/>
          </label>
          <label>下一步
            <textarea v-model="t.nextStep" class="zh-input" rows="2" maxlength="300" placeholder="下次从哪里继续？（选填）"/>
          </label>
          <p v-if="store.storageError.value" role="alert">本机保存失败。输入保留在当前页面，请释放空间后重试。</p>
        </aside>
        <TimerOverview v-else class="desktop"/>
        <div class="controls">
          <button v-if="setup" class="primary" :disabled="invalid" @click="start"><ZhIcon name="play" :size="16"/>{{ invalid ? '请设置 1 至 1440 分钟' : '开始计时' }}</button>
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
            <button v-if="canSendTimer(store)" class="plain transfer" :disabled="transferring" @click="sendTimer(store)">转到其他设备</button>
            <small class="desktop key-tip"><kbd>Space</kbd> 暂停 / 继续　<kbd>Esc</kbd> 收起</small>
          </template>
        </div>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.time-shade { z-index: calc(var(--zh-z-modal) + 1); }
.timer { text-align:center; font-size:15px; font-variant-numeric:tabular-nums; outline:none; }
header { display:grid; grid-template-columns: 48px 1fr 48px; align-items:center; }
header button { height:40px; display:grid; place-items:center; color:var(--zh-muted); }
.plan-list,.links,.configuration { display:grid; gap:10px; }
.links { overflow:auto; }
.plan-list button { display:flex; align-items:center; gap:12px; background:var(--zh-field); border-radius:14px; text-align:left; padding:16px; overflow-wrap:anywhere; }
.plan-list button[aria-pressed=true] { background:var(--zh-accent-soft); color:var(--zh-accent-deep); font-weight:600; }
.links button span:last-of-type { flex:1; }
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
.notes label { display:grid; gap:7px; font-size:14px; text-align:left; font-weight:600; }
.notes textarea.zh-input { min-height:72px; resize:vertical; font-weight:400; }
.notes [role=alert] { color:var(--zh-danger); }
.plan-mini { display:none; }
@media(min-width:769px) {
 .timer {
   display:grid;
   width:min(864px, 94vw);
   max-height:calc(100dvh - 32px);
   grid-template-columns:minmax(0, 1.18fr) minmax(0,1fr);
   grid-template-rows:auto 1fr auto;
   grid-template-areas:"head head" "face side" "controls side";
   background:linear-gradient(145deg,var(--zh-accent-soft),var(--zh-panel) 68%);
   padding:0;
 }
 header { grid-area:head; display:flex; flex-direction:row-reverse; justify-content:space-between; padding:10px 24px; background:var(--zh-panel); border-bottom:1px solid var(--zh-divider); }
 header strong { display:flex; align-items:center; gap:10px; font-size:16px; }
 header strong::before { content:''; width:9px; height:9px; background:var(--zh-accent); border-radius:50%; }
 header button { display:flex; align-items:center; gap:5px; font-size:13px; }
 header .mobile { display:none; }
 .clock-face { grid-area:face; align-self:center; padding:12px 24px; min-width:0; }
 .ring { width:clamp(205px,32dvh,268px); margin:16px auto; }
 .ring b { font-size:clamp(31px,4.9dvh,41px); }
 .ring::before { content:''; position:absolute; inset:6%; border-radius:50%; background:repeating-conic-gradient(var(--zh-accent-ring) 0 1deg, transparent 1deg 6deg); mask:radial-gradient(closest-side,transparent 94%,black 95%); }
 .ring svg { stroke:var(--zh-accent-ring); stroke-width:5; }
 .subject { margin:6px auto 12px; }
 .subject h2 { font-size:20px; }
 .timer :deep(.timer-overview), .settings { grid-area:side; background:var(--zh-panel); border-left:1px solid var(--zh-divider); padding:clamp(20px,3.4dvh,32px) 28px; }
 .settings { display:flex; flex-direction:column; justify-content:center; gap:24px; text-align:left; }
 .settings h2 { font-size:14px; }
 .plan-hint { font-size:13px; line-height:1.65; }
 .links { max-height:clamp(96px,18dvh,158px); gap:6px; }
 .links button { padding:11px 14px; border-radius:11px; font-size:14px; }
 .configuration .secondary { font-size:13px; height:38px; }
 .controls { grid-area:controls; width:calc(100% - 60px); margin:8px auto 26px; gap:10px; }
 .primary,.secondary { height:44px; border-radius:13px; }
 .key-tip { font-size:12px; margin-top:6px; }
 kbd { font-family:inherit; background:var(--zh-panel); border:1px solid var(--zh-border); border-radius:5px; padding:1px 5px; }
 .primary:hover { background:var(--zh-accent-hover); }
 .secondary:hover, .links button:hover, header button:hover { color:var(--zh-accent-deep); background:var(--zh-accent-soft-hover); }
 .plain:hover { text-decoration:underline; }
 .plain { height:26px; font-size:13px; }
}
@media(max-width:768px) {
 .timer .desktop, .timer:not(.choosing) .plan-list, .choosing .clock-face, .choosing .configuration, .choosing .controls { display:none; }
 .settings { margin:5dvh auto 0; max-width:350px; }
 .setup .controls { margin-top:12px; }
 .timer { width:100%; max-height:100dvh; height:100dvh; border-radius:0; background:linear-gradient(var(--zh-accent-soft),transparent 45%),var(--zh-panel); padding:calc(12px + env(safe-area-inset-top)) 22px calc(22px + env(safe-area-inset-bottom)); }
 .subject { margin-top:4dvh; }
 .ring { margin:4dvh auto; }
 .controls { margin-top:5dvh; }
 .finish .ring { width:min(44vw,20dvh); margin:12px auto; }
 .finish .ring b { font-size:min(6.5vw,3.3dvh); }
 .finish .subject { margin:8px auto; }
 .finish .controls { margin-top:16px; gap:8px; }
 .finish .notes { display:grid; gap:12px; margin:16px auto 0; }
 .finish .notes textarea.zh-input { min-height:58px; padding:8px 12px; }
 .plan-mini { position:fixed; display:flex; align-items:center; z-index:19; left:16px; right:16px; bottom:calc(80px + env(safe-area-inset-bottom)); padding:4px 6px 4px 14px; background:var(--zh-panel); border-radius:24px; border:1px solid var(--zh-border); box-shadow:var(--zh-shadow-sm); }
 .plan-mini button { display:flex; justify-content:center; align-items:center; background:none; padding:0; width:var(--m-touch); height:var(--m-touch); color:var(--zh-accent-deep); border:none; }
 .plan-mini .jump { flex:1; min-width:0; gap:8px; margin-right:5px; font-size:14px; font-variant-numeric:tabular-nums; }
 .jump span { flex:1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; text-align:left; color:var(--zh-ink); }
 :global(body:has(.todo-sub) .plan-mini) { bottom:calc(10px + env(safe-area-inset-bottom)); right:16px; }
 :global(body:has(.plan-mini) .todo-sub .todo-scroll) { padding-bottom:76px; }
 :global(html.mobile-kb-open .plan-mini) { display:none; }
}
</style>
