<script setup lang="ts">
import { useAuthStore } from '../stores/auth'
import { useResepStore } from '../stores/resep'
import { useBarangStore } from '../stores/barang'
import { usePesananStore } from '../stores/pesanan'
import { computed, onMounted } from 'vue'
import StatCard from '../components/ui/StatCard.vue'

const auth = useAuthStore()
const resepStore = useResepStore()
const barangStore = useBarangStore()
const pesananStore = usePesananStore()

onMounted(async () => {
  await Promise.all([
    resepStore.fetchResep(),
    barangStore.fetchBarang(),
    pesananStore.fetchPesanan()
  ])
})

const stats = computed(() => ({
  totalResep: resepStore.items.length,
  totalBarang: barangStore.items.length,
  totalPesanan: pesananStore.items.length,
  pesananPerluPerhatian: pesananStore.pesananPerluPerhatianCount,
  averageHargaResep:
    resepStore.items.length > 0
      ? resepStore.items.reduce((sum, r) => sum + r.totalHarga, 0) / resepStore.items.length
      : 0
}))

const appMenus = computed(() => {
  const role = auth.user?.role || 'user'
  const items = [
    {
      title: 'Pesanan & Jadwal',
      desc: 'Catat pesanan multi-resep, reminder H-1, & validasi status',
      icon: '🛒',
      to: '/pesanan',
      tone: 'navy',
      badge: stats.value.pesananPerluPerhatian,
      roles: ['admin', 'user']
    },
    {
      title: 'Invoice',
      desc: 'Generate tagihan resmi, cetak, & download PDF',
      icon: '📄',
      to: '/invoice',
      tone: 'indigo',
      roles: ['admin', 'user']
    },
    {
      title: 'Master Barang',
      desc: 'Kelola stok & harga bahan baku maupun kemasan',
      icon: '📦',
      to: '/barang',
      tone: 'amber',
      roles: ['admin', 'user']
    },
    {
      title: 'Input Resep Baru',
      desc: 'Hitung HPP, overhead, penyusutan, & harga jual',
      icon: '📝',
      to: '/resep/create',
      tone: 'emerald',
      roles: ['admin', 'user']
    },
    {
      title: 'Daftar Resep',
      desc: 'Lihat katalog resep, detail HPP, & catat penjualan',
      icon: '📋',
      to: '/resep',
      tone: 'indigo',
      roles: ['admin', 'user']
    },
    {
      title: 'Profil & Rekening',
      desc: 'Atur data akun, nomor rekening, & foto QRIS',
      icon: '👤',
      to: '/profil',
      tone: 'navy',
      roles: ['admin', 'user']
    },
    {
      title: 'Laporan & Backup',
      desc: 'Pantau omzet bulanan, export CSV, & backup SQLite',
      icon: '📈',
      to: '/laporan',
      tone: 'emerald',
      roles: ['admin']
    }
  ]
  return items.filter((m) => m.roles.includes(role))
})
</script>

<template>
  <div class="dashboard">
    <!-- Hero Welcome -->
    <section class="hero-banner">
      <div class="hero-text">
        <span class="hero-badge">ICAH's Homemade Workspace</span>
        <h1>Selamat Datang, {{ auth.user?.nama }}! 👋</h1>
        <p>Kelola seluruh operasional dapur, HPP resep, pesanan, dan invoice dalam satu tampilan terpadu.</p>
      </div>
      <div class="hero-actions">
        <router-link to="/pesanan" class="hero-btn-light">+ Buat Pesanan</router-link>
        <router-link to="/resep/create" class="hero-btn-outline">+ Input Resep</router-link>
      </div>
    </section>

    <!-- Reminder Alert -->
    <div v-if="stats.pesananPerluPerhatian > 0" class="reminder-bar">
      <div class="reminder-left">
        <span class="reminder-ico">🔔</span>
        <div>
          <strong>Perhatian Jadwal Pesanan:</strong>
          Ada <b>{{ stats.pesananPerluPerhatian }} pesanan</b> yang jatuh tempo besok (H-1) atau hari ini dan belum selesai.
        </div>
      </div>
      <router-link to="/pesanan" class="ui-btn ui-btn-sm ui-btn-primary">Buka Pesanan →</router-link>
    </div>

    <!-- KPI Grid -->
    <div class="stats-grid">
      <StatCard icon="📋" label="Total Resep" :value="stats.totalResep" sub="Katalog resep aktif" tone="indigo" />
      <StatCard
        icon="🛒"
        label="Pesanan Pelanggan"
        :value="stats.totalPesanan"
        :sub="stats.pesananPerluPerhatian > 0 ? `${stats.pesananPerluPerhatian} perlu perhatian` : 'Semua terjadwal rapi'"
        :tone="stats.pesananPerluPerhatian > 0 ? 'amber' : 'navy'"
        :highlight="stats.pesananPerluPerhatian > 0"
      />
      <StatCard icon="📦" label="Master Barang" :value="stats.totalBarang" sub="Bahan baku & kemasan" tone="amber" />
      <StatCard
        icon="💰"
        label="Rata-rata HPP Resep"
        :value="`Rp ${Math.round(stats.averageHargaResep).toLocaleString('id-ID')}`"
        sub="Estimasi modal per resep"
        tone="emerald"
      />
    </div>

    <!-- Unified Menu Hub -->
    <section class="ui-card ui-card-pad section-block">
      <div class="section-head">
        <div>
          <h2>🧭 Menu Utama Aplikasi</h2>
          <p>Pilih modul yang ingin Anda kelola secara langsung</p>
        </div>
      </div>

      <div class="menu-hub-grid">
        <router-link v-for="m in appMenus" :key="m.to" :to="m.to" class="hub-card">
          <div class="hub-top">
            <span class="hub-icon" :class="'hub-' + m.tone">{{ m.icon }}</span>
            <span v-if="m.badge && m.badge > 0" class="hub-badge">{{ m.badge }}</span>
          </div>
          <h3>{{ m.title }}</h3>
          <p>{{ m.desc }}</p>
        </router-link>
      </div>
    </section>

    <!-- Account Summary -->
    <section class="ui-card ui-card-pad">
      <div class="account-row">
        <div class="account-left">
          <div class="acc-avatar">{{ (auth.user?.nama || 'U').charAt(0).toUpperCase() }}</div>
          <div>
            <div class="acc-name">{{ auth.user?.nama }}</div>
            <div class="acc-meta">@{{ auth.user?.username }} &bull; {{ auth.user?.role === 'admin' ? 'Administrator' : 'User' }}</div>
          </div>
        </div>
        <router-link to="/profil" class="ui-btn ui-btn-outline ui-btn-sm">Pengaturan Profil &amp; QRIS</router-link>
      </div>
    </section>
  </div>
</template>

<style scoped>
.dashboard {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  width: 100%;
}

.hero-banner {
  background: linear-gradient(135deg, #172d4d 0%, #254778 100%);
  color: #ffffff;
  border-radius: 20px;
  padding: 1.65rem 1.8rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1.25rem;
  flex-wrap: wrap;
  box-shadow: 0 14px 30px rgba(23, 45, 77, 0.18);
}

.hero-badge {
  display: inline-block;
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  background: rgba(255, 255, 255, 0.15);
  padding: 0.25rem 0.65rem;
  border-radius: 999px;
  margin-bottom: 0.5rem;
}

.hero-text h1 {
  margin: 0 0 0.35rem;
  font-size: clamp(1.25rem, 3.5vw, 1.75rem);
  font-weight: 800;
}

.hero-text p {
  margin: 0;
  font-size: 0.9rem;
  color: rgba(255, 255, 255, 0.85);
  max-width: 560px;
}

.hero-actions {
  display: flex;
  gap: 0.6rem;
  flex-wrap: wrap;
}

.hero-btn-light {
  background: #ffffff;
  color: #172d4d;
  text-decoration: none;
  padding: 0.65rem 1.15rem;
  border-radius: 12px;
  font-weight: 700;
  font-size: 0.88rem;
}

.hero-btn-outline {
  background: rgba(255, 255, 255, 0.12);
  color: #ffffff;
  border: 1px solid rgba(255, 255, 255, 0.28);
  text-decoration: none;
  padding: 0.65rem 1.15rem;
  border-radius: 12px;
  font-weight: 600;
  font-size: 0.88rem;
}

.reminder-bar {
  background: #fffbeb;
  border: 1px solid #fde68a;
  border-left: 4px solid #f59e0b;
  border-radius: 14px;
  padding: 0.9rem 1.15rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
}

.reminder-left {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  color: #92400e;
  font-size: 0.9rem;
}

.reminder-ico { font-size: 1.35rem; }

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 1rem;
}

.section-head h2 {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 800;
  color: var(--brand-navy);
}

.section-head p {
  margin: 0.2rem 0 1rem;
  font-size: 0.84rem;
  color: var(--text-muted);
}

.menu-hub-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(215px, 1fr));
  gap: 0.9rem;
}

.hub-card {
  display: flex;
  flex-direction: column;
  padding: 1rem 1.05rem;
  border: 1px solid var(--border-color);
  border-radius: 14px;
  background: var(--bg-subtle);
  text-decoration: none;
  color: var(--text-primary);
  transition: all 0.18s ease;
}

.hub-card:hover {
  background: #ffffff;
  border-color: var(--brand-navy);
  transform: translateY(-2px);
  box-shadow: var(--shadow-md);
}

.hub-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.65rem;
}

.hub-icon {
  width: 40px;
  height: 40px;
  border-radius: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.25rem;
}

.hub-navy { background: #dbeafe; }
.hub-indigo { background: #e0e7ff; }
.hub-amber { background: #fef3c7; }
.hub-emerald { background: #d1fae5; }

.hub-badge {
  background: #f59e0b;
  color: #172d4d;
  font-size: 0.72rem;
  font-weight: 800;
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
}

.hub-card h3 {
  margin: 0 0 0.25rem;
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--brand-navy);
}

.hub-card p {
  margin: 0;
  font-size: 0.8rem;
  color: var(--text-muted);
  line-height: 1.4;
}

.account-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
}

.account-left {
  display: flex;
  align-items: center;
  gap: 0.85rem;
}

.acc-avatar {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: var(--brand-navy);
  color: #ffffff;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
}

.acc-name { font-weight: 700; color: var(--brand-navy); }
.acc-meta { font-size: 0.82rem; color: var(--text-muted); }
</style>
