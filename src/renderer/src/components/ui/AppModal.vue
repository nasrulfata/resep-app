<script setup lang="ts">
defineProps<{
  show: boolean
  title: string
  subtitle?: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()
</script>

<template>
  <div v-if="show" class="modal modal-overlay" @click.self="emit('close')">
    <div class="modal-dialog" :class="'size-' + (size || 'md')">
      <div class="modal-head no-print">
        <div class="modal-title-group">
          <h2>{{ title }}</h2>
          <p v-if="subtitle" class="modal-sub">{{ subtitle }}</p>
        </div>
        <div class="modal-head-actions">
          <slot name="header-actions" />
          <button type="button" class="close-btn" @click="emit('close')" aria-label="Tutup">✕</button>
        </div>
      </div>

      <div class="modal-body">
        <slot />
      </div>

      <div v-if="$slots.footer" class="modal-foot no-print">
        <slot name="footer" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 1rem;
}

.modal-dialog {
  background: #ffffff;
  color: var(--text-primary);
  border-radius: var(--radius-xl);
  width: 100%;
  max-height: 92vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 24px 48px rgba(15, 23, 42, 0.25);
}

.size-sm { max-width: 440px; }
.size-md { max-width: 580px; }
.size-lg { max-width: 840px; }
.size-xl { max-width: 960px; }

.modal-head {
  padding: 1.15rem 1.4rem;
  border-bottom: 1px solid var(--border-color);
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.75rem;
  flex-shrink: 0;
}

.modal-title-group { min-width: 0; }
.modal-head h2 {
  margin: 0;
  font-size: 1.12rem;
  font-weight: 800;
  color: var(--brand-navy);
}
.modal-sub {
  margin: 0.2rem 0 0;
  font-size: 0.82rem;
  color: var(--text-muted);
}

.modal-head-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-shrink: 0;
}

.close-btn {
  background: #f1f5f9;
  border: none;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  cursor: pointer;
  color: var(--text-secondary);
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.close-btn:hover { background: #e2e8f0; }

.modal-body {
  padding: 1.35rem 1.4rem;
  overflow-y: auto;
  flex: 1;
  min-height: 0;
}

.modal-foot {
  padding: 1rem 1.4rem;
  border-top: 1px solid var(--border-color);
  background: var(--bg-subtle);
  display: flex;
  justify-content: flex-end;
  gap: 0.65rem;
  flex-wrap: wrap;
  flex-shrink: 0;
}

@media print {
  .modal-overlay {
    position: static !important;
    background: none !important;
    padding: 0 !important;
    display: block !important;
  }
  .modal-dialog {
    box-shadow: none !important;
    max-width: 100% !important;
    max-height: none !important;
    overflow: visible !important;
  }
  .modal-body {
    padding: 0 !important;
    overflow: visible !important;
  }
}
</style>
