<script setup lang="ts">
import Sidebar from '../components/Sidebar.vue'
import { useAuthStore } from '../stores/auth'
import { useRouter } from 'vue-router'
import { ref, computed, onMounted, onUnmounted } from 'vue'
import icahLogo from '../assets/icah-logo.png'

const auth = useAuthStore()
const router = useRouter()
const isSidebarOpen = ref(false)
const nowText = ref('')
const dateText = ref('')
let timer: number | undefined

const updateClock = () => {
  const now = new Date()
  nowText.value = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  dateText.value = now.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  })
}

onMounted(() => {
  updateClock()
  timer = window.setInterval(updateClock, 30000)
})

onUnmounted(() => {
  if (timer) window.clearInterval(timer)
})

const isMainMenu = computed(() => router.currentRoute.value.path === '/dashboard')

const goMainMenu = () => {
  router.push('/dashboard')
}

const logout = () => {
  auth.logout()
  router.push('/login')
}
</script>

<template>
  <div class="admin-layout">
    <Sidebar :isOpen="isSidebarOpen" @close="isSidebarOpen = false" />

    <div class="main-content">
      <header class="topbar no-print">
        <div class="topbar-left">
          <button
            class="hamburger-btn"
            @click="isSidebarOpen = true"
            aria-label="Buka Sidebar"
          >
            ☰
          </button>

          <button
            v-if="!isMainMenu"
            type="button"
            class="home-btn"
            @click="goMainMenu"
          >
            ← Menu Utama
          </button>

          <div class="topbar-brand">
            <img :src="icahLogo" alt="ICAH's Homemade" class="tb-logo" />
            <span class="tb-title">ICAH's Homemade</span>
          </div>
        </div>

        <div class="topbar-right">
          <div class="clock-box">
            <span class="clock-time">{{ nowText }}</span>
            <span class="clock-date">{{ dateText }}</span>
          </div>
          <div class="user-chip">
            <span class="user-avatar">{{ (auth.user?.nama || 'U').charAt(0).toUpperCase() }}</span>
            <span class="user-name">{{ auth.user?.nama }}</span>
          </div>
          <button class="logout-btn" @click="logout" title="Keluar">Keluar</button>
        </div>
      </header>

      <main class="page-content">
        <div class="page-inner">
          <router-view />
        </div>
      </main>
    </div>
  </div>
</template>

<style scoped>
.admin-layout {
  display: flex;
  height: 100vh;
  width: 100%;
  background: var(--bg-canvas);
  overflow: hidden;
}

.main-content {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.topbar {
  background: linear-gradient(135deg, #172d4d 0%, #254778 100%);
  color: #ffffff;
  padding: 0.7rem 1.25rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  flex-shrink: 0;
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.12);
}

.topbar-left {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  min-width: 0;
}

.hamburger-btn {
  display: none;
  background: rgba(255, 255, 255, 0.16);
  border: 1px solid rgba(255, 255, 255, 0.22);
  font-size: 1.15rem;
  color: #ffffff;
  cursor: pointer;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.home-btn {
  background: rgba(255, 255, 255, 0.16);
  border: 1px solid rgba(255, 255, 255, 0.25);
  color: #ffffff;
  font-size: 0.8rem;
  font-weight: 700;
  padding: 0.42rem 0.8rem;
  border-radius: 999px;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
}
.home-btn:hover {
  background: rgba(255, 255, 255, 0.26);
}

.topbar-brand {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  min-width: 0;
}

.tb-logo {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: #ffffff;
  padding: 2px;
  object-fit: contain;
  flex-shrink: 0;
}

.tb-title {
  font-weight: 800;
  font-size: 0.98rem;
  letter-spacing: 0.01em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.topbar-right {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  flex-shrink: 0;
}

.clock-box {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  line-height: 1.15;
}

.clock-time {
  font-size: 0.84rem;
  font-weight: 700;
}

.clock-date {
  font-size: 0.68rem;
  color: rgba(255, 255, 255, 0.75);
}

.user-chip {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.2);
  padding: 0.22rem 0.65rem 0.22rem 0.25rem;
  border-radius: 999px;
}

.user-avatar {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: #ffffff;
  color: #172d4d;
  font-size: 0.74rem;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
}

.user-name {
  font-size: 0.8rem;
  font-weight: 600;
}

.logout-btn {
  background: rgba(239, 68, 68, 0.2);
  color: #ffffff;
  border: 1px solid rgba(254, 202, 202, 0.35);
  padding: 0.4rem 0.8rem;
  border-radius: 999px;
  cursor: pointer;
  font-size: 0.78rem;
  font-weight: 700;
}
.logout-btn:hover {
  background: rgba(239, 68, 68, 0.45);
}

.page-content {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 1.25rem 1.4rem;
}

.page-inner {
  max-width: 1280px;
  margin: 0 auto;
  width: 100%;
  min-width: 0;
}

@media (max-width: 820px) {
  .hamburger-btn {
    display: flex;
  }
  .topbar {
    padding: 0.65rem 0.9rem;
  }
  .user-chip {
    display: none;
  }
  .page-content {
    padding: 1rem 0.9rem 1.5rem;
  }
}

@media (max-width: 480px) {
  .clock-box {
    display: none;
  }
}

@media print {
  .admin-layout {
    display: block !important;
    height: auto !important;
    background: #ffffff !important;
    overflow: visible !important;
  }
  .topbar,
  :deep(.sidebar),
  :deep(.sidebar-overlay) {
    display: none !important;
  }
  .main-content,
  .page-content,
  .page-inner {
    overflow: visible !important;
    padding: 0 !important;
    margin: 0 !important;
    height: auto !important;
    max-width: 100% !important;
  }
}
</style>
