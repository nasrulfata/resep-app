<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useProfilStore } from '../stores/profil'
import { useResepStore } from '../stores/resep'
import { useBarangStore } from '../stores/barang'
import { usePesananStore } from '../stores/pesanan'
import icahLogo from '../assets/icah-logo.png'

const router = useRouter()
const auth = useAuthStore()
const profilStore = useProfilStore()
const resepStore = useResepStore()
const barangStore = useBarangStore()
const pesananStore = usePesananStore()

const isAdmin = computed(() => auth.user?.role === 'admin')

const storeName = computed(() => {
  const customName = profilStore.profil?.perusahaan?.trim()
  return customName || "ICAH'S HOMEMADE"
})

const storeAddress = computed(() => {
  const parts = [profilStore.profil?.alamat?.trim(), profilStore.profil?.kota?.trim()].filter(Boolean)
  return parts.length > 0 ? parts.join(', ') : 'Dapur Produksi & Manajemen Resep'
})

const formatRupiah = (val: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(val || 0)

const pesananAktifCount = computed(
  () =>
    pesananStore.items.filter(
      (item) => item.statusPembayaran !== 'lunas' || item.statusPengiriman === 'belum_dikirim'
    ).length
)

interface AppMenuItem {
  id: string
  title: string
  to: string
  colorClass: string
  iconPath: string
  badge?: number
  adminOnly?: boolean
}

const allMenuItems = computed<AppMenuItem[]>(() => [
  {
    id: 'pesanan',
    title: 'Pesanan',
    to: '/pesanan',
    colorClass: 'tile-emerald',
    badge: pesananStore.pesananPerluPerhatianCount,
    iconPath:
      'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4'
  },
  {
    id: 'invoice',
    title: 'Invoice',
    to: '/invoice',
    colorClass: 'tile-blue',
    iconPath:
      'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z'
  },
  {
    id: 'barang',
    title: 'Master Barang',
    to: '/barang',
    colorClass: 'tile-amber',
    iconPath: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4'
  },
  {
    id: 'resep',
    title: 'Daftar Resep',
    to: '/resep',
    colorClass: 'tile-indigo',
    iconPath:
      'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253'
  },
  {
    id: 'input-resep',
    title: 'Input Resep',
    to: '/resep/create',
    colorClass: 'tile-rose',
    iconPath: 'M12 4v16m8-8H4'
  },
  {
    id: 'profil',
    title: 'Profil & QRIS',
    to: '/profil',
    colorClass: 'tile-teal',
    iconPath:
      'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z'
  },
  {
    id: 'laporan',
    title: 'Laporan & Backup',
    to: '/laporan',
    colorClass: 'tile-purple',
    adminOnly: true,
    iconPath:
      'M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z'
  }
])

const visibleMenuItems = computed(() =>
  allMenuItems.value.filter((item) => !item.adminOnly || isAdmin.value)
)

const navigateTo = (path: string) => {
  router.push(path)
}

onMounted(async () => {
  await Promise.all([
    auth.user?.id ? profilStore.fetchProfil(auth.user.id) : Promise.resolve(),
    resepStore.fetchResep(),
    barangStore.fetchBarang(),
    pesananStore.fetchPesanan()
  ])
})
</script>

<template>
  <div class="main-menu-shell">
    <div class="main-menu-layout">
      <!-- Kolom Kiri: Info Toko, Akun, Reminder, Aksi Utama, Ringkasan Hari Ini -->
      <section class="left-column" aria-label="Ringkasan dan Informasi Utama">
        <!-- Card Info Toko -->
        <div class="info-card">
          <div class="store-logo-box">
            <img :src="icahLogo" alt="Logo ICAH's Homemade" class="store-logo-img" />
          </div>
          <div class="info-text">
            <h2 class="store-title">{{ storeName }}</h2>
            <p class="store-subtitle">{{ storeAddress }}</p>
          </div>
        </div>

        <!-- Card Akun Pengguna -->
        <div class="info-card user-card">
          <div class="user-avatar-circle" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22">
              <path
                d="M12 12c2.7 0 5-2.3 5-5s-2.3-5-5-5-5 2.3-5 5 2.3 5 5 5zm0 2c-3.3 0-10 1.7-10 5v3h20v-3c0-3.3-6.7-5-10-5z"
              />
            </svg>
          </div>
          <div class="info-text">
            <div class="user-name-row">
              <span class="user-display-name">{{ auth.user?.nama || 'Pengguna' }}</span>
              <span class="role-pill">{{ isAdmin ? 'ADMIN' : 'STAFF' }}</span>
            </div>
            <p class="user-handle">@{{ auth.user?.username || 'user' }}</p>
          </div>
          <button
            type="button"
            class="icon-edit-btn"
            title="Edit Profil & QRIS"
            @click="navigateTo('/profil')"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
              />
            </svg>
          </button>
        </div>

        <!-- Banner Peringatan / Reminder H-1 -->
        <button
          v-if="pesananStore.pesananPerluPerhatianCount > 0"
          type="button"
          class="alert-banner alert-warning"
          @click="navigateTo('/pesanan')"
        >
          <span class="alert-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
              <path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z" />
            </svg>
          </span>
          <span class="alert-text">
            Ada {{ pesananStore.pesananPerluPerhatianCount }} pesanan H-1 / Hari Ini yang perlu dicek. Tap untuk buka pesanan.
          </span>
          <span class="alert-chevron" aria-hidden="true">›</span>
        </button>

        <button
          v-else
          type="button"
          class="alert-banner alert-info"
          @click="navigateTo(isAdmin ? '/laporan' : '/profil')"
        >
          <span class="alert-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </span>
          <span class="alert-text">
            {{
              isAdmin
                ? 'Semua jadwal aman. Jangan lupa backup database secara berkala di menu Laporan.'
                : 'Semua jadwal pesanan hari ini & H-1 dalam kondisi aman.'
            }}
          </span>
          <span class="alert-chevron" aria-hidden="true">›</span>
        </button>

        <!-- Hero Card Aksi Utama -->
        <button type="button" class="hero-action-card" @click="navigateTo('/pesanan')">
          <div class="hero-icon-badge" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M12 4v16m8-8H4"
              />
            </svg>
          </div>
          <div class="hero-text-wrap">
            <span class="hero-title">Tap untuk buat pesanan baru</span>
            <span class="hero-subtitle">Kelola jadwal pesanan, status bayar &amp; cetak invoice</span>
          </div>
        </button>

        <!-- Ringkasan Hari Ini (2x2 Colored Cards) -->
        <div class="summary-section">
          <h3 class="section-heading">Ringkasan Hari Ini</h3>
          <div class="summary-grid">
            <button type="button" class="summary-tile tile-emerald" @click="navigateTo('/pesanan')">
              <div class="summary-circle-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                </svg>
              </div>
              <div class="summary-meta">
                <span class="summary-label">Pendapatan</span>
                <span class="summary-value">{{ formatRupiah(pesananStore.totalPendapatanPesanan) }}</span>
              </div>
            </button>

            <button type="button" class="summary-tile tile-blue" @click="navigateTo('/pesanan')">
              <div class="summary-circle-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2"
                  />
                </svg>
              </div>
              <div class="summary-meta">
                <span class="summary-label">Pesanan Aktif</span>
                <span class="summary-value">
                  {{ pesananAktifCount }} <small>pesanan</small>
                </span>
              </div>
            </button>

            <button type="button" class="summary-tile tile-amber" @click="navigateTo('/pesanan')">
              <div class="summary-circle-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                </svg>
              </div>
              <div class="summary-meta">
                <span class="summary-label">Jadwal H-1 / Ini</span>
                <span class="summary-value">
                  {{ pesananStore.pesananPerluPerhatianCount }} <small>jadwal</small>
                </span>
              </div>
            </button>

            <button type="button" class="summary-tile tile-rose" @click="navigateTo('/resep')">
              <div class="summary-circle-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
                  />
                </svg>
              </div>
              <div class="summary-meta">
                <span class="summary-label">Resep &amp; Barang</span>
                <span class="summary-value">
                  {{ resepStore.items.length }} <small>resep · {{ barangStore.items.length }} brg</small>
                </span>
              </div>
            </button>
          </div>
        </div>
      </section>

      <!-- Kolom Kanan: Menu Utama Grid Ikon -->
      <section class="right-column" aria-label="Menu Utama">
        <div class="menu-panel">
          <div class="menu-panel-header">
            <h3 class="section-heading">Menu Utama</h3>
            <span class="menu-count-hint">{{ visibleMenuItems.length }} menu tersedia</span>
          </div>

          <div class="menu-icon-grid">
            <button
              v-for="item in visibleMenuItems"
              :key="item.id"
              type="button"
              class="menu-tile-btn"
              @click="navigateTo(item.to)"
            >
              <div class="menu-tile-box" :class="item.colorClass">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="28" height="28">
                  <path stroke-linecap="round" stroke-linejoin="round" :d="item.iconPath" />
                </svg>
                <span v-if="item.badge && item.badge > 0" class="tile-badge">
                  {{ item.badge }}
                </span>
              </div>
              <span class="menu-tile-label">{{ item.title }}</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.main-menu-shell {
  width: 100%;
  max-width: 1220px;
  margin: 0 auto;
}

.main-menu-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
  gap: 1.5rem;
  align-items: start;
}

.left-column {
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
  min-width: 0;
}

.right-column {
  min-width: 0;
}

/* Info Cards */
.info-card {
  display: flex;
  align-items: center;
  gap: 0.9rem;
  background: #ffffff;
  border: 1px solid var(--border-color);
  border-radius: 16px;
  padding: 0.9rem 1rem;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
}

.store-logo-box {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  overflow: hidden;
  padding: 4px;
}

.store-logo-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.info-text {
  flex: 1;
  min-width: 0;
}

.store-title {
  margin: 0;
  font-size: 0.96rem;
  font-weight: 800;
  color: var(--text-main);
  letter-spacing: 0.01em;
  line-height: 1.25;
}

.store-subtitle {
  margin: 0.2rem 0 0;
  font-size: 0.8rem;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.user-avatar-circle {
  width: 44px;
  height: 44px;
  border-radius: 999px;
  background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.user-name-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.user-display-name {
  font-size: 0.95rem;
  font-weight: 800;
  color: var(--text-main);
  text-transform: uppercase;
}

.role-pill {
  font-size: 0.68rem;
  font-weight: 800;
  padding: 0.16rem 0.5rem;
  border-radius: 6px;
  background: #f59e0b;
  color: #ffffff;
  letter-spacing: 0.04em;
}

.user-handle {
  margin: 0.15rem 0 0;
  font-size: 0.78rem;
  color: var(--text-muted);
}

.icon-edit-btn {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: var(--text-main);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 0.15s ease, transform 0.15s ease;
}

.icon-edit-btn:hover {
  background: #e2e8f0;
  transform: translateY(-1px);
}

/* Alert Banner */
.alert-banner {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.85rem 1rem;
  border-radius: 14px;
  border: 1px solid transparent;
  text-align: left;
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.alert-banner:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.06);
}

.alert-warning {
  background: #fffbeb;
  border-color: #fde68a;
  color: #92400e;
}

.alert-warning .alert-icon {
  color: #f59e0b;
}

.alert-info {
  background: #f0f9ff;
  border-color: #bae6fd;
  color: #075985;
}

.alert-info .alert-icon {
  color: #0284c7;
}

.alert-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.alert-text {
  flex: 1;
  font-size: 0.82rem;
  font-weight: 600;
  line-height: 1.4;
}

.alert-chevron {
  font-size: 1.25rem;
  font-weight: 700;
  opacity: 0.65;
  flex-shrink: 0;
}

/* Hero Action Card */
.hero-action-card {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.85rem;
  padding: 1.25rem 1.35rem;
  border-radius: 18px;
  border: none;
  background: linear-gradient(135deg, #172d4d 0%, #254778 58%, #315b96 100%);
  color: #ffffff;
  text-align: left;
  cursor: pointer;
  box-shadow: 0 10px 24px rgba(23, 45, 77, 0.22);
  transition: transform 0.16s ease, box-shadow 0.16s ease;
}

.hero-action-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 14px 28px rgba(23, 45, 77, 0.28);
}

.hero-icon-badge {
  width: 44px;
  height: 44px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
  border: 1px solid rgba(255, 255, 255, 0.26);
  display: flex;
  align-items: center;
  justify-content: center;
}

.hero-text-wrap {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.hero-title {
  font-size: 1.25rem;
  font-weight: 800;
  line-height: 1.25;
}

.hero-subtitle {
  font-size: 0.84rem;
  color: rgba(255, 255, 255, 0.85);
  font-weight: 500;
}

/* Ringkasan Hari Ini */
.summary-section {
  margin-top: 0.25rem;
}

.section-heading {
  margin: 0 0 0.75rem;
  font-size: 0.96rem;
  font-weight: 800;
  color: var(--text-main);
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.85rem;
}

.summary-tile {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  padding: 1rem 0.95rem;
  border-radius: 16px;
  border: none;
  color: #ffffff;
  text-align: left;
  cursor: pointer;
  box-shadow: 0 6px 14px rgba(15, 23, 42, 0.08);
  transition: transform 0.15s ease, filter 0.15s ease;
  min-width: 0;
}

.summary-tile:hover {
  transform: translateY(-2px);
  filter: brightness(1.03);
}

.summary-circle-icon {
  width: 40px;
  height: 40px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.22);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.summary-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.summary-label {
  font-size: 0.76rem;
  font-weight: 600;
  opacity: 0.92;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.summary-value {
  font-size: 1.08rem;
  font-weight: 800;
  line-height: 1.25;
  margin-top: 0.15rem;
  word-break: break-word;
}

.summary-value small {
  font-size: 0.75rem;
  font-weight: 600;
  opacity: 0.92;
}

/* Menu Utama Panel */
.menu-panel {
  background: #ffffff;
  border: 1px solid var(--border-color);
  border-radius: 18px;
  padding: 1.15rem 1.2rem;
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04);
}

.menu-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.menu-panel-header .section-heading {
  margin: 0;
}

.menu-count-hint {
  font-size: 0.76rem;
  font-weight: 600;
  color: var(--text-muted);
}

.menu-icon-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1.15rem 0.9rem;
}

.menu-tile-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  background: transparent;
  border: none;
  padding: 0.35rem 0.25rem;
  border-radius: 14px;
  cursor: pointer;
  transition: transform 0.15s ease, background-color 0.15s ease;
}

.menu-tile-btn:hover {
  transform: translateY(-2px);
  background: #f8fafc;
}

.menu-tile-box {
  position: relative;
  width: 68px;
  height: 68px;
  border-radius: 18px;
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8px 16px rgba(15, 23, 42, 0.12);
}

.tile-badge {
  position: absolute;
  top: -6px;
  right: -6px;
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  border-radius: 999px;
  background: #ef4444;
  color: #ffffff;
  border: 2px solid #ffffff;
  font-size: 0.72rem;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.menu-tile-label {
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--text-main);
  text-align: center;
  line-height: 1.25;
}

/* Color Variants */
.tile-emerald {
  background: linear-gradient(135deg, #22c55e 0%, #16a34a 100%);
}

.tile-blue {
  background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
}

.tile-amber {
  background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
}

.tile-indigo {
  background: linear-gradient(135deg, #6366f1 0%, #4338ca 100%);
}

.tile-rose {
  background: linear-gradient(135deg, #f43f5e 0%, #e11d48 100%);
}

.tile-teal {
  background: linear-gradient(135deg, #14b8a6 0%, #0f766e 100%);
}

.tile-purple {
  background: linear-gradient(135deg, #a855f7 0%, #7e22ce 100%);
}

@media (max-width: 920px) {
  .main-menu-layout {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 520px) {
  .summary-grid {
    grid-template-columns: 1fr;
  }

  .menu-icon-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.9rem 0.5rem;
  }

  .menu-tile-box {
    width: 60px;
    height: 60px;
    border-radius: 16px;
  }
}
</style>
