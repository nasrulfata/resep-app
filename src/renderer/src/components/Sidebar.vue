<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { usePesananStore } from '../stores/pesanan'
import { ref, watch, onMounted, computed } from 'vue'
import icahLogo from '../assets/icah-logo.png'

defineProps<{
  isOpen?: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const router = useRouter()
const auth = useAuthStore()
const pesananStore = usePesananStore()
const isCollapsed = ref(false)

onMounted(() => {
  pesananStore.fetchPesanan()
})

const menuGroups = [
  {
    title: 'Utama',
    items: [
      { label: 'Dashboard', path: '/dashboard', icon: '📊', roles: ['admin', 'user'] },
      { label: 'Pesanan & Jadwal', path: '/pesanan', icon: '🛒', roles: ['admin', 'user'], badge: true },
      { label: 'Invoice', path: '/invoice', icon: '📄', roles: ['admin', 'user'] }
    ]
  },
  {
    title: 'Dapur & HPP',
    items: [
      { label: 'Master Barang', path: '/barang', icon: '📦', roles: ['admin', 'user'] },
      { label: 'Daftar Resep', path: '/resep', icon: '📋', roles: ['admin', 'user'] },
      { label: 'Input Resep', path: '/resep/create', icon: '📝', roles: ['admin', 'user'] }
    ]
  },
  {
    title: 'Akun & Laporan',
    items: [
      { label: 'Profil & Rekening', path: '/profil', icon: '👤', roles: ['admin', 'user'] },
      { label: 'Laporan & Backup', path: '/laporan', icon: '📈', roles: ['admin'] }
    ]
  }
]

const filteredGroups = computed(() => {
  const role = auth.user?.role || 'user'
  return menuGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => item.roles.includes(role))
    }))
    .filter((group) => group.items.length > 0)
})

const isActive = (path: string) => {
  const cur = router.currentRoute.value.path
  if (path === '/resep') {
    return cur === '/resep' || /^\/resep\/\d+(\/edit)?$/.test(cur)
  }
  return cur === path
}

const toggleSidebar = () => {
  isCollapsed.value = !isCollapsed.value
}

watch(
  () => router.currentRoute.value.path,
  () => {
    emit('close')
  }
)
</script>

<template>
  <div v-if="isOpen" class="sidebar-overlay" @click="emit('close')"></div>

  <aside class="sidebar" :class="{ collapsed: isCollapsed, 'mobile-open': isOpen }">
    <div class="logo">
      <div v-if="!isCollapsed" class="brand-box">
        <img :src="icahLogo" alt="ICAH's Homemade" class="brand-img" />
        <div class="brand-text">
          <span class="brand-name">ICAH's</span>
          <span class="brand-sub">Homemade</span>
        </div>
      </div>
      <div v-else class="brand-mini">IH</div>

      <button
        class="toggle-btn desktop-only"
        @click="toggleSidebar"
        :title="isCollapsed ? 'Perluas sidebar' : 'Perkecil sidebar'"
      >
        {{ isCollapsed ? '›' : '‹' }}
      </button>
      <button class="close-btn mobile-only" @click="emit('close')">✕</button>
    </div>

    <nav class="menu">
      <div v-for="group in filteredGroups" :key="group.title" class="menu-group">
        <div v-if="!isCollapsed" class="group-title">{{ group.title }}</div>
        <router-link
          v-for="item in group.items"
          :key="item.path"
          :to="item.path"
          :class="['menu-item', { active: isActive(item.path) }]"
          :title="isCollapsed ? item.label : ''"
        >
          <span class="icon">{{ item.icon }}</span>
          <span class="label" :class="{ 'desktop-hidden': isCollapsed }">
            <span class="label-text">{{ item.label }}</span>
            <span v-if="item.badge && pesananStore.pesananPerluPerhatianCount > 0" class="menu-badge">
              {{ pesananStore.pesananPerluPerhatianCount }}
            </span>
          </span>
        </router-link>
      </div>
    </nav>
  </aside>
</template>

<style scoped>
.sidebar-overlay {
  display: none;
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.45);
  backdrop-filter: blur(4px);
  z-index: 998;
}

.sidebar {
  width: 252px;
  flex-shrink: 0;
  background: #172d4d;
  color: #ffffff;
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow-y: auto;
  border-right: 1px solid rgba(255, 255, 255, 0.08);
  transition: width 0.25s ease, transform 0.25s ease;
  position: relative;
  z-index: 999;
}

.sidebar.collapsed {
  width: 78px;
}

.logo {
  padding: 1rem 0.95rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.brand-box {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  min-width: 0;
}

.brand-img {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  object-fit: contain;
  background: #ffffff;
  padding: 2px;
  flex-shrink: 0;
}

.brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.15;
}

.brand-name {
  font-weight: 800;
  font-size: 0.98rem;
  letter-spacing: 0.01em;
}

.brand-sub {
  font-size: 0.72rem;
  color: rgba(255, 255, 255, 0.7);
  font-weight: 500;
}

.brand-mini {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.14);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 0.9rem;
}

.toggle-btn {
  background: rgba(255, 255, 255, 0.12);
  border: none;
  color: #ffffff;
  cursor: pointer;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  font-size: 1.1rem;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.toggle-btn:hover {
  background: rgba(255, 255, 255, 0.22);
}

.menu {
  flex: 1;
  padding: 0.9rem 0.7rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}

.menu-group {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.group-title {
  font-size: 0.68rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgba(255, 255, 255, 0.5);
  padding: 0 0.75rem 0.25rem;
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.7rem 0.85rem;
  color: rgba(255, 255, 255, 0.82);
  text-decoration: none;
  border-radius: 11px;
  font-size: 0.88rem;
  font-weight: 600;
  transition: all 0.18s ease;
  white-space: nowrap;
}

.sidebar.collapsed .menu-item {
  justify-content: center;
  padding: 0.72rem;
  gap: 0;
}

.menu-item:hover {
  background: rgba(255, 255, 255, 0.11);
  color: #ffffff;
}

.menu-item.active {
  background: #ffffff;
  color: #172d4d;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.14);
}

.icon {
  font-size: 1.1rem;
  flex-shrink: 0;
}

.label {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-width: 0;
}

.label-text {
  overflow: hidden;
  text-overflow: ellipsis;
}

.desktop-hidden {
  display: none;
}

.menu-badge {
  background: #f59e0b;
  color: #172d4d;
  font-size: 0.7rem;
  font-weight: 800;
  padding: 0.08rem 0.45rem;
  border-radius: 999px;
  margin-left: 0.35rem;
}

.desktop-only { display: flex; }
.mobile-only { display: none; }

@media (max-width: 820px) {
  .sidebar-overlay { display: block; }
  .desktop-only { display: none; }
  .mobile-only { display: flex; }

  .sidebar {
    width: 260px !important;
    position: fixed;
    left: 0;
    top: 0;
    transform: translateX(-100%);
    box-shadow: 16px 0 40px rgba(15, 23, 42, 0.32);
  }

  .sidebar.mobile-open {
    transform: translateX(0);
  }

  .close-btn {
    background: rgba(255, 255, 255, 0.16);
    border: none;
    color: #ffffff;
    cursor: pointer;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    align-items: center;
    justify-content: center;
  }

  .desktop-hidden {
    display: flex !important;
  }
}
</style>
