<script setup lang="ts">
import Sidebar from '../components/Sidebar.vue'
import { useAuthStore } from '../stores/auth'
import { usePesananStore } from '../stores/pesanan'
import { useRouter } from 'vue-router'
import { ref, computed } from 'vue'

const auth = useAuthStore()
const pesananStore = usePesananStore()
const router = useRouter()
const isSidebarOpen = ref(false)

const showBackButton = computed(() => {
  const path = router.currentRoute.value.path
  return path === '/resep/create' || /^\/resep\/\d+(\/edit)?$/.test(path)
})

const quickMenus = computed(() => {
  const role = auth.user?.role || 'user'
  const list = [
    { label: 'Dashboard', path: '/dashboard', icon: '📊', roles: ['admin', 'user'] },
    { label: 'Pesanan', path: '/pesanan', icon: '🛒', roles: ['admin', 'user'], badge: true },
    { label: 'Invoice', path: '/invoice', icon: '📄', roles: ['admin', 'user'] },
    { label: 'Barang', path: '/barang', icon: '📦', roles: ['admin', 'user'] },
    { label: 'Resep', path: '/resep', icon: '📋', roles: ['admin', 'user'] },
    { label: 'Profil', path: '/profil', icon: '👤', roles: ['admin', 'user'] },
    { label: 'Laporan', path: '/laporan', icon: '📈', roles: ['admin'] }
  ]
  return list.filter((m) => m.roles.includes(role))
})

const isMenuActive = (path: string) => {
  const cur = router.currentRoute.value.path
  if (path === '/resep') {
    return cur === '/resep' || cur === '/resep/create' || /^\/resep\/\d+(\/edit)?$/.test(cur)
  }
  return cur === path
}

const goBack = () => {
  router.back()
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
          <button v-if="showBackButton" class="back-btn" @click="goBack">← Kembali</button>
          <button v-else class="hamburger-btn" @click="isSidebarOpen = true" aria-label="Menu">☰</button>

          <!-- Unified Quick Menu Switcher -->
          <nav class="quick-nav" aria-label="Menu Utama">
            <router-link
              v-for="m in quickMenus"
              :key="m.path"
              :to="m.path"
              :class="['qnav-pill', { active: isMenuActive(m.path) }]"
            >
              <span>{{ m.icon }}</span>
              <span>{{ m.label }}</span>
              <span v-if="m.badge && pesananStore.pesananPerluPerhatianCount > 0" class="qnav-badge">
                {{ pesananStore.pesananPerluPerhatianCount }}
              </span>
            </router-link>
          </nav>
        </div>

        <div class="topbar-right">
          <div class="user-chip">
            <span class="user-avatar">{{ (auth.user?.nama || 'U').charAt(0).toUpperCase() }}</span>
            <span class="user-name">{{ auth.user?.nama }}</span>
          </div>
          <button class="logout-btn" @click="logout">Keluar</button>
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
  background: #ffffff;
  border-bottom: 1px solid var(--border-color);
  padding: 0.65rem 1.25rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  flex-shrink: 0;
}

.topbar-left {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  min-width: 0;
  flex: 1;
}

.hamburger-btn {
  display: none;
  background: var(--bg-subtle);
  border: 1px solid var(--border-color);
  font-size: 1.2rem;
  color: var(--brand-navy);
  cursor: pointer;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.back-btn {
  background: var(--bg-subtle);
  border: 1px solid var(--border-strong);
  font-size: 0.82rem;
  color: var(--brand-navy);
  cursor: pointer;
  padding: 0.42rem 0.78rem;
  border-radius: 9px;
  font-weight: 700;
  flex-shrink: 0;
}
.back-btn:hover {
  background: #e2e8f0;
}

.quick-nav {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  overflow-x: auto;
  scrollbar-width: none;
  padding: 0.1rem 0;
  min-width: 0;
}
.quick-nav::-webkit-scrollbar {
  display: none;
}

.qnav-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.4rem 0.75rem;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--text-secondary);
  background: var(--bg-subtle);
  border: 1px solid transparent;
  text-decoration: none;
  white-space: nowrap;
  transition: all 0.16s ease;
}

.qnav-pill:hover {
  background: #e2e8f0;
  color: var(--brand-navy);
}

.qnav-pill.active {
  background: var(--brand-navy);
  color: #ffffff;
}

.qnav-badge {
  background: #f59e0b;
  color: #172d4d;
  font-size: 0.68rem;
  font-weight: 800;
  padding: 0.05rem 0.38rem;
  border-radius: 999px;
}

.topbar-right {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  flex-shrink: 0;
}

.user-chip {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  background: var(--bg-subtle);
  border: 1px solid var(--border-color);
  padding: 0.25rem 0.65rem 0.25rem 0.3rem;
  border-radius: 999px;
}

.user-avatar {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--brand-navy);
  color: #ffffff;
  font-size: 0.75rem;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
}

.user-name {
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--text-primary);
}

.logout-btn {
  background: #fee2e2;
  color: #b91c1c;
  border: 1px solid #fecaca;
  padding: 0.42rem 0.85rem;
  border-radius: 999px;
  cursor: pointer;
  font-size: 0.8rem;
  font-weight: 700;
  transition: all 0.15s ease;
}
.logout-btn:hover {
  background: #fecaca;
}

.page-content {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 1.35rem 1.5rem;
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
    padding: 0.6rem 0.9rem;
  }
  .user-chip {
    display: none;
  }
  .page-content {
    padding: 1rem 0.9rem 1.5rem;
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
