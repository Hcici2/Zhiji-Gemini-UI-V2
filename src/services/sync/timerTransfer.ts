import { ref } from 'vue'
import type { ActiveTimerState } from '../../types'
import { askConfirm } from '../../composables/useConfirmDialog'
import { authedFetch, getSavedCloudSession } from '../api/zhijiApiClient'
import { safeClone } from '../storageService'
import { supportsContinuity, syncNow, syncState, timerOffer } from './autoSyncEngine'
import { isExample, type Store } from './records'

type Pending = NonNullable<Store['timerTransfer']['value']>
type Identity = Pick<Pending,'owner'|'device'>
export const transferring = ref(false)

function identity():Identity {
  const session=getSavedCloudSession()
  const owner=syncState.index.value?.owner
  if (!syncState.active.value || !session || !owner ||
      owner!==JSON.stringify([session.serverUrl,session.user.id]) || session.deviceId!==syncState.cloud.value?.deviceId)
    throw new Error('请登录原账号并开启个人空间同步')
  return {owner,device:session.deviceId}
}

function verify(expected:Identity) {
  const actual=identity()
  if (actual.owner!==expected.owner || actual.device!==expected.device) throw new Error('请切回发起转交时的账号和设备')
}

async function post(expected:Identity,action:'offer'|'claim'|'ack',id:string,timer?:ActiveTimerState) {
  verify(expected)
  const controller = new AbortController()
  const timeout = window.setTimeout(()=>controller.abort(),20000)
  try {
    const {res}=await authedFetch('/api/v1/timer-transfer',{
      method:'POST',body:JSON.stringify({action,id,timer}),signal:controller.signal
    })
    const data=await res.json()
    verify(expected)
    if (res.ok && data.ok) return data
    if ((res.status===409 && data.error==='TRANSFER_UNAVAILABLE') || (res.status===400 && data.error==='INVALID_TIMER')) return null
    throw new Error('服务未确认，请检查同步服务版本并重试')
  } finally { window.clearTimeout(timeout) }
}

async function run(store:Store, operation:()=>Promise<void>) {
  if (transferring.value) return
  transferring.value=true
  try { await operation() }
  catch (error) {
    store.showToast(error instanceof Error && !(error instanceof TypeError || error instanceof DOMException)
      ? error.message : '转交尚未确认，请联网后在「今天」重试','warning')
  } finally {
    store.claimingTimer.value=false
    transferring.value=false
    void syncNow()
  }
}

// 发送和接收均先把可重试凭据与计时状态写到同一份本机记录，再让服务器确认。
async function confirmPending(store:Store) {
  const pending=store.timerTransfer.value
  if (!pending || !store.persistWorkspace()) return
  if (pending.phase==='send') {
    const ok=await post(pending,'offer',pending.id,pending.timer)
    if (!ok) {
      store.activeTimer.value=pending.timer
      store.timerPanel.value='running'
      store.showToast('未能转交，计时已留在本机暂停。请检查是否有待接收的计时','warning')
    } else store.showToast('已提交转交，可在另一台设备的「今天」接收')
  } else {
    if (!await post(pending,'ack',pending.id)) throw new Error('计时已在本机保存，待确认接收')
  }
  store.timerTransfer.value=undefined
  store.persistWorkspace()
}

export function retryTransfer(store:Store) {
  return run(store,()=>confirmPending(store))
}

export function canSendTimer(store:Store) {
  const plan=store.activePlan.value
  return supportsContinuity.value && syncState.active.value && store.isTimerActive.value && !store.timerTransfer.value && !timerOffer.value &&
    (!store.activeTimer.value.todoId || (plan && !isExample('todo_habit',plan.id) && (!plan.sourceNote || plan.sourceNote.workspace==='local')))
}

export function sendTimer(store:Store) {
  return run(store,async()=>{
    if (!canSendTimer(store)) return
    const account=identity()
    const started=store.activeTimer.value.sessionStartedAt
    if (!await askConfirm({title:'转到其他设备',message:'本机会暂停计时。请在另一台设备的「今天」接收，再点继续。中间的等待时间不计入用时。',confirmText:'暂停并转交'})) return
    verify(account)
    if (!canSendTimer(store) || store.activeTimer.value.sessionStartedAt!==started) return
    const id=crypto.randomUUID()
    store.pauseTimer()
    const timer=safeClone(store.activeTimer.value)
    store.timerTransfer.value={...account,phase:'send',id,timer}
    store.resetTimer()
    if (!store.persistWorkspace()) {
      store.timerTransfer.value=undefined
      store.activeTimer.value=timer
      store.timerPanel.value='running'
      return
    }
    if (store.activePage.value==='focus') store.navigateTo('home')
    await confirmPending(store)
  })
}

export function receiveTimer(store:Store) {
  return run(store,async()=>{
    const offer=timerOffer.value
    if (!offer || store.timerTransfer.value) return
    const account=identity()
    if (store.isTimerActive.value) throw new Error('请先结束本机计时，再接收另一段计时')
    if (offer.todoId && !store.todoHabits.value.some(t=>t.id===offer.todoId) && offer.sender!==account.device)
      throw new Error('计划尚未同步，请稍后再接收，或在原设备取回')
    if (store.focusSessions.value.some(t=>t.id==='fs-'+offer.startedAt)) throw new Error('本机已有该计时记录')
    store.claimingTimer.value=true
    const data=await post(account,'claim',offer.id)
    if (!data) {
      timerOffer.value=null
      throw new Error('这段计时已被接收')
    }
    const timer:ActiveTimerState=data.timer
    if (!timer?.paused || timer.running || timer.sessionStartedAt!==offer.startedAt || store.isTimerActive.value)
      throw new Error('接收状态已变化，请稍后重试')
    store.activeTimer.value=timer
    store.timerTransfer.value={...account,id:offer.id,phase:'receipt'}
    if (!store.persistWorkspace()) {
      store.timerTransfer.value=undefined
      store.resetTimer()
      return
    }
    store.claimingTimer.value=false
    timerOffer.value=null
    store.timerPanel.value='running'
    await confirmPending(store)
  })
}
