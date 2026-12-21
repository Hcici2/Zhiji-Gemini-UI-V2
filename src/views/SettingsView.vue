<script setup lang="ts">
import ZhIcon from '../components/ZhIcon.vue'
import { useZhijiStore } from '../store/useZhijiStore'

const store = useZhijiStore()

function handleClearAll() {
  if (window.confirm('确定清空全部复盘、待办与计时记录吗？清空后刷新页面将保持真实空状态，不会自动恢复演示数据。')) {
    store.clearAllData()
  }
}

function handleResetDemo() {
  if (window.confirm('确定恢复初始合成演示数据吗？当前本地记录将被替换为演示集。')) {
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
        <p class="card-desc">基于统一 `--zh-*` CSS 变量体系，平滑切换清新浅色与松柏护眼深色模式。</p>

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

      <!-- 数据与备份（区分演示数据与清空真实空状态） -->
      <section class="zh-card settings-card">
        <h2 class="card-heading">本地暂存、备份与空状态验证</h2>
        <p class="card-desc">
          当前原型使用浏览器本地暂存（不替代正式后端数据库）。已严格区分“首次初始化”与“用户主动清空”，清空全部数据后刷新不会复活演示集。
        </p>

        <div class="data-status-row tnum">
          <span class="zh-pill zh-pill-neutral">模式：{{ store.dataSourceMode.value === 'demo' ? '合成演示数据' : '用户自定义空间' }}</span>
          <span class="zh-pill zh-pill-green">复盘 {{ store.reviews.value.length }} 篇</span>
          <span class="zh-pill zh-pill-neutral">待办 {{ store.allActions.value.length }} 项</span>
        </div>

        <div class="data-actions">
          <button type="button" class="zh-btn-primary" @click="store.exportAllJsonBackup()">
            <ZhIcon name="download" :size="15" />
            <span>导出 JSON 备份</span>
          </button>
          <button type="button" class="zh-btn-soft" @click="handleResetDemo">
            <ZhIcon name="rotate" :size="15" />
            <span>恢复演示数据</span>
          </button>
          <button type="button" class="zh-btn-danger" @click="handleClearAll">
            <ZhIcon name="trash" :size="15" />
            <span>清空全部数据</span>
          </button>
        </div>
      </section>
    </div>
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

@media (max-width: 960px) {
  .settings-grid {
    grid-template-columns: 1fr;
  }
}
</style>
