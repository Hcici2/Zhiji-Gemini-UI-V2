<script setup lang="ts">
defineProps<{ icon: string }>()
</script>

<template>
  <svg v-if="icon === '⏰'" width="1.24em" height="1.24em" viewBox="0 0 32 32"
    fill="none" stroke="#3b3e44" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M4 13C-1 7 7 0 12 5L4 13ZM28 13C33 7 25 0 20 5L28 13Z" fill="#b8deac"/>
    <path d="M6 22C1 29 3 32 10 26M26 22C31 29 29 32 22 26" fill="#fad197"/>
    <circle cx="16" cy="16.5" r="12.2" fill="#97d5ef"/>
    <path d="M16 10v7h4" stroke-width="2.8"/>
    <path d="M16 10v7h4M8 17q0 3 3 6" stroke="white" stroke-width="1"/>
  </svg>
  <span v-else>{{ icon }}</span>
</template>
