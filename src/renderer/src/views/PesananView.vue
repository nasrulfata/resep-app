<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { usePesananStore, type Pesanan, type PesananItem } from '../stores/pesanan'
import { useResepStore } from '../stores/resep'
import { useInvoiceStore } from '../stores/invoice'

const router = useRouter()
const pesananStore = usePesananStore()
const resepStore = useResepStore()
const invoiceStore = useInvoiceStore()

const showModal = ref(false)
const showDetailModal = ref(false)
const selectedDetail = ref<Pesanan | null>(null)
const editingId = ref<number | null>(null)

const searchQuery = ref('')
const activeFilter = ref<'semua' | 'perhatian' | 'belum_jadi' | 'belum_dikirim' | 'belum_lunas' | 'selesai'>('semua')
const sortBy = ref<'kirim-asc' | 'kirim-desc' | 'total-desc' | 'profit-desc'>('kirim-asc')
const currentPage = ref(1)
const pageSize = 10

const todayStr = new Date().toISOString().split('T')[0]
const tomorrowDate = new Date()
tomorrowDate.setDate(tomorrowDate.getDate() + 1)
const tomorrowStr = tomorrowDate.toISOString().split('T')[0]

const form = ref<{
  kodePesanan?: string
  namaPemesan: string
  noTelp: string
  tanggalPesanan: string
  tanggalKirim: string
  waktuKirim: string
  statusProduksi: 'menunggu' | 'proses' | 'selesai'
  statusPengiriman: 'belum_dikirim' | 'dikirim' | 'diambil'
  statusPembayaran: 'belum_lunas' | 'dp' | 'lunas'
  catatan: string
  pakaiKardus: boolean
  keteranganTambahan: string
  biayaTambahan: number
  items: PesananItem[]
}>({
  namaPemesan: '',
  noTelp: '',
  tanggalPesanan: todayStr,
  tanggalKirim: todayStr,
  waktuKirim: '',
  statusProduksi: 'menunggu',
  statusPengiriman: 'belum_dikirim',
  statusPembayaran: 'belum_lunas',
  catatan: '',
  pakaiKardus: false,
  keteranganTambahan: 'Biaya Kardus',
  biayaTambahan: 0,
  items: []
})

onMounted(async () => {
  await Promise.all([
    pesananStore.fetchPesanan(),
    resepStore.fetchResep()
  ])
})

const formatRupiah = (val: number) => 'Rp' + Math.round(val || 0).toLocaleString('id-ID')

const getHariIndonesia = (dateStr?: string) => {
  if (!dateStr) return '-'
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
  const [y, m, d] = dateStr.split('-').map(Number)
  if (!y || !m || !d) return '-'
  const dt = new Date(y, m - 1, d)
  return days[dt.getDay()] || '-'
}

const formatTanggalIndo = (dateStr?: string) => {
  if (!dateStr) return '-'
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ]
  const [y, m, d] = dateStr.split('-').map(Number)
  if (!y || !m || !d) return dateStr
  return `${d} ${months[m - 1] || ''} ${y}`
}

const formHariPesan = computed(() => getHariIndonesia(form.value.tanggalPesanan))
const formHariKirim = computed(() => getHariIndonesia(form.value.tanggalKirim))

const subtotalProdukForm = computed(() =>
  form.value.items.reduce((sum, it) => sum + (Number(it.subtotal) || 0), 0)
)
const totalHppForm = computed(() =>
  form.value.items.reduce((sum, it) => sum + (Number(it.subtotalHpp) || 0), 0)
)
const biayaTambahanAktif = computed(() =>
  form.value.pakaiKardus ? Math.max(0, Number(form.value.biayaTambahan) || 0) : 0
)
const totalHargaForm = computed(() => subtotalProdukForm.value + biayaTambahanAktif.value)
const keuntunganForm = computed(() => totalHargaForm.value - totalHppForm.value)

const addResepRow = () => {
  const first = resepStore.items[0]
  if (!first) {
    alert('Belum ada data di Daftar Resep. Silakan buat resep terlebih dahulu.')
    return
  }
  const hpp =
    Number(first.hargaPerPorsi) ||
    (Number(first.porsi) > 0 ? Number(first.totalHarga) / Number(first.porsi) : 0)
  const hargaSatuan = Number(first.hargaJual) || 0
  form.value.items.push({
    resepId: first.id!,
    namaResep: first.nama,
    hargaSatuan,
    hpp,
    jumlah: 1,
    subtotal: hargaSatuan,
    subtotalHpp: hpp
  })
}

const removeResepRow = (idx: number) => {
  if (form.value.items.length > 1) {
    form.value.items.splice(idx, 1)
  }
}

const onResepSelect = (item: PesananItem) => {
  const selected = resepStore.items.find((r) => r.id === item.resepId)
  if (selected) {
    const hpp =
      Number(selected.hargaPerPorsi) ||
      (Number(selected.porsi) > 0 ? Number(selected.totalHarga) / Number(selected.porsi) : 0)
    item.namaResep = selected.nama
    item.hargaSatuan = Number(selected.hargaJual) || 0
    item.hpp = hpp
    recalcRow(item)
  }
}

const recalcRow = (item: PesananItem) => {
  const qty = Math.max(1, Math.floor(Number(item.jumlah) || 1))
  item.jumlah = qty
  item.subtotal = (Number(item.hargaSatuan) || 0) * qty
  item.subtotalHpp = (Number(item.hpp) || 0) * qty
}

const openCreateModal = () => {
  if (resepStore.items.length === 0) {
    alert('Belum ada data di Daftar Resep. Silakan buat resep terlebih dahulu.')
    return
  }
  editingId.value = null
  form.value = {
    namaPemesan: '',
    noTelp: '',
    tanggalPesanan: todayStr,
    tanggalKirim: todayStr,
    waktuKirim: '',
    statusProduksi: 'menunggu',
    statusPengiriman: 'belum_dikirim',
    statusPembayaran: 'belum_lunas',
    catatan: '',
    pakaiKardus: false,
    keteranganTambahan: 'Biaya Kardus',
    biayaTambahan: 0,
    items: []
  }
  addResepRow()
  showModal.value = true
}

const openEditModal = (pesanan: Pesanan) => {
  if (pesanan.invoiceId) {
    alert('Pesanan yang sudah memiliki invoice tidak dapat diubah item atau harganya.')
    return
  }
  editingId.value = pesanan.id || null
  const extra = Number(pesanan.biayaTambahan) || 0
  form.value = {
    kodePesanan: pesanan.kodePesanan,
    namaPemesan: pesanan.namaPemesan,
    noTelp: pesanan.noTelp || '',
    tanggalPesanan: pesanan.tanggalPesanan,
    tanggalKirim: pesanan.tanggalKirim,
    waktuKirim: pesanan.waktuKirim || '',
    statusProduksi: pesanan.statusProduksi || 'menunggu',
    statusPengiriman: pesanan.statusPengiriman || 'belum_dikirim',
    statusPembayaran: pesanan.statusPembayaran || 'belum_lunas',
    catatan: pesanan.catatan || '',
    pakaiKardus: extra > 0,
    keteranganTambahan: pesanan.keteranganTambahan || 'Biaya Kardus',
    biayaTambahan: extra,
    items: (pesanan.items || []).map((it) => ({ ...it }))
  }
  if (form.value.items.length === 0) {
    addResepRow()
  }
  showModal.value = true
}

const closeModal = () => {
  showModal.value = false
  editingId.value = null
}

const openDetailModal = (pesanan: Pesanan) => {
  selectedDetail.value = pesanan
  showDetailModal.value = true
}

const savePesanan = async () => {
  if (!form.value.namaPemesan.trim()) {
    alert('Nama pemesan wajib diisi')
    return
  }
  if (!form.value.tanggalKirim) {
    alert('Tanggal pengiriman / deadline wajib diisi')
    return
  }
  if (form.value.items.length === 0) {
    alert('Minimal harus memilih 1 produk/resep')
    return
  }

  const extraCost = form.value.pakaiKardus
    ? Math.max(0, Number(form.value.biayaTambahan) || 0)
    : 0
  const extraLabel =
    extraCost > 0 ? form.value.keteranganTambahan.trim() || 'Biaya Kardus' : ''
  const totalQty = form.value.items.reduce((s, it) => s + it.jumlah, 0)
  const first = form.value.items[0]

  const payload: Pesanan = {
    namaPemesan: form.value.namaPemesan.trim(),
    noTelp: form.value.noTelp.trim(),
    resepId: first.resepId,
    namaResep:
      form.value.items.length > 1
        ? `${first.namaResep} (+${form.value.items.length - 1} lainnya)`
        : first.namaResep,
    jumlah: totalQty,
    hargaSatuan: first.hargaSatuan,
    biayaTambahan: extraCost,
    keteranganTambahan: extraLabel,
    totalHarga: totalHargaForm.value,
    hpp: first.hpp,
    totalHpp: totalHppForm.value,
    keuntungan: keuntunganForm.value,
    tanggalPesanan: form.value.tanggalPesanan,
    tanggalKirim: form.value.tanggalKirim,
    waktuKirim: form.value.waktuKirim,
    statusProduksi: form.value.statusProduksi,
    statusPengiriman: form.value.statusPengiriman,
    statusPembayaran: form.value.statusPembayaran,
    catatan: form.value.catatan.trim(),
    items: form.value.items
  }

  try {
    if (editingId.value) {
      await pesananStore.updatePesanan(editingId.value, payload)
      alert('Pesanan berhasil diperbarui!')
    } else {
      await pesananStore.addPesanan(payload)
      alert('Pesanan baru berhasil ditambahkan!')
    }
    closeModal()
  } catch (err) {
    alert('Gagal menyimpan pesanan: ' + (err instanceof Error ? err.message : 'Unknown error'))
  }
}

const deletePesanan = async (pesanan: Pesanan) => {
  if (!pesanan.id) return
  if (pesanan.invoiceId) {
    alert('Pesanan yang sudah memiliki invoice tidak boleh dihapus.')
    return
  }
  if (confirm(`Apakah Anda yakin ingin menghapus pesanan ${pesanan.kodePesanan} (${pesanan.namaPemesan})?`)) {
    try {
      await pesananStore.deletePesanan(pesanan.id)
      alert('Pesanan berhasil dihapus')
    } catch (err) {
      alert('Gagal menghapus pesanan: ' + (err instanceof Error ? err.message : 'Unknown error'))
    }
  }
}

const cycleStatusProduksi = async (pesanan: Pesanan) => {
  if (!pesanan.id) return
  const nextStatus: Record<string, 'menunggu' | 'proses' | 'selesai'> = {
    menunggu: 'proses',
    proses: 'selesai',
    selesai: 'menunggu'
  }
  await pesananStore.updatePesanan(pesanan.id, {
    statusProduksi: nextStatus[pesanan.statusProduksi || 'menunggu']
  })
}

const cycleStatusPengiriman = async (pesanan: Pesanan) => {
  if (!pesanan.id) return
  const nextStatus: Record<string, 'belum_dikirim' | 'dikirim' | 'diambil'> = {
    belum_dikirim: 'dikirim',
    dikirim: 'diambil',
    diambil: 'belum_dikirim'
  }
  await pesananStore.updatePesanan(pesanan.id, {
    statusPengiriman: nextStatus[pesanan.statusPengiriman || 'belum_dikirim']
  })
}

const cycleStatusPembayaran = async (pesanan: Pesanan) => {
  if (!pesanan.id) return
  const nextStatus: Record<string, 'belum_lunas' | 'dp' | 'lunas'> = {
    belum_lunas: 'dp',
    dp: 'lunas',
    lunas: 'belum_lunas'
  }
  await pesananStore.updatePesanan(pesanan.id, {
    statusPembayaran: nextStatus[pesanan.statusPembayaran || 'belum_lunas']
  })
}

const generateInvoice = async (pesanan: Pesanan) => {
  if (!pesanan.id) return
  if (pesanan.invoiceId) {
    router.push('/invoice')
    return
  }
  if (!confirm(`Generate Invoice untuk pesanan ${pesanan.kodePesanan} (${pesanan.namaPemesan})?`)) return
  try {
    const inv = await invoiceStore.generateInvoice(pesanan.id, todayStr)
    await pesananStore.fetchPesanan()
    showDetailModal.value = false
    alert(`Invoice ${inv.nomor_invoice} berhasil dibuat!`)
    router.push('/invoice')
  } catch (err) {
    alert('Gagal membuat invoice: ' + (err instanceof Error ? err.message : 'Unknown error'))
  }
}

const getDeadlineBadge = (tglKirim: string) => {
  if (tglKirim < todayStr) return { text: 'Terlewat', class: 'badge-overdue' }
  if (tglKirim === todayStr) return { text: 'Hari Ini', class: 'badge-today' }
  if (tglKirim === tomorrowStr) return { text: 'Besok (H-1)', class: 'badge-tomorrow' }
  return { text: formatTanggalIndo(tglKirim), class: 'badge-normal' }
}

const filteredPesanan = computed(() => {
  const list = pesananStore.items.filter((p) => {
    const q = searchQuery.value.toLowerCase().trim()
    const matchSearch =
      !q ||
      p.namaPemesan.toLowerCase().includes(q) ||
      p.namaResep.toLowerCase().includes(q) ||
      (p.kodePesanan && p.kodePesanan.toLowerCase().includes(q)) ||
      (p.noTelp && p.noTelp.includes(q)) ||
      (p.items && p.items.some((it) => it.namaResep.toLowerCase().includes(q)))

    if (!matchSearch) return false

    if (activeFilter.value === 'perhatian') {
      const isH1 = p.tanggalKirim === tomorrowStr && p.statusProduksi !== 'selesai'
      const isToday =
        p.tanggalKirim === todayStr &&
        (p.statusProduksi !== 'selesai' || p.statusPengiriman === 'belum_dikirim')
      const isOverdue =
        p.tanggalKirim < todayStr &&
        (p.statusProduksi !== 'selesai' || p.statusPengiriman === 'belum_dikirim')
      return isH1 || isToday || isOverdue
    } else if (activeFilter.value === 'belum_jadi') {
      return p.statusProduksi !== 'selesai'
    } else if (activeFilter.value === 'belum_dikirim') {
      return p.statusPengiriman === 'belum_dikirim'
    } else if (activeFilter.value === 'belum_lunas') {
      return p.statusPembayaran !== 'lunas'
    } else if (activeFilter.value === 'selesai') {
      return (
        p.statusProduksi === 'selesai' &&
        p.statusPengiriman !== 'belum_dikirim' &&
        p.statusPembayaran === 'lunas'
      )
    }

    return true
  })

  return list.sort((a, b) => {
    if (sortBy.value === 'kirim-asc') {
      return (
        a.tanggalKirim.localeCompare(b.tanggalKirim) ||
        (a.waktuKirim || '').localeCompare(b.waktuKirim || '')
      )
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

const totalPages = computed(() => Math.max(1, Math.ceil(filteredPesanan.value.length / pageSize)))
const paginatedPesanan = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return filteredPesanan.value.slice(start, start + pageSize)
})

watch([searchQuery, activeFilter, sortBy], () => {
  currentPage.value = 1
})
</script>

<template>
  <div class="modern-page">
    <!-- Hero Header -->
    <div class="page-header">
      <div>
        <span class="eyebrow">Manajemen Order &amp; Produksi</span>
        <h1>🛒 Pesanan &amp; Jadwal Kirim</h1>
        <p class="subtitle">Catat pesanan multi-resep, pantau reminder H-1, validasi status, hingga terbitkan invoice</p>
      </div>
      <button class="btn-modern btn-primary" @click="openCreateModal">
        <span>+</span> Buat Pesanan Baru
      </button>
    </div>

    <!-- KPI Metric Cards -->
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-icon kpi-navy">💰</div>
        <div class="kpi-body">
          <div class="kpi-label">Total Pendapatan</div>
          <div class="kpi-value">{{ formatRupiah(pesananStore.totalPendapatanPesanan) }}</div>
          <div class="kpi-sub">Lunas: {{ formatRupiah(pesananStore.totalPendapatanLunas) }}</div>
        </div>
      </div>

      <div class="kpi-card">
        <div class="kpi-icon kpi-emerald">📈</div>
        <div class="kpi-body">
          <div class="kpi-label">Total Keuntungan Bersih</div>
          <div class="kpi-value text-emerald">{{ formatRupiah(pesananStore.totalKeuntunganPesanan) }}</div>
          <div class="kpi-sub">
            Margin: {{ pesananStore.totalPendapatanPesanan > 0 ? ((pesananStore.totalKeuntunganPesanan / pesananStore.totalPendapatanPesanan) * 100).toFixed(1) : 0 }}% dari omzet
          </div>
        </div>
      </div>

      <div class="kpi-card" :class="{ 'kpi-alert': pesananStore.pesananPerluPerhatianCount > 0 }">
        <div class="kpi-icon kpi-amber">🔔</div>
        <div class="kpi-body">
          <div class="kpi-label">Perlu Perhatian (H-1 / Hari Ini)</div>
          <div class="kpi-value">{{ pesananStore.pesananPerluPerhatianCount }} Pesanan</div>
          <div class="kpi-sub">
            H-1: {{ pesananStore.pesananHMinus1.length }} &bull; Hari Ini: {{ pesananStore.pesananHariIni.length }}
          </div>
        </div>
      </div>
    </div>

    <!-- Reminder H-1 & Hari Ini Banner -->
    <div
      v-if="pesananStore.pesananHMinus1.length > 0 || pesananStore.pesananHariIni.length > 0 || pesananStore.pesananOverdue.length > 0"
      class="reminder-panel"
    >
      <div class="reminder-head">
        <div class="reminder-title-wrap">
          <span class="pulse-dot"></span>
          <div>
            <h3>Pengingat Jadwal Produksi &amp; Pengiriman</h3>
            <p>Pesanan berikut jatuh tempo besok (H-1) atau hari ini dan membutuhkan tindak lanjut</p>
          </div>
        </div>
      </div>

      <div class="reminder-grid">
        <div v-for="p in pesananStore.pesananHMinus1" :key="'h1-' + p.id" class="urgent-chip chip-h1">
          <div class="chip-top">
            <span class="chip-tag tag-h1">BESOK (H-1)</span>
            <span class="chip-code">{{ p.kodePesanan }}</span>
          </div>
          <div class="chip-name">{{ p.namaPemesan }}</div>
          <div class="chip-items">{{ p.namaResep }} ({{ p.jumlah }} item)</div>
          <div class="chip-time">🕒 {{ formatTanggalIndo(p.tanggalKirim) }} {{ p.waktuKirim ? '• ' + p.waktuKirim : '' }}</div>
          <button class="chip-btn" @click="cycleStatusProduksi(p)">
            {{ p.statusProduksi === 'selesai' ? '✅ Selesai' : p.statusProduksi === 'proses' ? '⚙️ Sedang Dibuat' : '⏳ Mulai Proses' }}
          </button>
        </div>

        <div v-for="p in pesananStore.pesananHariIni" :key="'td-' + p.id" class="urgent-chip chip-today">
          <div class="chip-top">
            <span class="chip-tag tag-today">HARI INI</span>
            <span class="chip-code">{{ p.kodePesanan }}</span>
          </div>
          <div class="chip-name">{{ p.namaPemesan }}</div>
          <div class="chip-items">{{ p.namaResep }} ({{ p.jumlah }} item)</div>
          <div class="chip-time">🕒 {{ formatTanggalIndo(p.tanggalKirim) }} {{ p.waktuKirim ? '• ' + p.waktuKirim : '' }}</div>
          <button class="chip-btn" @click="cycleStatusPengiriman(p)">
            {{ p.statusPengiriman === 'dikirim' ? '🚚 Dikirim' : p.statusPengiriman === 'diambil' ? '🛍️ Diambil' : '📦 Tandai Dikirim' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Search, Sort & Filter Toolbar -->
    <div class="toolbar-card">
      <div class="toolbar-top">
        <div class="search-wrap">
          <span class="search-ico">🔍</span>
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Cari ID pesanan (ORD-...), nama pemesan, resep, atau no HP..."
            class="search-input"
          />
        </div>
        <select v-model="sortBy" class="sort-select">
          <option value="kirim-asc">📅 Deadline Terdekat</option>
          <option value="kirim-desc">📅 Deadline Terjauh</option>
          <option value="total-desc">💵 Nilai Tertinggi</option>
          <option value="profit-desc">📈 Keuntungan Tertinggi</option>
        </select>
      </div>

      <div class="filter-pills">
        <button :class="['pill-tab', { active: activeFilter === 'semua' }]" @click="activeFilter = 'semua'">
          Semua <span class="pill-count">{{ pesananStore.items.length }}</span>
        </button>
        <button :class="['pill-tab pill-warn', { active: activeFilter === 'perhatian' }]" @click="activeFilter = 'perhatian'">
          ⚠️ Perlu Perhatian <span class="pill-count">{{ pesananStore.pesananPerluPerhatianCount }}</span>
        </button>
        <button :class="['pill-tab', { active: activeFilter === 'belum_jadi' }]" @click="activeFilter = 'belum_jadi'">
          ⏳ Belum Jadi
        </button>
        <button :class="['pill-tab', { active: activeFilter === 'belum_dikirim' }]" @click="activeFilter = 'belum_dikirim'">
          📦 Belum Dikirim
        </button>
        <button :class="['pill-tab', { active: activeFilter === 'belum_lunas' }]" @click="activeFilter = 'belum_lunas'">
          💳 Belum Lunas
        </button>
        <button :class="['pill-tab', { active: activeFilter === 'selesai' }]" @click="activeFilter = 'selesai'">
          ✅ Selesai
        </button>
      </div>
    </div>

    <!-- Loading / Error / Empty -->
    <div v-if="pesananStore.loading" class="empty-card">Memuat data pesanan...</div>
    <div v-else-if="pesananStore.error" class="error-card">{{ pesananStore.error }}</div>
    <div v-else-if="filteredPesanan.length === 0" class="empty-card">
      <div class="empty-emoji">🛒</div>
      <h3>Belum ada pesanan yang sesuai</h3>
      <p>Tambahkan pesanan baru menggunakan resep dari Daftar Resep Anda.</p>
      <button class="btn-modern btn-primary btn-sm" @click="openCreateModal">+ Buat Pesanan Pertama</button>
    </div>

    <template v-else>
      <!-- Desktop Table -->
      <div class="surface-card desktop-table">
        <div class="table-responsive">
          <table class="modern-table">
            <thead>
              <tr>
                <th>ID &amp; Pemesan</th>
                <th>Daftar Resep / Produk</th>
                <th>Jadwal Kirim</th>
                <th class="text-right">Total &amp; Laba</th>
                <th>Validasi Status (Klik untuk Ubah)</th>
                <th>Invoice</th>
                <th class="text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in paginatedPesanan" :key="p.id">
                <td>
                  <button class="code-link" @click="openDetailModal(p)">{{ p.kodePesanan }}</button>
                  <div class="cust-name">{{ p.namaPemesan }}</div>
                  <div v-if="p.noTelp" class="cust-phone">
                    📞 {{ p.noTelp }}
                    <a :href="'https://wa.me/' + p.noTelp.replace(/[^0-9]/g, '')" target="_blank" class="wa-chip">WA</a>
                  </div>
                </td>
                <td>
                  <div class="items-summary">
                    <div v-for="(it, idx) in (p.items || []).slice(0, 2)" :key="idx" class="item-line">
                      <span class="item-qty">{{ it.jumlah }}×</span> {{ it.namaResep }}
                    </div>
                    <div v-if="(p.items || []).length > 2" class="item-more">
                      +{{ (p.items || []).length - 2 }} resep lainnya
                    </div>
                    <div v-if="(p.biayaTambahan || 0) > 0" class="item-extra">
                      📦 {{ p.keteranganTambahan || 'Kardus' }}: {{ formatRupiah(p.biayaTambahan || 0) }}
                    </div>
                  </div>
                </td>
                <td>
                  <div :class="['deadline-pill', getDeadlineBadge(p.tanggalKirim).class]">
                    {{ getDeadlineBadge(p.tanggalKirim).text }}
                  </div>
                  <div class="date-sub">{{ getHariIndonesia(p.tanggalKirim) }} {{ p.waktuKirim ? '• ' + p.waktuKirim : '' }}</div>
                </td>
                <td class="text-right">
                  <div class="amount-main">{{ formatRupiah(p.totalHarga) }}</div>
                  <div class="amount-profit">Laba: {{ formatRupiah(p.keuntungan) }}</div>
                </td>
                <td>
                  <div class="status-stack">
                    <button :class="['st-pill', 'prod-' + p.statusProduksi]" @click="cycleStatusProduksi(p)">
                      {{ p.statusProduksi === 'selesai' ? '✅ Jadi' : p.statusProduksi === 'proses' ? '⚙️ Proses' : '⏳ Menunggu' }}
                    </button>
                    <button :class="['st-pill', 'ship-' + p.statusPengiriman]" @click="cycleStatusPengiriman(p)">
                      {{ p.statusPengiriman === 'dikirim' ? '🚚 Dikirim' : p.statusPengiriman === 'diambil' ? '🛍️ Diambil' : '📦 Belum Kirim' }}
                    </button>
                    <button :class="['st-pill', 'pay-' + p.statusPembayaran]" @click="cycleStatusPembayaran(p)">
                      {{ p.statusPembayaran === 'lunas' ? '💰 Dibayar' : p.statusPembayaran === 'dp' ? '🟡 DP' : '❌ Belum Bayar' }}
                    </button>
                  </div>
                </td>
                <td>
                  <span v-if="p.nomorInvoice" class="inv-chip inv-done">{{ p.nomorInvoice }}</span>
                  <button v-else class="btn-mini btn-emerald" @click="generateInvoice(p)">+ Invoice</button>
                </td>
                <td class="text-right">
                  <div class="row-actions">
                    <button class="icon-btn" @click="openDetailModal(p)" title="Lihat Detail">👁️</button>
                    <button class="icon-btn" :disabled="!!p.invoiceId" @click="openEditModal(p)" title="Edit">✏️</button>
                    <button class="icon-btn icon-del" :disabled="!!p.invoiceId" @click="deletePesanan(p)" title="Hapus">🗑️</button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Compact / Mobile Cards -->
      <div class="compact-list">
        <div v-for="p in paginatedPesanan" :key="'m-' + p.id" class="order-card">
          <div class="oc-header">
            <div>
              <button class="code-link" @click="openDetailModal(p)">{{ p.kodePesanan }}</button>
              <span class="oc-cust">{{ p.namaPemesan }}</span>
            </div>
            <span :class="['deadline-pill', getDeadlineBadge(p.tanggalKirim).class]">
              {{ getDeadlineBadge(p.tanggalKirim).text }}
            </span>
          </div>

          <div class="oc-items">
            <div v-for="(it, idx) in p.items || []" :key="idx" class="oc-item-row">
              <span><b>{{ it.jumlah }}×</b> {{ it.namaResep }}</span>
              <span>{{ formatRupiah(it.subtotal) }}</span>
            </div>
            <div v-if="(p.biayaTambahan || 0) > 0" class="oc-item-row oc-extra">
              <span>📦 {{ p.keteranganTambahan || 'Biaya Kardus' }}</span>
              <span>{{ formatRupiah(p.biayaTambahan || 0) }}</span>
            </div>
          </div>

          <div class="oc-finance">
            <div>
              <span class="oc-lbl">Total:</span>
              <strong class="amount-main">{{ formatRupiah(p.totalHarga) }}</strong>
            </div>
            <div>
              <span class="oc-lbl">Keuntungan:</span>
              <strong class="amount-profit">{{ formatRupiah(p.keuntungan) }}</strong>
            </div>
          </div>

          <div class="oc-statuses">
            <button :class="['st-pill', 'prod-' + p.statusProduksi]" @click="cycleStatusProduksi(p)">
              {{ p.statusProduksi === 'selesai' ? '✅ Sudah Jadi' : p.statusProduksi === 'proses' ? '⚙️ Diproses' : '⏳ Menunggu' }}
            </button>
            <button :class="['st-pill', 'ship-' + p.statusPengiriman]" @click="cycleStatusPengiriman(p)">
              {{ p.statusPengiriman === 'dikirim' ? '🚚 Dikirim' : p.statusPengiriman === 'diambil' ? '🛍️ Diambil' : '📦 Belum Kirim' }}
            </button>
            <button :class="['st-pill', 'pay-' + p.statusPembayaran]" @click="cycleStatusPembayaran(p)">
              {{ p.statusPembayaran === 'lunas' ? '💰 Lunas' : p.statusPembayaran === 'dp' ? '🟡 DP' : '❌ Belum Bayar' }}
            </button>
          </div>

          <div class="oc-footer">
            <div class="oc-meta">
              <span v-if="p.nomorInvoice" class="inv-chip inv-done">{{ p.nomorInvoice }}</span>
              <span v-else class="oc-lbl">Belum Invoice</span>
            </div>
            <div class="oc-btns">
              <button class="btn-mini btn-outline" @click="openDetailModal(p)">👁️ Detail</button>
              <button class="btn-mini btn-ghost" :disabled="!!p.invoiceId" @click="openEditModal(p)">✏️</button>
              <button class="btn-mini btn-danger" :disabled="!!p.invoiceId" @click="deletePesanan(p)">🗑️</button>
              <button v-if="!p.invoiceId" class="btn-mini btn-emerald" @click="generateInvoice(p)">🧾 Invoice</button>
            </div>
          </div>
        </div>
      </div>

      <!-- Pagination -->
      <div class="pagination-bar">
        <span class="page-info">
          Menampilkan {{ paginatedPesanan.length }} dari {{ filteredPesanan.length }} pesanan (Hal {{ currentPage }} / {{ totalPages }})
        </span>
        <div class="page-btns">
          <button class="pg-btn" :disabled="currentPage <= 1" @click="currentPage--">‹ Prev</button>
          <button
            v-for="page in totalPages"
            :key="page"
            :class="['pg-btn', { active: page === currentPage }]"
            @click="currentPage = page"
          >
            {{ page }}
          </button>
          <button class="pg-btn" :disabled="currentPage >= totalPages" @click="currentPage++">Next ›</button>
        </div>
      </div>
    </template>

    <!-- Modal Create / Edit Pesanan -->
    <div v-if="showModal" class="modal-overlay" @click.self="closeModal">
      <div class="modal-card modal-lg">
        <div class="modal-header">
          <div>
            <h2>{{ editingId ? `✏️ Edit Pesanan (${form.kodePesanan})` : '🛒 Buat Pesanan Baru' }}</h2>
            <p class="modal-sub">Pilih satu atau lebih resep dari Daftar Resep sebagai item pesanan</p>
          </div>
          <button class="close-btn" @click="closeModal">✕</button>
        </div>

        <form @submit.prevent="savePesanan" class="modal-body">
          <div class="form-grid-2">
            <div class="form-group">
              <label>Nama Pemesan / Pelanggan *</label>
              <input v-model="form.namaPemesan" type="text" placeholder="Contoh: Ibu Ani" required />
            </div>
            <div class="form-group">
              <label>Nomor Telepon / WhatsApp</label>
              <input v-model="form.noTelp" type="tel" placeholder="Contoh: 08123456789" />
            </div>
          </div>

          <div class="form-grid-3">
            <div class="form-group">
              <label>Tanggal Pesanan *</label>
              <input v-model="form.tanggalPesanan" type="date" required />
              <span class="field-hint">Hari: {{ formHariPesan }}</span>
            </div>
            <div class="form-group">
              <label>Tanggal Kirim / Deadline *</label>
              <input v-model="form.tanggalKirim" type="date" required />
              <span class="field-hint">Hari: {{ formHariKirim }}</span>
            </div>
            <div class="form-group">
              <label>Jam Pengiriman (Opsional)</label>
              <input v-model="form.waktuKirim" type="time" />
            </div>
          </div>

          <!-- Multi-Resep Selection -->
          <div class="items-box">
            <div class="items-head">
              <h3>📋 Daftar Produk / Resep Pesanan</h3>
              <button type="button" class="btn-mini btn-outline" @click="addResepRow">+ Tambah Produk/Resep</button>
            </div>

            <div class="table-responsive">
              <table class="inner-table">
                <thead>
                  <tr>
                    <th style="width: 36px;">No</th>
                    <th>Pilih Resep</th>
                    <th style="width: 130px;">Harga Satuan (Rp)</th>
                    <th style="width: 82px;">Jumlah</th>
                    <th class="text-right" style="width: 120px;">Subtotal</th>
                    <th style="width: 48px;"></th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(item, idx) in form.items" :key="idx">
                    <td class="text-center">{{ idx + 1 }}</td>
                    <td>
                      <select v-model.number="item.resepId" @change="onResepSelect(item)" class="tbl-select" required>
                        <option v-for="r in resepStore.items" :key="r.id" :value="r.id">
                          {{ r.nama }} (HPP: {{ formatRupiah(r.hargaPerPorsi || 0) }} | Jual: {{ formatRupiah(r.hargaJual || 0) }})
                        </option>
                      </select>
                    </td>
                    <td>
                      <input v-model.number="item.hargaSatuan" type="number" min="0" class="tbl-input" @input="recalcRow(item)" required />
                    </td>
                    <td>
                      <input v-model.number="item.jumlah" type="number" min="1" class="tbl-input text-center" @input="recalcRow(item)" required />
                    </td>
                    <td class="text-right fw-bold">{{ formatRupiah(item.subtotal) }}</td>
                    <td class="text-center">
                      <button
                        type="button"
                        class="icon-btn icon-del"
                        :disabled="form.items.length <= 1"
                        @click="removeResepRow(idx)"
                      >
                        🗑️
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- Biaya Kardus / Tambahan -->
            <div class="kardus-box">
              <label class="kardus-check">
                <input v-model="form.pakaiKardus" type="checkbox" />
                <span>📦 Tambah Biaya Kardus / Kemasan Tambahan</span>
              </label>
              <div v-if="form.pakaiKardus" class="form-grid-2" style="margin-top: 0.75rem;">
                <div class="form-group" style="margin-bottom: 0;">
                  <label>Keterangan Tambahan</label>
                  <input v-model="form.keteranganTambahan" type="text" placeholder="Contoh: Biaya Kardus" />
                </div>
                <div class="form-group" style="margin-bottom: 0;">
                  <label>Harga Tambahan (Rp)</label>
                  <input v-model.number="form.biayaTambahan" type="number" min="0" placeholder="5000" />
                </div>
              </div>
            </div>

            <!-- Live Calculation Summary -->
            <div class="calc-summary">
              <div class="calc-line">
                <span>Subtotal Produk ({{ form.items.reduce((s, i) => s + i.jumlah, 0) }} item):</span>
                <strong>{{ formatRupiah(subtotalProdukForm) }}</strong>
              </div>
              <div v-if="biayaTambahanAktif > 0" class="calc-line">
                <span>{{ form.keteranganTambahan || 'Biaya Kardus' }}:</span>
                <strong>+ {{ formatRupiah(biayaTambahanAktif) }}</strong>
              </div>
              <div class="calc-line">
                <span>Estimasi Modal (HPP):</span>
                <span>{{ formatRupiah(totalHppForm) }}</span>
              </div>
              <div class="calc-line calc-profit">
                <span>Estimasi Keuntungan Bersih:</span>
                <strong>
                  {{ formatRupiah(keuntunganForm) }}
                  ({{ totalHppForm > 0 ? ((keuntunganForm / totalHppForm) * 100).toFixed(1) : 0 }}%)
                </strong>
              </div>
              <div class="calc-total">
                <span>Total Pesanan:</span>
                <span>{{ formatRupiah(totalHargaForm) }}</span>
              </div>
            </div>
          </div>

          <div class="form-grid-3">
            <div class="form-group">
              <label>Status Produksi</label>
              <select v-model="form.statusProduksi">
                <option value="menunggu">⏳ Menunggu</option>
                <option value="proses">⚙️ Sedang Diproses</option>
                <option value="selesai">✅ Selesai (Sudah Jadi)</option>
              </select>
            </div>
            <div class="form-group">
              <label>Status Pengiriman</label>
              <select v-model="form.statusPengiriman">
                <option value="belum_dikirim">📦 Belum Dikirim</option>
                <option value="dikirim">🚚 Sudah Dikirim</option>
                <option value="diambil">🛍️ Sudah Diambil</option>
              </select>
            </div>
            <div class="form-group">
              <label>Status Pembayaran</label>
              <select v-model="form.statusPembayaran">
                <option value="belum_lunas">❌ Belum Lunas</option>
                <option value="dp">🟡 DP (Uang Muka)</option>
                <option value="lunas">💰 Sudah Lunas</option>
              </select>
            </div>
          </div>

          <div class="form-group">
            <label>Catatan (Opsional)</label>
            <textarea v-model="form.catatan" rows="2" placeholder="Alamat kirim, permintaan khusus, dll..."></textarea>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn-modern btn-ghost" @click="closeModal">Batal</button>
            <button type="submit" class="btn-modern btn-primary">
              {{ editingId ? 'Simpan Perubahan' : 'Simpan Pesanan' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal Detail Pesanan -->
    <div v-if="showDetailModal && selectedDetail" class="modal-overlay" @click.self="showDetailModal = false">
      <div class="modal-card modal-lg">
        <div class="modal-header">
          <div>
            <h2>📋 Detail Pesanan {{ selectedDetail.kodePesanan }}</h2>
            <p class="modal-sub">{{ selectedDetail.namaPemesan }} &bull; {{ getHariIndonesia(selectedDetail.tanggalPesanan) }}, {{ formatTanggalIndo(selectedDetail.tanggalPesanan) }}</p>
          </div>
          <button class="close-btn" @click="showDetailModal = false">✕</button>
        </div>

        <div class="modal-body">
          <div class="detail-grid">
            <div><strong>ID Pesanan:</strong> {{ selectedDetail.kodePesanan }}</div>
            <div><strong>Pemesan:</strong> {{ selectedDetail.namaPemesan }} {{ selectedDetail.noTelp ? `(${selectedDetail.noTelp})` : '' }}</div>
            <div><strong>Tanggal Pesan:</strong> {{ getHariIndonesia(selectedDetail.tanggalPesanan) }}, {{ formatTanggalIndo(selectedDetail.tanggalPesanan) }}</div>
            <div><strong>Jadwal Kirim:</strong> {{ getHariIndonesia(selectedDetail.tanggalKirim) }}, {{ formatTanggalIndo(selectedDetail.tanggalKirim) }} {{ selectedDetail.waktuKirim ? 'pkl ' + selectedDetail.waktuKirim : '' }}</div>
            <div>
              <strong>Invoice:</strong>
              <span v-if="selectedDetail.nomorInvoice" class="inv-chip inv-done" style="margin-left: 6px;">{{ selectedDetail.nomorInvoice }}</span>
              <span v-else class="oc-lbl" style="margin-left: 6px;">Belum dibuat</span>
            </div>
            <div v-if="selectedDetail.catatan"><strong>Catatan:</strong> {{ selectedDetail.catatan }}</div>
          </div>

          <div class="table-responsive" style="margin-top: 1rem;">
            <table class="inner-table">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Nama Produk / Resep</th>
                  <th class="text-right">Harga Satuan</th>
                  <th class="text-center">Jumlah</th>
                  <th class="text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(it, idx) in selectedDetail.items || []" :key="idx">
                  <td class="text-center">{{ idx + 1 }}</td>
                  <td class="fw-bold">{{ it.namaResep }}</td>
                  <td class="text-right">{{ formatRupiah(it.hargaSatuan) }}</td>
                  <td class="text-center">{{ it.jumlah }}</td>
                  <td class="text-right fw-bold">{{ formatRupiah(it.subtotal) }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="calc-summary" style="margin-top: 1rem;">
            <div class="calc-line">
              <span>Subtotal Produk:</span>
              <strong>{{ formatRupiah((selectedDetail.items || []).reduce((s, i) => s + i.subtotal, 0)) }}</strong>
            </div>
            <div v-if="(selectedDetail.biayaTambahan || 0) > 0" class="calc-line">
              <span>{{ selectedDetail.keteranganTambahan || 'Biaya Kardus / Tambahan' }}:</span>
              <strong>+ {{ formatRupiah(selectedDetail.biayaTambahan || 0) }}</strong>
            </div>
            <div class="calc-line">
              <span>Total Modal (HPP):</span>
              <span>{{ formatRupiah(selectedDetail.totalHpp) }}</span>
            </div>
            <div class="calc-line calc-profit">
              <span>Keuntungan Bersih:</span>
              <strong>{{ formatRupiah(selectedDetail.keuntungan) }}</strong>
            </div>
            <div class="calc-total">
              <span>Total Pesanan:</span>
              <span>{{ formatRupiah(selectedDetail.totalHarga) }}</span>
            </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn-modern btn-ghost" @click="showDetailModal = false">Tutup</button>
            <button v-if="!selectedDetail.invoiceId" type="button" class="btn-modern btn-emerald" @click="generateInvoice(selectedDetail)">
              🧾 Generate Invoice
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.modern-page {
  width: 100%;
  color: #0f172a;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 1rem;
  margin-bottom: 1.5rem;
  flex-wrap: wrap;
}

.eyebrow {
  display: inline-block;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #4f46e5;
  margin-bottom: 0.2rem;
}

.page-header h1 {
  margin: 0;
  font-size: clamp(1.4rem, 4vw, 1.85rem);
  font-weight: 800;
  color: #172D4D;
  letter-spacing: -0.02em;
}

.subtitle {
  margin: 0.25rem 0 0;
  color: #64748b;
  font-size: 0.9rem;
}

.btn-modern {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 0.7rem 1.25rem;
  border-radius: 12px;
  font-weight: 600;
  font-size: 0.9rem;
  border: none;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-primary {
  background: #172D4D;
  color: #ffffff;
  box-shadow: 0 6px 16px rgba(23, 45, 77, 0.2);
}
.btn-primary:hover { background: #1e3a63; transform: translateY(-1px); }

.btn-emerald { background: #059669; color: #ffffff; }
.btn-emerald:hover { background: #047857; }

.btn-ghost { background: #f1f5f9; color: #475569; }
.btn-ghost:hover { background: #e2e8f0; }

.btn-sm { padding: 0.5rem 0.95rem; font-size: 0.84rem; }

/* KPI Grid */
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.kpi-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 1.15rem 1.25rem;
  display: flex;
  align-items: center;
  gap: 1rem;
  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.04);
}

.kpi-alert {
  border-color: #fbbf24;
  background: linear-gradient(135deg, #ffffff 0%, #fffbeb 100%);
}

.kpi-icon {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.5rem;
  flex-shrink: 0;
}

.kpi-navy { background: #eef2ff; }
.kpi-emerald { background: #ecfdf5; }
.kpi-amber { background: #fef3c7; }

.kpi-label { font-size: 0.8rem; font-weight: 600; color: #64748b; }
.kpi-value { font-size: 1.35rem; font-weight: 800; color: #172D4D; margin: 0.15rem 0; }
.text-emerald { color: #059669 !important; }
.kpi-sub { font-size: 0.78rem; color: #64748b; }

/* Reminder Panel */
.reminder-panel {
  background: #ffffff;
  border: 1px solid #fde68a;
  border-left: 5px solid #f59e0b;
  border-radius: 16px;
  padding: 1.15rem 1.25rem;
  margin-bottom: 1.5rem;
  box-shadow: 0 6px 20px rgba(245, 158, 11, 0.08);
}

.reminder-title-wrap {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 0.9rem;
}

.pulse-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #f59e0b;
  box-shadow: 0 0 0 4px rgba(245, 158, 11, 0.25);
  flex-shrink: 0;
}

.reminder-title-wrap h3 { margin: 0; font-size: 1rem; font-weight: 700; color: #92400e; }
.reminder-title-wrap p { margin: 0.1rem 0 0; font-size: 0.82rem; color: #b45309; }

.reminder-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 0.8rem;
}

.urgent-chip {
  background: #fffbeb;
  border: 1px solid #fde68a;
  border-radius: 12px;
  padding: 0.85rem;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.chip-today { background: #fef2f2; border-color: #fecaca; }

.chip-top { display: flex; justify-content: space-between; align-items: center; }
.chip-tag { font-size: 0.7rem; font-weight: 800; padding: 0.15rem 0.5rem; border-radius: 6px; }
.tag-h1 { background: #fef3c7; color: #b45309; }
.tag-today { background: #fee2e2; color: #b91c1c; }
.chip-code { font-size: 0.75rem; font-weight: 700; color: #64748b; }
.chip-name { font-weight: 700; font-size: 0.95rem; color: #0f172a; }
.chip-items { font-size: 0.82rem; color: #475569; }
.chip-time { font-size: 0.78rem; color: #b45309; font-weight: 600; }

.chip-btn {
  margin-top: 0.35rem;
  padding: 0.4rem 0.7rem;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #1e293b;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}
.chip-btn:hover { background: #f8fafc; }

/* Toolbar */
.toolbar-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 1rem;
  margin-bottom: 1.25rem;
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.03);
}

.toolbar-top {
  display: flex;
  gap: 0.75rem;
  margin-bottom: 0.85rem;
  flex-wrap: wrap;
}

.search-wrap {
  flex: 1;
  min-width: 220px;
  position: relative;
  display: flex;
  align-items: center;
}

.search-ico { position: absolute; left: 0.85rem; font-size: 0.9rem; pointer-events: none; }

.search-input {
  width: 100%;
  padding: 0.65rem 0.9rem 0.65rem 2.3rem;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  font-size: 0.9rem;
  color: #0f172a;
}

.sort-select {
  padding: 0.65rem 0.9rem;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  background: #ffffff;
  color: #0f172a;
  font-size: 0.88rem;
}

.filter-pills {
  display: flex;
  gap: 0.45rem;
  overflow-x: auto;
  padding-bottom: 0.2rem;
}

.pill-tab {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.45rem 0.85rem;
  border-radius: 999px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #475569;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}

.pill-tab.active {
  background: #172D4D;
  color: #ffffff;
  border-color: #172D4D;
}

.pill-warn.active { background: #d97706; border-color: #d97706; }

.pill-count {
  background: rgba(255, 255, 255, 0.2);
  padding: 0.05rem 0.4rem;
  border-radius: 999px;
  font-size: 0.72rem;
}

/* Table Surface */
.surface-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.04);
}

.table-responsive { overflow-x: auto; }
.modern-table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
.modern-table th {
  background: #f8fafc;
  padding: 0.85rem 1rem;
  text-align: left;
  font-weight: 700;
  color: #475569;
  border-bottom: 1px solid #e2e8f0;
  font-size: 0.8rem;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}
.modern-table td {
  padding: 0.9rem 1rem;
  border-bottom: 1px solid #f1f5f9;
  vertical-align: middle;
  color: #1e293b;
}

.code-link {
  background: none;
  border: none;
  padding: 0;
  color: #4f46e5;
  font-weight: 800;
  font-size: 0.82rem;
  cursor: pointer;
  text-decoration: underline;
}

.cust-name { font-weight: 700; color: #0f172a; margin-top: 0.15rem; }
.cust-phone { font-size: 0.78rem; color: #64748b; display: flex; align-items: center; gap: 0.35rem; margin-top: 0.15rem; }
.wa-chip {
  background: #22c55e;
  color: white;
  font-size: 0.68rem;
  font-weight: 700;
  padding: 0.1rem 0.38rem;
  border-radius: 4px;
  text-decoration: none;
}

.items-summary { display: flex; flex-direction: column; gap: 0.2rem; }
.item-line { font-size: 0.85rem; color: #1e293b; }
.item-qty { font-weight: 700; color: #172D4D; }
.item-more { font-size: 0.76rem; color: #4f46e5; font-weight: 600; }
.item-extra { font-size: 0.76rem; color: #d97706; font-weight: 600; }

.deadline-pill {
  display: inline-block;
  font-size: 0.74rem;
  font-weight: 700;
  padding: 0.22rem 0.55rem;
  border-radius: 999px;
}
.badge-overdue { background: #fee2e2; color: #b91c1c; }
.badge-today { background: #ffedd5; color: #c2410c; }
.badge-tomorrow { background: #fef3c7; color: #b45309; }
.badge-normal { background: #f1f5f9; color: #475569; }

.date-sub { font-size: 0.76rem; color: #64748b; margin-top: 0.2rem; }
.amount-main { font-weight: 800; color: #172D4D; white-space: nowrap; }
.amount-profit { font-size: 0.78rem; color: #059669; font-weight: 700; white-space: nowrap; }

.status-stack { display: flex; flex-wrap: wrap; gap: 0.3rem; }
.st-pill {
  border: none;
  padding: 0.26rem 0.55rem;
  border-radius: 8px;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}

.prod-menunggu { background: #f1f5f9; color: #475569; }
.prod-proses { background: #e0e7ff; color: #3730a3; }
.prod-selesai { background: #dcfce7; color: #166534; }

.ship-belum_dikirim { background: #fef2f2; color: #b91c1c; }
.ship-dikirim { background: #e0f2fe; color: #0369a1; }
.ship-diambil { background: #dcfce7; color: #166534; }

.pay-belum_lunas { background: #fee2e2; color: #991b1b; }
.pay-dp { background: #fef9c3; color: #854d0e; }
.pay-lunas { background: #d1fae5; color: #065f46; }

.inv-chip {
  font-size: 0.74rem;
  font-weight: 700;
  padding: 0.25rem 0.6rem;
  border-radius: 999px;
  white-space: nowrap;
}
.inv-done { background: #dcfce7; color: #166534; }

.row-actions { display: flex; gap: 0.3rem; justify-content: flex-end; }
.icon-btn {
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 0.32rem 0.5rem;
  cursor: pointer;
}
.icon-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.icon-del:hover:not(:disabled) { background: #fee2e2; border-color: #fca5a5; }

.btn-mini {
  padding: 0.34rem 0.68rem;
  border-radius: 8px;
  font-size: 0.76rem;
  font-weight: 700;
  border: none;
  cursor: pointer;
  white-space: nowrap;
}
.btn-mini:disabled { opacity: 0.45; cursor: not-allowed; }
.btn-outline { background: #ffffff; border: 1px solid #172D4D; color: #172D4D; }
.btn-danger { background: #fee2e2; color: #b91c1c; }

/* Compact Mobile Cards */
.compact-list { display: none; flex-direction: column; gap: 0.85rem; }
.order-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 1rem;
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04);
}
.oc-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}
.oc-cust { font-weight: 700; color: #0f172a; margin-left: 0.45rem; }
.oc-items {
  background: #f8fafc;
  border-radius: 10px;
  padding: 0.65rem 0.8rem;
  margin-bottom: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  font-size: 0.84rem;
}
.oc-item-row { display: flex; justify-content: space-between; gap: 0.5rem; color: #1e293b; }
.oc-extra { color: #d97706; font-weight: 600; }
.oc-finance {
  display: flex;
  justify-content: space-between;
  margin-bottom: 0.75rem;
  font-size: 0.88rem;
}
.oc-lbl { color: #64748b; margin-right: 0.35rem; font-size: 0.8rem; }
.oc-statuses { display: flex; flex-wrap: wrap; gap: 0.35rem; margin-bottom: 0.75rem; }
.oc-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-top: 1px solid #f1f5f9;
  padding-top: 0.7rem;
  gap: 0.5rem;
  flex-wrap: wrap;
}
.oc-btns { display: flex; gap: 0.35rem; flex-wrap: wrap; }

/* Pagination */
.pagination-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 0.8rem 1rem;
  margin-top: 0.9rem;
  flex-wrap: wrap;
  gap: 0.75rem;
}
.page-info { font-size: 0.82rem; color: #64748b; }
.page-btns { display: flex; gap: 0.3rem; flex-wrap: wrap; }
.pg-btn {
  padding: 0.35rem 0.65rem;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #1e293b;
  border-radius: 8px;
  font-size: 0.8rem;
  cursor: pointer;
}
.pg-btn.active { background: #172D4D; color: #ffffff; border-color: #172D4D; }
.pg-btn:disabled { opacity: 0.45; cursor: not-allowed; }

/* Empty & Error */
.empty-card, .error-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 3rem 1.5rem;
  text-align: center;
  color: #64748b;
}
.empty-emoji { font-size: 2.8rem; margin-bottom: 0.5rem; }
.empty-card h3 { margin: 0 0 0.3rem; color: #0f172a; }
.error-card { background: #fef2f2; color: #b91c1c; border-color: #fecaca; }

/* Modals */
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

.modal-card {
  background: #ffffff;
  color: #1e293b;
  border-radius: 20px;
  width: 100%;
  max-width: 840px;
  max-height: 92vh;
  overflow-y: auto;
  box-shadow: 0 24px 48px rgba(15, 23, 42, 0.22);
}

.modal-header {
  padding: 1.2rem 1.5rem;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}
.modal-header h2 { margin: 0; font-size: 1.15rem; font-weight: 800; color: #172D4D; }
.modal-sub { margin: 0.2rem 0 0; font-size: 0.82rem; color: #64748b; }
.close-btn { background: #f1f5f9; border: none; width: 32px; height: 32px; border-radius: 50%; cursor: pointer; color: #475569; font-weight: 700; }

.modal-body { padding: 1.4rem 1.5rem; color: #1e293b; }

.form-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0.9rem; }
.form-grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.9rem; }

.form-group { display: flex; flex-direction: column; gap: 0.35rem; margin-bottom: 1rem; }
.form-group label { font-size: 0.82rem; font-weight: 700; color: #334155; }
.form-group input, .form-group select, .form-group textarea {
  padding: 0.65rem 0.85rem;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  font-size: 0.9rem;
  color: #0f172a;
  background: #ffffff;
}
.field-hint { font-size: 0.75rem; color: #64748b; }

.items-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 1rem;
  margin-bottom: 1rem;
}
.items-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem; gap: 0.5rem; flex-wrap: wrap; }
.items-head h3 { margin: 0; font-size: 0.95rem; font-weight: 700; color: #172D4D; }

.inner-table { width: 100%; border-collapse: collapse; background: #ffffff; border-radius: 10px; overflow: hidden; font-size: 0.86rem; }
.inner-table th { background: #172D4D; color: #ffffff; padding: 0.65rem 0.75rem; text-align: left; font-size: 0.78rem; }
.inner-table td { padding: 0.6rem 0.75rem; border-bottom: 1px solid #e2e8f0; color: #1e293b; }

.tbl-select, .tbl-input {
  width: 100%;
  padding: 0.45rem 0.6rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.85rem;
  color: #0f172a;
  background: #ffffff;
}

.kardus-box {
  margin-top: 0.9rem;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 0.8rem 1rem;
}
.kardus-check { display: flex; align-items: center; gap: 0.5rem; font-weight: 600; font-size: 0.88rem; color: #172D4D; cursor: pointer; }

.calc-summary {
  margin-top: 0.9rem;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 0.9rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  font-size: 0.88rem;
}
.calc-line { display: flex; justify-content: space-between; color: #475569; }
.calc-profit { color: #059669; }
.calc-total {
  display: flex;
  justify-content: space-between;
  border-top: 2px solid #172D4D;
  padding-top: 0.55rem;
  margin-top: 0.3rem;
  font-size: 1.08rem;
  font-weight: 800;
  color: #172D4D;
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 0.55rem 1rem;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1rem;
  font-size: 0.88rem;
  color: #1e293b;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.65rem;
  margin-top: 1.2rem;
}

.text-right { text-align: right !important; }
.text-center { text-align: center !important; }
.fw-bold { font-weight: 700; }

@media (max-width: 1024px) {
  .desktop-table { display: none; }
  .compact-list { display: flex; }
}

@media (max-width: 680px) {
  .form-grid-2, .form-grid-3 { grid-template-columns: 1fr; }
}
</style>
