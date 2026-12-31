<script setup lang="ts">
import { computed } from 'vue'
import ZhIcon, { type ZhIconName } from '../components/ZhIcon.vue'
import GrowthBars from '../components/GrowthBars.vue'
import { useZhijiStore } from '../store/useZhijiStore'
import { syncState } from '../services/sync/autoSyncEngine'
import { useGrowth } from '../composables/useGrowth'
import { hasNoteContent } from '../utils/today'
import type { NavPage, SettingsPanel } from '../types'

const store = useZhijiStore()
const accountStatus = computed(()=>{
  if (!syncState.cloud.value) return '未登录'
  if (syncState.failure.value) return '需检查'
  if (!syncState.active.value) return '同步未开启'
  if (syncState.conflicts.value.length) return '有版本待确认'
  if (syncState.busy.value || syncState.changes.value) return '同步中'
  return syncState.index.value?.time ? '已同步' : '待同步'
})
const name = computed(() => store.preferences.value.userName.trim() || '知己用户')
const stats = computed(() => {
  const notes = store.knowledgeNotes.value.filter(n=>!n.project && hasNoteContent(n)).length
  const count = store.reviews.value.length
  const plans = store.getTodoHabitsForDate(store.todayStr.value)
  const done = plans.filter(p=>p.completedDates[store.todayStr.value]).length
  return [
    { label:'知识资料', value:notes, open:()=>store.openLibrary() },
    { label:'历史复盘', value:count, open:()=>store.openReviewHistory() },
    { label:'今日计划', value:plans.length && (done+' / '+plans.length), open:()=>store.openPlanDay() }
  ].filter(item=>item.value)
})
const report = useGrowth(computed(()=>store.todayStr.value.slice(0,7)))
type Link = { name:string; icon:ZhIconName; page:NavPage; panel?:SettingsPanel; info?:string|number }
const groups = computed<{ name:string; rows:Link[] }[]>(() => [
  { name:'资料管理',rows:[
    {name:'网站与工具',icon:'globe',page:'bookmarks',info:store.bookmarks.value.length},
    {name:'附件管理',icon:'paperclip',page:'attachments',info:store.attachments.value.length},
    {name:'存储空间',icon:'layers',page:'storage'},
    {name:'回收站',icon:'trash',page:'trash',info:store.trashItems.value.length}
  ]},
  { name:'数据与偏好',rows:[
    {name:'账号与同步',icon:'cloud',page:'account',info:accountStatus.value},
    {name:'备份与恢复',icon:'archive',page:'settings',panel:'backup'},
    {name:'外观与阅读',icon:'sun',page:'settings',panel:'appearance',info:store.preferences.value.theme==='dark'?'深色':'浅色'}
  ]}
])
</script>

<template>
  <div class="mine-space">
    <header class="zh-root-head">
      <h1>我的</h1>
      <div class="zh-root-tools">
        <button class="zh-btn-soft settings" aria-label="设置中心" title="设置中心" @click="store.navigateTo('settings')">
          <ZhIcon name="settings" :size="20"/><span>设置中心</span>
        </button>
      </div>
    </header>
    <div class="layout">
      <div class="person">
        <section class="zh-card profile">
          <button class="identity" aria-label="编辑个人资料" @click="store.navigateTo('settings',{panel:'profile'})">
            <span class="avatar">{{ Array.from(name)[0] }}</span>
            <span class="caption">
              <strong>{{ name }}</strong>
              <small>{{ store.currentWorkspaceInfo.value.label }}</small>
            </span>
            <ZhIcon name="pen" :size="17"/>
          </button>
          <div v-if="stats.length" class="stats">
            <button v-for="stat in stats" :key="stat.label" @click="stat.open">
              <strong class="tnum">{{ stat.value }}</strong><small>{{ stat.label }}</small>
            </button>
          </div>
        </section>

        <button class="zh-card growth" @click="store.navigateTo('analytics')">
          <span class="link-head">
            <ZhIcon name="chart" :size="19"/><b>成长数据</b>
            <small v-if="report.hasData">本月</small>
            <ZhIcon name="chevron-right" :size="17"/>
          </span>
          <template v-if="report.hasData">
            <span v-if="report.label" class="time">
              <strong class="tnum">{{ report.label }}</strong>
              <small v-if="report.sessions">计划用时 · {{ report.sessions }} 段</small>
            </span>
            <GrowthBars :days="report.days"/>
            <span v-if="report.highlights.length" class="highlights">
              <span v-for="item in report.highlights" :key="item">{{ item }}</span>
            </span>
          </template>
        </button>
      </div>
      <div class="organize">
        <section v-for="group in groups" :key="group.name">
          <h2>{{ group.name }}</h2>
          <div class="zh-card links">
            <button v-for="link in group.rows" :key="link.name" class="row"
              @click="store.navigateTo(link.page,{panel:link.panel})">
              <span class="icon"><ZhIcon :name="link.icon" :size="18"/></span>
              <span>{{ link.name }}</span>
              <small>{{ link.info || '' }}</small>
              <ZhIcon name="chevron-right" :size="16"/>
            </button>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mine-space { max-width:1050px; margin:0 auto; color:var(--zh-ink); --pad:var(--zh-content-pad); }
header,.identity,.stats,.link-head,.row,.time,.highlights { display:flex; align-items:center; }
h2 { font-size:16px; padding:0 4px; margin:0 0 12px; }
.layout { display:grid; grid-template-columns:minmax(0,1.13fr) minmax(0,1fr); gap:34px; }
.person,.organize { display:grid; gap:20px; min-width:0; align-content:start; }
.profile,.growth,.links { min-width:0; padding:var(--pad); }
.profile { background:linear-gradient(120deg,var(--zh-accent-soft),transparent 68%),var(--zh-panel); }
.identity,.row,.stats button { background:none; border:0; padding:0; color:inherit; }
.identity,.growth,.row { width:100%; text-align:left; }
.identity { gap:16px; min-height:72px; }
.avatar,.icon { flex:none; display:grid; place-items:center; }
.avatar { width:64px; height:64px; border-radius:50%; font-size:26px; font-weight:600; color:var(--zh-on-accent); background:var(--zh-accent); box-shadow:var(--zh-accent-glow); }
.caption { display:grid; gap:6px; flex:1; min-width:0; }
.caption strong { font-size:22px; overflow-wrap:anywhere; }
.identity>svg,.link-head>svg { color:var(--zh-accent-deep); }
small,.highlights { font-size:14px; font-weight:400; color:var(--zh-muted); }
.stats { margin-top:22px; border-top:1px solid var(--zh-divider); padding-top:16px; }
.stats button { display:grid; gap:6px; flex:1; min-height:50px; }
.stats strong { font-size:20px; line-height:1.3; }
.stats button+button { border-left:1px solid var(--zh-divider); }
.growth { color:inherit; display:grid; gap:18px; }
.link-head,.time,.row { gap:12px; }
.link-head b { font-size:18px; margin-right:auto; }
.time,.highlights { flex-wrap:wrap; gap:6px 12px; }
.time strong { font-size:24px; color:var(--zh-accent-deep); }
.highlights { color:var(--zh-ink-secondary); line-height:1.6; }
.links { padding-block:6px; }
.row { min-height:64px; font-size:15px; font-weight:550; }
.row+.row { border-top:1px solid var(--zh-divider); }
.row>svg { color:var(--zh-muted); }
.row small { margin-left:auto; }
.icon { width:34px; height:34px; border-radius:11px; color:var(--zh-accent-deep); background:var(--zh-accent-soft); }
@media(hover:hover) {
 .identity:hover,.stats button:hover,.row:hover { color:var(--zh-accent-deep); }
 .growth:hover { border-color:var(--zh-accent); }
}
@media(max-width:980px) {
 .layout { grid-template-columns:minmax(0,1fr); }
}
@media(max-width:768px) {
 h2 { font-size:14px; color:var(--zh-ink-secondary); margin-bottom:8px; }
 .identity { min-height:52px; gap:12px; }
 .avatar { width:52px; height:52px; font-size:21px; }
 .caption strong { font-size:19px; }
 .stats { margin-top:14px; padding-top:12px; }
 .stats strong { font-size:18px; }
 .layout,.organize { gap:16px; }
 .person,.growth { gap:12px; }
 .growth { --chart-height:44px; }
 .time strong { font-size:21px; }
 .time,.highlights { gap:4px 10px; }
 small,.highlights { font-size:13px; }
 .row { min-height:54px; }
 .links { padding-block:2px; }
}
</style>
