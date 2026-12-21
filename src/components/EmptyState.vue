<script setup lang="ts">
import ZhIcon, { type ZhIconName } from './ZhIcon.vue'

defineProps<{
  icon?: ZhIconName
  title: string
  description: string
}>()
</script>

<template>
  <div class="zh-card zh-empty-state">
    <div class="empty-badge">
      <ZhIcon :name="icon ?? 'leaf'" :size="24" />
    </div>
    <h3 class="empty-title">{{ title }}</h3>
    <p class="empty-desc">{{ description }}</p>
    <div v-if="$slots.actions" class="empty-actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<style scoped>
.zh-empty-state {
  padding: 48px 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 10px;
}

.empty-badge {
  width: 52px;
  height: 52px;
  border-radius: 16px;
  background: var(--zh-accent-soft);
  color: var(--zh-accent);
  display: grid;
  place-items: center;
  margin-bottom: 4px;
}

.empty-title {
  font-size: 16.5px;
  font-weight: 700;
  color: var(--zh-ink);
}

.empty-desc {
  max-width: 420px;
  font-size: 13.5px;
  line-height: 1.65;
  color: var(--zh-muted);
}

.empty-actions {
  margin-top: 8px;
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: center;
}
</style>
