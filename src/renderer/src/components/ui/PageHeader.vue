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
    <div class="ui-page-header-top">
      <div class="ui-page-title-wrap">
        <div class="title-row">
          <button
            v-if="backButton"
            type="button"
            class="ui-btn ui-btn-secondary ui-btn-sm"
            @click="emit('back')"
          >
            ← Kembali
          </button>
          <span v-if="eyebrow" class="ui-eyebrow">{{ eyebrow }}</span>
        </div>
        <h1 class="ui-page-title">{{ title }}</h1>
        <p v-if="subtitle" class="ui-page-subtitle">{{ subtitle }}</p>
      </div>
      <div v-if="$slots.actions" class="ui-page-actions">
        <slot name="actions" />
      </div>
    </div>
  </header>
</template>

<style scoped>
.ui-page-header {
  margin-bottom: 0.25rem;
}

.ui-page-header-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
}

.ui-page-title-wrap {
  min-width: 0;
  flex: 1 1 280px;
}

.title-row {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  margin-bottom: 0.25rem;
  flex-wrap: wrap;
}

.ui-eyebrow {
  display: inline-block;
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--brand-accent);
}

.ui-page-title {
  margin: 0;
  font-size: clamp(1.25rem, 3.2vw, 1.65rem);
  font-weight: 800;
  color: var(--brand-navy);
  letter-spacing: -0.02em;
  line-height: 1.25;
  word-break: break-word;
}

.ui-page-subtitle {
  margin: 0.25rem 0 0;
  font-size: 0.86rem;
  color: var(--text-muted);
  line-height: 1.45;
}

.ui-page-actions {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
  flex-shrink: 0;
}
</style>
