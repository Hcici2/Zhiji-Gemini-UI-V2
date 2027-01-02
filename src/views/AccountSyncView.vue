<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import ZhIcon from '../components/ZhIcon.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { askConfirm } from '../composables/useConfirmDialog'
import { WORKSPACE_OPTIONS } from '../store/useKnowledgeWorkspace'
import { resolveSyncConflict, setSyncEnabled, syncNow, syncState } from '../services/sync/autoSyncEngine'
import { collections, type Kind, type Row } from '../services/sync/records'
import type { KnowledgeNote } from '../types'
import {
  checkServerHealth, detectDefaultDeviceName, fetchCloudDevices, getSavedServerUrl, loginCloudAccount,
  logoutCloudAccount, registerCloudAccount, revokeCloudDevice, type CloudDeviceItem
} from '../services/api/zhijiApiClient'

const store = useZhijiStore()
const { cloud:cloudSession, connected, active, busy, summary, failure, changes, index, blocked, conflicts } = syncState
const local = computed(()=>store.currentWorkspace.value === 'local')
const serverUrl = ref(getSavedServerUrl())
const serverHealthText = ref('')
const authMode = ref<'login' | 'register'>('login')
const authEmail = ref('')
const authPassword = ref('')
const authDisplayName = ref('')
const authDeviceName = ref(detectDefaultDeviceName())
const authBusy = ref(false)
const cloudDevices = ref<CloudDeviceItem[]>([])
const serverOpen = ref(false)
async function handleCheckServer() {
  if (!validServer()) return
  serverHealthText.value = '检测中…'
  const res = await checkServerHealth(serverUrl.value)
  if (res.ok) {
    serverHealthText.value = `服务正常（v${res.version} · ${res.dbDriver}）`
    store.showToast('同步服务器连接正常', 'success')
  } else {
    serverHealthText.value = `连接失败：${res.error}`
    store.showToast(`无法连接服务器：${res.error}`, 'error')
  }
}

async function refreshCloudDevices() {
  if (!cloudSession.value) return
  try {
    cloudDevices.value = await fetchCloudDevices()
  } catch (err) {
    store.showToast(err instanceof Error ? err.message : '获取设备列表失败', 'warning')
  }
}

async function handleCloudAuthSubmit() {
  if (!authEmail.value.trim() || !authPassword.value) {
    store.showToast('请填写邮箱与密码', 'warning')
    return
  }
  if (!validServer()) return
  authBusy.value = true
  try {
    const session =
      authMode.value === 'register'
        ? await registerCloudAccount({
            serverUrl: serverUrl.value,
            email: authEmail.value,
            password: authPassword.value,
            displayName: authDisplayName.value || authEmail.value.split('@')[0],
            deviceName: authDeviceName.value
          })
        : await loginCloudAccount({
            serverUrl: serverUrl.value,
            email: authEmail.value,
            password: authPassword.value,
            deviceName: authDeviceName.value
          })
    authPassword.value = ''
    await refreshCloudDevices()
    store.showToast(
      authMode.value === 'register'
        ? `注册并登录成功：${session.user.displayName}`
        : `欢迎回来，${session.user.displayName}`,
      'success'
    )
  } catch (err) {
    store.showToast(err instanceof Error ? err.message : '账号认证失败', 'error')
  } finally {
    authBusy.value = false
  }
}

async function handleCloudLogout() {
  const ok = await askConfirm({
    title: '退出云端同步登录',
    message: '退出后将停止与服务器同步，当前本机保存的所有笔记、复盘与待办均完好保留。',
    confirmText: '退出登录'
  })
  if (!ok) return
  await logoutCloudAccount()
  cloudDevices.value = []
  store.showToast('已退出云端同步账号', 'info')
}

async function handleRevokeCloudDevice(dev: CloudDeviceItem) {
  if (dev.isCurrent) return
  const ok = await askConfirm({
    title: '远程撤销设备授权',
    message: `确定撤销「${dev.deviceName}」的云端同步授权吗？该设备将被立即踢下线且无法继续拉取/推送数据。`,
    confirmText: '立即撤销',
    tone: 'danger'
  })
  if (!ok) return
  try {
    await revokeCloudDevice(dev.id)
    await refreshCloudDevices()
    store.showToast(`已远程撤销「${dev.deviceName}」的授权`, 'info')
  } catch (err) {
    store.showToast(err instanceof Error ? err.message : '撤销失败', 'error')
  }
}


function validServer() {
  try {
    const url = new URL(serverUrl.value.trim())
    if ((url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost','127.0.0.1','[::1]'].includes(url.hostname))) &&
        !url.username && !url.password && !url.search && !url.hash) return true
  } catch { /* 在表单中提示 */ }
  serverOpen.value = true
  serverHealthText.value = '请填写 HTTPS 服务地址。本机调试可使用 http://127.0.0.1:8787'
  return false
}
async function toggleSync() {
  if (active.value) return setSyncEnabled(false)
  if (await askConfirm({
    title:'与此账号双向合并？',
    message:'将本机个人知识库、项目、附件信息、阅读进度、收藏及全部计划、历史任务、已保存用时和复盘，与 ' +
      cloudSession.value?.user.email + ' 在 ' + cloudSession.value?.serverUrl + ' 上的记录合并。之后的修改、删除和已同步回收项的恢复或清理会同步。原件上传和计时转交由你手动发起。草稿仅留本机。请确认两台设备使用同一账号。',
    confirmText:'开启同步'
  })) setSyncEnabled(true)
}
function localVersion(key:string) {
  const i = key.indexOf(':')
  return collections(store)[key.slice(0,i) as Kind].find(r=>r.id === key.slice(i+1))
}
function describe(row?:Row|null) {
  if (!row) return '已删除'
  return String(row.title || row.body || row.text || row.taskText || row.name || row.fileName || '无标题').slice(0,90)
}
function differences(key:string,row?:Row|null,other?:Row|null) {
  if (!key.startsWith('note:') || !row || !other) return []
  const note=row as unknown as KnowledgeNote
  const alt=other as unknown as KnowledgeNote
  const lines:string[]=[]
  if (note.title!==alt.title) lines.push('标题 · '+(note.title || '未填写'))
  if (note.project?.next?.text!==alt.project?.next?.text)
    lines.push('下一步 · '+(note.project?.next?.text || '未设置'))
  if (note.body!==alt.body) {
    let i=0
    while (i<note.body.length && note.body[i]===alt.body[i]) i++
    const from=Math.max(i-30,0)
    lines.push('正文 · '+(from?'…':'')+(note.body.slice(from,i+120)||'空')+(note.body.length>i+120?'…':''))
  }
  if (note.project?.closures?.length || alt.project?.closures?.length) {
    const last=note.project?.closures?.slice(-1)[0]
    if (JSON.stringify(note.project?.closures)!==JSON.stringify(alt.project?.closures))
      lines.push(last && !last.reopenedAt ? '已归档 · '+(last.summary || '无回顾') : '进行中')
  }
  if (JSON.stringify(note.attachmentIds)!==JSON.stringify(alt.attachmentIds)) {
    const names=note.attachmentIds.filter(id=>!alt.attachmentIds.includes(id))
      .map(id=>store.attachments.value.find(f=>f.id===id)?.fileName || '未知文件')
    lines.push('附件 · '+note.attachmentIds.length+' 份'+(names.length?'，仅此版有 '+names.join('、'):''))
  }
  if (note.project && alt.project) {
    const otherIds=new Set(alt.project.noteIds)
    const extra=note.project.noteIds.filter(id=>!otherIds.has(id))
    if (extra.length || otherIds.size!==note.project.noteIds.length) {
      const names=extra.slice(0,3).map(id=>{
        const item=store.knowledgeNotes.value.find(n=>n.id===id)
        return item ? store.getNoteDisplayTitle(item).slice(0,60) : '资料暂不可用'
      })
      lines.push('资料 · '+note.project.noteIds.length+' 份'+(names.length?'，仅此版有 '+names.join('、')+(extra.length>3?'…':''):''))
    }
  }
  return lines
}
async function choose(key:string, useRemote:boolean, remote:Row|null) {
  const before = JSON.stringify([localVersion(key),remote])
  const ok = await askConfirm({ title:useRemote ? '采用另一端的版本？' : '保留本机的版本？',
    message:'两端都将使用所选版本。未选中的内容会被替换，若需保留，请先复制。',confirmText:'确认选择' })
  if (!ok) return
  const now = conflicts.value.find(c=>c.key===key)
  if (!now || before !== JSON.stringify([localVersion(key),now.remote]) || busy.value) {
    store.showToast('版本已更新，请重新核对','warning')
    return
  }
  resolveSyncConflict(key,useRemote)
}
onMounted(refreshCloudDevices)
</script>

<template>
  <div class="page-account">
    <header class="page-header"><h1 class="page-title">账号与同步</h1></header>
    <section class="zh-card block-card">
      <div class="row">
        <div class="grow">
          <h2>{{ cloudSession?.user.displayName || '连接另一台设备' }}</h2>
          <p v-if="cloudSession">{{ cloudSession.user.email }} · {{ cloudSession.deviceName }}</p>
          <p v-else>两台设备使用同一服务地址和账号，分别开启同步。只在本机使用时无需登录。</p>
        </div>
        <button v-if="cloudSession" class="zh-btn-soft" :disabled="busy" @click="handleCloudLogout">退出登录</button>
      </div>
      <details :open="serverOpen" @toggle="serverOpen = ($event.target as HTMLDetailsElement).open">
        <summary>同步服务 · {{ serverUrl }}</summary>
        <div class="row server">
          <input v-model="serverUrl" type="url" aria-label="同步服务地址" class="zh-input grow" :disabled="!!cloudSession" @input="serverHealthText = ''"/>
          <button class="zh-btn-soft" @click="handleCheckServer">检测连接</button>
        </div>
        <p v-if="serverHealthText" role="status">{{ serverHealthText }}</p>
        <p>127.0.0.1 指当前设备。实体手机与电脑需要填写双方可访问的同一 HTTPS 地址。</p>
      </details>
      <form v-if="!cloudSession" @submit.prevent="handleCloudAuthSubmit">
        <div class="row">
          <button v-for="mode in (['login','register'] as const)" :key="mode" type="button" class="zh-chip" :class="{active:authMode===mode}" @click="authMode=mode">
            {{ mode==='login' ? '登录' : '注册' }}
          </button>
        </div>
        <div class="fields">
          <input v-model="authEmail" aria-label="邮箱" type="email" required autocomplete="username" class="zh-input" placeholder="邮箱"/>
          <input v-model="authPassword" aria-label="密码" type="password" required minlength="6" :autocomplete="authMode==='login'?'current-password':'new-password'" class="zh-input" placeholder="密码（至少 6 位）"/>
          <input v-if="authMode==='register'" v-model="authDisplayName" aria-label="昵称" class="zh-input" placeholder="昵称（选填）"/>
          <input v-model="authDeviceName" aria-label="设备名称" class="zh-input" placeholder="设备名称"/>
          <button type="submit" class="zh-btn-primary" :disabled="authBusy">{{ authBusy ? '连接中…' : authMode==='login' ? '登录账号' : '注册并登录' }}</button>
        </div>
      </form>
      <template v-else>
        <p v-if="blocked">本机记录已关联其他账号或服务。请退出后使用原账号和原服务地址登录，防止不同账号混用。</p>
        <p v-else-if="!local">当前为旧版独立知识库。切回「本机资料空间」后可继续同步。</p>
        <div v-else class="status">
          <div class="row">
            <div class="grow" aria-live="polite">
              <h2>{{ !active ? '同步已关闭' : busy ? '正在同步…' : failure ? '同步未完成' : changes ? '有修改待同步' : conflicts.length ? '有版本待确认' : !index?.time ? '等待首次同步' : '已同步' }}</h2>
              <p v-if="active && index?.time">上次同步 {{ index.time }} · {{ connected ? '实时连接' : '定期检查' }}</p>
              <p v-if="summary && active">{{ summary }}</p>
            </div>
            <button v-if="active" class="zh-btn-primary sync-now" :disabled="busy" @click="syncNow()">立即同步</button>
            <button :class="active?'zh-btn-soft':'zh-btn-primary'" class="enable-sync" :disabled="busy" @click="toggleSync">{{ active ? '关闭同步' : '开启同步' }}</button>
          </div>
          <p>同步个人资料库、项目、收藏、计划、打卡、已保存用时和复盘。已同步的资料可跨设备恢复。原件按需传输，阅读进度自动同步，计时可暂停并转交。</p>
        </div>
        <p v-if="failure" role="alert">{{ failure }}</p>
      </template>
    </section>
    <section v-if="active && conflicts.length" class="zh-card block-card">
      <h2>待确认的版本 · {{ conflicts.length }}</h2>
      <article v-for="item in conflicts" :key="item.key" class="conflict">
        <strong>{{ item.remote?.project || localVersion(item.key)?.project ? '项目' : item.label }}</strong>
        <div class="fields">
          <div v-for="(row,i) in [localVersion(item.key),item.remote]" :key="i">
            <p>{{ i ? '另一端' : '本机' }} · {{ describe(row) }}</p>
            <p v-for="line in differences(item.key,row,i ? localVersion(item.key) : item.remote)" :key="line" class="difference">{{ line }}</p>
            <details v-if="row"><summary>查看完整记录</summary><pre>{{ JSON.stringify(row,null,2) }}</pre></details>
            <button class="zh-btn-soft" :disabled="busy" @click="choose(item.key,!!i,item.remote)">{{ i ? '采用另一端' : '保留本机' }}</button>
          </div>
        </div>
      </article>
    </section>
    <section v-if="cloudSession" class="zh-card block-card">
      <div class="row">
        <h2 class="grow">登录设备</h2>
        <button class="zh-btn-soft" @click="refreshCloudDevices">刷新</button>
      </div>
      <div v-for="dev in cloudDevices" :key="dev.id" class="row">
        <ZhIcon :name="dev.platform==='android'||dev.platform==='ios'?'smartphone':'monitor'" :size="19"/>
        <div class="grow">
          <strong>{{ dev.deviceName }}{{ dev.isCurrent?' · 本机':'' }}</strong>
          <p>{{ dev.revokedAt ? '已撤销' : (dev.isCurrent ? connected : dev.online) ? '在线' : '上次连接 ' + new Date(dev.lastSeenAt).toLocaleString('zh-CN',{hour12:false}) }}</p>
        </div>
        <button v-if="!dev.isCurrent && !dev.revokedAt" class="zh-btn-soft" @click="handleRevokeCloudDevice(dev)">撤销授权</button>
      </div>
    </section>
    <details class="zh-card block-card" :open="!local">
      <summary>资料空间 · {{ store.currentWorkspaceInfo.value.label }}</summary>
      <p>切换知识库会暂停个人同步。计划、复盘与用时在本机各空间共用，回到个人空间后也会参与同步。</p>
      <div class="spaces">
        <button v-for="w in WORKSPACE_OPTIONS" :key="w.id" class="space" :disabled="busy" :aria-pressed="store.currentWorkspace.value===w.id" @click="store.switchWorkspaceWithGuard(w.id)">
          <strong>{{ w.label }}</strong><p>{{ w.subtitle }} · {{ w.modeLabel }}</p>
        </button>
      </div>
    </details>
  </div>
</template>

<style scoped>
.page-account { display:flex;flex-direction:column;gap:18px;max-width:860px;margin:0 auto;width:100%;color:var(--zh-ink);overflow-wrap:anywhere }
.page-title { font-size:26px;font-weight:700 }
section,form { display:grid;grid-template-columns:minmax(0,1fr);gap:16px }
.block-card { padding:22px }
h2 { font-size:17px;font-weight:650 }
p,summary { color:var(--zh-muted);font-size:14px;line-height:1.6 }
p { margin-top:5px }
summary { cursor:pointer;padding:7px 0 }
.row { display:flex;align-items:center;gap:10px;flex-wrap:wrap }
.grow { flex:1 1 160px;min-width:0 }
.fields,.spaces { display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px }
.spaces { grid-template-columns:repeat(3,minmax(0,1fr));margin-top:12px }
.space,.status { background:var(--zh-field);padding:16px;border-radius:16px;text-align:left }
.space[aria-pressed=true] { background:var(--zh-accent-soft);color:var(--zh-accent-deep) }
.status p { font-size:13px }
.status>.row { margin-bottom:10px }
input { width:100%;min-width:0 }
.server { margin:8px 0 }
[role=alert] { color:var(--zh-danger) }
.conflict { border-top:1px solid var(--zh-border);padding-top:14px }
.conflict .fields>div { min-width:0;overflow-wrap:anywhere;background:var(--zh-field);border-radius:16px;padding:14px }
.conflict .fields { margin-top:10px }
.conflict .difference { color:var(--zh-ink);white-space:pre-wrap;font-size:15px;user-select:text }
.conflict button { margin-top:10px }
pre { font-size:13px;white-space:pre-wrap;max-height:260px;overflow:auto }
@media (max-width:768px) {
  .page-header { display:none }
  .block-card { padding:16px }
  .fields,.spaces { grid-template-columns:minmax(0,1fr) }
  .grow { flex-basis:125px }
  .status .grow { flex-basis:100% }
  button,input,summary { min-height:44px }
  input { font-size:16px }
  .status { padding:12px }
}
</style>
