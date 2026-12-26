<script setup lang="ts">
import { computed, ref } from 'vue'
import ZhIcon from '../components/ZhIcon.vue'
import ZhSelect from '../components/ZhSelect.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { askConfirm } from '../composables/useConfirmDialog'
import { WORKSPACE_OPTIONS } from '../store/useKnowledgeWorkspace'
import { formatDateTimeShort } from '../utils/date'

const store = useZhijiStore()

const syncingNow = ref(false)
const pairingInput = ref('')
const networkOptions = [
  'WLAN · 192.168.10.24',
  '以太网 · 192.168.10.88',
  'USB 热点共享 · 172.20.10.3'
]
const discoveredPeers = ref<{ name: string; ip: string }[]>([])

function discoverNearbyPeers() {
  if (!store.lanSync.value.serviceRunning) {
    store.showToast('请先启动局域网服务再扫描附近设备', 'warning')
    return
  }
  discoveredPeers.value = [
    { name: 'Pixel · Android 手机端', ip: '192.168.10.41' },
    { name: 'iPad · 备用平板', ip: '192.168.10.52' }
  ]
  store.showToast(`发现 ${discoveredPeers.value.length} 台同局域网设备`, 'info')
}

function authorizeDiscoveredPeer(peer: { name: string; ip: string }) {
  store.lanSync.value.pairedDeviceName = `${peer.name} (${peer.ip})`
  store.lanSync.value.lastSuccessAt = formatDateTimeShort(Date.now())
  store.lanSync.value.history.unshift({
    id: 'lan-' + Date.now(),
    time: formatDateTimeShort(Date.now()),
    peerName: peer.name,
    summary: '通过局域网发现完成设备授权与校验',
    status: 'success'
  })
  store.showToast(`已授权局域网设备「${peer.name}」`, 'success')
}

const isLocalSpace = computed(() => store.currentWorkspace.value === 'local')

function handleManualSync() {
  if (isLocalSpace.value) {
    store.showToast('当前为纯本机资料空间，不触发账号云端同步', 'info')
    return
  }
  if (store.accountSync.value.connectionMode === 'offline') {
    store.showToast('当前处于离线状态：本机修改已安全保存，网络恢复后将自动重试', 'warning')
    return
  }
  if (store.accountSync.value.connectionMode === 'auth-expired') {
    store.showToast('当前账号授权已失效，请用原账号重新验证（未发送修改仍保留在本机）', 'error')
    return
  }
  syncingNow.value = true
  window.setTimeout(() => {
    syncingNow.value = false
    store.accountSync.value.deviceReachable = true
    store.accountSync.value.recordsExchanged = true
    store.accountSync.value.attachmentsVerified = !store.accountSync.value.wifiOnlyAttachments
    store.accountSync.value.pendingChangesCount = 0
    store.accountSync.value.lastSuccessAt = formatDateTimeShort(Date.now())
    store.showToast('同步完成，已更新最近同步时间', 'success')
  }, 450)
}

function setConnectionMode(mode: 'online' | 'offline' | 'auth-expired') {
  store.accountSync.value.connectionMode = mode
  if (mode === 'offline') {
    store.accountSync.value.deviceReachable = false
    store.showToast('已切换至离线体验态：可继续本地写作，待发送计数保留', 'info')
  } else if (mode === 'auth-expired') {
    store.accountSync.value.deviceReachable = false
    store.showToast('账号授权已过期，未发送修改仍安全保留在本机', 'warning')
  } else {
    store.accountSync.value.deviceReachable = true
    store.showToast('已恢复在线状态', 'success')
  }
}

async function revokeDevice(devId: string) {
  const dev = store.accountSync.value.devices.find(d => d.id === devId)
  if (!dev || dev.isCurrent) return
  const ok = await askConfirm({
    title: '撤销设备授权',
    message: `确定撤销设备「${dev.name}」的同步授权吗？撤销后该设备将无法继续同步此空间。`,
    confirmText: '撤销授权',
    tone: 'danger'
  })
  if (!ok) return
  dev.status = 'revoked'
  store.showToast(`已撤销「${dev.name}」的授权`, 'info')
}

function toggleLanService() {
  if (!isLocalSpace.value) {
    store.showToast('同一资料空间不能同时接受账号同步与局域网写入，请先切换至「本机资料空间」', 'warning')
    return
  }
  store.lanSync.value.serviceRunning = !store.lanSync.value.serviceRunning
  store.showToast(
    store.lanSync.value.serviceRunning ? '局域网配对服务已启动' : '局域网服务已停止',
    'info'
  )
}

function regeneratePairing() {
  const rand = Math.floor(1000 + Math.random() * 9000)
  store.lanSync.value.pairingCode = `ZHJ-LAN-${rand}`
  store.showToast('已刷新局域网一次性配对码', 'info')
}

function submitManualPairing() {
  const code = pairingInput.value.trim()
  if (!code || code.length < 6) {
    store.showToast('配对信息格式无效或已过期，请重新获取或粘贴完整配对码', 'warning')
    return
  }
  store.lanSync.value.pairedDeviceName = `手动配对设备（${code.slice(0, 10)}）`
  store.lanSync.value.lastSuccessAt = formatDateTimeShort(Date.now())
  store.lanSync.value.history.unshift({
    id: 'lan-' + Date.now(),
    time: formatDateTimeShort(Date.now()),
    peerName: store.lanSync.value.pairedDeviceName,
    summary: '已完成局域网授权验证',
    status: 'success'
  })
  pairingInput.value = ''
  store.showToast('局域网设备配对成功', 'success')
}

async function unbindLanDevice(scope: 'local-only' | 'both') {
  if (!store.lanSync.value.pairedDeviceName) return
  const msg =
    scope === 'both'
      ? '确定撤销双端局域网授权吗？双方将不再互相交换记录。'
      : '确定仅解除本机绑定吗？不会删除本机任何已有资料。'
  const ok = await askConfirm({
    title: scope === 'both' ? '撤销双端局域网授权' : '解除本机绑定',
    message: msg,
    confirmText: scope === 'both' ? '撤销授权' : '解除绑定',
    tone: scope === 'both' ? 'danger' : 'default'
  })
  if (!ok) return
  store.lanSync.value.pairedDeviceName = null
  store.showToast(scope === 'both' ? '已撤销双端局域网授权' : '已仅解除本机配对绑定', 'info')
}
</script>

<template>
  <div class="page-account">
    <header class="page-header">
      <div>
        <h1 class="page-title">个人账号与资料空间</h1>
        <p class="page-subtitle">
          管理资料空间、多端设备同步与局域网直连
        </p>
      </div>
      <span class="zh-pill zh-pill-green">当前：{{ store.currentWorkspaceInfo.value.label }}</span>
    </header>

    <!-- 一、资料空间切换（真实隔离列表、附件、回收站与草稿） -->
    <section class="zh-card block-card">
      <div class="block-head">
        <div>
          <h2>资料空间切换</h2>
          <p class="muted">本机资料与不同同步账号完全独立；登录同步账号不会自动上传原本机历史，切换空间将同步切换全部列表与搜索。</p>
        </div>
      </div>

      <div class="ws-grid">
        <button
          v-for="ws in WORKSPACE_OPTIONS"
          :key="ws.id"
          type="button"
          class="ws-card"
          :class="{ active: store.currentWorkspace.value === ws.id }"
          @click="store.switchWorkspaceWithGuard(ws.id)"
        >
          <div class="ws-top">
            <span class="zh-pill" :class="ws.id === 'local' ? 'zh-pill-neutral' : 'zh-pill-green'">{{ ws.modeLabel }}</span>
            <ZhIcon v-if="store.currentWorkspace.value === ws.id" name="check" :size="15" />
          </div>
          <strong>{{ ws.label }}</strong>
          <span class="muted">{{ ws.subtitle }}</span>
        </button>
      </div>
    </section>

    <div class="sync-two-col">
      <!-- 二、账号同步状态与事实分层 -->
      <section class="zh-card block-card">
        <div class="block-head">
          <div>
            <h2>账号同步状态</h2>
            <p class="muted">
              {{ isLocalSpace ? '当前处于纯本机空间，无需登录即可完整离线工作。切换至账号空间可体验同步状态。' : `${store.accountSync.value.displayName}（${store.accountSync.value.accountEmail}）` }}
            </p>
          </div>
          <button
            type="button"
            class="zh-btn-primary sm-btn"
            :disabled="isLocalSpace || syncingNow"
            @click="handleManualSync"
          >
            <ZhIcon name="refresh" :size="13" />
            <span>{{ syncingNow ? '同步中…' : '立即同步' }}</span>
          </button>
        </div>

        <div class="facts-grid tnum">
          <div class="fact-item">
            <span class="muted">连接状态</span>
            <strong>
              {{
                isLocalSpace
                  ? '纯本地模式'
                  : store.accountSync.value.connectionMode === 'online'
                    ? '在线已连接'
                    : store.accountSync.value.connectionMode === 'offline'
                      ? '离线（本机已保存）'
                      : '授权已过期'
              }}
            </strong>
          </div>
          <div class="fact-item">
            <span class="muted">最近成功时间</span>
            <strong>{{ isLocalSpace ? '—' : store.accountSync.value.lastSuccessAt }}</strong>
          </div>
          <div class="fact-item">
            <span class="muted">待发送修改</span>
            <strong>{{ isLocalSpace ? '0' : store.accountSync.value.pendingChangesCount }} 条</strong>
          </div>
          <div class="fact-item">
            <span class="muted">待裁决冲突</span>
            <strong>{{ store.conflictNotesCount.value }} 条</strong>
          </div>
        </div>

        <div class="fact-checks">
          <span class="check-pill" :class="{ ok: !isLocalSpace && store.accountSync.value.connectionMode !== 'auth-expired' }">
            已登录账号
          </span>
          <span class="check-pill" :class="{ ok: !isLocalSpace && store.accountSync.value.deviceReachable }">
            设备可达
          </span>
          <span class="check-pill" :class="{ ok: !isLocalSpace && store.accountSync.value.recordsExchanged }">
            已交换记录
          </span>
          <span class="check-pill" :class="{ ok: !isLocalSpace && store.accountSync.value.attachmentsVerified }">
            附件已校验完成
          </span>
        </div>

        <details v-if="!isLocalSpace" class="proto-drawer">
          <summary>
            <ZhIcon name="sliders" :size="13" /> 离线与冲突状态演练
          </summary>
          <div class="sim-controls" style="margin-top: 8px;">
            <button type="button" class="zh-btn-soft sm-btn" @click="setConnectionMode('online')">在线</button>
            <button type="button" class="zh-btn-soft sm-btn" @click="setConnectionMode('offline')">离线状态</button>
            <button type="button" class="zh-btn-soft sm-btn" @click="setConnectionMode('auth-expired')">授权失效</button>
            <button
              type="button"
              class="zh-btn-soft sm-btn"
              @click="store.triggerSimulatedDeleteConflict() ? store.showToast('已生成“删除对修改”冲突样例，可前往知识库裁决', 'warning') : store.showToast('当前空间暂无可生成冲突的笔记', 'info')"
            >
              生成冲突样例
            </button>
            <button
              v-if="store.conflictNotesCount.value > 0"
              type="button"
              class="zh-btn-soft sm-btn"
              @click="store.navigateTo('knowledge')"
            >
              前往处理冲突
            </button>
          </div>
        </details>

        <!-- 已授权设备列表 -->
        <div class="devices-box">
          <h3>已授权设备</h3>
          <div v-for="dev in store.accountSync.value.devices" :key="dev.id" class="device-row">
            <ZhIcon :name="dev.platform === 'Android' ? 'smartphone' : 'monitor'" :size="16" />
            <div class="dev-info">
              <strong>{{ dev.name }} <em v-if="dev.isCurrent">（当前设备）</em></strong>
              <span class="muted tnum">最近访问：{{ dev.lastActiveAt }} · {{ dev.status === 'authorized' ? '已授权' : '已撤销' }}</span>
            </div>
            <button
              v-if="!dev.isCurrent && dev.status === 'authorized'"
              type="button"
              class="zh-btn-danger sm-btn"
              @click="revokeDevice(dev.id)"
            >
              撤销授权
            </button>
          </div>
        </div>
      </section>

      <!-- 三、局域网配对与传输（仅限本机资料空间） -->
      <section class="zh-card block-card">
        <div class="block-head">
          <div>
            <h2>局域网同步与配对</h2>
            <p class="muted">用于本机资料库与手机在同局域网直连同步；同一空间不可同时启用账号同步与局域网写入。</p>
          </div>
          <button
            type="button"
            :class="store.lanSync.value.serviceRunning ? 'zh-btn-danger sm-btn' : 'zh-btn-primary sm-btn'"
            @click="toggleLanService"
          >
            <ZhIcon name="wifi" :size="13" />
            <span>{{ store.lanSync.value.serviceRunning ? '停止服务' : '启动局域网服务' }}</span>
          </button>
        </div>

        <div class="lan-meta-box tnum">
          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
            <span class="muted">选择网络：</span>
            <ZhSelect v-model="store.lanSync.value.selectedNetwork" :options="networkOptions" size="sm" min-width="210px" />
            <button type="button" class="zh-btn-soft sm-btn" @click="discoverNearbyPeers">发现附近设备</button>
          </div>
          <div style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-top: 4px;">
            <div class="qr-mock" aria-label="局域网配对二维码示意">
              <ZhIcon name="qr-code" :size="38" />
            </div>
            <div>
              <div>
                <span class="muted">配对识别码：</span>
                <code class="pair-code">{{ store.lanSync.value.pairingCode }}</code>
                <button type="button" class="link-btn" @click="regeneratePairing">刷新</button>
              </div>
              <div style="margin-top: 4px;">
                <span class="muted">已配对设备：</span>
                <strong>{{ store.lanSync.value.pairedDeviceName ?? '未配对' }}</strong>
              </div>
              <p class="muted">手机端可拍照扫码、从相册识别二维码或下方手动粘贴配对码。</p>
            </div>
          </div>
        </div>

        <div v-if="discoveredPeers.length" class="devices-box" style="border-top: none; padding-top: 0;">
          <h3>发现的局域网设备</h3>
          <div v-for="peer in discoveredPeers" :key="peer.ip" class="device-row">
            <ZhIcon name="smartphone" :size="15" />
            <div class="dev-info">
              <strong>{{ peer.name }}</strong>
              <span class="muted tnum">{{ peer.ip }}</span>
            </div>
            <button type="button" class="zh-btn-primary sm-btn" @click="authorizeDiscoveredPeer(peer)">确认授权</button>
          </div>
        </div>

        <div class="pair-input-row">
          <input
            v-model="pairingInput"
            type="text"
            class="zh-input sm-field"
            placeholder="粘贴手机端配对码手动配对（如拒绝相机扫码时使用）…"
          />
          <button type="button" class="zh-btn-soft sm-btn" @click="submitManualPairing">手动配对</button>
        </div>

        <div class="lan-toggles">
          <label class="toggle-line">
            <input v-model="store.lanSync.value.wifiOnlyAttachments" type="checkbox" />
            <span>仅在无线网络（Wi-Fi）下传输大附件</span>
          </label>
          <label class="toggle-line">
            <input v-model="store.lanSync.value.autoReconnect" type="checkbox" />
            <span>网络切换恢复后自动重连</span>
          </label>
        </div>

        <div v-if="store.lanSync.value.pairedDeviceName" class="unbind-row">
          <button type="button" class="zh-btn-soft sm-btn" @click="unbindLanDevice('local-only')">仅解除本机绑定</button>
          <button type="button" class="zh-btn-danger sm-btn" @click="unbindLanDevice('both')">撤销双端授权</button>
        </div>

        <div class="lan-history">
          <h3>最近传输历史</h3>
          <div v-if="store.lanSync.value.history.length" class="hist-list">
            <div v-for="h in store.lanSync.value.history" :key="h.id" class="hist-row">
              <div>
                <strong>{{ h.peerName }}</strong>
                <p class="muted">{{ h.summary }}</p>
              </div>
              <span class="muted tnum">{{ h.time }}</span>
            </div>
          </div>
          <p v-else class="muted">暂无局域网传输记录。</p>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.page-account { display: flex; flex-direction: column; gap: 16px; }
.page-header { display: flex; align-items: flex-end; justify-content: space-between; gap: 14px; flex-wrap: wrap; }
.page-title { font-size: var(--zh-title-xl); font-weight: 700; color: var(--zh-ink); }
.page-subtitle { margin-top: 4px; font-size: 13px; color: var(--zh-muted); }

.block-card { padding: 20px 22px; display: flex; flex-direction: column; gap: 14px; }
.block-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.block-head h2 { font-size: 16.5px; font-weight: 700; color: var(--zh-ink); }
.muted { font-size: 12px; color: var(--zh-muted); margin-top: 3px; }

.ws-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.ws-card { text-align: left; padding: 16px; border-radius: 14px; border: 1.5px solid transparent; background: var(--zh-field); display: flex; flex-direction: column; gap: 6px; transition: all 180ms var(--zh-ease-spring); }
.ws-card:hover { background: var(--zh-field-hover); }
.ws-card.active { border-color: var(--zh-accent); background: var(--zh-accent-soft); }
.ws-top { display: flex; align-items: center; justify-content: space-between; color: var(--zh-accent-deep); }
.ws-card strong { font-size: 14.5px; color: var(--zh-ink); }

.sync-two-col { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.facts-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.fact-item { padding: 12px 16px; border-radius: 12px; background: var(--zh-field); display: flex; flex-direction: column; gap: 4px; }
.fact-item strong { font-size: 14px; color: var(--zh-ink); }

.fact-checks { display: flex; gap: 6px; flex-wrap: wrap; }
.check-pill { font-size: 11.5px; padding: 3px 9px; border-radius: 999px; border: 1px solid var(--zh-border); color: var(--zh-muted); }
.check-pill.ok { background: var(--zh-accent-soft); border-color: var(--zh-accent-ring); color: var(--zh-accent-deep); font-weight: 600; }

.sim-controls, .unbind-row, .pair-input-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.devices-box, .lan-history { display: flex; flex-direction: column; gap: 8px; padding-top: 8px; border-top: 1px solid var(--zh-border); }
.devices-box h3, .lan-history h3 { font-size: 13.5px; font-weight: 700; }
.device-row, .hist-row { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 10px; background: var(--zh-field); }
.dev-info { flex: 1; display: flex; flex-direction: column; gap: 2px; font-size: 13px; }
.dev-info em { font-style: normal; font-size: 11.5px; color: var(--zh-accent-deep); }

.lan-meta-box { padding: 16px; border-radius: 12px; background: var(--zh-field); display: flex; flex-direction: column; gap: 8px; font-size: 13px; }
.pair-code { padding: 2px 8px; border-radius: 6px; background: var(--zh-panel); border: 1px solid var(--zh-border); font-family: var(--zh-font-mono); font-weight: 700; margin-right: 8px; }
.link-btn { border: none; background: transparent; color: var(--zh-accent); font-size: 12px; cursor: pointer; }
.lan-toggles { display: flex; flex-direction: column; gap: 6px; }
.toggle-line { display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: var(--zh-ink-secondary); }
.hist-row { justify-content: space-between; font-size: 12.5px; }

.proto-drawer { font-size: 12px; color: var(--zh-muted); padding: 8px 10px; border-radius: 10px; background: var(--zh-field); }
.proto-drawer summary { display: inline-flex; align-items: center; gap: 6px; cursor: pointer; list-style: none; }
.qr-mock { width: 58px; height: 58px; border-radius: 10px; background: var(--zh-panel); border: 1px solid var(--zh-border); display: grid; place-items: center; color: var(--zh-accent-deep); flex-shrink: 0; }

.sm-field { height: 32px; font-size: 12px; padding: 0 10px; flex: 1; min-width: 180px; }
.sm-btn { height: 32px; padding: 0 11px; font-size: 12px; }

@media (max-width: 1000px) {
  .ws-grid, .sync-two-col { grid-template-columns: 1fr; }
}
</style>
