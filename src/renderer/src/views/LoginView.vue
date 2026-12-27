<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import icahLogo from '../assets/icah-logo.png'

const router = useRouter()
const auth = useAuthStore()

const username = ref('')
const password = ref('')
const errorMessage = ref('')

const isSubmitting = computed(() => auth.loading)

async function login() {
  errorMessage.value = ''
  const result = await auth.login(username.value, password.value)

  if (!result.success) {
    errorMessage.value = result.message || 'Login gagal'
    return
  }

  router.push('/dashboard')
}
</script>

<template>
  <div class="login-shell">
    <div class="login-card">
      <div class="login-brand">
        <div class="brand-logo-wrap">
          <img :src="icahLogo" alt="ICAH's Homemade" class="brand-logo" />
        </div>
        <h1>ICAH's Homemade</h1>
        <p class="brand-desc">
          Sistem terpadu pengelolaan Master Barang, Kalkulasi HPP Resep, Pesanan &amp; Jadwal Kirim, hingga Invoice PDF.
        </p>
        <div class="feature-list">
          <div class="feat-item"><span>📦</span> Master Bahan &amp; Kemasan</div>
          <div class="feat-item"><span>📋</span> Resep &amp; Kalkulasi HPP Otomatis</div>
          <div class="feat-item"><span>🛒</span> Pesanan Multi-Resep &amp; Reminder H-1</div>
          <div class="feat-item"><span>📄</span> Invoice Resmi &amp; Export PDF</div>
        </div>
      </div>

      <div class="login-panel">
        <div class="panel-head">
          <h2>Masuk ke Workspace</h2>
          <p class="subtitle">Silakan masukkan username dan password Anda</p>
        </div>

        <form @submit.prevent="login" class="login-form">
          <div class="ui-field">
            <label for="username" class="ui-label">Username</label>
            <input
              id="username"
              v-model="username"
              type="text"
              placeholder="Masukkan username"
              class="ui-input"
              required
            />
          </div>

          <div class="ui-field">
            <label for="password" class="ui-label">Password</label>
            <input
              id="password"
              v-model="password"
              type="password"
              placeholder="Masukkan password"
              class="ui-input"
              required
            />
          </div>

          <p v-if="errorMessage" class="error-message">{{ errorMessage }}</p>

          <button type="submit" class="ui-btn ui-btn-primary login-btn" :disabled="isSubmitting">
            {{ isSubmitting ? 'Memproses...' : 'Masuk Sekarang →' }}
          </button>
        </form>

        <p class="hint">
          Mode Desktop &amp; Mobile siap digunakan secara offline dengan SQLite lokal.
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.login-shell {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.25rem;
  background: linear-gradient(135deg, #0f172a 0%, #172d4d 55%, #1e3a63 100%);
}

.login-card {
  width: min(100%, 920px);
  display: grid;
  grid-template-columns: 1.05fr 0.95fr;
  background: #ffffff;
  border-radius: 22px;
  overflow: hidden;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.32);
}

.login-brand {
  padding: 2.5rem;
  background: linear-gradient(160deg, #172d4d 0%, #1e3a63 100%);
  color: #ffffff;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.brand-logo-wrap {
  width: 72px;
  height: 72px;
  background: #ffffff;
  border-radius: 16px;
  padding: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 1.2rem;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.2);
}

.brand-logo {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.login-brand h1 {
  margin: 0 0 0.65rem;
  font-size: 1.85rem;
  font-weight: 800;
}

.brand-desc {
  margin: 0 0 1.4rem;
  font-size: 0.9rem;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.82);
}

.feature-list {
  display: grid;
  gap: 0.55rem;
}

.feat-item {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 0.86rem;
  font-weight: 500;
  color: rgba(255, 255, 255, 0.92);
  background: rgba(255, 255, 255, 0.08);
  padding: 0.5rem 0.75rem;
  border-radius: 10px;
}

.login-panel {
  padding: 2.5rem;
  display: flex;
  flex-direction: column;
  justify-content: center;
  background: #ffffff;
}

.panel-head h2 {
  margin: 0 0 0.3rem;
  font-size: 1.55rem;
  font-weight: 800;
  color: var(--brand-navy);
}

.subtitle {
  margin: 0 0 1.5rem;
  color: var(--text-muted);
  font-size: 0.88rem;
}

.login-form {
  display: grid;
  gap: 1rem;
}

.login-btn {
  width: 100%;
  padding: 0.8rem;
  font-size: 0.95rem;
  margin-top: 0.25rem;
}

.error-message {
  margin: 0;
  padding: 0.65rem 0.85rem;
  background: #fef2f2;
  color: #b91c1c;
  border: 1px solid #fecaca;
  border-radius: 10px;
  font-size: 0.85rem;
  font-weight: 600;
}

.hint {
  margin: 1.25rem 0 0;
  font-size: 0.78rem;
  color: var(--text-muted);
  text-align: center;
}

@media (max-width: 780px) {
  .login-card {
    grid-template-columns: 1fr;
  }
  .login-brand,
  .login-panel {
    padding: 1.75rem 1.4rem;
  }
}
</style>
