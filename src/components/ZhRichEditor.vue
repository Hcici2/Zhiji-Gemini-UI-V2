<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import ZhIcon from './ZhIcon.vue'

const props = withDefaults(
  defineProps<{
    modelValue: string
    placeholder?: string
  }>(),
  {
    placeholder: '开始记录你的思考、摘录或观察…'
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const editorEl = ref<HTMLDivElement | null>(null)
const isComposing = ref(false)
const showFindReplace = ref(false)
const findText = ref('')
const replaceText = ref('')
const replaceFeedback = ref('')

// 当前光标激活的格式状态
const activeFormats = ref({
  h2: false,
  quote: false,
  list: false,
  bold: false
})

// 撤销 / 回撤（重做）历史栈
interface EditorSnapshot {
  html: string
  md: string
}
const history = ref<EditorSnapshot[]>([])
const historyIndex = ref(-1)
let lastEmittedMd = ''
let typingTimer: ReturnType<typeof setTimeout> | null = null

const canUndo = computed(() => historyIndex.value > 0)
const canRedo = computed(() => historyIndex.value >= 0 && historyIndex.value < history.value.length - 1)

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function formatInlineHtml(text: string): string {
  const escaped = escapeHtml(text)
  return escaped.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
}

function markdownToHtml(md: string): string {
  const normalized = (md || '').replace(/\r\n/g, '\n').trim()
  if (!normalized) return ''

  const lines = normalized.split('\n')
  const htmlParts: string[] = []
  let listItems: string[] = []

  function flushList() {
    if (listItems.length) {
      htmlParts.push(`<ul>${listItems.map(item => `<li>${item}</li>`).join('')}</ul>`)
      listItems = []
    }
  }

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) {
      flushList()
      continue
    }
    if (/^[-*•]\s+/.test(line)) {
      listItems.push(formatInlineHtml(line.replace(/^[-*•]\s+/, '')) || '<br>')
      continue
    }
    flushList()
    if (/^---+$/.test(line)) {
      htmlParts.push('<hr>')
    } else if (/^###\s+/.test(line)) {
      htmlParts.push(`<h3>${formatInlineHtml(line.replace(/^###\s+/, '')) || '<br>'}</h3>`)
    } else if (/^#{1,2}\s+/.test(line)) {
      htmlParts.push(`<h2>${formatInlineHtml(line.replace(/^#{1,2}\s+/, '')) || '<br>'}</h2>`)
    } else if (/^>\s*/.test(line)) {
      htmlParts.push(`<blockquote>${formatInlineHtml(line.replace(/^>\s*/, '')) || '<br>'}</blockquote>`)
    } else {
      htmlParts.push(`<p>${formatInlineHtml(line)}</p>`)
    }
  }
  flushList()
  return htmlParts.join('')
}

function serializeInline(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent || '').replace(/\u00A0/g, ' ')
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return ''
  const el = node as HTMLElement
  const tag = el.tagName.toUpperCase()
  if (tag === 'BR') return ''
  const inner = Array.from(el.childNodes).map(serializeInline).join('')
  if ((tag === 'STRONG' || tag === 'B') && inner.trim()) {
    return `**${inner.trim()}**`
  }
  return inner
}

function htmlToMarkdown(root: HTMLElement): string {
  const blocks: string[] = []

  for (const child of Array.from(root.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      const txt = (child.textContent || '').trim()
      if (txt) blocks.push(txt)
      continue
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue
    const el = child as HTMLElement
    const tag = el.tagName.toUpperCase()

    if (tag === 'UL' || tag === 'OL') {
      const items = Array.from(el.querySelectorAll(':scope > li'))
        .map(li => `- ${serializeInline(li).trim()}`)
      if (items.length) blocks.push(items.join('\n'))
    } else if (tag === 'H1' || tag === 'H2') {
      const txt = serializeInline(el).trim()
      blocks.push(txt ? `## ${txt}` : '')
    } else if (tag === 'H3') {
      const txt = serializeInline(el).trim()
      blocks.push(txt ? `### ${txt}` : '')
    } else if (tag === 'BLOCKQUOTE') {
      const txt = serializeInline(el).trim()
      blocks.push(txt ? `> ${txt}` : '')
    } else if (tag === 'HR') {
      blocks.push('---')
    } else {
      // P or DIV
      const hasSubBlocks = Array.from(el.children).some(c =>
        ['H1', 'H2', 'H3', 'BLOCKQUOTE', 'UL', 'OL', 'P', 'DIV'].includes(c.tagName.toUpperCase())
      )
      if (hasSubBlocks) {
        const sub = htmlToMarkdown(el)
        if (sub) blocks.push(sub)
      } else {
        const txt = serializeInline(el).trim()
        if (txt) blocks.push(txt)
      }
    }
  }

  return blocks.filter(Boolean).join('\n\n')
}

function normalizeEditorDom(root: HTMLElement) {
  // 解包 Chromium execCommand 可能产生的 <p><ul>...</ul></p> 嵌套，防止 innerHTML 还原时分裂出空 <p>
  const nestedLists = root.querySelectorAll('p > ul, p > ol, blockquote > ul')
  nestedLists.forEach(list => {
    const parent = list.parentElement
    if (parent && parent.parentElement === root && parent.childNodes.length === 1) {
      root.replaceChild(list, parent)
    }
  })
}

function recordSnapshot(force = false) {
  const el = editorEl.value
  if (!el) return
  normalizeEditorDom(el)
  const html = el.innerHTML
  const md = htmlToMarkdown(el)
  const current = history.value[historyIndex.value]
  if (!force && current && current.html === html) return

  // 截断当前索引之后的回撤栈
  const nextStack = history.value.slice(0, historyIndex.value + 1)
  nextStack.push({ html, md })
  if (nextStack.length > 50) nextStack.shift()
  history.value = nextStack
  historyIndex.value = nextStack.length - 1
}

function initFromMarkdown(md: string) {
  const el = editorEl.value
  if (!el) return
  const html = markdownToHtml(md)
  el.innerHTML = html
  if (!el.textContent?.trim()) {
    el.innerHTML = ''
  }
  lastEmittedMd = md
  history.value = [{ html: el.innerHTML, md }]
  historyIndex.value = 0
  updateActiveFormatState()
}

watch(
  () => props.modelValue,
  val => {
    if (val !== lastEmittedMd) {
      initFromMarkdown(val)
    }
  }
)

function placeCaretAtEnd(el: HTMLElement) {
  el.focus()
  const sel = window.getSelection()
  if (!sel) return
  const range = document.createRange()
  range.selectNodeContents(el)
  range.collapse(false)
  sel.removeAllRanges()
  sel.addRange(range)
}

function ensureSelectionInsideEditor() {
  const el = editorEl.value
  if (!el) return
  const sel = window.getSelection()
  if (!sel || sel.rangeCount === 0 || !el.contains(sel.anchorNode)) {
    if (!el.innerHTML.trim()) {
      el.innerHTML = '<p><br></p>'
    }
    const target = (el.lastElementChild as HTMLElement) || el
    placeCaretAtEnd(target)
  }
}

function getCurrentBlockTag(): string {
  const el = editorEl.value
  const sel = window.getSelection()
  if (!el || !sel || !sel.anchorNode || !el.contains(sel.anchorNode)) return ''
  let cur: Node | null = sel.anchorNode
  while (cur && cur !== el) {
    if (cur.nodeType === Node.ELEMENT_NODE) {
      const tag = (cur as HTMLElement).tagName.toUpperCase()
      if (['H1', 'H2', 'H3', 'BLOCKQUOTE', 'LI', 'UL', 'P', 'DIV'].includes(tag)) {
        return tag
      }
    }
    cur = cur.parentNode
  }
  return ''
}

function updateActiveFormatState() {
  const el = editorEl.value
  const sel = window.getSelection()
  if (!el || !sel || !sel.anchorNode || !el.contains(sel.anchorNode)) {
    activeFormats.value = { h2: false, quote: false, list: false, bold: false }
    return
  }
  let hasH2 = false
  let hasQuote = false
  let hasList = false
  let cur: Node | null = sel.anchorNode
  while (cur && cur !== el) {
    if (cur.nodeType === Node.ELEMENT_NODE) {
      const tag = (cur as HTMLElement).tagName.toUpperCase()
      if (tag === 'H1' || tag === 'H2') hasH2 = true
      if (tag === 'BLOCKQUOTE') hasQuote = true
      if (tag === 'LI' || tag === 'UL') hasList = true
    }
    cur = cur.parentNode
  }
  let isBold = false
  try {
    isBold = document.queryCommandState('bold')
  } catch {
    isBold = false
  }
  activeFormats.value = {
    h2: hasH2,
    quote: hasQuote,
    list: hasList,
    bold: isBold
  }
}

function syncOutAndScheduleHistory(immediateHistory = false) {
  const el = editorEl.value
  if (!el) return
  if (!el.textContent?.trim() && !el.querySelector('ul, blockquote, h2, h3')) {
    el.innerHTML = ''
  }
  const md = htmlToMarkdown(el)
  lastEmittedMd = md
  emit('update:modelValue', md)
  updateActiveFormatState()

  if (typingTimer) clearTimeout(typingTimer)
  if (immediateHistory) {
    recordSnapshot()
  } else {
    typingTimer = setTimeout(() => {
      recordSnapshot()
    }, 360)
  }
}

function applyDirectFormat(kind: 'h2' | 'quote' | 'list' | 'bold') {
  const el = editorEl.value
  if (!el) return
  if (typingTimer) {
    clearTimeout(typingTimer)
    typingTimer = null
  }
  recordSnapshot()
  ensureSelectionInsideEditor()

  if (kind === 'bold') {
    const sel = window.getSelection()
    if (sel && sel.isCollapsed) {
      // 未选中文字时先切换加粗输入态；若在空行，也可直接加粗当前输入
      document.execCommand('bold', false)
    } else {
      document.execCommand('bold', false)
    }
  } else if (kind === 'list') {
    const blockTag = getCurrentBlockTag()
    if (blockTag === 'H1' || blockTag === 'H2' || blockTag === 'H3' || blockTag === 'BLOCKQUOTE') {
      document.execCommand('formatBlock', false, 'p')
    }
    document.execCommand('insertUnorderedList', false)
  } else if (kind === 'h2') {
    if (activeFormats.value.list) {
      document.execCommand('insertUnorderedList', false)
    }
    if (activeFormats.value.h2) {
      document.execCommand('formatBlock', false, 'p')
    } else {
      document.execCommand('formatBlock', false, 'h2')
    }
  } else if (kind === 'quote') {
    if (activeFormats.value.list) {
      document.execCommand('insertUnorderedList', false)
    }
    if (activeFormats.value.quote) {
      document.execCommand('formatBlock', false, 'p')
    } else {
      document.execCommand('formatBlock', false, 'blockquote')
    }
  }

  syncOutAndScheduleHistory(true)
}

function undo() {
  if (!canUndo.value || !editorEl.value) return
  if (typingTimer) {
    clearTimeout(typingTimer)
    typingTimer = null
  }
  historyIndex.value -= 1
  const snap = history.value[historyIndex.value]
  editorEl.value.innerHTML = snap.html
  lastEmittedMd = snap.md
  emit('update:modelValue', snap.md)
  if (snap.html) placeCaretAtEnd(editorEl.value)
  updateActiveFormatState()
}

function redo() {
  if (!canRedo.value || !editorEl.value) return
  if (typingTimer) {
    clearTimeout(typingTimer)
    typingTimer = null
  }
  historyIndex.value += 1
  const snap = history.value[historyIndex.value]
  editorEl.value.innerHTML = snap.html
  lastEmittedMd = snap.md
  emit('update:modelValue', snap.md)
  if (snap.html) placeCaretAtEnd(editorEl.value)
  updateActiveFormatState()
}

function runReplaceAll() {
  const needle = findText.value
  const el = editorEl.value
  if (!needle || !el) return
  const currentMd = htmlToMarkdown(el)
  const parts = currentMd.split(needle)
  if (parts.length <= 1) {
    replaceFeedback.value = `未找到「${needle}」`
    return
  }
  recordSnapshot()
  const nextMd = parts.join(replaceText.value)
  el.innerHTML = markdownToHtml(nextMd)
  lastEmittedMd = nextMd
  emit('update:modelValue', nextMd)
  recordSnapshot(true)
  replaceFeedback.value = `已替换 ${parts.length - 1} 处`
}

function onInput() {
  if (isComposing.value) return
  syncOutAndScheduleHistory(false)
}

function onCompositionEnd() {
  isComposing.value = false
  syncOutAndScheduleHistory(false)
}

function onKeydown(e: KeyboardEvent) {
  if (isComposing.value) return
  const mod = e.ctrlKey || e.metaKey
  if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
    e.preventDefault()
    undo()
    return
  }
  if ((mod && e.key.toLowerCase() === 'y') || (mod && e.shiftKey && e.key.toLowerCase() === 'z')) {
    e.preventDefault()
    redo()
    return
  }
  if (mod && e.key.toLowerCase() === 'b') {
    e.preventDefault()
    e.stopPropagation()
    applyDirectFormat('bold')
    return
  }
  if (e.key === 'Enter') {
    // 换行前立即记录一次快照，使逐段撤销更跟手
    recordSnapshot()
  }
}

function onPaste(e: ClipboardEvent) {
  e.preventDefault()
  const text = e.clipboardData?.getData('text/plain') ?? ''
  if (!text) return
  recordSnapshot()
  document.execCommand('insertText', false, text)
  syncOutAndScheduleHistory(true)
}

onMounted(() => {
  try {
    document.execCommand('defaultParagraphSeparator', false, 'p')
  } catch {
    // ignore
  }
  initFromMarkdown(props.modelValue)
  document.addEventListener('selectionchange', updateActiveFormatState)
})

onBeforeUnmount(() => {
  if (typingTimer) clearTimeout(typingTimer)
  document.removeEventListener('selectionchange', updateActiveFormatState)
})
</script>

<template>
  <div class="zh-rich-editor">
    <div class="rich-toolbar" role="toolbar" aria-label="正文排版工具栏">
      <div class="fmt-group">
        <button
          type="button"
          class="fmt-btn"
          :class="{ active: activeFormats.h2 }"
          title="设为二级标题（再次点击恢复正文）"
          @mousedown.prevent="applyDirectFormat('h2')"
        >
          标题
        </button>
        <button
          type="button"
          class="fmt-btn"
          :class="{ active: activeFormats.quote }"
          title="设为引用段落（再次点击恢复正文）"
          @mousedown.prevent="applyDirectFormat('quote')"
        >
          引用
        </button>
        <button
          type="button"
          class="fmt-btn"
          :class="{ active: activeFormats.list }"
          title="设为项目列表（再次点击恢复正文）"
          @mousedown.prevent="applyDirectFormat('list')"
        >
          列表
        </button>
        <button
          type="button"
          class="fmt-btn"
          :class="{ active: activeFormats.bold }"
          title="加粗（Ctrl + B）"
          @mousedown.prevent="applyDirectFormat('bold')"
        >
          加粗
        </button>
      </div>

      <span class="toolbar-divider" />

      <div class="fmt-group">
        <button
          type="button"
          class="fmt-btn"
          :disabled="!canUndo"
          title="撤销（Ctrl + Z）"
          @mousedown.prevent="undo"
        >
          <ZhIcon name="undo" :size="13" />
          <span>撤销</span>
        </button>
        <button
          type="button"
          class="fmt-btn"
          :disabled="!canRedo"
          title="回撤 / 重做（Ctrl + Y）"
          @mousedown.prevent="redo"
        >
          <ZhIcon name="redo" :size="13" />
          <span>回撤</span>
        </button>
      </div>

      <button
        type="button"
        class="fmt-btn find-trigger"
        :class="{ active: showFindReplace }"
        @click="showFindReplace = !showFindReplace; replaceFeedback = ''"
      >
        <ZhIcon name="search" :size="13" />
        <span>查找替换</span>
      </button>
    </div>

    <div v-if="showFindReplace" class="find-replace-bar">
      <input v-model="findText" type="text" class="zh-input sm-field" placeholder="查找文本…" @input="replaceFeedback = ''" />
      <input v-model="replaceText" type="text" class="zh-input sm-field" placeholder="替换为…" />
      <button type="button" class="zh-btn-primary sm-btn" @click="runReplaceAll">全部替换</button>
      <span v-if="replaceFeedback" class="replace-msg">{{ replaceFeedback }}</span>
    </div>

    <div
      ref="editorEl"
      class="rich-canvas"
      contenteditable="true"
      role="textbox"
      aria-multiline="true"
      :data-placeholder="placeholder"
      @input="onInput"
      @compositionstart="isComposing = true"
      @compositionend="onCompositionEnd"
      @keydown="onKeydown"
      @paste="onPaste"
    />
  </div>
</template>

<style scoped>
.zh-rich-editor {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.rich-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 8px 0;
  border-top: 1px solid var(--zh-border);
  border-bottom: 1px solid var(--zh-border);
}

.fmt-group {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.toolbar-divider {
  width: 1px;
  height: 18px;
  background: var(--zh-border-strong);
  margin: 0 2px;
}

.fmt-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 11px;
  border: 1px solid var(--zh-border);
  border-radius: 8px;
  background: var(--zh-field);
  color: var(--zh-ink-secondary);
  font-size: 12.5px;
  font-weight: 500;
  transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease;
}

.fmt-btn:hover:not(:disabled) {
  background: var(--zh-field-hover);
  border-color: var(--zh-accent-ring);
  color: var(--zh-accent-deep);
}

.fmt-btn.active {
  background: var(--zh-accent-soft);
  border-color: var(--zh-accent);
  color: var(--zh-accent-deep);
  font-weight: 600;
}

.find-trigger {
  margin-left: auto;
}

.find-replace-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.sm-field {
  height: 32px;
  font-size: 12.5px;
  padding: 0 10px;
  flex: 1;
  min-width: 140px;
}

.sm-btn {
  height: 32px;
  padding: 0 12px;
  font-size: 12.5px;
}

.replace-msg {
  font-size: 12px;
  color: var(--zh-accent-deep);
  font-weight: 500;
}

.rich-canvas {
  width: 100%;
  min-height: 340px;
  padding: 18px 20px;
  border-radius: var(--zh-radius-md);
  border: 1px solid var(--zh-border);
  background: var(--zh-field);
  color: var(--zh-ink);
  font-size: var(--zh-body, 15.5px);
  line-height: var(--zh-body-lh, 1.82);
  outline: none;
  cursor: text;
  transition: border-color 140ms ease, background-color 140ms ease, box-shadow 140ms ease;
}

.rich-canvas:focus {
  background: var(--zh-panel);
  border-color: var(--zh-accent);
  box-shadow: 0 0 0 3px var(--zh-accent-ring);
}

.rich-canvas:empty::before {
  content: attr(data-placeholder);
  color: var(--zh-muted);
  pointer-events: none;
}

.rich-canvas :deep(h2) {
  font-size: 1.2em;
  font-weight: 700;
  color: var(--zh-ink);
  margin: 12px 0 6px;
  line-height: 1.4;
}

.rich-canvas :deep(h2:first-child) {
  margin-top: 0;
}

.rich-canvas :deep(h3) {
  font-size: 1.05em;
  font-weight: 700;
  color: var(--zh-ink-secondary);
  margin: 10px 0 4px;
}

.rich-canvas :deep(p),
.rich-canvas :deep(div) {
  margin: 0 0 8px;
}

.rich-canvas :deep(p:last-child),
.rich-canvas :deep(div:last-child) {
  margin-bottom: 0;
}

.rich-canvas :deep(blockquote) {
  margin: 8px 0;
  padding: 10px 14px;
  border-left: 3px solid var(--zh-accent);
  border-radius: 0 10px 10px 0;
  background: var(--zh-accent-soft);
  color: var(--zh-ink-secondary);
}

.rich-canvas :deep(ul) {
  margin: 6px 0 10px;
  padding-left: 22px;
}

.rich-canvas :deep(li) {
  margin: 4px 0;
}

.rich-canvas :deep(li::marker) {
  color: var(--zh-accent);
}

.rich-canvas :deep(strong),
.rich-canvas :deep(b) {
  font-weight: 700;
  color: var(--zh-ink);
}

.rich-canvas :deep(hr) {
  border: none;
  border-top: 1px solid var(--zh-divider);
  margin: 12px 0;
}

@media (max-width: 768px) {
  .rich-toolbar {
    gap: var(--m-sp-8, 8px);
  }
  .tool-btn {
    min-height: var(--m-size-40, 40px);
    padding: 0 var(--m-sp-12, 12px);
    font-size: 13px;
  }
  .find-replace-bar {
    gap: var(--m-sp-8, 8px);
  }
  .sm-field {
    min-width: 0;
    min-height: var(--m-touch, 44px);
    font-size: 16px;
  }
  .sm-btn {
    min-height: var(--m-touch, 44px);
    padding: 0 var(--m-sp-16, 16px);
  }
  .rich-canvas {
    padding: var(--m-sp-16, 16px);
    min-height: 260px;
    font-size: 16px;
    border-radius: var(--m-r-12, 12px);
  }
}
</style>
