<script setup lang="ts">
import ZhIcon from './ZhIcon.vue'
import { useZhijiStore } from '../store/useZhijiStore'

const store = useZhijiStore()
</script>

<template>
  <div v-if="store.storageError.value" class="storage-alert" role="alert">
    <div class="alert-left">
      <span class="alert-icon"><ZhIcon name="alert" :size="16" /></span>
      <span class="alert-text">{{ store.storageError.value }}</span>
    </div>
    <div class="alert-actions">
      <button type="button" class="alert-btn" @click="store.retryPersist()">重试保存</button>
      <button type="button" class="alert-btn primary" @click="store.exportAllJsonBackup()">导出备份</button>
    </div>
  </div>
</template>

<style scoped>
.storage-alert {
  margin-bottom: 18px;
  padding: 12px 16px;
  border-radius: 14px;
  background: var(--zh-danger-soft);
  border: 1px solid rgba(207, 78, 65, 0.28);
  color: var(--zh-danger);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.alert-left {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  font-weight: 500;
}

.alert-icon {
  display: inline-flex;
  flex-shrink: 0;
}

.alert-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.alert-btn {
  height: 30px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid rgba(207, 78, 65, 0.32);
  background: var(--zh-panel);
  color: var(--zh-danger);
  font-size: 12px;
  font-weight: 600;
}

.alert-btn.primary {
  background: var(--zh-danger);
  border-color: var(--zh-danger);
  color: #ffffff;
}

@media (max-width: 768px) {
  .storage-alert {
    margin-bottom: var(--m-sp-16, 16px);
    padding: var(--m-sp-16, 16px);
    border-radius: var(--m-r-16, 16px);
    gap: var(--m-sp-8, 8px);
  }
  .alert-left {
    align-items: flex-start;
    gap: var(--m-sp-8, 8px);
  }
  .alert-icon {
    margin-top: 2px;
  }
  .alert-btn {
    min-height: var(--m-touch, 44px);
    padding: 0 var(--m-sp-16, 16px);
    font-size: 13.5px;
  }
}
</style>
