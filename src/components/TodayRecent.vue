<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { FocusSessionLog, KnowledgeNote, TodoHabitItem } from '../types'
import { useZhijiStore } from '../store/useZhijiStore'
import { duration } from '../utils/planTime'
import { recentPreview } from '../utils/today'
import { projectCounts } from '../utils/project'
import { kindLabels, markLabel, savedPosition, lastPosition } from '../services/localFiles'
import MaterialCover from './MaterialCover.vue'
import ReadingCover from './ReadingCover.vue'
import ZhIcon from './ZhIcon.vue'

const props = defineProps<{ notes:KnowledgeNote[]; steps:{log:FocusSessionLog; task?:TodoHabitItem}[] }>()
const store = useZhijiStore()
const expanded = ref(false)
watch([store.currentWorkspace,store.todayStr], () => { expanded.value = false })
const counts = computed(() => recentPreview(props.steps.length,props.notes.length,expanded.value))
function schedule(log:FocusSessionLog, tomorrow:boolean) {
  if (!store.scheduleFollowUp(log.id,tomorrow)) store.showToast('安排未保存，请稍后重试。','error')
}
const rows = computed(() => props.notes.slice(0,counts.value.notes).map(note => {
  const file = store.attachments.value.find(f => note.attachmentIds.includes(f.id))
  const excerpt = note.excerpt?.trim() === '暂无正文摘要' ? '' : note.excerpt?.trim()
  const title = note.title.trim() || excerpt || note.body.trim().split('\n')[0] || file?.fileName ||
    note.sourceUrl || (note.project ? '未命名项目' : '阅读笔记')
  const project = note.project
  let hint = ''
  if (project) {
    hint = project.next ? '下一步 · ' + project.next.text : projectCounts(project.noteIds.length,project.todoIds.length) || '项目文件夹'
  } else if (file) {
    hint = kindLabels[file.fileType] || '附件'
    // 首页常驻 DOM。离开阅读器回到首页时，重新读取同一原件在当前资料空间的进度。
    const pos = store.activePage.value === 'home' && ['pdf','audio','video'].includes(file.fileType)
      ? lastPosition(store.positions.value,file)?.value ?? savedPosition(store.currentWorkspace.value,file.id) : 0
    if (pos) hint += ' · ' + (file.fileType === 'pdf' ? '上次读到' + markLabel('page',pos) : '上次播放至 ' + markLabel('seconds',pos))
    else if (file.fileName !== title) hint += ' · ' + file.fileName
  } else {
    hint = excerpt && excerpt !== title ? excerpt : note.sourceUrl || note.category
  }
  return {note,file,title,hint}
}))
</script>

<template>
  <section class="zh-card recent" aria-label="继续上次">
    <header>
      <h2>继续上次</h2>
      <button class="link" @click="store.openLibrary()">知识库<ZhIcon name="chevron-right" :size="15"/></button>
    </header>
    <article v-for="{log,task} in steps.slice(0,counts.steps)" :key="log.id" class="follow">
      <small>{{ log.taskText }} · {{ duration(log.effectiveSeconds) }}</small>
      <p v-if="log.outcome">{{ log.outcome }}</p>
      <strong>下一步 · {{ log.nextStep }}</strong>
      <div v-if="!task" class="step-actions">
        <button class="zh-btn-soft" @click="schedule(log,false)">加入今天</button>
        <button class="zh-btn-soft" @click="schedule(log,true)">安排明天</button>
      </div>
      <button v-else class="link" @click="store.openPlanDay(task.startDate,task.id)">{{ task.startDate }} · 查看待办</button>
    </article>
    <button v-for="({note,file,title,hint},i) in rows" :key="note.id" class="reading" @click="store.openKnowledge(note.id)">
      <ReadingCover v-if="!i && !steps.length && !file && !note.project && !note.sourceUrl" class="landscape"/>
      <MaterialCover v-else :file="file" :icon="note.project ? 'folder' : file?.fileType === 'video' ? 'video' : file?.fileType === 'audio' ? 'play' : note.sourceUrl ? 'globe' : 'book'"/>
      <span class="copy"><strong>{{ title }}</strong><small v-if="hint && hint !== title">{{ hint }}</small></span>
      <ZhIcon name="chevron-right" :size="16"/>
    </button>
    <button v-if="steps.length + notes.length > 2" class="link more" :aria-expanded="expanded" @click="expanded=!expanded">
      {{ expanded ? '收起' : '更多记录' }}<ZhIcon name="chevron-down" :size="15"/>
    </button>
  </section>
</template>

<style scoped>
.recent { min-width:0; padding:12px var(--zh-content-pad); }
header,.reading,.link,.step-actions { display:flex; align-items:center; gap:10px; }
header { justify-content:space-between; }
h2 { font-size:18px; }
.link,.reading { border:0; padding:0; text-align:left; background:none; color:var(--zh-accent-deep); }
.link { gap:4px; font-size:14px; font-weight:550; min-height:38px; }
.more { width:100%; justify-content:center; }
.more[aria-expanded=true] svg { transform:rotate(180deg); }
.reading { width:100%; padding:16px 0; gap:14px; color:var(--zh-muted); }
.reading+.reading,.more { border-top:1px solid var(--zh-divider); }
.reading .landscape,.reading .cover { width:58px; height:58px; flex:none; border-radius:14px; }
.copy { min-width:0; flex:1; display:grid; gap:4px; font-size:15px; overflow-wrap:anywhere; }
.copy small,.copy strong { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow:hidden; line-height:1.55; }
.copy strong { color:var(--zh-ink); font-weight:600; }
small { color:var(--zh-muted); font-size:14px; }
.follow { display:grid; gap:8px; font-size:15px; overflow-wrap:anywhere; padding:14px; margin-block:10px; border-radius:14px; background:var(--zh-accent-soft); }
.follow p { color:var(--zh-ink-secondary); line-height:1.6; }
.step-actions { flex-wrap:wrap; }
.step-actions button { flex:1; }
@media(hover:hover) {
 .reading:hover strong,.link:hover { color:var(--zh-accent-deep); text-decoration:underline; text-underline-offset:3px; }
}
@media(max-width:768px) {
 .recent { padding-block:6px; }
 .link { min-height:44px; }
 .reading { padding:12px 0; gap:12px; }
 .reading .landscape,.reading .cover { width:48px; height:48px; }
 small { font-size:13px; }
 .copy small { -webkit-line-clamp:1; }
}
</style>
