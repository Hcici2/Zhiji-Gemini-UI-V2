<script setup lang="ts">
import { ref } from 'vue'
import ZhIcon from '../components/ZhIcon.vue'
import ZhSelect from '../components/ZhSelect.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { askConfirm } from '../composables/useConfirmDialog'
import {
  decryptBackupPayload,
  encryptBackupPayload,
  type EncryptedBackupEnvelope
} from '../services/crypto/backupCrypto'

const store = useZhijiStore()
const panel = store.settingsPanel
const panels = [
  { id:'appearance',name:'外观与阅读',short:'外观',icon:'sun' },
  { id:'profile',name:'个人资料',short:'个人',icon:'user' },
  { id:'system',name:'系统与访问锁',short:'系统',icon:'settings' },
  { id:'backup',name:'备份与恢复',short:'备份',icon:'archive' },
  { id:'data',name:'数据管理',short:'数据',icon:'layers' }
] as const

const densityOptions = [
  { value: 'compact', label: '紧凑' },
  { value: 'comfortable', label: '舒适（默认）' },
  { value: 'airy', label: '宽松' }
]
const widthOptions = [
  { value: 'standard', label: '标准专注（默认）' },
  { value: 'wide', label: '宽屏展开' }
]
const closeBehaviorOptions = [
  { value: 'tray-keep-timer', label: '最小化到后台托盘并保持计时' },
  { value: 'ask', label: '每次关闭前询问' },
  { value: 'quit-protect', label: '完全退出（退出前保护未保存编辑与计时）' }
]

const importQueue = ref<{ name: string; content: string }[]>([])
const passcodeInput = ref('')
const updateState = ref<'idle' | 'checking' | 'available' | 'downloading' | 'ready' | 'error'>('idle')
const backupPassphrase = ref('')
const restorePassphrase = ref('')
const pendingBackupRaw = ref<string | null>(null)
const pendingBackupEncrypted = ref(false)
const restoreError = ref('')
const screenLocked = ref(false)
const unlockInput = ref('')
const unlockError = ref('')

function simpleDigest(str: string): string {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(16)
}

async function exportEncryptedBackup() {
  const pass = backupPassphrase.value.trim()
  if (pass.length < 4) {
    store.showToast('请先输入至少 4 位加密备份口令', 'warning')
    return
  }
  try {
    const innerPayload = {
      exportedAt: new Date().toISOString(),
      workspace: store.currentWorkspace.value,
      knowledgeNotes: store.knowledgeNotes.value,
      reviews: store.reviews.value,
      bookmarks: store.bookmarks.value
    }
    const envelope = await encryptBackupPayload(innerPayload, pass)
    const blob = new Blob([JSON.stringify(envelope, null, 2)], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `zhiji-encrypted-backup-${store.todayStr.value}.zhiji-backup.json`
    a.click()
    URL.revokeObjectURL(url)
    backupPassphrase.value = ''
    store.showToast('已导出加密备份', 'success')
  } catch (err) {
    store.showToast(err instanceof Error ? err.message : '加密备份导出失败', 'error')
  }
}

async function onSelectBackupFile(e: Event) {
  const input = e.target as HTMLInputElement
  const f = input.files?.[0]
  if (!f) return
  restoreError.value = ''
  try {
    const raw = await f.text()
    const parsed = JSON.parse(raw)
    pendingBackupRaw.value = raw
    pendingBackupEncrypted.value =
      parsed?.format === 'zhiji-encrypted-backup' || Boolean(parsed?.encrypted)
    restorePassphrase.value = ''
  } catch {
    pendingBackupRaw.value = null
    restoreError.value = '备份文件格式损坏，已拒绝恢复，原资料保持不变'
  }
  input.value = ''
}

async function confirmMergeRestore() {
  if (!pendingBackupRaw.value) return
  restoreError.value = ''
  try {
    let parsed = JSON.parse(pendingBackupRaw.value)
    if (parsed?.format === 'zhiji-encrypted-backup') {
      try {
        parsed = await decryptBackupPayload(
          parsed as EncryptedBackupEnvelope,
          restorePassphrase.value.trim()
        )
      } catch (err) {
        restoreError.value =
          err instanceof Error
            ? `${err.message}（当前空间所有原资料保持不变）`
            : '备份口令错误：已拒绝恢复，原资料保持不变。'
        return
      }
    } else if (parsed?.encrypted) {
      const expected = simpleDigest(`zhiji-v2:${restorePassphrase.value.trim()}`)
      if (expected !== parsed.passCheck) {
        restoreError.value = '备份口令错误：已拒绝恢复，当前空间所有原资料保持不变，可重新输入口令重试。'
        return
      }
    }
    if (!Array.isArray(parsed?.knowledgeNotes)) {
      restoreError.value = '这份文件没有可合并的知识库资料。原资料已保留。'
      return
    }
    const result = store.mergeBackupNotes(parsed.knowledgeNotes)
    if (result.error) {
      restoreError.value = result.error
      return
    }
    pendingBackupRaw.value = null
    restorePassphrase.value = ''
    store.showToast(result.count ? `已合并 ${result.count} 条知识库资料，已有记录已保留` : '没有需要新增的资料', 'success')
  } catch {
    restoreError.value = '备份文件解析失败，原资料未受影响。'
  }
}

function normalizeAttachmentNames() {
  let renamed = 0
  for (const att of store.attachments.value) {
    const clean = att.fileName.replace(/\s+/g, '-').replace(/[<>:"/\\|?*]+/g, '')
    if (clean && clean !== att.fileName) {
      att.fileName = clean
      renamed += 1
    }
  }
  store.showToast(
    renamed > 0 ? `已规范整理 ${renamed} 个附件文件名（不影响引用关系）` : '全部附件文件名均已规范，无需调整',
    'success'
  )
}

function downloadFullNotesAndAttachmentsPack() {
  const payload = {
    type: 'zhiji-full-notes-and-attachments-pack',
    exportedAt: new Date().toISOString(),
    workspace: store.currentWorkspaceInfo.value.label,
    notesCount: store.knowledgeNotes.value.length,
    attachmentsCount: store.attachments.value.length,
    knowledgeNotes: store.knowledgeNotes.value,
    reviews: store.reviews.value,
    attachmentsManifest: store.attachments.value.map(a => ({
      id: a.id,
      fileName: a.fileName,
      sizeBytes: a.sizeBytes,
      checksum: a.checksum,
      syncStatus: a.syncStatus
    }))
  }
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `zhiji-full-pack-${store.todayStr.value}.json`
  a.click()
  URL.revokeObjectURL(url)
  store.showToast('已打包下载笔记与附件完整备份清单', 'success')
}

function attemptUnlock() {
  if (unlockInput.value.trim() === store.preferences.value.localLockPasscode) {
    screenLocked.value = false
    unlockInput.value = ''
    unlockError.value = ''
    store.showToast('本机空间已解锁', 'success')
  } else {
    unlockError.value = '口令不正确，请重试'
  }
}

function restoreReadingDefaults() {
  store.preferences.value.readingFontSize = 15.5
  store.preferences.value.readingLineHeight = 1.82
  store.preferences.value.readingDensity = 'comfortable'
  store.preferences.value.readingMaxWidth = 'standard'
  store.showToast('已恢复默认阅读排版参数', 'info')
}

function stepFontSize(delta: number) {
  const next = Math.min(20, Math.max(14, Number((store.preferences.value.readingFontSize + delta).toFixed(1))))
  store.preferences.value.readingFontSize = next
}

function stepLineHeight(delta: number) {
  const next = Math.min(2.1, Math.max(1.5, Number((store.preferences.value.readingLineHeight + delta).toFixed(2))))
  store.preferences.value.readingLineHeight = next
}

async function onSelectImportFiles(e: Event) {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  for (const f of files) {
    const text = await f.text()
    importQueue.value.push({ name: f.name, content: text })
  }
  input.value = ''
}

function confirmImportNotes() {
  if (!importQueue.value.length) return
  for (const item of importQueue.value) {
    const title = item.name.replace(/\.(md|txt)$/i, '')
    store.saveKnowledgeNote({
      title,
      body: item.content,
      category: '收集箱',
      tags: ['文件导入'],
      archiveDate: store.todayStr.value
    })
  }
  const count = importQueue.value.length
  importQueue.value = []
  store.showToast(`已导入 ${count} 份文档至知识库收集箱`, 'success')
}

function exportLibraryFormat(fmt: 'md' | 'doc' | 'csv') {
  const notes = store.knowledgeNotes.value
  let content = ''
  let mime = 'text/plain;charset=utf-8'
  let ext: string = fmt
  if (fmt === 'md') {
    content = notes.map(n => `# ${store.getNoteDisplayTitle(n)}\n\n${n.body}\n\n---`).join('\n\n')
    mime = 'text/markdown;charset=utf-8'
  } else if (fmt === 'doc') {
    content = `<html><meta charset="utf-8"><body>${notes
      .map(n => `<h1>${store.getNoteDisplayTitle(n)}</h1><p>${n.body.replace(/\n/g, '<br/>')}</p>`)
      .join('<hr/>')}</body></html>`
    mime = 'application/msword;charset=utf-8'
  } else {
    const rows = ['"标题","分类","归档日","字数","标签"']
    for (const n of notes) {
      rows.push(`"${store.getNoteDisplayTitle(n).replace(/"/g, '""')}","${n.category}","${n.archiveDate}",${n.wordCount},"${n.tags.join(' ')}"`)
    }
    content = '\uFEFF' + rows.join('\n')
    mime = 'text/csv;charset=utf-8'
  }
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `zhiji-knowledge-${store.todayStr.value}.${ext}`
  a.click()
  URL.revokeObjectURL(url)
  store.showToast(`已导出 ${notes.length} 条知识记录（.${ext}）`, 'success')
}

function saveLocalPasscode() {
  const code = passcodeInput.value.trim()
  if (code.length < 4) {
    store.showToast('本机访问口令至少需要 4 位字符', 'warning')
    return
  }
  store.preferences.value.localLockPasscode = code
  store.preferences.value.localLockEnabled = true
  passcodeInput.value = ''
  store.showToast('已更新本机访问保护口令', 'success')
}

function simulateCheckUpdate() {
  updateState.value = 'checking'
  window.setTimeout(() => {
    updateState.value = 'available'
  }, 450)
}

function simulateDownloadUpdate() {
  updateState.value = 'downloading'
  window.setTimeout(() => {
    updateState.value = 'ready'
  }, 600)
}

async function handleClearAll() {
  const ok = await askConfirm({
    title: '清空全部本地数据',
    message: '确定清空全部复盘、待办与计时记录吗？清空后刷新页面将保持真实空状态，不会自动恢复演示数据。',
    confirmText: '确认清空',
    tone: 'danger'
  })
  if (ok) {
    store.clearAllData()
  }
}

async function handleResetDemo() {
  const ok = await askConfirm({
    title: '恢复初始演示数据',
    message: '确定恢复初始合成演示数据吗？当前本地记录将被替换为演示集。',
    confirmText: '恢复演示数据',
    tone: 'danger'
  })
  if (ok) {
    store.resetDemoData()
  }
}
</script>

<template>
  <div class="page-settings">
    <header class="page-header">
      <div>
        <h1 class="page-title">设置中心</h1>
      </div>
    </header>

    <div class="settings-body">
    <nav class="settings-menu zh-card" aria-label="设置分类">
      <button v-for="item in panels" :key="item.id" :aria-label="item.name" :aria-pressed="panel===item.id"
        @click="panel=item.id">
        <ZhIcon :name="item.icon" :size="17"/>
        <span>{{ item.name }}</span><b>{{ item.short }}</b>
      </button>
    </nav>
    <div class="settings-sections">
      <!-- 分组 1：阅读与外观（一项一行，左名右控） -->
      <section v-if="panel==='appearance'" class="setting-group">
        <h2 class="setting-group-title">外观与阅读</h2>
        <div class="zh-card setting-list">
          <div class="setting-row">
            <span class="setting-label">外观</span>
            <div class="ios-seg-control" role="group" aria-label="外观主题">
              <button
                type="button"
                :class="{ active: store.preferences.value.theme === 'light' }"
                @click="store.toggleTheme('light')"
              >
                浅色
              </button>
              <button
                type="button"
                :class="{ active: store.preferences.value.theme === 'dark' }"
                @click="store.toggleTheme('dark')"
              >
                深色
              </button>
            </div>
          </div>

          <div class="setting-row">
            <span class="setting-label">字号</span>
            <div class="ios-stepper tnum">
              <button type="button" aria-label="减小字号" @click="stepFontSize(-0.5)">−</button>
              <span>{{ store.preferences.value.readingFontSize }}</span>
              <button type="button" aria-label="增大字号" @click="stepFontSize(0.5)">+</button>
            </div>
          </div>

          <div class="setting-row">
            <span class="setting-label">行距</span>
            <div class="ios-stepper tnum">
              <button type="button" aria-label="减小行距" @click="stepLineHeight(-0.05)">−</button>
              <span>{{ store.preferences.value.readingLineHeight.toFixed(2) }}</span>
              <button type="button" aria-label="增大行距" @click="stepLineHeight(0.05)">+</button>
            </div>
          </div>

          <div class="setting-row">
            <span class="setting-label">列表密度</span>
            <div class="setting-control-select">
              <ZhSelect v-model="store.preferences.value.readingDensity" :options="densityOptions" size="sm" min-width="136px" />
            </div>
          </div>

          <div class="setting-row">
            <span class="setting-label">阅读版宽</span>
            <div class="setting-control-select">
              <ZhSelect v-model="store.preferences.value.readingMaxWidth" :options="widthOptions" size="sm" min-width="136px" />
            </div>
          </div>

          <div class="setting-row">
            <span class="setting-label">排版默认参数</span>
            <button type="button" class="setting-inline-btn" @click="restoreReadingDefaults">恢复默认</button>
          </div>
        </div>
      </section>

      <!-- 分组 2：空间显示（顺序填写表单：名称在上，输入区全宽） -->
      <section v-if="panel==='profile'" class="setting-group">
        <h2 class="setting-group-title">个人资料</h2>
        <div class="zh-card setting-form-card">
          <div class="profile-preview">
            <b>{{ Array.from(store.preferences.value.userName.trim())[0] || '知' }}</b>
            <span>{{ store.currentWorkspaceInfo.value.label }}</span>
          </div>
          <label class="form-field">
            <span>本机显示昵称</span>
            <input v-model="store.preferences.value.userName" type="text" class="zh-input" maxlength="20" placeholder="输入个人昵称…" />
          </label>
          <label class="form-field">
            <span>状态标语</span>
            <input v-model="store.preferences.value.userSubtitle" type="text" class="zh-input" maxlength="32" placeholder="输入空间状态标语…" />
          </label>
        </div>
      </section>

      <!-- 分组 3：存储与系统行为（左名右控） -->
      <section v-if="panel==='system'" class="setting-group">
        <h2 class="setting-group-title">系统偏好</h2>
        <div class="zh-card setting-list">
          <label class="setting-row switch-row">
            <span class="setting-label">回收站满 30 天自动清理</span>
            <input v-model="store.preferences.value.autoPurgeTrashNotes30d" type="checkbox" />
          </label>

          <label class="setting-row switch-row">
            <span class="setting-label">启动时自动检查更新</span>
            <input v-model="store.preferences.value.autoCheckUpdates" type="checkbox" />
          </label>

          <div class="setting-row">
            <span class="setting-label">桌面关闭行为</span>
            <div class="setting-control-select">
              <ZhSelect v-model="store.preferences.value.closeWindowBehavior" :options="closeBehaviorOptions" size="sm" min-width="148px" />
            </div>
          </div>

          <div class="setting-row">
            <div class="setting-label-stack">
              <span class="setting-label">版本与更新</span>
              <span class="setting-sub tnum">
                {{
                  updateState === 'idle'
                    ? '当前版本 v2.1.0'
                    : updateState === 'checking'
                      ? '正在检查可用版本…'
                      : updateState === 'available'
                        ? '发现新版本 v2.1.1'
                        : updateState === 'downloading'
                          ? '正在下载并校验…'
                          : '更新已就绪，可稍后安装'
                }}
              </span>
            </div>
            <button v-if="updateState === 'idle'" type="button" class="setting-inline-btn" @click="simulateCheckUpdate">检查更新</button>
            <button v-else-if="updateState === 'available'" type="button" class="setting-inline-btn primary" @click="simulateDownloadUpdate">下载更新</button>
            <button v-else-if="updateState === 'ready'" type="button" class="setting-inline-btn" @click="updateState = 'idle'; store.showToast('已推迟至下次空闲时安装', 'info')">稍后安装</button>
          </div>

          <div class="setting-row">
            <span class="setting-label">整理附件文件名</span>
            <button type="button" class="setting-inline-btn" @click="normalizeAttachmentNames">一键整理</button>
          </div>
        </div>
      </section>

      <!-- 分组 4：本机安全与加密备份（顺序表单：名称在上，输入区全宽） -->
      <section v-if="panel==='system'" class="setting-group">
        <h2 class="setting-group-title">本机访问锁</h2>
        <div class="zh-card setting-list">
          <div class="setting-row">
            <div class="setting-label-stack">
              <span class="setting-label">本机访问锁</span>
              <span class="setting-sub">{{ store.preferences.value.localLockEnabled ? '已启用访问口令保护' : '未启用' }}</span>
            </div>
            <button
              v-if="store.preferences.value.localLockEnabled"
              type="button"
              class="setting-inline-btn primary"
              @click="screenLocked = true; unlockInput = ''; unlockError = ''"
            >
              立即锁定
            </button>
          </div>

          <div class="setting-form-block">
            <label class="form-field">
              <span>{{ store.preferences.value.localLockEnabled ? '修改本机访问口令' : '设置本机访问口令（≥4 位）' }}</span>
              <input
                v-model="passcodeInput"
                type="password"
                class="zh-input"
                placeholder="输入 4 位以上访问口令…"
              />
            </label>
            <button type="button" class="zh-btn-soft full-width-btn" @click="saveLocalPasscode">
              {{ store.preferences.value.localLockEnabled ? '更新访问口令' : '启用本机访问锁' }}
            </button>
          </div>

        </div>
      </section>
      <section v-if="panel==='backup'" class="setting-group">
        <h2 class="setting-group-title">备份与恢复</h2>
        <p class="scope">加密导出包含知识库、复盘和网站收藏。恢复时仅合并新增的知识库资料。请单独保留附件原件。</p>
        <div class="zh-card setting-list">
          <div class="setting-form-block">
            <label class="form-field">
              <span>加密备份口令（至少 4 位）</span>
              <input
                v-model="backupPassphrase"
                type="password"
                class="zh-input"
                placeholder="输入备份口令"
              />
            </label>
            <div class="form-btn-pair">
              <button type="button" class="zh-btn-primary" @click="exportEncryptedBackup">导出加密备份</button>
              <label class="zh-btn-soft import-file-btn">
                <ZhIcon name="upload" :size="14" />
                <span>选择备份</span>
                <input type="file" accept=".json" hidden @change="onSelectBackupFile" />
              </label>
            </div>
            <div v-if="pendingBackupRaw" class="import-preview">
              <p>{{ pendingBackupEncrypted ? '输入口令后合并新增的知识库资料。' : '将合并新增的知识库资料，保留现有内容。' }}</p>
              <input
                v-if="pendingBackupEncrypted"
                v-model="restorePassphrase"
                type="password"
                class="zh-input"
                style="margin-top: 8px; width: 100%;"
                placeholder="输入备份口令…"
              />
              <div class="form-btn-pair" style="margin-top: 8px;">
                <button type="button" class="zh-btn-primary" @click="confirmMergeRestore">确认合并恢复</button>
                <button type="button" class="zh-btn-soft" @click="pendingBackupRaw = null; restoreError = ''">取消</button>
              </div>
            </div>
            <p v-if="restoreError" class="err-line">{{ restoreError }}</p>
          </div>
        </div>
      </section>

      <!-- 分组 5：数据导入与导出（一项一行，左名右控） -->
      <section v-if="panel==='data'" class="setting-group">
        <h2 class="setting-group-title">数据导入与导出</h2>
        <div class="zh-card setting-list">
          <div class="setting-row">
            <div class="setting-label-stack">
              <span class="setting-label">计划与复盘 JSON</span>
              <span class="setting-sub">含用时和偏好，供导出留存</span>
            </div>
            <button type="button" class="setting-inline-btn primary" @click="store.exportAllJsonBackup()">下载</button>
          </div>

          <div class="setting-row">
            <span class="setting-label">笔记与附件清单（不含原件）</span>
            <button type="button" class="setting-inline-btn" @click="downloadFullNotesAndAttachmentsPack">打包下载</button>
          </div>

          <div class="setting-row">
            <span class="setting-label">导出知识库</span>
            <div class="inline-chip-actions">
              <button type="button" class="setting-inline-btn" @click="exportLibraryFormat('md')">MD</button>
              <button type="button" class="setting-inline-btn" @click="exportLibraryFormat('doc')">Word</button>
              <button type="button" class="setting-inline-btn" @click="exportLibraryFormat('csv')">CSV</button>
            </div>
          </div>

          <div class="setting-row">
            <span class="setting-label">批量导入 Markdown / TXT</span>
            <label class="setting-inline-btn" style="cursor: pointer;">
              选择文件
              <input type="file" accept=".md,.txt" multiple hidden @change="onSelectImportFiles" />
            </label>
          </div>

          <div v-if="importQueue.length" class="setting-form-block">
            <p class="setting-sub tnum">待导入 {{ importQueue.length }} 份：{{ importQueue.map(i => i.name).join('、') }}</p>
            <div class="form-btn-pair">
              <button type="button" class="zh-btn-primary" @click="confirmImportNotes">导入至收集箱</button>
              <button type="button" class="zh-btn-soft" @click="importQueue = []">清空</button>
            </div>
          </div>
        </div>
      </section>

      <!-- 分组 6：重置与清理（视频铁律：危险/删除操作单独放独立分组！） -->
      <section v-if="panel==='data'" class="setting-group">
        <h2 class="setting-group-title">存储清理与重置</h2>
        <div class="zh-card setting-list">
          <div class="setting-row">
            <span class="setting-label">恢复演示数据</span>
            <button type="button" class="setting-inline-btn" @click="handleResetDemo">恢复示例</button>
          </div>

          <div class="setting-row">
            <div class="setting-label-stack">
              <span class="setting-label">清空全部本地数据</span>
              <span class="setting-sub tnum">当前共 {{ store.reviews.value.length + store.knowledgeNotes.value.length }} 条记录</span>
            </div>
            <button type="button" class="setting-danger-pill" @click="handleClearAll">清空全部</button>
          </div>
        </div>
      </section>
    </div>

    </div>
    <!-- 本机访问锁屏覆盖层 -->
    <Teleport to="body">
      <div v-if="screenLocked" class="lock-overlay" role="dialog" aria-modal="true" aria-label="本机访问保护锁屏">
        <div class="zh-card lock-dialog">
          <div class="lock-icon"><ZhIcon name="lock" :size="24" /></div>
          <h2>知己本机空间已锁定</h2>
          <p class="mini-note">输入你设置的本机访问口令即可恢复当前页面（未保存编辑与后台计时均保持原样）。</p>
          <input
            v-model="unlockInput"
            type="password"
            class="zh-input"
            placeholder="输入本机访问口令…"
            @keydown.enter.prevent="attemptUnlock"
          />
          <p v-if="unlockError" class="err-line">{{ unlockError }}</p>
          <button type="button" class="zh-btn-primary" style="width: 100%;" @click="attemptUnlock">解锁空间</button>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.page-settings {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width:100%;
  max-width:1040px;
  margin:auto;
}
.settings-body { display:grid; grid-template-columns:210px minmax(0,1fr); gap:30px; align-items:start; }
.settings-menu { padding:8px; display:grid; gap:4px; }
.settings-menu button { min-height:46px; padding:0 14px; border:0; background:none; color:var(--zh-ink-secondary); display:flex; gap:10px; align-items:center; font-size:15px; border-radius:12px; }
.settings-menu button[aria-pressed=true] { color:var(--zh-accent-deep); background:var(--zh-accent-soft); font-weight:600; }
.settings-menu b { display:none; }
.scope { color:var(--zh-muted); font-size:14px; line-height:1.7; margin:0 4px; }
.profile-preview { display:flex; gap:14px; align-items:center; font-size:15px; color:var(--zh-ink-secondary); }
.profile-preview b { display:grid; place-items:center; background:var(--zh-accent); color:var(--zh-on-accent); width:54px; height:54px; border-radius:50%; font-size:21px; }
@media(max-width:960px) {
  .settings-body { grid-template-columns:minmax(0,1fr); gap:20px; }
  .settings-menu { grid-template-columns:repeat(5,minmax(0,1fr)); padding:4px; }
  .settings-menu button { justify-content:center; min-height:44px; padding:0; }
  .settings-menu span,.settings-menu svg { display:none; }
  .settings-menu b { display:block; font-size:14px; font-weight:inherit; }
}
@media(max-width:768px) { .page-header { display:none; } }

.page-title {
  font-size: var(--zh-title-xl);
  font-weight: 700;
  color: var(--zh-ink);
}

.page-subtitle {
  margin-top: 4px;
  font-size: 13px;
  color: var(--zh-muted);
}

.settings-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}

.settings-card {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.card-heading {
  font-size: 16.5px;
  font-weight: 700;
  color: var(--zh-ink);
}

.card-desc {
  font-size: 13px;
  color: var(--zh-muted);
  line-height: 1.6;
}

.theme-cards {
  margin-top: 6px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.theme-option {
  padding: 12px;
  border-radius: 14px;
  border: 1.5px solid var(--zh-border);
  background: var(--zh-field);
  display: flex;
  flex-direction: column;
  gap: 10px;
  text-align: left;
}

.theme-option.active {
  border-color: var(--zh-accent);
  background: var(--zh-accent-soft);
  box-shadow: 0 6px 18px -6px rgba(82, 163, 102, 0.3);
}

.theme-preview {
  height: 66px;
  border-radius: 10px;
  overflow: hidden;
  display: flex;
  border: 1px solid rgba(120, 133, 126, 0.16);
}

.light-preview { background: #f8faf8; }
.light-preview .pv-side { width: 28%; background: linear-gradient(180deg, #e2f1e5, #f5f8f4); }
.light-preview .pv-bar { background: #52a366; }
.light-preview .pv-card { background: #ffffff; }

.dark-preview { background: #0f1411; }
.dark-preview .pv-side { width: 28%; background: linear-gradient(180deg, #16241b, #101613); }
.dark-preview .pv-bar { background: #5bbf74; }
.dark-preview .pv-card { background: #1a231e; }

.pv-main {
  flex: 1;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pv-bar {
  display: block;
  width: 44%;
  height: 8px;
  border-radius: 999px;
}

.pv-card {
  display: block;
  flex: 1;
  border-radius: 6px;
}

.theme-option-foot {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  font-weight: 600;
  color: var(--zh-ink);
}

.slider-group {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-top: 4px;
}

.slider-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.slider-label {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  color: var(--zh-ink-secondary);
}

.slider-row input[type="range"] {
  accent-color: var(--zh-accent);
  width: 100%;
}

.typography-sample {
  margin-top: 4px;
  padding: 14px 16px;
  border-radius: 12px;
  background: var(--zh-field);
  font-size: var(--zh-body);
  line-height: var(--zh-body-lh);
  color: var(--zh-ink-secondary);
}

.field-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 4px;
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  font-weight: 500;
  color: var(--zh-ink-secondary);
}

.form-field input {
  height: 38px;
  padding: 0 12px;
  border-radius: 11px;
  border: 1px solid var(--zh-border);
  background: var(--zh-field);
  color: var(--zh-ink);
  font-size: 13.5px;
  outline: none;
}

.form-field input:focus {
  border-color: var(--zh-accent);
  background: var(--zh-panel);
}

.data-status-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.data-actions {
  margin-top: auto;
  padding-top: 8px;
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.pref-inline-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.import-box,
.update-box {
  margin-top: 8px;
  padding: 16px;
  border-radius: 14px;
  background: var(--zh-field);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.import-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 13px;
}

.import-file-btn {
  cursor: pointer;
}

.import-preview {
  font-size: 12px;
  color: var(--zh-ink-secondary);
}

.toggle-line {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 12.5px;
  color: var(--zh-ink-secondary);
  line-height: 1.5;
  cursor: pointer;
}

.passcode-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.passcode-row input {
  flex: 1 1 180px;
  min-width: 0;
}

.mini-note {
  font-size: 12px;
  color: var(--zh-muted);
}

.err-line {
  font-size: 12px;
  color: var(--zh-danger);
}

.lock-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: rgba(15, 25, 19, 0.72);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.lock-dialog {
  width: min(380px, 100%);
  padding: 28px 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  text-align: center;
}

.lock-dialog input {
  width: 100%;
}

.lock-icon {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  background: var(--zh-accent-soft);
  color: var(--zh-accent-deep);
  display: grid;
  place-items: center;
}

.settings-sections {
  display: flex;
  flex-direction: column;
  gap: 24px;
  max-width: 760px;
}

.setting-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.setting-group-title {
  margin: 0 0 0 12px;
  font-size: 13px;
  font-weight: 600;
  color: var(--zh-muted);
  letter-spacing: 0.01em;
}

.setting-list {
  padding: 2px 0;
  overflow: visible;
}

.setting-row {
  position: relative;
  min-height: 54px;
  padding: 12px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.setting-row:not(:last-child)::after,
.setting-form-block:not(:last-child)::after {
  content: '';
  position: absolute;
  left: 16px;
  right: 16px;
  bottom: 0;
  height: 0.5px;
  background: var(--zh-divider, var(--zh-border));
}

.setting-label {
  font-size: 14.5px;
  font-weight: 500;
  color: var(--zh-ink);
}

.setting-label-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.setting-sub {
  font-size: 12px;
  color: var(--zh-muted);
  line-height: 1.4;
}

.setting-form-card {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.setting-form-block {
  position: relative;
  padding: 14px 16px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.form-btn-pair {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.form-btn-pair > * {
  flex: 1;
  min-width: min(135px, 100%);
  justify-content: center;
}

.full-width-btn {
  width: 100%;
  justify-content: center;
}

.inline-chip-actions {
  display: inline-flex;
  gap: 6px;
  flex-shrink: 0;
}

/* 视频同款：分段控制器（浅色 | 深色） */
.ios-seg-control {
  display: inline-flex;
  padding: 3px;
  border-radius: 999px;
  background: var(--zh-field);
  gap: 2px;
  flex-shrink: 0;
}

.ios-seg-control button {
  min-width: 56px;
  height: 30px;
  padding: 0 12px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--zh-muted);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease;
}

.ios-seg-control button.active {
  background: var(--zh-panel);
  color: var(--zh-ink);
  font-weight: 600;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.1);
}

/* 视频同款：步进器（− 15.5 +） */
.ios-stepper {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: 999px;
  background: var(--zh-field);
  flex-shrink: 0;
}

.ios-stepper button {
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 999px;
  background: var(--zh-panel);
  color: var(--zh-ink);
  font-size: 16px;
  font-weight: 600;
  display: grid;
  place-items: center;
  cursor: pointer;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.ios-stepper button:active {
  transform: scale(0.9);
}

.ios-stepper span {
  min-width: 44px;
  text-align: center;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--zh-ink);
}

.setting-control-select {
  flex-shrink: 0;
}

.setting-inline-btn {
  height: 32px;
  padding: 0 13px;
  border-radius: 999px;
  border: none;
  background: var(--zh-field);
  color: var(--zh-ink-secondary);
  font-size: 13px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
}

.setting-inline-btn.primary {
  background: var(--zh-accent-soft);
  color: var(--zh-accent-deep);
}

/* 视频同款：独立危险删除浅红胶囊按钮 */
.setting-danger-pill {
  height: 32px;
  padding: 0 14px;
  border-radius: 999px;
  border: none;
  background: var(--zh-danger-soft);
  color: var(--zh-danger);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
}

.setting-danger-pill:active,
.setting-inline-btn:active {
  transform: scale(0.95);
}

@media (max-width: 960px) {
  .settings-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .settings-card {
    min-width: 0;
    max-width: 100%;
  }
}

@media (max-width: 768px) {
  .ios-stepper {
    padding: var(--m-sp-4, 4px);
    gap: var(--m-sp-4, 4px);
  }
  .ios-stepper button {
    width: var(--m-size-32, 32px);
    height: var(--m-size-32, 32px);
  }
  .setting-inline-btn,
  .setting-danger-pill {
    padding: 0 var(--m-sp-16, 16px);
  }
  .setting-row {
    padding: var(--m-sp-12, 12px) var(--m-sp-16, 16px);
    gap: var(--m-sp-12, 12px);
  }
  .settings-section-label {
    margin-left: var(--m-sp-16, 16px);
  }
}

@media (max-width: 380px) {
  .setting-row:has(.inline-chip-actions) { flex-wrap:wrap; }
}
@media (max-width: 640px) {
  .pref-inline-row,
  .select-row,
  .two-col-fields,
  .dual-select-row {
    grid-template-columns: minmax(0, 1fr) !important;
    flex-direction: column;
  }
  .form-field {
    min-width: 0;
    max-width: 100%;
  }
}
</style>
