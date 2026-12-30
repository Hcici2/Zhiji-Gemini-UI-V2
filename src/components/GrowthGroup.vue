<script setup lang="ts">
import { ref } from 'vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { duration } from '../utils/planTime'
import type { GrowthGroup, GrowthItem } from '../utils/growth'
import ZhIcon from './ZhIcon.vue'

const props = defineProps<{group:GrowthGroup; total:number}>()
const store = useZhijiStore()
const expanded = ref(false)
const icons = {'计划用时':'timer','坚持与完成':'check-square','项目进展':'folder','新增资料':'book','复盘':'pen'} as const
const limit = props.group.name === '计划用时' ? 5 : 3
function open(item:GrowthItem) {
  if (item.target === 'plan') store.openPlanDay(item.day,item.id)
  if (item.target === 'note') store.openKnowledge(item.id)
  if (item.target === 'review') store.openReviewDetail(item.id)
}
</script>

<template>
  <section class="zh-card report-group" :aria-label="group.name">
    <header>
      <ZhIcon :name="icons[group.name]" :size="18"/>
      <h2>{{ group.name }}</h2>
      <small>{{ group.items.length }}{{ group.name==='复盘' ? ' 篇' : group.name==='新增资料' ? ' 条' : ' 项' }}</small>
    </header>
    <button class="item" v-for="item in group.items.slice(0,expanded?undefined:limit)" :key="item.id"
      :disabled="!item.target" @click="open(item)">
      <span class="copy">
        <span class="line"><strong>{{ item.title }}</strong><span v-if="item.seconds" class="amount tnum">{{ duration(item.seconds) }}</span></span>
        <span v-if="item.seconds" class="track"><i :style="{width:item.seconds/total*100+'%'}"/></span>
        <small v-if="item.detail"><time v-if="!item.seconds && item.target!=='plan'">{{ item.day.slice(5).replace('-','/') }} · </time>{{ item.detail }}</small>
      </span>
      <ZhIcon v-if="item.target" name="chevron-right" :size="15"/>
    </button>
    <button v-if="group.items.length>limit" class="expand" :aria-expanded="expanded" @click="expanded=!expanded">
      {{ expanded ? '收起' : '查看全部 ' + group.items.length + ' 项' }}<ZhIcon name="chevron-down" :size="15"/>
    </button>
  </section>
</template>

<style scoped>
.report-group { padding:var(--zh-content-pad); min-width:0; }
header,.item,.line,.expand { display:flex; align-items:center; gap:10px; }
header { color:var(--zh-accent-deep); margin:0 0 8px; }
h2 { font-size:17px; margin-right:auto; color:var(--zh-ink); }
button { display:flex; width:100%; padding:0; border:0; text-align:left; background:none; color:var(--zh-muted); }
.item { padding-block:12px; }
.item+.item,.expand { border-top:1px solid var(--zh-divider); }
.item:last-child { padding-bottom:0; }
.copy { min-width:0; flex:1; display:grid; gap:5px; line-height:1.55; overflow-wrap:anywhere; }
.line { justify-content:space-between; align-items:baseline; }
strong,small { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow:hidden; }
strong { font-size:15px; color:var(--zh-ink); font-weight:550; }
small { color:var(--zh-muted); font-size:14px; }
.amount { font-size:14px; font-weight:550; color:var(--zh-accent-deep); flex:none; }
.track { display:block; height:6px; border-radius:10px; background:var(--zh-field); margin:3px 0; }
.track i { display:block; height:100%; border-radius:inherit; min-width:3px; background:var(--zh-accent); }
.expand { justify-content:center; font-size:14px; color:var(--zh-accent-deep); padding-top:10px; min-height:44px; }
.expand[aria-expanded=true] svg { transform:rotate(180deg); }
@media(hover:hover) { .item:enabled:hover strong { color:var(--zh-accent-deep); text-decoration:underline; text-underline-offset:4px; } }
@media(max-width:768px) { small { font-size:13px; } .item { padding-block:10px; } }
</style>
