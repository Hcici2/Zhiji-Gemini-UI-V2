<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { BriefItem } from '../utils/projectBrief'
import { briefText } from '../utils/projectBrief'
import ZhIcon from './ZhIcon.vue'

const props = defineProps<{ title:string; items:BriefItem[] }>()
const selected = ref<string[]>([])
const preview = ref(false)
const result = ref('')
const output = ref<HTMLTextAreaElement>()
const text = computed(() => briefText(props.title,props.items,selected.value))
watch(text,() => {
  preview.value = false
  result.value = ''
})
async function copy() {
  const content = text.value
  if (!preview.value || !content) return
  try {
    await navigator.clipboard.writeText(content)
    if (text.value === content) result.value = '已复制到剪贴板'
  } catch {
    output.value?.focus()
    output.value?.select()
    result.value = '请手动复制选中的文字'
  }
}
</script>

<template>
  <div v-if="preview">
    <p>这是将要复制的全部内容。</p>
    <textarea ref="output" class="zh-input" :value="text" readonly aria-label="交接预览"/>
    <p v-if="result" role="status">{{ result }}</p>
    <footer>
      <button class="zh-btn-soft" @click="preview=false;result=''">调整选择</button>
      <button class="zh-btn-primary" @click="copy"><ZhIcon name="copy" :size="16"/>复制文本</button>
    </footer>
  </div>
  <div v-else>
    <p>只整理「{{ title }}」本层的勾选内容。资料夹内仅列标题和出处。子项目、附件和阅读批注不会带出。</p>
    <div class="entries">
      <label v-for="item in items" :key="item.id">
        <input type="checkbox" v-model="selected" :value="item.id"/>
        <span><small>{{ item.source }}</small>{{ item.title }}</span>
      </label>
    </div>
    <footer>
      <small>仅在本机整理</small>
      <button class="zh-btn-primary" :disabled="!text" @click="preview=true">预览{{ selected.length ? ' · ' + selected.length : '' }}</button>
    </footer>
  </div>
</template>

<style scoped>
p,small { font-size:13px; color:var(--zh-muted); line-height:1.6; }
.entries,textarea { width:100%; max-height:44dvh; overflow:auto; margin-top:12px; overscroll-behavior:contain; }
textarea { height:42dvh; padding:12px; resize:none; font-size:15px; line-height:1.6; }
label,footer { display:flex; align-items:center; gap:12px; }
label { padding:10px 6px; border-top:1px solid var(--zh-divider); cursor:pointer; font-size:15px; line-height:1.5; }
label:hover { background:var(--zh-accent-soft); }
input { width:19px; height:19px; accent-color:var(--zh-accent-deep); flex:none; }
small { display:block; }
footer { justify-content:space-between; margin-top:16px; }
</style>
