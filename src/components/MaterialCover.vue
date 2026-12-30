<script setup lang="ts">
import { ref, watch } from 'vue'
import { fileKey, getFile } from '../services/localFiles'
import { useZhijiStore } from '../store/useZhijiStore'
import type { AttachmentFile } from '../types'
import ZhIcon, { type ZhIconName } from './ZhIcon.vue'

const props = defineProps<{ file?:AttachmentFile; icon:ZhIconName }>()
const store = useZhijiStore()
const cover = ref('')
watch([store.currentWorkspace, () => props.file], async ([ws,file],_,clean) => {
  let url = '', active = true
  clean(() => { active = false; if (url) URL.revokeObjectURL(url) })
  cover.value = file?.previewDataUrl?.startsWith('data:image/') ? file.previewDataUrl : ''
  if (!file?.hasCover) return
  const blob = await getFile(fileKey(ws,file.id)+':cover').catch(()=>undefined)
  if (active && blob) cover.value = url = URL.createObjectURL(blob)
}, { immediate:true })
</script>

<template>
  <span class="cover" aria-hidden="true">
    <img v-if="cover" :src="cover" alt="" @error="cover = ''"/>
    <ZhIcon v-else :name="icon" :size="21"/>
  </span>
</template>

<style scoped>
.cover { display:grid;place-items:center;background:var(--zh-accent-soft);color:var(--zh-accent-deep);width:44px;height:44px;border-radius:14px;overflow:hidden;flex:none }
img { width:100%;height:100%;object-fit:cover }
</style>
