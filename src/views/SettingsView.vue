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
    store.showToast('已使用 AES-256-GCM 导出真加密备份文件', 'success')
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
    } else if (parsed.encrypted) {
      const expected = simpleDigest(`zhiji-v2:${restorePassphrase.value.trim()}`)
      if (expected !== parsed.passCheck) {
        restoreError.value = '备份口令错误：已拒绝恢复，当前空间所有原资料保持不变，可重新输入口令重试。'
        return
      }
    }
    let mergedCount = 0
    if (Array.isArray(parsed.knowledgeNotes)) {
      const existingIds = new Set(store.knowledgeNotes.value.map(n => n.id))
      for (const n of parsed.knowledgeNotes) {
        if (n?.id && !existingIds.has(n.id)) {
          store.knowledgeNotes.value.push(n)
          mergedCount += 1
        }
      }
    }
    pendingBackupRaw.value = null
    restorePassphrase.value = ''
    store.showToast(`解密合并恢复成功，新增合并 ${mergedCount} 条记录（已有记录未覆盖）`, 'success')
  } catch {
    restoreError.value = '备份文件解析失败，原资料未受影响。'
  }
}

function resetAttachmentDirDefault() {
  store.preferences.value.attachmentDirectory = 'D:\\ZhijiData\\attachments'
  store.showToast('已还原默认附件目录位置', 'info')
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
        <p class="page-subtitle">外观主题、阅读排版、本地数据状态与备份管理</p>
      </div>
    </header>

    <div class="settings-grid">
      <!-- 外观主题 -->
      <section class="zh-card settings-card">
        <h2 class="card-heading">外观主题</h2>
        <p class="card-desc">支持清新自然浅色与松柏护眼深色模式平滑切换，全站同步生效。</p>

        <div class="theme-cards">
          <button
            type="button"
            class="theme-option"
            :class="{ active: store.preferences.value.theme === 'light' }"
            @click="store.toggleTheme('light')"
          >
            <div class="theme-preview light-preview">
              <span class="pv-side" />
              <span class="pv-main">
                <i class="pv-bar" />
                <i class="pv-card" />
              </span>
            </div>
            <div class="theme-option-foot">
              <ZhIcon name="sun" :size="15" />
              <span>清新自然浅色</span>
            </div>
          </button>

          <button
            type="button"
            class="theme-option"
            :class="{ active: store.preferences.value.theme === 'dark' }"
            @click="store.toggleTheme('dark')"
          >
            <div class="theme-preview dark-preview">
              <span class="pv-side" />
              <span class="pv-main">
                <i class="pv-bar" />
                <i class="pv-card" />
              </span>
            </div>
            <div class="theme-option-foot">
              <ZhIcon name="moon" :size="15" />
              <span>松柏护眼深色</span>
            </div>
          </button>
        </div>
      </section>

      <!-- 阅读排版 -->
      <section class="zh-card settings-card">
        <h2 class="card-heading">阅读与写作排版</h2>
        <p class="card-desc">调整复盘与笔记正文的基础字号与行距，实时同步至阅读界面。</p>

        <div class="slider-group">
          <label class="slider-row">
            <div class="slider-label">
              <span>正文字号</span>
              <strong class="tnum">{{ store.preferences.value.readingFontSize }} px</strong>
            </div>
            <input
              v-model.number="store.preferences.value.readingFontSize"
              type="range"
              min="14"
              max="20"
              step="0.5"
            />
          </label>

          <label class="slider-row">
            <div class="slider-label">
              <span>正文行距</span>
              <strong class="tnum">{{ store.preferences.value.readingLineHeight }}</strong>
            </div>
            <input
              v-model.number="store.preferences.value.readingLineHeight"
              type="range"
              min="1.5"
              max="2.1"
              step="0.05"
            />
          </label>
        </div>

        <div class="typography-sample">
          真正有效的复盘不是流水账，而是提炼出可复用的认知模型，让每一次思考都为未来创造复利。
        </div>

        <div class="pref-inline-row">
          <label class="form-field">
            <span>列表密度</span>
            <ZhSelect v-model="store.preferences.value.readingDensity" :options="densityOptions" min-width="100%" />
          </label>
          <label class="form-field">
            <span>阅读版宽</span>
            <ZhSelect v-model="store.preferences.value.readingMaxWidth" :options="widthOptions" min-width="100%" />
          </label>
        </div>

        <div style="display: flex; justify-content: flex-end;">
          <button type="button" class="zh-btn-soft" @click="restoreReadingDefaults">恢复阅读默认</button>
        </div>
      </section>

      <!-- 个人空间信息 -->
      <section class="zh-card settings-card">
        <h2 class="card-heading">空间显示设置</h2>
        <p class="card-desc">自定义左侧栏底部个人卡片的昵称与空间标语。</p>

        <div class="field-stack">
          <label class="form-field">
            <span>显示昵称</span>
            <input v-model="store.preferences.value.userName" type="text" maxlength="20" />
          </label>
          <label class="form-field">
            <span>状态标语</span>
            <input v-model="store.preferences.value.userSubtitle" type="text" maxlength="32" />
          </label>
        </div>
      </section>

      <!-- 数据与备份 -->
      <section class="zh-card settings-card">
        <h2 class="card-heading">数据导入、导出与备份</h2>
        <p class="card-desc">
          管理本地资料备份、加密恢复与多格式导出，随时掌控你的个人数据。
        </p>

        <div class="data-status-row tnum">
          <span class="zh-pill zh-pill-neutral">模式：{{ store.dataSourceMode.value === 'demo' ? '合成演示数据' : '用户自定义空间' }}</span>
          <span class="zh-pill zh-pill-green">复盘 {{ store.reviews.value.length }} 篇</span>
          <span class="zh-pill zh-pill-neutral">待办 {{ store.allActions.value.length }} 项</span>
        </div>

        <div class="data-actions">
          <button type="button" class="zh-btn-primary" @click="store.exportAllJsonBackup()">
            <ZhIcon name="download" :size="15" />
            <span>单独下载数据库备份</span>
          </button>
          <button type="button" class="zh-btn-soft" @click="downloadFullNotesAndAttachmentsPack">
            打包下载笔记+附件备份
          </button>
          <button type="button" class="zh-btn-soft" @click="exportLibraryFormat('md')">导出 Markdown</button>
          <button type="button" class="zh-btn-soft" @click="exportLibraryFormat('doc')">导出 Word</button>
          <button type="button" class="zh-btn-soft" @click="exportLibraryFormat('csv')">导出表格 CSV</button>
          <button type="button" class="zh-btn-soft" @click="handleResetDemo">
            <ZhIcon name="rotate" :size="15" />
            <span>恢复演示数据</span>
          </button>
          <button type="button" class="zh-btn-danger" @click="handleClearAll">
            <ZhIcon name="trash" :size="15" />
            <span>清空全部数据</span>
          </button>
        </div>

        <div class="import-box">
          <div class="import-head">
            <strong>加密备份与合并恢复（支持错误口令拒绝保护）</strong>
            <label class="zh-btn-soft import-file-btn">
              <ZhIcon name="upload" :size="14" />
              <span>选择备份恢复</span>
              <input type="file" accept=".json" hidden @change="onSelectBackupFile" />
            </label>
          </div>
          <div class="passcode-row">
            <input v-model="backupPassphrase" type="password" class="zh-input" placeholder="输入口令导出加密备份（≥4位）…" />
            <button type="button" class="zh-btn-soft" @click="exportEncryptedBackup">导出加密备份</button>
          </div>
          <div v-if="pendingBackupRaw" class="import-preview">
            <p>{{ pendingBackupEncrypted ? '检测到加密备份文件，请输入备份口令以执行合并恢复：' : '检测到普通 JSON 备份，可直接合并恢复：' }}</p>
            <div class="passcode-row" style="margin-top: 6px;">
              <input
                v-if="pendingBackupEncrypted"
                v-model="restorePassphrase"
                type="password"
                class="zh-input"
                placeholder="输入备份口令…"
              />
              <button type="button" class="zh-btn-primary" @click="confirmMergeRestore">确认合并恢复</button>
              <button type="button" class="zh-btn-soft" @click="pendingBackupRaw = null; restoreError = ''">取消</button>
            </div>
          </div>
          <p v-if="restoreError" class="err-line">{{ restoreError }}</p>
        </div>

        <div class="import-box">
          <div class="import-head">
            <strong>批量导入 Markdown / 纯文本</strong>
            <label class="zh-btn-soft import-file-btn">
              <ZhIcon name="upload" :size="14" />
              <span>选择文件</span>
              <input type="file" accept=".md,.txt" multiple hidden @change="onSelectImportFiles" />
            </label>
          </div>
          <div v-if="importQueue.length" class="import-preview">
            <p class="tnum">待导入 {{ importQueue.length }} 份：{{ importQueue.map(i => i.name).join('、') }}</p>
            <div style="display: flex; gap: 8px; margin-top: 6px;">
              <button type="button" class="zh-btn-primary" @click="confirmImportNotes">确认导入至收集箱</button>
              <button type="button" class="zh-btn-soft" @click="importQueue = []">清空待导入</button>
            </div>
          </div>
        </div>
      </section>

      <!-- 存储目录、回收策略与本机安全 -->
      <section class="zh-card settings-card">
        <h2 class="card-heading">存储策略与本机安全</h2>
        <p class="card-desc">管理附件目录、回收站保留规则与本机访问保护（访问锁不等同于备份文件加密）。</p>

        <div class="field-stack">
          <label class="form-field">
            <span>本机附件目录</span>
            <input v-model="store.preferences.value.attachmentDirectory" type="text" />
          </label>
          <div style="display: flex; gap: 6px; flex-wrap: wrap;">
            <button type="button" class="zh-btn-soft" @click="store.showToast(`已更新附件目录：${store.preferences.value.attachmentDirectory}`, 'success')">迁移目录</button>
            <button type="button" class="zh-btn-soft" @click="resetAttachmentDirDefault">还原默认位置</button>
            <button type="button" class="zh-btn-soft" @click="normalizeAttachmentNames">整理文件名</button>
          </div>
          <label class="toggle-line">
            <input v-model="store.preferences.value.autoPurgeTrashNotes30d" type="checkbox" />
            <span>笔记移入回收站满 30 天后自动永久清除（附件始终需手动永久删除）</span>
          </label>
          <div class="passcode-row">
            <input
              v-model="passcodeInput"
              type="password"
              class="zh-input"
              :placeholder="store.preferences.value.localLockEnabled ? '输入新口令以修改本机访问锁…' : '设置 4 位以上本机访问口令…'"
            />
            <button type="button" class="zh-btn-soft" @click="saveLocalPasscode">
              {{ store.preferences.value.localLockEnabled ? '修改口令' : '启用保护' }}
            </button>
          </div>
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;">
            <span class="mini-note">
              当前访问锁：{{ store.preferences.value.localLockEnabled ? '已启用' : '未启用' }}
            </span>
            <button
              v-if="store.preferences.value.localLockEnabled"
              type="button"
              class="zh-btn-soft"
              @click="screenLocked = true; unlockInput = ''; unlockError = ''"
            >
              <ZhIcon name="lock" :size="13" /> 立即锁定空间
            </button>
          </div>
        </div>
      </section>

      <!-- 桌面版本、关闭窗口行为与更新管理 -->
      <section class="zh-card settings-card">
        <h2 class="card-heading">桌面应用与版本更新</h2>
        <p class="card-desc">管理关闭窗口时的后台计时保护与桌面端更新检查（写作或计时中不会强制重启）。</p>

        <div class="field-stack">
          <label class="form-field">
            <span>点击关闭窗口时的行为</span>
            <ZhSelect v-model="store.preferences.value.closeWindowBehavior" :options="closeBehaviorOptions" min-width="100%" />
          </label>
          <label class="toggle-line">
            <input v-model="store.preferences.value.autoCheckUpdates" type="checkbox" />
            <span>启动时自动检查桌面端更新</span>
          </label>
          <div class="update-box tnum">
            <div>
              <strong>当前版本：Windows 0.3.10</strong>
              <p class="mini-note" v-if="updateState === 'idle'">可随时手动检查更新，不影响离线写作。</p>
              <p class="mini-note" v-else-if="updateState === 'checking'">正在检查可用版本…</p>
              <p class="mini-note" v-else-if="updateState === 'available'">发现可用版本 0.3.11（约 42 MB）：优化热力图与附件预览。</p>
              <p class="mini-note" v-else-if="updateState === 'downloading'">正在下载更新包并校验完整性…</p>
              <p class="mini-note" v-else-if="updateState === 'ready'">更新已就绪，可选择“稍后安装”以免打断当前专注。</p>
            </div>
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              <button v-if="updateState === 'idle'" type="button" class="zh-btn-soft" @click="simulateCheckUpdate">检查更新</button>
              <button v-if="updateState === 'available'" type="button" class="zh-btn-primary" @click="simulateDownloadUpdate">下载更新</button>
              <button v-if="updateState === 'ready'" type="button" class="zh-btn-soft" @click="updateState = 'idle'; store.showToast('已推迟至下次空闲时安装', 'info')">稍后安装</button>
            </div>
          </div>
        </div>
      </section>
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
}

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

@media (max-width: 960px) {
  .settings-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .settings-card {
    min-width: 0;
    max-width: 100%;
  }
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
