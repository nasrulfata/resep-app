<script setup lang="ts">
defineProps<{
  icon?: string
  title: string
  description?: string
}>()
</script>

<template>
  <div class="empty-box ui-card">
    <div v-if="icon" class="empty-icon">{{ icon }}</div>
    <h3>{{ title }}</h3>
    <p v-if="description">{{ description }}</p>
    <div v-if="$slots.default" class="empty-actions">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.empty-box {
  padding: 2.75rem 1.5rem;
  text-align: center;
  color: var(--text-muted);
}

.empty-icon {
  font-size: 2.6rem;
  margin-bottom: 0.5rem;
}

.empty-box h3 {
  margin: 0 0 0.35rem;
  font-size: 1.05rem;
  color: var(--text-primary);
  font-weight: 700;
}

.empty-box p {
  margin: 0;
  font-size: 0.88rem;
}

.empty-actions {
  margin-top: 1.1rem;
}
</style>
