<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { usePesananStore, type Pesanan } from '../stores/pesanan'
import { useResepStore } from '../stores/resep'

const pesananStore = usePesananStore()
const resepStore = useResepStore()

const showModal = ref(false)
const editingId = ref<number | null>(null)
const searchQuery = ref('')
const activeFilter = ref<'semua' | 'perhatian' | 'belum_jadi' | 'belum_dikirim' | 'belum_lunas' | 'selesai'>('semua')
const sortBy = ref<'kirim-asc' | 'kirim-desc' | 'total-desc' | 'profit-desc'>('kirim-asc')

const todayStr = new Date().toISOString().split('T')[0]
const tomorrowDate = new Date()
tomorrowDate.setDate(tomorrowDate.getDate() + 1)
const tomorrowStr = tomorrowDate.toISOString().split('T')[0]

const form = ref<Pesanan>({
  namaPemesan: '',
  noTelp: '',
  resepId: 0,
  namaResep: '',
  jumlah: 1,
  hargaSatuan: 0,
  totalHarga: 0,
  hpp: 0,
  totalHpp: 0,
  keuntungan: 0,
  tanggalPesanan: todayStr,
  tanggalKirim: todayStr,
  waktuKirim: '',
  statusProduksi: 'menunggu',
  statusPengiriman: 'belum_dikirim',
  statusPembayaran: 'belum_lunas',
  catatan: ''
})

onMounted(async () => {
  await Promise.all([
    pesananStore.fetchPesanan(),
    resepStore.fetchResep()
  ])
})

// Update pricing automatically when recipe or quantity or custom unit price changes
const onResepChange = () => {
  const selected = resepStore.items.find(r => r.id === form.value.resepId)
  if (selected) {
    form.value.namaResep = selected.nama
    form.value.hargaSatuan = selected.hargaJual || 0
    form.value.hpp = selected.hargaPerPorsi || (selected.porsi ? selected.totalHarga / selected.porsi : 0)
    calculateTotals()
  }
}

const calculateTotals = () => {
  const qty = Number(form.value.jumlah) || 0
  const unitPrice = Number(form.value.hargaSatuan) || 0
  const unitHpp = Number(form.value.hpp) || 0

  form.value.totalHarga = qty * unitPrice
  form.value.totalHpp = qty * unitHpp
  form.value.keuntungan = form.value.totalHarga - form.value.totalHpp
}

watch(() => form.value.jumlah, calculateTotals)
watch(() => form.value.hargaSatuan, calculateTotals)

const openCreateModal = () => {
  editingId.value = null
  const defaultResep = resepStore.items[0]
  form.value = {
    namaPemesan: '',
    noTelp: '',
    resepId: defaultResep ? (defaultResep.id || 0) : 0,
    namaResep: defaultResep ? defaultResep.nama : '',
    jumlah: 1,
    hargaSatuan: defaultResep ? (defaultResep.hargaJual || 0) : 0,
    totalHarga: defaultResep ? (defaultResep.hargaJual || 0) : 0,
    hpp: defaultResep ? (defaultResep.hargaPerPorsi || 0) : 0,
    totalHpp: defaultResep ? (defaultResep.hargaPerPorsi || 0) : 0,
    keuntungan: 0,
    tanggalPesanan: todayStr,
    tanggalKirim: todayStr,
    waktuKirim: '',
    statusProduksi: 'menunggu',
    statusPengiriman: 'belum_dikirim',
    statusPembayaran: 'belum_lunas',
    catatan: ''
  }
  calculateTotals()
  showModal.value = true
}

const openEditModal = (pesanan: Pesanan) => {
  editingId.value = pesanan.id || null
  form.value = JSON.parse(JSON.stringify(pesanan))
  showModal.value = true
}

const closeModal = () => {
  showModal.value = false
  editingId.value = null
}

const savePesanan = async () => {
  if (!form.value.namaPemesan.trim()) {
    alert('Nama pemesan wajib diisi')
    return
  }
  if (!form.value.resepId) {
    alert('Silakan pilih resep pesanan')
    return
  }
  if (!form.value.tanggalKirim) {
    alert('Tanggal pengiriman/deadline wajib diisi')
    return
  }

  try {
    calculateTotals()
    if (editingId.value) {
      await pesananStore.updatePesanan(editingId.value, form.value)
      alert('Pesanan berhasil diperbarui!')
    } else {
      await pesananStore.addPesanan(form.value)
      alert('Pesanan baru berhasil ditambahkan!')
    }
    closeModal()
  } catch (err) {
    alert('Gagal menyimpan pesanan: ' + (err instanceof Error ? err.message : 'Unknown error'))
  }
}

const deletePesanan = async (id?: number) => {
  if (!id) return
  if (confirm('Apakah Anda yakin ingin menghapus pesanan ini?')) {
    try {
      await pesananStore.deletePesanan(id)
      alert('Pesanan berhasil dihapus')
    } catch (err) {
      alert('Gagal menghapus pesanan: ' + (err instanceof Error ? err.message : 'Unknown error'))
    }
  }
}

// Quick status toggles
const cycleStatusProduksi = async (pesanan: Pesanan) => {
  if (!pesanan.id) return
  const nextStatus: Record<string, 'menunggu' | 'proses' | 'selesai'> = {
    menunggu: 'proses',
    proses: 'selesai',
    selesai: 'menunggu'
  }
  const status = nextStatus[pesanan.statusProduksi || 'menunggu']
  await pesananStore.updatePesanan(pesanan.id, { statusProduksi: status })
}

const cycleStatusPengiriman = async (pesanan: Pesanan) => {
  if (!pesanan.id) return
  const nextStatus: Record<string, 'belum_dikirim' | 'dikirim' | 'diambil'> = {
    belum_dikirim: 'dikirim',
    dikirim: 'diambil',
    diambil: 'belum_dikirim'
  }
  const status = nextStatus[pesanan.statusPengiriman || 'belum_dikirim']
  await pesananStore.updatePesanan(pesanan.id, { statusPengiriman: status })
}

const cycleStatusPembayaran = async (pesanan: Pesanan) => {
  if (!pesanan.id) return
  const nextStatus: Record<string, 'belum_lunas' | 'dp' | 'lunas'> = {
    belum_lunas: 'dp',
    dp: 'lunas',
    lunas: 'belum_lunas'
  }
  const status = nextStatus[pesanan.statusPembayaran || 'belum_lunas']
  await pesananStore.updatePesanan(pesanan.id, { statusPembayaran: status })
}

// Helper to determine order urgency
const getDeadlineBadge = (tglKirim: string) => {
  if (tglKirim < todayStr) return { text: 'Terlewat', class: 'badge-overdue' }
  if (tglKirim === todayStr) return { text: 'Hari Ini', class: 'badge-today' }
  if (tglKirim === tomorrowStr) return { text: 'Besok (H-1)', class: 'badge-tomorrow' }
  return { text: tglKirim, class: 'badge-normal' }
}

const filteredPesanan = computed(() => {
  let list = pesananStore.items.filter(p => {
    const q = searchQuery.value.toLowerCase()
    const matchSearch = p.namaPemesan.toLowerCase().includes(q) ||
                        p.namaResep.toLowerCase().includes(q) ||
                        (p.noTelp && p.noTelp.includes(q))

    if (!matchSearch) return false

    if (activeFilter.value === 'perhatian') {
      const isH1 = p.tanggalKirim === tomorrowStr && p.statusProduksi !== 'selesai'
      const isToday = p.tanggalKirim === todayStr && (p.statusProduksi !== 'selesai' || p.statusPengiriman === 'belum_dikirim')
      const isOverdue = p.tanggalKirim < todayStr && (p.statusProduksi !== 'selesai' || p.statusPengiriman === 'belum_dikirim')
      return isH1 || isToday || isOverdue
    } else if (activeFilter.value === 'belum_jadi') {
      return p.statusProduksi !== 'selesai'
    } else if (activeFilter.value === 'belum_dikirim') {
      return p.statusPengiriman === 'belum_dikirim'
    } else if (activeFilter.value === 'belum_lunas') {
      return p.statusPembayaran !== 'lunas'
    } else if (activeFilter.value === 'selesai') {
      return p.statusProduksi === 'selesai' && p.statusPengiriman !== 'belum_dikirim' && p.statusPembayaran === 'lunas'
    }

    return true
  })

  return list.sort((a, b) => {
    if (sortBy.value === 'kirim-asc') {
      return a.tanggalKirim.localeCompare(b.tanggalKirim) || (a.waktuKirim || '').localeCompare(b.waktuKirim || '')
    } else if (sortBy.value === 'kirim-desc') {
      return b.tanggalKirim.localeCompare(a.tanggalKirim)
    } else if (sortBy.value === 'total-desc') {
      return b.totalHarga - a.totalHarga
    } else if (sortBy.value === 'profit-desc') {
      return b.keuntungan - a.keuntungan
    }
    return 0
  })
})
</script>

<template>
  <div class="pesanan-container">
    <!-- Header -->
    <div class="page-header">
      <div>
        <h1>🛒 Manajemen Pesanan</h1>
        <p class="subtitle">Pantau pesanan pelanggan, pengingat deadline H-1, dan kalkulasi keuntungan</p>
      </div>
      <button class="btn btn-primary" @click="openCreateModal">
        + Buat Pesanan Baru
      </button>
    </div>

    <!-- Stat Cards -->
    <div class="stats-grid">
      <div class="stat-card metric-revenue">
        <div class="stat-icon">💰</div>
        <div class="stat-content">
          <div class="stat-label">Total Pendapatan Pesanan</div>
          <div class="stat-value">Rp {{ pesananStore.totalPendapatanPesanan.toLocaleString('id-ID') }}</div>
          <div class="stat-sub">Lunas: Rp {{ pesananStore.totalPendapatanLunas.toLocaleString('id-ID') }}</div>
        </div>
      </div>
      <div class="stat-card metric-profit">
        <div class="stat-icon">📈</div>
        <div class="stat-content">
          <div class="stat-label">Total Keuntungan Bersih</div>
          <div class="stat-value">Rp {{ pesananStore.totalKeuntunganPesanan.toLocaleString('id-ID') }}</div>
          <div class="stat-sub">
            {{ pesananStore.totalPendapatanPesanan > 0 ? ((pesananStore.totalKeuntunganPesanan / (pesananStore.totalPendapatanPesanan - pesananStore.totalKeuntunganPesanan)) * 100).toFixed(1) : 0 }}% Margin
          </div>
        </div>
      </div>
      <div class="stat-card metric-alert" :class="{ 'has-alerts': pesananStore.pesananPerluPerhatianCount > 0 }">
        <div class="stat-icon">🔔</div>
        <div class="stat-content">
          <div class="stat-label">Perlu Perhatian (H-1 / Hari Ini)</div>
          <div class="stat-value">{{ pesananStore.pesananPerluPerhatianCount }} Pesanan</div>
          <div class="stat-sub">
            H-1: {{ pesananStore.pesananHMinus1.length }} | Hari Ini: {{ pesananStore.pesananHariIni.length }}
          </div>
        </div>
      </div>
    </div>

    <!-- Reminder Banner H-1 & Hari Ini -->
    <div v-if="pesananStore.pesananHMinus1.length > 0 || pesananStore.pesananHariIni.length > 0 || pesananStore.pesananOverdue.length > 0" class="reminder-banner">
      <div class="reminder-header">
        <span class="reminder-icon">⏰</span>
        <div class="reminder-title-box">
          <div class="reminder-title">Pengingat Jadwal Produksi & Pengiriman</div>
          <div class="reminder-desc">Ada pesanan yang harus disiapkan untuk deadline besok (H-1) atau hari ini!</div>
        </div>
      </div>

      <div class="reminder-items-grid">
        <!-- H-1 Items -->
        <div v-for="p in pesananStore.pesananHMinus1" :key="'h1-' + p.id" class="urgent-card h1-card">
          <div class="urgent-badge">⚠️ BESOK (H-1)</div>
          <div class="urgent-info">
            <div class="urgent-name">{{ p.namaPemesan }}</div>
            <div class="urgent-detail">{{ p.namaResep }} ({{ p.jumlah }} porsi)</div>
            <div class="urgent-time">🕐 Kirim: {{ p.tanggalKirim }} {{ p.waktuKirim ? 'pkl ' + p.waktuKirim : '' }}</div>
          </div>
          <div class="urgent-actions">
            <button class="btn btn-sm btn-quick-action" @click="cycleStatusProduksi(p)">
              {{ p.statusProduksi === 'selesai' ? '✅ Selesai' : p.statusProduksi === 'proses' ? '⚙️ Sedang Dibuat' : '⏳ Mulai Proses' }}
            </button>
          </div>
        </div>

        <!-- Hari Ini Items -->
        <div v-for="p in pesananStore.pesananHariIni" :key="'today-' + p.id" class="urgent-card today-card">
          <div class="urgent-badge">🚨 HARI INI</div>
          <div class="urgent-info">
            <div class="urgent-name">{{ p.namaPemesan }}</div>
            <div class="urgent-detail">{{ p.namaResep }} ({{ p.jumlah }} porsi)</div>
            <div class="urgent-time">🕐 Kirim: {{ p.tanggalKirim }} {{ p.waktuKirim ? 'pkl ' + p.waktuKirim : '' }}</div>
          </div>
          <div class="urgent-actions">
            <button class="btn btn-sm btn-quick-action" @click="cycleStatusPengiriman(p)">
              {{ p.statusPengiriman === 'dikirim' ? '🚚 Dikirim' : p.statusPengiriman === 'diambil' ? '🛍️ Diambil' : '📦 Kirim Sekarang' }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Filter & Search Controls -->
    <div class="controls-panel">
      <div class="search-sort-row">
        <input v-model="searchQuery" type="text" placeholder="🔍 Cari nama pemesan, resep, no HP..." class="search-input" />
        <select v-model="sortBy" class="sort-select">
          <option value="kirim-asc">📅 Deadline Terdekat (Asc)</option>
          <option value="kirim-desc">📅 Deadline Terjauh (Desc)</option>
          <option value="total-desc">💵 Nilai Pesanan Tertinggi</option>
          <option value="profit-desc">📈 Keuntungan Tertinggi</option>
        </select>
      </div>

      <div class="filter-tabs">
        <button :class="['tab-btn', { active: activeFilter === 'semua' }]" @click="activeFilter = 'semua'">
          Semua ({{ pesananStore.items.length }})
        </button>
        <button :class="['tab-btn tab-warning', { active: activeFilter === 'perhatian' }]" @click="activeFilter = 'perhatian'">
          ⚠️ Perlu Perhatian ({{ pesananStore.pesananPerluPerhatianCount }})
        </button>
        <button :class="['tab-btn', { active: activeFilter === 'belum_jadi' }]" @click="activeFilter = 'belum_jadi'">
          ⏳ Belum Jadi
        </button>
        <button :class="['tab-btn', { active: activeFilter === 'belum_dikirim' }]" @click="activeFilter = 'belum_dikirim'">
          📦 Belum Dikirim
        </button>
        <button :class="['tab-btn', { active: activeFilter === 'belum_lunas' }]" @click="activeFilter = 'belum_lunas'">
          💳 Belum Lunas
        </button>
        <button :class="['tab-btn', { active: activeFilter === 'selesai' }]" @click="activeFilter = 'selesai'">
          ✅ Selesai
        </button>
      </div>
    </div>

    <!-- Loading & Error -->
    <div v-if="pesananStore.loading" class="loading">Memuat data pesanan...</div>
    <div v-if="pesananStore.error" class="error">{{ pesananStore.error }}</div>

    <!-- Empty State -->
    <div v-if="!pesananStore.loading && filteredPesanan.length === 0" class="empty-state">
      <div class="empty-icon">🛒</div>
      <div class="empty-text">Belum ada pesanan yang sesuai filter</div>
      <button class="btn btn-primary btn-sm" @click="openCreateModal">+ Buat Pesanan Sekarang</button>
    </div>

    <!-- Desktop Table View -->
    <div v-if="!pesananStore.loading && filteredPesanan.length > 0" class="table-container desktop-only">
      <table class="table">
        <thead>
          <tr>
            <th>Pemesan & Kontak</th>
            <th>Resep & Qty</th>
            <th>Jadwal Kirim</th>
            <th>Total Harga & Laba</th>
            <th>Status Produksi</th>
            <th>Status Pengiriman</th>
            <th>Status Pembayaran</th>
            <th class="text-right">Aksi</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in filteredPesanan" :key="p.id" :class="{ 'row-urgent': p.tanggalKirim === todayStr || p.tanggalKirim === tomorrowStr }">
            <td>
              <div class="customer-name">{{ p.namaPemesan }}</div>
              <div v-if="p.noTelp" class="customer-phone">
                📞 {{ p.noTelp }}
                <a :href="'https://wa.me/' + p.noTelp.replace(/[^0-9]/g, '')" target="_blank" class="wa-link" title="Chat WhatsApp">💬</a>
              </div>
              <div v-if="p.catatan" class="order-notes">📝 {{ p.catatan }}</div>
            </td>
            <td>
              <div class="recipe-name">{{ p.namaResep }}</div>
              <div class="recipe-qty">{{ p.jumlah }} porsi @ Rp {{ p.hargaSatuan.toLocaleString('id-ID') }}</div>
            </td>
            <td>
              <div :class="['badge-deadline', getDeadlineBadge(p.tanggalKirim).class]">
                {{ getDeadlineBadge(p.tanggalKirim).text }}
              </div>
              <div v-if="p.waktuKirim" class="time-text">Pukul {{ p.waktuKirim }}</div>
            </td>
            <td>
              <div class="total-price">Rp {{ p.totalHarga.toLocaleString('id-ID') }}</div>
              <div class="total-profit">Laba: Rp {{ p.keuntungan.toLocaleString('id-ID') }}</div>
            </td>
            <td>
              <button
                :class="['status-pill', 'prod-' + p.statusProduksi]"
                @click="cycleStatusProduksi(p)"
                title="Klik untuk ganti status"
              >
                {{ p.statusProduksi === 'selesai' ? '✅ Selesai' : p.statusProduksi === 'proses' ? '⚙️ Diproses' : '⏳ Menunggu' }}
              </button>
            </td>
            <td>
              <button
                :class="['status-pill', 'ship-' + p.statusPengiriman]"
                @click="cycleStatusPengiriman(p)"
                title="Klik untuk ganti status"
              >
                {{ p.statusPengiriman === 'dikirim' ? '🚚 Dikirim' : p.statusPengiriman === 'diambil' ? '🛍️ Diambil' : '📦 Belum Dikirim' }}
              </button>
            </td>
            <td>
              <button
                :class="['status-pill', 'pay-' + p.statusPembayaran]"
                @click="cycleStatusPembayaran(p)"
                title="Klik untuk ganti status"
              >
                {{ p.statusPembayaran === 'lunas' ? '💰 Lunas' : p.statusPembayaran === 'dp' ? '🟡 DP' : '❌ Belum Lunas' }}
              </button>
            </td>
            <td class="text-right">
              <div class="action-buttons-cell">
                <button class="btn-icon btn-edit" @click="openEditModal(p)" title="Edit">✏️</button>
                <button class="btn-icon btn-delete" @click="deletePesanan(p.id)" title="Hapus">🗑️</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Mobile Card / List View -->
    <div v-if="!pesananStore.loading && filteredPesanan.length > 0" class="mobile-only pesanan-cards-list">
      <div v-for="p in filteredPesanan" :key="'mob-' + p.id" class="pesanan-card">
        <div class="card-header">
          <div>
            <div class="card-customer">{{ p.namaPemesan }}</div>
            <div class="card-recipe">{{ p.namaResep }} ({{ p.jumlah }} porsi)</div>
          </div>
          <div :class="['badge-deadline', getDeadlineBadge(p.tanggalKirim).class]">
            {{ getDeadlineBadge(p.tanggalKirim).text }}
          </div>
        </div>

        <div class="card-body">
          <div class="card-finance-row">
            <div>
              <span class="card-label">Total Pendapatan:</span>
              <span class="card-value-price">Rp {{ p.totalHarga.toLocaleString('id-ID') }}</span>
            </div>
            <div>
              <span class="card-label">Keuntungan:</span>
              <span class="card-value-profit">Rp {{ p.keuntungan.toLocaleString('id-ID') }}</span>
            </div>
          </div>

          <div v-if="p.noTelp || p.catatan" class="card-details-row">
            <div v-if="p.noTelp" class="phone-link">
              📞 {{ p.noTelp }}
              <a :href="'https://wa.me/' + p.noTelp.replace(/[^0-9]/g, '')" target="_blank" class="wa-btn">WhatsApp</a>
            </div>
            <div v-if="p.catatan" class="card-note">📝 {{ p.catatan }}</div>
          </div>

          <div class="card-status-grid">
            <div class="status-col">
              <span class="status-title">Produksi:</span>
              <button :class="['status-pill', 'prod-' + p.statusProduksi]" @click="cycleStatusProduksi(p)">
                {{ p.statusProduksi === 'selesai' ? '✅ Selesai' : p.statusProduksi === 'proses' ? '⚙️ Diproses' : '⏳ Menunggu' }}
              </button>
            </div>
            <div class="status-col">
              <span class="status-title">Kirim:</span>
              <button :class="['status-pill', 'ship-' + p.statusPengiriman]" @click="cycleStatusPengiriman(p)">
                {{ p.statusPengiriman === 'dikirim' ? '🚚 Dikirim' : p.statusPengiriman === 'diambil' ? '🛍️ Diambil' : '📦 Belum' }}
              </button>
            </div>
            <div class="status-col">
              <span class="status-title">Bayar:</span>
              <button :class="['status-pill', 'pay-' + p.statusPembayaran]" @click="cycleStatusPembayaran(p)">
                {{ p.statusPembayaran === 'lunas' ? '💰 Lunas' : p.statusPembayaran === 'dp' ? '🟡 DP' : '❌ Belum' }}
              </button>
            </div>
          </div>
        </div>

        <div class="card-footer">
          <span class="card-date-info">Tgl Pesan: {{ p.tanggalPesanan }}</span>
          <div class="card-actions">
            <button class="btn btn-xs btn-secondary" @click="openEditModal(p)">✏️ Edit</button>
            <button class="btn btn-xs btn-delete" @click="deletePesanan(p.id)">🗑️ Hapus</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal Form Tambah / Edit Pesanan -->
    <div v-if="showModal" class="modal-overlay" @click.self="closeModal">
      <div class="modal-content">
        <div class="modal-header">
          <h2>{{ editingId ? '✏️ Edit Pesanan' : '📝 Buat Pesanan Baru' }}</h2>
          <button class="close-btn" @click="closeModal">✕</button>
        </div>

        <form @submit.prevent="savePesanan" class="modal-form">
          <div class="form-row">
            <div class="form-group">
              <label>Nama Pemesan / Pelanggan *</label>
              <input v-model="form.namaPemesan" type="text" placeholder="Contoh: Ibu Ani" required />
            </div>
            <div class="form-group">
              <label>Nomor Telepon / WhatsApp</label>
              <input v-model="form.noTelp" type="tel" placeholder="Contoh: 08123456789" />
            </div>
          </div>

          <div class="form-group">
            <label>Pilih Resep Pesanan *</label>
            <select v-model.number="form.resepId" @change="onResepChange" required>
              <option :value="0" disabled>-- Pilih Resep Master --</option>
              <option v-for="r in resepStore.items" :key="r.id" :value="r.id">
                {{ r.nama }} (HPP: Rp {{ Math.round(r.hargaPerPorsi || 0).toLocaleString('id-ID') }} | Jual: Rp {{ (r.hargaJual || 0).toLocaleString('id-ID') }})
              </option>
            </select>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>Jumlah Pesanan (Porsi/Pcs) *</label>
              <input v-model.number="form.jumlah" type="number" min="1" required />
            </div>
            <div class="form-group">
              <label>Harga Jual Satuan (Rp) *</label>
              <input v-model.number="form.hargaSatuan" type="number" min="0" required />
            </div>
          </div>

          <!-- Kalkulasi Otomatis -->
          <div class="calculation-box">
            <div class="calc-row">
              <span>Total Pendapatan:</span>
              <strong class="text-primary">Rp {{ form.totalHarga.toLocaleString('id-ID') }}</strong>
            </div>
            <div class="calc-row">
              <span>Estimasi Modal (HPP):</span>
              <span>Rp {{ form.totalHpp.toLocaleString('id-ID') }}</span>
            </div>
            <div class="calc-row highlight">
              <span>Estimasi Keuntungan Bersih:</span>
              <strong class="text-success">
                Rp {{ form.keuntungan.toLocaleString('id-ID') }}
                ({{ form.totalHpp > 0 ? ((form.keuntungan / form.totalHpp) * 100).toFixed(1) : 0 }}%)
              </strong>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>Tanggal Pesanan Dibuat *</label>
              <input v-model="form.tanggalPesanan" type="date" required />
            </div>
            <div class="form-group">
              <label>Tanggal Pengiriman / Deadline *</label>
              <input v-model="form.tanggalKirim" type="date" required />
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>Waktu / Jam Pengiriman (Opsional)</label>
              <input v-model="form.waktuKirim" type="time" placeholder="14:00" />
            </div>
            <div class="form-group">
              <label>Status Produksi</label>
              <select v-model="form.statusProduksi">
                <option value="menunggu">⏳ Menunggu</option>
                <option value="proses">⚙️ Sedang Diproses</option>
                <option value="selesai">✅ Selesai (Sudah Jadi)</option>
              </select>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>Status Pengiriman</label>
              <select v-model="form.statusPengiriman">
                <option value="belum_dikirim">📦 Belum Dikirim</option>
                <option value="dikirim">🚚 Sudah Dikirim</option>
                <option value="diambil">🛍️ Sudah Diambil Pemesan</option>
              </select>
            </div>
            <div class="form-group">
              <label>Status Pembayaran</label>
              <select v-model="form.statusPembayaran">
                <option value="belum_lunas">❌ Belum Lunas</option>
                <option value="dp">🟡 DP (Uang Muka)</option>
                <option value="lunas">💰 Sudah Lunas (Sudah Dibayar)</option>
              </select>
            </div>
          </div>

          <div class="form-group">
            <label>Catatan Tambahan (Opsional)</label>
            <textarea v-model="form.catatan" rows="2" placeholder="Catatan alamat pengiriman, permintaan khusus, dll..."></textarea>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn btn-secondary" @click="closeModal">Batal</button>
            <button type="submit" class="btn btn-primary">
              {{ editingId ? 'Simpan Perubahan' : 'Simpan Pesanan' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pesanan-container {
  width: 100%;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.5rem;
  flex-wrap: wrap;
  gap: 1rem;
}

.page-header h1 {
  margin: 0;
  color: #1e293b;
  font-size: clamp(1.4rem, 4vw, 1.8rem);
}

.subtitle {
  margin: 0.25rem 0 0 0;
  color: #64748b;
  font-size: 0.9rem;
}

/* Stats Cards */
.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.stat-card {
  background: white;
  border-radius: 16px;
  padding: 1.25rem;
  display: flex;
  align-items: center;
  gap: 1rem;
  border: 1px solid #e2e8f0;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.04);
}

.stat-icon {
  font-size: 2.2rem;
  line-height: 1;
}

.stat-label {
  font-size: 0.85rem;
  color: #64748b;
  font-weight: 600;
}

.stat-value {
  font-size: 1.35rem;
  font-weight: 700;
  color: #0f172a;
  margin: 0.2rem 0;
}

.stat-sub {
  font-size: 0.8rem;
  color: #64748b;
}

.metric-revenue .stat-value { color: #4338ca; }
.metric-profit .stat-value { color: #059669; }
.metric-alert.has-alerts {
  border-color: #f59e0b;
  background: #fffbeb;
}
.metric-alert.has-alerts .stat-value { color: #d97706; }

/* Reminder Banner */
.reminder-banner {
  background: linear-gradient(135deg, #fff7ed 0%, #fef3c7 100%);
  border: 1px solid #fde68a;
  border-radius: 16px;
  padding: 1.2rem;
  margin-bottom: 1.5rem;
  box-shadow: 0 4px 14px rgba(245, 158, 11, 0.12);
}

.reminder-header {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  margin-bottom: 1rem;
}

.reminder-icon {
  font-size: 1.8rem;
}

.reminder-title {
  font-weight: 700;
  color: #9a3412;
  font-size: 1.05rem;
}

.reminder-desc {
  font-size: 0.85rem;
  color: #b45309;
}

.reminder-items-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 0.85rem;
}

.urgent-card {
  background: white;
  border-radius: 12px;
  padding: 0.9rem 1rem;
  border: 1px solid #fed7aa;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.urgent-badge {
  font-size: 0.75rem;
  font-weight: 700;
  display: inline-block;
  padding: 0.2rem 0.5rem;
  border-radius: 6px;
  width: fit-content;
}

.h1-card .urgent-badge {
  background: #fef3c7;
  color: #b45309;
}

.today-card .urgent-badge {
  background: #fee2e2;
  color: #b91c1c;
}

.urgent-name {
  font-weight: 700;
  color: #1e293b;
  font-size: 0.95rem;
}

.urgent-detail {
  font-size: 0.85rem;
  color: #475569;
}

.urgent-time {
  font-size: 0.8rem;
  color: #d97706;
  font-weight: 600;
}

.btn-quick-action {
  background: #f1f5f9;
  border: 1px solid #cbd5e1;
  color: #334155;
  border-radius: 8px;
  padding: 0.4rem 0.8rem;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  width: 100%;
  margin-top: 0.25rem;
  transition: all 0.2s;
}

.btn-quick-action:hover {
  background: #e2e8f0;
}

/* Controls Panel */
.controls-panel {
  background: white;
  border-radius: 16px;
  padding: 1rem;
  border: 1px solid #e2e8f0;
  margin-bottom: 1.5rem;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.03);
}

.search-sort-row {
  display: flex;
  gap: 0.75rem;
  margin-bottom: 0.85rem;
  flex-wrap: wrap;
}

.search-input {
  flex: 1;
  min-width: 200px;
  padding: 0.65rem 0.9rem;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  font-size: 0.9rem;
}

.sort-select {
  padding: 0.65rem 0.9rem;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  background: white;
  font-size: 0.85rem;
}

.filter-tabs {
  display: flex;
  gap: 0.5rem;
  overflow-x: auto;
  padding-bottom: 0.25rem;
}

.tab-btn {
  padding: 0.45rem 0.85rem;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  border-radius: 8px;
  color: #475569;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s;
}

.tab-btn:hover {
  background: #f1f5f9;
}

.tab-btn.active {
  background: #4338ca;
  color: white;
  border-color: #4338ca;
}

.tab-warning.active {
  background: #d97706;
  border-color: #d97706;
}

/* Table View */
.table-container {
  background: white;
  border-radius: 16px;
  border: 1px solid #e2e8f0;
  overflow-x: auto;
  box-shadow: 0 4px 14px rgba(15, 23, 42, 0.04);
}

.table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 0.9rem;
}

.table th {
  background: #f8fafc;
  padding: 0.9rem 1rem;
  font-weight: 600;
  color: #475569;
  border-bottom: 1px solid #e2e8f0;
  white-space: nowrap;
}

.table td {
  padding: 0.9rem 1rem;
  border-bottom: 1px solid #f1f5f9;
  vertical-align: middle;
}

.row-urgent {
  background-color: #fffdfa;
}

.customer-name {
  font-weight: 700;
  color: #0f172a;
}

.customer-phone {
  font-size: 0.8rem;
  color: #64748b;
  display: flex;
  align-items: center;
  gap: 0.3rem;
  margin-top: 0.15rem;
}

.wa-link {
  text-decoration: none;
  font-size: 0.9rem;
}

.order-notes {
  font-size: 0.75rem;
  color: #64748b;
  margin-top: 0.2rem;
  font-style: italic;
}

.recipe-name {
  font-weight: 600;
  color: #1e293b;
}

.recipe-qty {
  font-size: 0.8rem;
  color: #64748b;
}

.badge-deadline {
  display: inline-block;
  font-size: 0.75rem;
  font-weight: 700;
  padding: 0.25rem 0.55rem;
  border-radius: 6px;
}

.badge-overdue { background: #fee2e2; color: #b91c1c; }
.badge-today { background: #ffedd5; color: #c2410c; }
.badge-tomorrow { background: #fef3c7; color: #b45309; }
.badge-normal { background: #f1f5f9; color: #475569; }

.time-text {
  font-size: 0.75rem;
  color: #64748b;
  margin-top: 0.15rem;
}

.total-price {
  font-weight: 700;
  color: #0f172a;
}

.total-profit {
  font-size: 0.8rem;
  color: #059669;
  font-weight: 600;
}

/* Status Pills */
.status-pill {
  border: none;
  padding: 0.35rem 0.65rem;
  border-radius: 8px;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s;
}

.status-pill:hover {
  transform: scale(1.03);
}

.prod-menunggu { background: #f1f5f9; color: #64748b; }
.prod-proses { background: #e0e7ff; color: #4338ca; }
.prod-selesai { background: #dcfce7; color: #15803d; }

.ship-belum_dikirim { background: #fef2f2; color: #b91c1c; }
.ship-dikirim { background: #e0f2fe; color: #0369a1; }
.ship-diambil { background: #f0fdf4; color: #166534; }

.pay-belum_lunas { background: #fee2e2; color: #991b1b; }
.pay-dp { background: #fef9c3; color: #854d0e; }
.pay-lunas { background: #d1fae5; color: #065f46; }

.action-buttons-cell {
  display: flex;
  gap: 0.35rem;
  justify-content: flex-end;
}

.btn-icon {
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  padding: 0.35rem 0.5rem;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.85rem;
}

.btn-icon:hover {
  background: #e2e8f0;
}

/* Mobile Cards */
.pesanan-cards-list {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.pesanan-card {
  background: white;
  border-radius: 14px;
  border: 1px solid #e2e8f0;
  padding: 1rem;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.5rem;
  border-bottom: 1px solid #f1f5f9;
  padding-bottom: 0.75rem;
  margin-bottom: 0.75rem;
}

.card-customer {
  font-weight: 700;
  font-size: 1rem;
  color: #0f172a;
}

.card-recipe {
  font-size: 0.85rem;
  color: #475569;
  margin-top: 0.15rem;
}

.card-finance-row {
  display: flex;
  justify-content: space-between;
  margin-bottom: 0.75rem;
  font-size: 0.85rem;
}

.card-label {
  color: #64748b;
  margin-right: 0.35rem;
}

.card-value-price {
  font-weight: 700;
  color: #1e293b;
}

.card-value-profit {
  font-weight: 700;
  color: #059669;
}

.card-details-row {
  background: #f8fafc;
  border-radius: 8px;
  padding: 0.5rem 0.75rem;
  font-size: 0.8rem;
  margin-bottom: 0.75rem;
}

.phone-link {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.wa-btn {
  background: #25d366;
  color: white;
  text-decoration: none;
  font-size: 0.7rem;
  font-weight: 700;
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
}

.card-note {
  margin-top: 0.35rem;
  color: #64748b;
  font-style: italic;
}

.card-status-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}

.status-col {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.status-title {
  font-size: 0.7rem;
  color: #64748b;
  font-weight: 600;
}

.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-top: 1px solid #f1f5f9;
  padding-top: 0.75rem;
  font-size: 0.75rem;
  color: #94a3b8;
}

.card-actions {
  display: flex;
  gap: 0.4rem;
}

/* Modal Form */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(15, 23, 42, 0.5);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 1rem;
}

.modal-content {
  background: white;
  border-radius: 20px;
  width: 100%;
  max-width: 620px;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: 0 20px 40px rgba(15, 23, 42, 0.2);
}

.modal-header {
  padding: 1.25rem 1.5rem;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.modal-header h2 {
  margin: 0;
  font-size: 1.2rem;
  color: #0f172a;
}

.modal-form {
  padding: 1.5rem;
}

.form-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
  margin-bottom: 1rem;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  margin-bottom: 1rem;
}

.form-group label {
  font-size: 0.85rem;
  font-weight: 600;
  color: #334155;
}

.form-group input,
.form-group select,
.form-group textarea {
  padding: 0.7rem 0.9rem;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  font-size: 0.9rem;
}

.form-group input:focus,
.form-group select:focus,
.form-group textarea:focus {
  outline: none;
  border-color: #4338ca;
  box-shadow: 0 0 0 3px rgba(67, 56, 202, 0.15);
}

.calculation-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1rem;
  margin-bottom: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  font-size: 0.9rem;
}

.calc-row {
  display: flex;
  justify-content: space-between;
  color: #475569;
}

.calc-row.highlight {
  border-top: 1px dashed #cbd5e1;
  padding-top: 0.4rem;
  margin-top: 0.2rem;
}

.text-primary { color: #4338ca; font-size: 1rem; }
.text-success { color: #059669; font-size: 1rem; }

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  margin-top: 1.5rem;
}

.btn {
  padding: 0.65rem 1.25rem;
  border-radius: 10px;
  font-weight: 600;
  font-size: 0.9rem;
  cursor: pointer;
  border: none;
  transition: all 0.2s;
}

.btn-primary { background: #4338ca; color: white; }
.btn-primary:hover { background: #3730a3; }
.btn-secondary { background: #f1f5f9; color: #475569; }
.btn-secondary:hover { background: #e2e8f0; }
.btn-delete { background: #fee2e2; color: #b91c1c; }
.btn-delete:hover { background: #fecaca; }

.btn-sm { padding: 0.4rem 0.8rem; font-size: 0.8rem; }
.btn-xs { padding: 0.25rem 0.5rem; font-size: 0.75rem; border-radius: 6px; }

.empty-state {
  text-align: center;
  padding: 3rem 1rem;
  background: white;
  border-radius: 16px;
  border: 1px solid #e2e8f0;
}

.empty-icon { font-size: 3rem; margin-bottom: 0.5rem; }
.empty-text { color: #64748b; margin-bottom: 1rem; }

.desktop-only { display: block; }
.mobile-only { display: none; }

@media (max-width: 768px) {
  .desktop-only { display: none; }
  .mobile-only { display: block; }
  .form-row { grid-template-columns: 1fr; }
  .stats-grid { grid-template-columns: 1fr; }
}
</style>
