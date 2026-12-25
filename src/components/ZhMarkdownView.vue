<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    content: string
    compact?: boolean
    highlightQuery?: string
    activeMatchLine?: number
  }>(),
  {
    compact: false,
    highlightQuery: '',
    activeMatchLine: -1
  }
)

interface MdBlock {
  key: string
  lineIdx: number
  type: 'h1' | 'h2' | 'h3' | 'quote' | 'li' | 'hr' | 'p' | 'blank'
  id?: string
  text: string
}

const blocks = computed<MdBlock[]>(() => {
  let headingCounter = 0
  return (props.content || '').split('\n').map((raw, idx) => {
    const trimmed = raw.trim()
    if (!trimmed) return { key: `l-${idx}`, lineIdx: idx, type: 'blank', text: '' }
    if (/^---+$/.test(trimmed)) return { key: `l-${idx}`, lineIdx: idx, type: 'hr', text: '' }
    if (/^###\s+/.test(trimmed)) {
      return { key: `l-${idx}`, lineIdx: idx, type: 'h3', id: `heading-${headingCounter++}`, text: trimmed.replace(/^###\s+/, '') }
    }
    if (/^##\s+/.test(trimmed)) {
      return { key: `l-${idx}`, lineIdx: idx, type: 'h2', id: `heading-${headingCounter++}`, text: trimmed.replace(/^##\s+/, '') }
    }
    if (/^#\s+/.test(trimmed)) {
      return { key: `l-${idx}`, lineIdx: idx, type: 'h1', id: `heading-${headingCounter++}`, text: trimmed.replace(/^#\s+/, '') }
    }
    if (/^>\s*/.test(trimmed)) {
      return { key: `l-${idx}`, lineIdx: idx, type: 'quote', text: trimmed.replace(/^>\s*/, '') }
    }
    if (/^[-*•]\s+/.test(trimmed)) {
      return { key: `l-${idx}`, lineIdx: idx, type: 'li', text: trimmed.replace(/^[-*•]\s+/, '') }
    }
    return { key: `l-${idx}`, lineIdx: idx, type: 'p', text: trimmed }
  })
})

function parseInlineSegments(text: string): { text: string; bold: boolean }[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts
    .filter(Boolean)
    .map(seg =>
      seg.startsWith('**') && seg.endsWith('**')
        ? { text: seg.slice(2, -2), bold: true }
        : { text: seg, bold: false }
    )
}
</script>

<template>
  <div class="zh-md" :class="{ compact }">
    <template v-for="blk in blocks" :key="blk.key">
      <div v-if="blk.type === 'blank'" class="md-gap" />
      <hr v-else-if="blk.type === 'hr'" class="md-hr" />
      <h2
        v-else-if="blk.type === 'h1' || blk.type === 'h2'"
        :id="blk.id"
        class="md-h2"
        :class="{ 'is-match': activeMatchLine === blk.lineIdx && highlightQuery.trim() }"
      >
        {{ blk.text }}
      </h2>
      <h3
        v-else-if="blk.type === 'h3'"
        :id="blk.id"
        class="md-h3"
        :class="{ 'is-match': activeMatchLine === blk.lineIdx && highlightQuery.trim() }"
      >
        {{ blk.text }}
      </h3>
      <blockquote
        v-else-if="blk.type === 'quote'"
        :id="`prose-line-${blk.lineIdx}`"
        class="md-quote"
        :class="{ 'is-match': activeMatchLine === blk.lineIdx && highlightQuery.trim() }"
      >
        <template v-for="(s, si) in parseInlineSegments(blk.text)" :key="si">
          <strong v-if="s.bold">{{ s.text }}</strong>
          <template v-else>{{ s.text }}</template>
        </template>
      </blockquote>
      <div
        v-else-if="blk.type === 'li'"
        :id="`prose-line-${blk.lineIdx}`"
        class="md-li"
        :class="{ 'is-match': activeMatchLine === blk.lineIdx && highlightQuery.trim() }"
      >
        <span class="md-bullet" />
        <span>
          <template v-for="(s, si) in parseInlineSegments(blk.text)" :key="si">
            <strong v-if="s.bold">{{ s.text }}</strong>
            <template v-else>{{ s.text }}</template>
          </template>
        </span>
      </div>
      <p
        v-else
        :id="`prose-line-${blk.lineIdx}`"
        class="md-p"
        :class="{ 'is-match': activeMatchLine === blk.lineIdx && highlightQuery.trim() }"
      >
        <template v-for="(s, si) in parseInlineSegments(blk.text)" :key="si">
          <strong v-if="s.bold">{{ s.text }}</strong>
          <template v-else>{{ s.text }}</template>
        </template>
      </p>
    </template>
  </div>
</template>

<style scoped>
.zh-md {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: var(--zh-body, 15.5px);
  line-height: var(--zh-body-lh, 1.82);
  color: var(--zh-ink);
}

.zh-md.compact {
  font-size: 13.5px;
  line-height: 1.72;
  gap: 6px;
}

.md-gap {
  height: 4px;
}

.md-hr {
  border: none;
  border-top: 1px solid var(--zh-divider);
  margin: 8px 0;
}

.md-h2 {
  font-size: 1.15em;
  font-weight: 700;
  color: var(--zh-ink);
  margin-top: 10px;
  letter-spacing: -0.01em;
}

.md-h2:first-child {
  margin-top: 0;
}

.md-h3 {
  font-size: 1.02em;
  font-weight: 700;
  color: var(--zh-ink-secondary);
  margin-top: 6px;
}

.md-p {
  margin: 0;
  color: var(--zh-ink);
}

.md-quote {
  margin: 4px 0;
  padding: 10px 14px;
  border-left: 3px solid var(--zh-accent);
  border-radius: 0 10px 10px 0;
  background: var(--zh-accent-soft);
  color: var(--zh-ink-secondary);
}

.md-li {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  color: var(--zh-ink);
}

.md-bullet {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--zh-accent);
  margin-top: 0.72em;
  flex-shrink: 0;
}

.is-match {
  background: var(--zh-warning-soft);
  border-radius: 6px;
  padding: 2px 6px;
}
</style>
