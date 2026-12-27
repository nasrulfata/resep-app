<script setup lang="ts">
defineProps<{
  label: string
  value: string | number
  sub?: string
  icon?: string
  tone?: 'navy' | 'emerald' | 'amber' | 'indigo' | 'rose'
  highlight?: boolean
}>()
</script>

<template>
  <div class="stat-card" :class="[{ 'stat-highlight': highlight }]">
    <div v-if="icon" class="stat-icon" :class="'tone-' + (tone || 'navy')">
      {{ icon }}
    </div>
    <div class="stat-body">
      <div class="stat-label">{{ label }}</div>
      <div class="stat-value" :class="'val-' + (tone || 'navy')">{{ value }}</div>
      <div v-if="sub" class="stat-sub">{{ sub }}</div>
    </div>
  </div>
</template>

<style scoped>
.stat-card {
  background: var(--bg-surface);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 1.1rem 1.2rem;
  display: flex;
  align-items: center;
  gap: 0.95rem;
  box-shadow: var(--shadow-md);
  min-width: 0;
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}

.stat-card:hover {
  transform: translateY(-2px);
}

.stat-highlight {
  border-color: #fbbf24;
  background: linear-gradient(135deg, #ffffff 0%, #fffbeb 100%);
}

.stat-icon {
  width: 46px;
  height: 46px;
  border-radius: 13px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.4rem;
  flex-shrink: 0;
}

.tone-navy { background: #eff6ff; }
.tone-indigo { background: #eef2ff; }
.tone-emerald { background: #ecfdf5; }
.tone-amber { background: #fef3c7; }
.tone-rose { background: #fff1f2; }

.stat-body {
  min-width: 0;
  flex: 1;
}

.stat-label {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--text-muted);
}

.stat-value {
  font-size: 1.28rem;
  font-weight: 800;
  color: var(--brand-navy);
  margin: 0.15rem 0;
  word-break: break-word;
}

.val-emerald { color: var(--brand-emerald); }
.val-amber { color: var(--brand-amber); }
.val-rose { color: var(--brand-danger); }

.stat-sub {
  font-size: 0.76rem;
  color: var(--text-muted);
}
</style>
