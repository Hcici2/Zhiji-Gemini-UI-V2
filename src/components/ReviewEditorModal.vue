<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { fingerprint } from '../services/sync/records'
import ZhIcon from './ZhIcon.vue'
import ZhSelect from './ZhSelect.vue'
import ZhDatePicker from './ZhDatePicker.vue'
import { reviewTemplates } from '../services/mock/demoSeedService'
import { safeClone } from '../services/storageService'
import { useZhijiStore } from '../store/useZhijiStore'
import { duration, periodRange, summarize } from '../utils/planTime'
import { countRealCharacters, estimateReadMinutes, getIsoWeekLabel } from '../utils/date'
import type {
  ActionItem,
  ReviewEditorDraft,
  ReviewEntry,
  ReviewPeriod,
  ReviewSubItem,
  ReviewTemplate,
  ReviewTopic
} from '../types'

const store = useZhijiStore()

const periods: ReviewPeriod[] = ['日复盘', '周复盘', '月度总结', '年度复盘']
const topics: ReviewTopic[] = ['项目复盘', '读书笔记', '思维模型', '生活实验', '收集箱']

interface EditableSection {
  id: string
  heading: string
  content: string
  subitems: ReviewSubItem[]
}

const title = ref('')
const date = ref(store.todayStr.value)
const period = ref<ReviewPeriod>('日复盘')
const topic = ref<ReviewTopic>('项目复盘')
const mood = ref(4)
const energy = ref(4)
const pinned = ref(false)
const insight = ref('')
const sections = ref<EditableSection[]>([])
const actions = ref<ActionItem[]>([])
const newActionText = ref('')
const tagsInput = ref('')
const preservedLinkedIds = ref<string[]>([])

// 编辑期间固定原文 ID 和版本，另一设备更新后只允许另存。
const editId = store.editingReviewId.value
const original = computed(() => store.reviews.value.find(r => r.id === editId))
const digest = computed(() => original.value ? fingerprint({ ...original.value }) : '')
const draft = store.editorDrafts.value.find(d => d.editingId === editId)
const baseDigest = draft ? draft.baseDigest : digest.value
const copyOnly = computed(() => !!editId && (!original.value || baseDigest !== digest.value))
const linkedNoteIds = safeClone((draft ? draft.linkedNoteIds : original.value?.linkedNoteIds) ?? [])
const showCloseConfirm = ref(false)
const draftSaveNotice = ref('')
const draftFailed = ref(false)
const preTemplateSnapshot = ref<{
  title: string
  period: ReviewPeriod
  topic: ReviewTopic
  sections: EditableSection[]
  tagsInput: string
} | null>(null)
const showSaveTplBox = ref(false)
const templatesOpen = ref(false)
const newTplName = ref('')
const pendingImportTemplates = ref<Omit<ReviewTemplate, 'id' | 'createdAt' | 'isBuiltin'>[]>([])

const liveWordCount = computed(() => {
  const parts: string[] = [title.value, insight.value]
  for (const s of sections.value) {
    parts.push(s.heading, s.content)
    for (const sub of s.subitems) {
      parts.push(sub.title, sub.body)
    }
  }
  return countRealCharacters(parts.join(''))
})

function buildCurrentDraft(): ReviewEditorDraft {
  return {
    editingId: editId, baseDigest, linkedNoteIds,
    pendingAction: newActionText.value,
    title: title.value,
    date: date.value,
    period: period.value,
    topic: topic.value,
    mood: mood.value,
    energy: energy.value,
    pinned: pinned.value,
    insight: insight.value,
    sections: safeClone(sections.value),
    actions: safeClone(actions.value),
    tagsInput: tagsInput.value,
    linkedIds: safeClone(preservedLinkedIds.value),
    savedAt: Date.now()
  }
}

function hydrateForm() {
  const existing = original.value
  store.editorDirty.value = !!draft
  if (draft) {
    title.value = draft.title
    date.value = draft.date
    period.value = draft.period
    topic.value = draft.topic
    mood.value = draft.mood
    energy.value = draft.energy
    pinned.value = draft.pinned
    insight.value = draft.insight
    sections.value = safeClone(draft.sections)
    actions.value = safeClone(draft.actions)
    newActionText.value = draft.pendingAction ?? ''
    tagsInput.value = draft.tagsInput
    preservedLinkedIds.value = safeClone(draft.linkedIds)
    draftSaveNotice.value = '已恢复本机草稿'
    return
  }
  if (existing) {
    title.value = existing.title
    date.value = existing.date
    period.value = existing.period
    topic.value = existing.topic
    mood.value = existing.mood ?? 4
    energy.value = existing.energy ?? 4
    pinned.value = Boolean(existing.pinned)
    insight.value = existing.insight
    sections.value = existing.sections.map(sec => ({
      id: sec.id, heading: sec.heading, content: sec.paragraphs.join('\n\n'),
      subitems: safeClone(sec.subitems ?? [])
    }))
    actions.value = safeClone(existing.actions)
    tagsInput.value = existing.tags.join('，')
    preservedLinkedIds.value = safeClone(existing.linkedIds ?? [])
    return
  }
  date.value = store.editorPresetDate.value || store.todayStr.value
  topic.value = store.editorPresetTopic.value || '项目复盘'
  sections.value = reviewTemplates[0].sections.map((s, idx) => ({
    id: `sec-${idx + 1}`, heading: s.heading, content: '', subitems: []
  }))
}

hydrateForm()
let draftSaveTimer: number | undefined
function flushDraft() {
  window.clearTimeout(draftSaveTimer)
  draftSaveTimer = undefined
  if (!store.editorDirty.value) return true
  const ok = store.saveEditorDraft(buildCurrentDraft())
  draftFailed.value = !ok
  draftSaveNotice.value = ok ? '草稿已存本机' : '草稿暂存失败，请先复制文字或清理空间'
  return ok
}

watch([title, date, period, topic, mood, energy, pinned, insight, sections, actions, tagsInput, newActionText], () => {
  store.editorDirty.value = true
  draftSaveNotice.value = '正在暂存…'
  window.clearTimeout(draftSaveTimer)
  draftSaveTimer = window.setTimeout(flushDraft, 350)
}, { deep: true, flush: 'sync' })

function flushPending() {
  if (draftSaveTimer !== undefined || draftFailed.value) flushDraft()
}
function onVisibility() {
  if (document.hidden) flushPending()
}
onMounted(() => {
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('pagehide', flushPending)
})
onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onVisibility)
  window.removeEventListener('pagehide', flushPending)
  flushPending()
  store.editorDirty.value = false
  store.editorModalOpen.value = false
})

function exitEditor() {
  showCloseConfirm.value = false
  store.editorDirty.value = false
  store.editorModalOpen.value = false
  if (store.activePage.value === 'review-editor') {
    store.goBack()
  }
}

function requestClose() {
  if (store.editorDirty.value) {
    showCloseConfirm.value = true
    return
  }
  exitEditor()
}

function closeKeepDraft() {
  if (!flushDraft()) {
    showCloseConfirm.value = false
    store.showToast('暂存失败，已留在编辑页', 'warning')
    return
  }
  store.showToast('已保留草稿，下次打开可继续编辑', 'info')
  exitEditor()
}

function closeDiscardChanges() {
  store.clearEditorDraft(editId)
  exitEditor()
}

function applyTemplate(tpl: ReviewTemplate) {
  preTemplateSnapshot.value = {
    title: title.value,
    period: period.value,
    topic: topic.value,
    sections: safeClone(sections.value),
    tagsInput: tagsInput.value
  }
  period.value = tpl.period
  topic.value = tpl.topic
  if (!title.value.trim()) {
    title.value = `${date.value} ${tpl.name}`
  }
  const hasExistingContent = sections.value.some(s => s.content.trim() || s.subitems.length > 0)
  const tplSections = tpl.sections.map((s, idx) => ({
    id: `sec-tpl-${Date.now()}-${idx + 1}`,
    heading: s.heading,
    content: '',
    subitems: []
  }))
  if (hasExistingContent) {
    // 保护已有正文：在末尾插入提纲而非覆盖已写文字
    sections.value = [...sections.value, ...tplSections]
    store.showToast(`已将「${tpl.name}」提纲追加到末尾（保留原有文字，可一键撤回）`, 'info')
  } else {
    sections.value = tplSections
    store.showToast(`已套用「${tpl.name}」结构模板（可一键撤回）`, 'info')
  }
  if (!tagsInput.value.trim()) {
    tagsInput.value = tpl.defaultTags.join('，')
  }
}

function undoTemplateApply() {
  if (!preTemplateSnapshot.value) return
  const snap = preTemplateSnapshot.value
  title.value = snap.title
  period.value = snap.period
  topic.value = snap.topic
  sections.value = safeClone(snap.sections)
  tagsInput.value = snap.tagsInput
  preTemplateSnapshot.value = null
  store.showToast('已撤回模板套用，恢复原有正文结构', 'info')
}

function saveCurrentAsCustomTemplate() {
  const name = newTplName.value.trim()
  if (!name) return
  store.saveCustomTemplate({
    name,
    description: `${period.value} · ${topic.value} 自定义结构模板`,
    period: period.value,
    topic: topic.value,
    insightPlaceholder: insight.value.trim() || '写下本次复盘最核心的一句洞察…',
    sections: sections.value.map(s => ({
      heading: s.heading || '未命名章节',
      placeholder: '在此填写本章节内容…'
    })),
    defaultTags: tagsInput.value
      .split(/[,，\s]+/)
      .map(t => t.trim())
      .filter(Boolean)
  })
  newTplName.value = ''
  showSaveTplBox.value = false
  store.showToast(`已另存个人模板「${name}」（不影响当前正文）`, 'success')
}

function exportCustomTemplatesJson() {
  const list = store.customTemplates.value
  if (!list.length) {
    store.showToast('当前暂无个人自建模板可导出', 'info')
    return
  }
  const blob = new Blob([JSON.stringify(list, null, 2)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `zhiji-templates-${store.todayStr.value}.json`
  a.click()
  URL.revokeObjectURL(url)
  store.showToast(`已导出 ${list.length} 个个人模板`, 'success')
}

async function onSelectTemplateImport(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    const parsed = JSON.parse(await file.text())
    const arr = Array.isArray(parsed) ? parsed : [parsed]
    const valid = arr.filter(x => x && typeof x.name === 'string' && Array.isArray(x.sections))
    if (!valid.length) {
      store.showToast('未识别到有效的个人模板结构', 'warning')
    } else {
      pendingImportTemplates.value = valid
    }
  } catch {
    store.showToast('模板 JSON 文件格式损坏，无法解析', 'error')
  }
  input.value = ''
}

function confirmImportTemplates() {
  const count = store.importCustomTemplates(pendingImportTemplates.value)
  pendingImportTemplates.value = []
  store.showToast(`已确认导入 ${count} 个个人模板`, 'success')
}

function addAction(event?: KeyboardEvent) {
  if (event?.isComposing) return
  const txt = newActionText.value.trim()
  if (!txt) return
  actions.value.push({
    id: 'act-' + Date.now() + Math.random().toString(16).slice(2, 5),
    text: txt,
    done: false,
    dueDate: date.value,
    completedAt: null
  })
  newActionText.value = ''
}

function removeAction(id: string) {
  actions.value = actions.value.filter(a => a.id !== id)
}

const timeSummary = computed(() => summarize(store.focusSessions.value, ...periodRange(period.value, date.value)))
function addTimeSummary() {
  const data = timeSummary.value
  const rows = data.rows.map(row => {
    const item = store.todoHabits.value.find(h => h.id === row.id)
    const goal = period.value === '日复盘' && item?.timing?.goalMinutes
    const status = period.value === '日复盘' && item ? (item.completedDates[date.value] ? ' · 已完成' : ' · 未完成') : ''
    return (item?.title ?? row.title) + ' · ' + duration(row.seconds) + (goal ? ' / 目标 ' + goal + '分钟' : '') +
      ' · ' + Math.round(100 * row.seconds / data.total) + '%' + status
  })
  const [from, to] = periodRange(period.value, date.value)
  const notes = store.focusSessions.value.filter(log => log.todoId && !log.conflictPending &&
    log.date >= from && log.date <= to && (log.outcome || log.nextStep))
    .map(log => [log.date + ' · ' + log.taskText, log.outcome && '成果 · ' + log.outcome,
      log.nextStep && '下一步 · ' + log.nextStep].filter(Boolean).join('\n'))
  sections.value.push({
    id: 'sec-' + Date.now(), heading: '计划执行情况',
    content: ['累计投入 ' + duration(data.total) + '，共 ' + data.count + ' 次计时', ...rows, ...notes].join('\n\n'),
    subitems: []
  })
}

function addSection() {
  sections.value.push({
    id: 'sec-' + Date.now(),
    heading: `补充章节 ${sections.value.length + 1}`,
    content: '',
    subitems: []
  })
}

function addSubitem(section: EditableSection) {
  section.subitems.push({
    id: 'sub-' + Date.now() + Math.random().toString(16).slice(2, 5),
    title: `${section.subitems.length + 1}. 子要点标题`,
    body: ''
  })
}

function removeSubitem(section: EditableSection, subId: string) {
  section.subitems = section.subitems.filter(s => s.id !== subId)
}

function handleSubmit() {
  if (newActionText.value.trim()) addAction()
  const cleanTitle = title.value.trim() || `${date.value} ${period.value}`
  const parsedSections = sections.value
    .filter(s => s.heading.trim() || s.content.trim() || s.subitems.length > 0)
    .map((s, idx) => ({
      id: s.id || `sec-${idx + 1}`,
      heading: s.heading.trim() || `第 ${idx + 1} 部分`,
      paragraphs: s.content
        .split(/\n+/)
        .map(p => p.trim())
        .filter(Boolean),
      subitems: s.subitems
        .filter(sub => sub.title.trim() || sub.body.trim())
        .map(sub => ({ id: sub.id, title: sub.title.trim(), body: sub.body.trim() }))
    }))

  // UI-01 修复：真实字数统计，不再强行保底 120 字
  const textBag: string[] = [cleanTitle, insight.value]
  for (const s of parsedSections) {
    textBag.push(s.heading, ...s.paragraphs)
    for (const sub of s.subitems) {
      textBag.push(sub.title, sub.body)
    }
  }
  const wordCount = countRealCharacters(textBag.join(''))
  const readMinutes = estimateReadMinutes(wordCount)

  const excerpt =
    parsedSections[0]?.paragraphs[0] ||
    parsedSections[0]?.subitems[0]?.body ||
    insight.value.trim() ||
    '暂无摘要内容'

  const parsedTags = tagsInput.value
    .split(/[,，、\s#]+/)
    .map(t => t.trim())
    .filter(Boolean)

  const existing = copyOnly.value ? undefined : original.value
  const nowIso = new Date().toISOString()
  const id = existing?.id ?? 'rev-' + Date.now()
  const entry: ReviewEntry = {
    id, slug: existing?.slug ?? date.value + '-' + id,
    title: cleanTitle,
    period: period.value,
    topic: topic.value,
    date: date.value,
    createdAt: existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
    weekLabel: period.value === '周复盘' ? getIsoWeekLabel(date.value) : date.value.slice(0, 7).replace('-', '.'),
    excerpt: excerpt.slice(0, 140),
    insight: insight.value.trim(),
    sections: parsedSections.length
      ? parsedSections
      : [{ id: 'sec-1', heading: '复盘记录', paragraphs: [] }],
    actions: copyOnly.value
      ? actions.value.map((act, i) => ({ ...act, id: id + '-action-' + i }))
      : safeClone(actions.value),
    tags: parsedTags.length ? [...new Set(parsedTags)] : [period.value, topic.value],
    mood: mood.value,
    energy: energy.value,
    depth: wordCount >= 320 ? 'deep' : 'note',
    pinned: pinned.value,
    readMinutes,
    wordCount,
    linkedIds: safeClone(preservedLinkedIds.value),
    linkedNoteIds
  }

  if (!store.saveReview(entry)) {
    flushDraft()
    store.showToast('复盘未保存，请检查存储空间后重试', 'warning')
    return
  }
  store.openReviewDetail(entry.id)
}

function handleKeydown(e: KeyboardEvent) {
  if (e.isComposing) return
  if (e.key === 'Escape') {
    e.preventDefault()
    e.stopPropagation()
    if (showCloseConfirm.value) {
      showCloseConfirm.value = false
    } else {
      requestClose()
    }
  }
}
</script>

<template>
  <div class="review-editor-page" @keydown="handleKeydown">
    <div class="zh-card editor-modal" role="region" aria-label="复盘编辑器">
      <header class="modal-head">
        <div>
          <h2>{{ editId ? '编辑复盘' : '新建复盘' }}</h2>
          <p class="tnum">
            {{ liveWordCount }} 字
            <span v-if="draftSaveNotice"> · {{ draftSaveNotice }}</span>
          </p>
        </div>
        <button type="button" class="zh-btn-soft template-toggle" aria-controls="review-templates"
          :aria-expanded="templatesOpen" @click="templatesOpen = !templatesOpen">
          {{ templatesOpen ? '收起模板' : '复盘模板' }}
        </button>
        <button type="button" class="zh-btn-soft editor-back-btn" @click="requestClose">
          <ZhIcon name="arrow-left" :size="15" />
          <span>返回</span>
        </button>
      </header>

        <section v-if="copyOnly" class="changed-review" role="status">
          <strong>{{ !original ? '原文已删除' : baseDigest ? '原文已更新' : '旧草稿无法核对原文版本' }}</strong>
          <p>当前显示的是本机草稿。保存会生成一篇独立复盘。</p>
          <details v-if="original">
            <summary>对照当前原文</summary>
            <article>
              <strong>{{ original.title }}</strong>
              <p v-if="original.insight">{{ original.insight }}</p>
              <section v-for="sec in original.sections" :key="sec.id">
                <b>{{ sec.heading }}</b>
                <p v-for="(para,i) in sec.paragraphs" :key="i">{{ para }}</p>
                <p v-for="sub in sec.subitems" :key="sub.id">{{ sub.title }} {{ sub.body }}</p>
              </section>
              <p v-for="action in original.actions" :key="action.id">{{ action.done ? '已完成' : '待办' }} · {{ action.text }}</p>
            </article>
          </details>
        </section>

        <!-- 未保存更改拦截确认条（桌面端顶部内联，移动端自动升格为底部操作弹层，随时可见可点） -->
        <div
          v-if="showCloseConfirm"
          class="unsaved-guard-wrap"
          @click.self="showCloseConfirm = false"
        >
          <div class="unsaved-guard" role="alertdialog" aria-label="未保存修改确认">
            <div class="mobile-only-guard-grabber" />
            <div class="guard-text">
              <strong>保留本机草稿？</strong>
              <span>你可以继续编辑、保留草稿稍后继续，或直接放弃本次未保存更改。</span>
            </div>
            <div class="guard-actions">
              <button type="button" class="zh-btn-primary" @click="closeKeepDraft">保留草稿并关闭</button>
              <button type="button" class="zh-btn-danger" @click="closeDiscardChanges">放弃更改</button>
              <button type="button" class="zh-btn-soft" @click="showCloseConfirm = false">继续编辑</button>
            </div>
          </div>
        </div>

        <div class="modal-body">
          <!-- 快捷模板栏 -->
          <div v-show="templatesOpen" id="review-templates" class="template-bar">
            <div class="tpl-head-row">
              <div class="tpl-head-actions">
                <button
                  v-if="preTemplateSnapshot"
                  type="button"
                  class="draft-btn"
                  @click="undoTemplateApply"
                >
                  <ZhIcon name="undo" :size="12" /> 撤回套用
                </button>
                <button
                  type="button"
                  class="draft-btn"
                  @click="showSaveTplBox = !showSaveTplBox"
                >
                  另存为模板
                </button>
                <button type="button" class="draft-btn" @click="exportCustomTemplatesJson">导出</button>
                <label class="draft-btn" style="cursor: pointer;">
                  导入
                  <input type="file" accept=".json" hidden @change="onSelectTemplateImport" />
                </label>
              </div>
            </div>
            <div v-if="pendingImportTemplates.length" class="draft-banner" style="margin-top: 8px;">
              <span>待导入 {{ pendingImportTemplates.length }} 个模板：{{ pendingImportTemplates.map(t => t.name).join('、') }}</span>
              <div class="draft-banner-btns">
                <button type="button" class="draft-btn primary" @click="confirmImportTemplates">确认导入</button>
                <button type="button" class="draft-btn" @click="pendingImportTemplates = []">取消</button>
              </div>
            </div>
            <div v-if="showSaveTplBox" class="tpl-save-row">
              <input
                v-model="newTplName"
                type="text"
                class="zh-input"
                style="flex: 1; height: 32px; font-size: 12.5px;"
                placeholder="输入个人模板名称…"
                @keydown.enter.prevent="saveCurrentAsCustomTemplate"
              />
              <button type="button" class="draft-btn primary" @click="saveCurrentAsCustomTemplate">保存模板</button>
            </div>
            <div class="template-chips">
              <div
                v-for="tpl in store.allReviewTemplates.value"
                :key="tpl.id"
                class="tpl-chip tpl-card-uniform"
                @click="applyTemplate(tpl)"
              >
                <div class="tpl-card-copy">
                  <strong>{{ tpl.name }}{{ tpl.isBuiltin ? '' : '（自建）' }}</strong>
                  <span>{{ tpl.period }}</span>
                </div>
                <button
                  v-if="!tpl.isBuiltin"
                  type="button"
                  class="draft-btn"
                  title="删除个人模板"
                  @click.stop="store.deleteCustomTemplate(tpl.id); store.showToast('已删除个人模板', 'info')"
                >
                  ×
                </button>
              </div>
            </div>
          </div>

          <label class="field-block">
            <span class="field-label">复盘标题</span>
            <input
              v-model="title"
              type="text"
              class="title-input"
              placeholder="例如：本周个人知识体系构建与深度工作复盘…"
            />
          </label>

          <div class="meta-row">
            <label class="field-block">
              <span class="field-label">归档日期</span>
              <ZhDatePicker v-model="date" :clearable="false" min-width="100%" />
            </label>
            <label class="field-block">
              <span class="field-label">复盘周期</span>
              <ZhSelect v-model="period" :options="periods" min-width="100%" />
            </label>
            <label class="field-block">
              <span class="field-label">分类主题</span>
              <ZhSelect v-model="topic" :options="topics" min-width="100%" />
            </label>
          </div>

          <div class="score-row">
            <div class="score-group">
              <span class="field-label">状态自评（可选，{{ mood }}/5）</span>
              <div class="score-dots">
                <button
                  v-for="n in 5"
                  :key="n"
                  type="button"
                  class="score-pill tnum"
                  :class="{ active: mood === n }"
                  @click="mood = n"
                >
                  {{ n }}
                </button>
              </div>
            </div>
            <div class="score-group">
              <span class="field-label">精力自评（可选，{{ energy }}/5）</span>
              <div class="score-dots">
                <button
                  v-for="n in 5"
                  :key="n"
                  type="button"
                  class="score-pill tnum"
                  :class="{ active: energy === n }"
                  @click="energy = n"
                >
                  {{ n }}
                </button>
              </div>
            </div>
            <label class="pin-toggle">
              <input v-model="pinned" type="checkbox" />
              <span>置顶显示</span>
            </label>
          </div>

          <label class="field-block">
            <span class="field-label icon-label">
              <ZhIcon name="lightbulb" :size="14" />
              <span>核心洞察（将在阅读页高亮展示）</span>
            </span>
            <textarea
              v-model="insight"
              rows="2"
              class="std-textarea insight-input"
              placeholder="用一两句话提炼本次复盘最值得复用的结论或决策原则…"
            />
          </label>

          <!-- 分节正文（支持保留并编辑结构化子章节） -->
          <div class="sections-editor">
            <button v-if="timeSummary.total" type="button" class="draft-btn" @click="addTimeSummary">
              ＋ 插入计划用时与成果 · {{ duration(timeSummary.total) }}
            </button>
            <div class="sections-head">
              <span class="field-label">正文章节</span>
              <button type="button" class="add-sec-btn" @click="addSection">+ 添加章节</button>
            </div>
            <div v-for="(sec, idx) in sections" :key="sec.id" class="section-box">
              <div class="sec-top-row">
                <input v-model="sec.heading" type="text" class="sec-heading-input" :placeholder="`章节标题 ${idx + 1}`" />
                <button type="button" class="add-sub-btn" @click="addSubitem(sec)">+ 子要点</button>
              </div>
              <textarea
                v-model="sec.content"
                rows="3"
                class="std-textarea"
                placeholder="写下你的复盘思考、事实观察与改进措施（回车分段）…"
              />

              <div v-if="sec.subitems.length" class="subitems-editor">
                <div v-for="sub in sec.subitems" :key="sub.id" class="subitem-edit-row">
                  <div class="subitem-edit-head">
                    <input v-model="sub.title" type="text" class="sub-title-input" placeholder="子要点标题" />
                    <button type="button" class="sub-remove-btn" title="移除子要点" @click="removeSubitem(sec, sub.id)">
                      <ZhIcon name="close" :size="12" />
                    </button>
                  </div>
                  <textarea v-model="sub.body" rows="2" class="std-textarea" placeholder="子要点详细说明…" />
                </div>
              </div>
            </div>
          </div>

          <!-- 行动项清单 -->
          <div class="field-block">
            <span class="field-label icon-label">
              <ZhIcon name="target" :size="14" />
              <span>下一步行动</span>
            </span>
            <div class="action-adder">
              <input
                v-model="newActionText"
                type="text"
                class="std-input"
                placeholder="输入具体可执行动作，按回车或点击添加…"
                @keydown.enter.prevent="addAction($event)"
              />
              <button type="button" class="zh-btn-soft" @click="addAction()">添加</button>
            </div>
            <div v-if="actions.length" class="editor-action-list">
              <div v-for="act in actions" :key="act.id" class="editor-action-chip">
                <span>{{ act.text }}</span>
                <button type="button" @click="removeAction(act.id)">
                  <ZhIcon name="close" :size="12" />
                </button>
              </div>
            </div>
          </div>

          <label class="field-block">
            <span class="field-label">标签（用逗号或空格分隔）</span>
            <input v-model="tagsInput" type="text" class="std-input" placeholder="例如：知识体系，深度工作，认知迭代" />
          </label>
        </div>

        <footer class="modal-foot">
          <button type="button" class="zh-btn-soft" @click="requestClose">取消</button>
          <button type="button" class="zh-btn-primary" @click="handleSubmit">
            <ZhIcon name="check" :size="15" />
            <span>{{ copyOnly ? '另存副本' : editId ? '保存修改' : '保存复盘' }}</span>
          </button>
        </footer>
      </div>
    </div>
</template>

<style scoped>
.review-editor-page {
  width: 100%;
  max-width: 860px;
  margin: 0 auto;
}

.editor-modal {
  width: 100%;
  display: flex;
  flex-direction: column;
  overflow: visible;
}

.template-toggle { margin-left:auto; flex-shrink:0; min-height:40px; font-size:14px; }
.editor-back-btn {
  height: 34px;
  padding: 0 12px;
  font-size: 13px;
}

.modal-head {
  padding: 18px 24px 14px;
  border-bottom: 1px solid var(--zh-divider);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.modal-head h2 {
  font-size: 18px;
  font-weight: 700;
  color: var(--zh-ink);
}

.modal-head p {
  margin-top: 2px;
  font-size: 12.5px;
  color: var(--zh-muted);
}

.changed-review {
  padding:14px 20px; background:var(--zh-accent-soft); color:var(--zh-ink);
  font-size:14px; line-height:1.7; overflow-wrap:anywhere;
}
.changed-review summary { color:var(--zh-accent-deep); cursor:pointer; padding:8px 0; }
.changed-review article { max-height:32dvh; overflow:auto; padding:12px; background:var(--zh-panel); border-radius:12px; }
.changed-review article p { white-space:pre-wrap; margin-bottom:8px; }
.draft-banner {
  padding: 10px 24px;
  background: var(--zh-info-soft);
  border-bottom: 1px solid var(--zh-divider);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.draft-banner-left {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: var(--zh-info);
  font-weight: 500;
}

.draft-banner-btns {
  display: flex;
  gap: 8px;
}

.draft-btn {
  height: 28px;
  padding: 0 11px;
  border-radius: 999px;
  border: 1px solid var(--zh-border-strong);
  background: var(--zh-panel);
  color: var(--zh-ink-secondary);
  font-size: 12px;
  font-weight: 600;
}

.draft-btn.primary {
  background: var(--zh-info);
  border-color: var(--zh-info);
  color: #ffffff;
}

.unsaved-guard {
  padding: 14px 24px;
  background: var(--zh-warning-soft);
  border-bottom: 1px solid rgba(200, 126, 34, 0.22);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.guard-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.guard-text strong {
  font-size: 13.5px;
  color: var(--zh-ink);
}

.guard-text span {
  font-size: 12px;
  color: var(--zh-ink-secondary);
}

.guard-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.modal-body {
  padding: 18px 24px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.field-label {
  display: block;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--zh-ink-secondary);
  margin-bottom: 6px;
}

.icon-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.icon-label svg {
  color: var(--zh-accent);
}

.template-chips {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

.tpl-chip {
  padding: 9px 11px;
  border-radius: 12px;
  border: 1px solid var(--zh-border);
  background: var(--zh-field);
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.tpl-chip:hover {
  border-color: var(--zh-accent);
  background: var(--zh-accent-soft);
}

.tpl-chip strong {
  font-size: 12.5px;
  color: var(--zh-ink);
}

.tpl-chip span {
  font-size: 11px;
  color: var(--zh-muted);
}

.field-block {
  display: flex;
  flex-direction: column;
}

.title-input {
  height: 44px;
  padding: 0 14px;
  border-radius: 12px;
  border: 1px solid var(--zh-border-strong);
  background: var(--zh-panel);
  color: var(--zh-ink);
  font-size: 16px;
  font-weight: 600;
  outline: none;
}

.title-input:focus, .std-input:focus, .std-textarea:focus, .sec-heading-input:focus, .sub-title-input:focus {
  border-color: var(--zh-accent);
}

.meta-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.std-input {
  height: 38px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid var(--zh-border);
  background: var(--zh-field);
  color: var(--zh-ink);
  font-size: 13.5px;
  outline: none;
}

.std-input option {
  background: var(--zh-panel);
  color: var(--zh-ink);
}

.score-row {
  display: flex;
  align-items: flex-end;
  gap: 20px;
  flex-wrap: wrap;
}

.score-dots {
  display: flex;
  gap: 6px;
}

.score-pill {
  width: 32px;
  height: 32px;
  border-radius: 9px;
  border: 1px solid var(--zh-border);
  background: var(--zh-field);
  color: var(--zh-ink-secondary);
  font-size: 13px;
  font-weight: 600;
}

.score-pill.active {
  background: var(--zh-accent);
  border-color: var(--zh-accent);
  color: var(--zh-on-accent);
}

.pin-toggle {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--zh-ink-secondary);
  cursor: pointer;
}

.pin-toggle input {
  accent-color: var(--zh-accent);
}

.std-textarea {
  width: 100%;
  padding: 10px 12px;
  border-radius: 11px;
  border: 1px solid var(--zh-border);
  background: var(--zh-field);
  color: var(--zh-ink);
  font-size: 13.5px;
  line-height: 1.65;
  resize: vertical;
  outline: none;
}

.insight-input {
  background: var(--zh-accent-soft);
  border-color: rgba(82, 163, 102, 0.22);
}

.sections-editor {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.sections-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.add-sec-btn, .add-sub-btn {
  border: none;
  background: var(--zh-accent-soft);
  color: var(--zh-accent-deep);
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.section-box {
  padding: 12px;
  border-radius: 13px;
  border: 1px solid var(--zh-border);
  background: var(--zh-panel);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sec-top-row {
  display: flex;
  gap: 8px;
  align-items: center;
}

.sec-heading-input {
  flex: 1;
  height: 34px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid var(--zh-border);
  background: var(--zh-field);
  font-size: 13.5px;
  font-weight: 600;
  outline: none;
}

.subitems-editor {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-left: 12px;
  border-left: 2px solid var(--zh-accent-soft);
}

.subitem-edit-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.subitem-edit-head {
  display: flex;
  gap: 6px;
  align-items: center;
}

.sub-title-input {
  flex: 1;
  height: 32px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid var(--zh-border);
  background: var(--zh-field);
  font-size: 13px;
  font-weight: 600;
  outline: none;
}

.sub-remove-btn {
  width: 26px;
  height: 26px;
  border-radius: 7px;
  border: none;
  background: transparent;
  color: var(--zh-muted);
  display: grid;
  place-items: center;
}

.sub-remove-btn:hover {
  background: var(--zh-danger-soft);
  color: var(--zh-danger);
}

.action-adder {
  display: flex;
  gap: 8px;
}

.action-adder .std-input {
  flex: 1;
}

.editor-action-list {
  margin-top: 8px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.editor-action-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 999px;
  background: var(--zh-accent-soft);
  color: var(--zh-accent-deep);
  font-size: 12.5px;
}

.editor-action-chip button {
  border: none;
  background: transparent;
  padding: 0;
  color: inherit;
  display: inline-flex;
}

.modal-foot {
  padding: 14px 24px;
  border-top: 1px solid var(--zh-divider);
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.mobile-only-guard-grabber {
  display: none;
}

@media (max-width: 768px) {
  .unsaved-guard-wrap {
    position: fixed;
    inset: 0;
    z-index: 80;
    background: rgba(12, 20, 15, 0.45);
    display: flex;
    align-items: flex-end;
    justify-content: center;
  }
  .unsaved-guard {
    width: 100%;
    padding: 12px 16px calc(24px + env(safe-area-inset-bottom, 0px));
    border-radius: 28px 28px 0 0;
    border-bottom: none;
    background: var(--zh-panel);
    flex-direction: column;
    align-items: stretch;
    gap: 16px;
    box-shadow: 0 -16px 40px rgba(0, 0, 0, 0.24);
  }
  .mobile-only-guard-grabber {
    display: block;
    width: 40px;
    height: 4px;
    border-radius: 999px;
    background: var(--zh-border-strong, rgba(120, 134, 125, 0.35));
    margin: 0 auto;
  }
  .guard-actions {
    flex-direction: column;
    gap: 8px;
  }
  .guard-actions button {
    width: 100%;
    min-height: 44px;
    justify-content: center;
  }
  .editor-modal {
    border-radius: var(--m-r-20, 20px);
  }
  .modal-head {
    padding: var(--m-sp-16, 16px) var(--m-sp-16, 16px) var(--m-sp-12, 12px);
  }
  .editor-back-btn {
    display: none;
  }
  .modal-body {
    padding: var(--m-sp-16, 16px) var(--m-sp-16, 16px) var(--m-sp-24, 24px);
    overflow: visible;
  }
  .modal-foot {
    position: fixed;
    left: var(--m-sp-16, 16px);
    right: var(--m-sp-16, 16px);
    bottom: calc(var(--m-sp-12, 12px) + env(safe-area-inset-bottom, 0px));
    z-index: 40;
    padding: var(--m-sp-8, 8px);
    gap: var(--m-sp-8, 8px);
    border: 0.5px solid var(--ios-glass-edge, rgba(20, 40, 28, 0.1));
    border-radius: var(--m-r-32, 32px);
    background: var(--ios-glass-surface, rgba(252, 254, 252, 0.96));
    box-shadow: var(--ios-glass-shadow, 0 10px 24px -6px rgba(15, 32, 21, 0.16)),
      inset 0 1px 0 var(--ios-glass-rim, rgba(255, 255, 255, 0.88));
    transform: translateZ(0);
  }
  .modal-foot button {
    flex: 1;
    min-height: var(--m-touch, 44px);
    justify-content: center;
  }
  .score-row {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 680px) {
  .template-chips {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .meta-row {
    grid-template-columns: minmax(0, 1fr);
  }
}
.tpl-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.tpl-head-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.tpl-save-row {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.tpl-card-uniform {
  display: flex;
  flex-direction: row !important;
  align-items: center !important;
  justify-content: space-between !important;
  gap: 8px;
  text-align: left !important;
  padding: 12px 14px;
  cursor: pointer;
}

.tpl-card-copy {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  text-align: left;
}

.tpl-card-copy span {
  font-size: 11.5px;
  color: var(--zh-muted);
}

</style>
