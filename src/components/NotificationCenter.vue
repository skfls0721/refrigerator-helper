<script setup>
defineProps({ notifications: { type: Array, default: () => [] } })
const emit = defineEmits(['close', 'open'])
</script>

<template>
  <section class="notification-center" role="dialog" aria-label="알림 센터" aria-live="polite">
    <header><div><span class="eyebrow">YOUR UPDATES</span><h2>알림</h2></div><button type="button" aria-label="알림 닫기" @click="emit('close')">×</button></header>
    <div v-if="!notifications.length" class="notification-empty">새로운 알림이 없어요.</div>
    <button v-for="notification in notifications" :key="notification.id" type="button" class="notification-entry" @click="emit('open', notification.target)">
      <span class="notification-dot" aria-hidden="true"></span>
      <span><b>{{ notification.title }}</b><small>{{ notification.detail }}</small></span>
      <span class="notification-arrow" aria-hidden="true">→</span>
    </button>
    <p class="notification-note">가입 신청과 구조 요청 문서 상태에서 표시합니다.</p>
  </section>
</template>
