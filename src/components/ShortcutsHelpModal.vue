<script setup lang="ts">
import ZhIcon from './ZhIcon.vue'

defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  close: []
}>()

const shortcuts = [
  { keys: 'Alt + J', desc: '随时速记，接着首页的草稿写' },
  { keys: 'Ctrl + K', desc: '打开五域全局搜索（知识库 / 复盘 / 待办 / 网站 / 附件）' },
  { keys: 'Ctrl + B', desc: '收起或展开桌面端左侧导航栏' },
  { keys: 'Alt + N', desc: '快速打开新建复盘编辑器' },
  { keys: 'Shift + ?', desc: '打开或关闭键盘快捷键速查面板' },
  { keys: 'Esc', desc: '安全关闭弹窗或触发未保存编辑拦截确认' }
]
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="sc-overlay" @click.self="emit('close')">
      <div class="zh-card sc-dialog" role="dialog" aria-modal="true" aria-label="键盘快捷键速查">
        <header class="sc-head">
          <div class="sc-title">
            <ZhIcon name="info" :size="17" />
            <h2>键盘快捷键与无障碍操作</h2>
          </div>
          <button type="button" class="zh-icon-btn" aria-label="关闭快捷键面板" @click="emit('close')">
            <ZhIcon name="close" :size="16" />
          </button>
        </header>

        <div class="sc-list">
          <div v-for="item in shortcuts" :key="item.keys" class="sc-row">
            <span>{{ item.desc }}</span>
            <kbd class="zh-kbd">{{ item.keys }}</kbd>
          </div>
        </div>

        <p class="sc-note">
          关闭任意临时弹窗后会自动恢复先前焦点位置；中文输入法组合态下按回车或 ESC 不会误提交或误关闭。
        </p>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.sc-overlay {
  position: fixed;
  inset: 0;
  z-index: var(--zh-z-command);
  background: rgba(15, 25, 19, 0.42);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.sc-dialog {
  width: min(500px, 100%);
  padding: 22px 24px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.sc-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.sc-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--zh-accent-deep);
}

.sc-title h2 {
  font-size: 16px;
  font-weight: 700;
  color: var(--zh-ink);
}

.sc-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sc-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 12px;
  border-radius: 10px;
  background: var(--zh-field);
  font-size: 13px;
  color: var(--zh-ink-secondary);
}

.sc-note {
  font-size: 12px;
  color: var(--zh-muted);
  line-height: 1.55;
}

@media (max-width: 768px) {
  .sc-card {
    width: calc(100vw - 32px);
    max-width: 100%;
    padding: var(--m-sp-16, 16px);
    border-radius: var(--m-r-24, 24px);
    gap: var(--m-sp-8, 8px);
  }
  .sc-row {
    min-height: var(--m-touch, 44px);
    padding: var(--m-sp-8, 8px) var(--m-sp-16, 16px);
    border-radius: var(--m-r-12, 12px);
    gap: var(--m-sp-8, 8px);
  }
}
</style>
