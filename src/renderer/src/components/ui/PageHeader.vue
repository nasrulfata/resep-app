<script setup lang="ts">
defineProps<{
  eyebrow?: string
  title: string
  subtitle?: string
  backButton?: boolean
}>()

const emit = defineEmits<{
  (e: 'back'): void
}>()
</script>

<template>
  <header class="ui-page-header">
    <div class="ui-page-header-left">
      <button v-if="backButton" type="button" class="ui-btn ui-btn-secondary ui-btn-sm" @click="emit('back')">
        ← Kembali
      </button>
      <div class="ui-page-title-wrap">
        <span v-if="eyebrow" class="ui-eyebrow">{{ eyebrow }}</span>
        <h1 class="ui-page-title">{{ title }}</h1>
        <p v-if="subtitle" class="ui-page-subtitle">{{ subtitle }}</p>
      </div>
    </div>
    <div v-if="$slots.actions" class="ui-page-actions">
      <slot name="actions" />
    </div>
  </header>
</template>

<style scoped>
.ui-page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 1rem;
  margin-bottom: 1.35rem;
  flex-wrap: wrap;
}

.ui-page-header-left {
  display: flex;
  align-items: flex-start;
  gap: 0.9rem;
  min-width: 0;
  flex: 1;
}

.ui-page-title-wrap {
  min-width: 0;
}

.ui-eyebrow {
  display: inline-block;
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--brand-accent);
  margin-bottom: 0.2rem;
}

.ui-page-title {
  margin: 0;
  font-size: clamp(1.3rem, 3.5vw, 1.75rem);
  font-weight: 800;
  color: var(--brand-navy);
  letter-spacing: -0.02em;
  line-height: 1.2;
  word-break: break-word;
}

.ui-page-subtitle {
  margin: 0.25rem 0 0;
  font-size: 0.88rem;
  color: var(--text-muted);
  line-height: 1.4;
}

.ui-page-actions {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
}
</style>
