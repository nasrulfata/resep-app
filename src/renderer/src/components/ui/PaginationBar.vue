<script setup lang="ts">
defineProps<{
  currentPage: number
  totalPages: number
  totalItems: number
  shownItems: number
  itemLabel?: string
}>()

const emit = defineEmits<{
  (e: 'update:currentPage', page: number): void
}>()
</script>

<template>
  <div class="pagination-bar ui-card">
    <span class="page-info">
      Menampilkan {{ shownItems }} dari {{ totalItems }} {{ itemLabel || 'data' }} (Hal {{ currentPage }} / {{ totalPages }})
    </span>
    <div class="page-btns">
      <button
        type="button"
        class="pg-btn"
        :disabled="currentPage <= 1"
        @click="emit('update:currentPage', currentPage - 1)"
      >
        ‹ Prev
      </button>
      <button
        v-for="page in totalPages"
        :key="page"
        type="button"
        :class="['pg-btn', { active: page === currentPage }]"
        @click="emit('update:currentPage', page)"
      >
        {{ page }}
      </button>
      <button
        type="button"
        class="pg-btn"
        :disabled="currentPage >= totalPages"
        @click="emit('update:currentPage', currentPage + 1)"
      >
        Next ›
      </button>
    </div>
  </div>
</template>

<style scoped>
.pagination-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.8rem 1rem;
  margin-top: 0.9rem;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.page-info {
  font-size: 0.82rem;
  color: var(--text-muted);
}

.page-btns {
  display: flex;
  gap: 0.3rem;
  flex-wrap: wrap;
}

.pg-btn {
  padding: 0.35rem 0.65rem;
  border: 1px solid var(--border-strong);
  background: #ffffff;
  color: var(--text-primary);
  border-radius: 8px;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.pg-btn.active {
  background: var(--brand-navy);
  color: #ffffff;
  border-color: var(--brand-navy);
}

.pg-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>
