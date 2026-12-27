<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useBarangStore } from '../stores/barang'
import type { Barang } from '../stores/barang'
import PageHeader from '../components/ui/PageHeader.vue'
import StatCard from '../components/ui/StatCard.vue'
import AppModal from '../components/ui/AppModal.vue'
import EmptyState from '../components/ui/EmptyState.vue'

const barangStore = useBarangStore()

const showForm = ref(false)
const editingId = ref<number | null>(null)

const searchQuery = ref('')
const filterJenis = ref('')
const sortBy = ref('nama-asc')

const form = ref<Barang>({
  nama: '',
  harga: 0,
  satuan: '',
  stok: 0,
  deskripsi: '',
  jenis: 'bahan'
})

onMounted(() => {
  barangStore.fetchBarang()
})

const filteredBarang = computed(() => {
  const result = barangStore.items.filter((b) => {
    const matchSearch =
      b.nama.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
      (b.deskripsi && b.deskripsi.toLowerCase().includes(searchQuery.value.toLowerCase()))
    const matchJenis = !filterJenis.value || b.jenis === filterJenis.value
    return matchSearch && matchJenis
  })

  return result.sort((a, b) => {
    if (sortBy.value === 'nama-asc') return a.nama.localeCompare(b.nama)
    if (sortBy.value === 'nama-desc') return b.nama.localeCompare(a.nama)
    if (sortBy.value === 'harga-asc') return a.harga - b.harga
    if (sortBy.value === 'harga-desc') return b.harga - a.harga
    if (sortBy.value === 'stok-asc') return a.stok - b.stok
    if (sortBy.value === 'stok-desc') return b.stok - a.stok
    return 0
  })
})

const totalBahan = computed(() => barangStore.items.filter((b) => b.jenis !== 'kemasan').length)
const totalKemasan = computed(() => barangStore.items.filter((b) => b.jenis === 'kemasan').length)

const openForm = (barang?: Barang) => {
  if (barang) {
    form.value = { ...barang }
    if (!form.value.jenis) form.value.jenis = 'bahan'
    editingId.value = barang.id || null
  } else {
    form.value = { nama: '', harga: 0, satuan: '', stok: 0, deskripsi: '', jenis: 'bahan' }
    editingId.value = null
  }
  showForm.value = true
}

const closeForm = () => {
  showForm.value = false
  editingId.value = null
  form.value = { nama: '', harga: 0, satuan: '', stok: 0, deskripsi: '', jenis: 'bahan' }
}

const saveBarang = async () => {
  try {
    if (editingId.value) {
      await barangStore.updateBarang(editingId.value, form.value)
      alert('Barang berhasil diperbarui!')
    } else {
      await barangStore.addBarang(form.value)
      alert('Barang berhasil ditambahkan!')
    }
    closeForm()
  } catch (err) {
    alert('Error: ' + (err instanceof Error ? err.message : 'Unknown error'))
  }
}

const deleteBarang = async (id: number) => {
  if (confirm('Hapus barang ini?')) {
    try {
      await barangStore.deleteBarang(id)
      alert('Barang berhasil dihapus!')
    } catch (err) {
      alert('Error: ' + (err instanceof Error ? err.message : 'Unknown error'))
    }
  }
}
</script>

<template>
  <div class="page-stack">
    <PageHeader
      eyebrow="Inventori &amp; Bahan"
      title="📦 Master Barang"
      subtitle="Kelola harga dan stok bahan baku serta kemasan (harga terhubung otomatis ke HPP resep)"
    >
      <template #actions>
        <button class="ui-btn ui-btn-primary" @click="openForm()">+ Tambah Barang</button>
      </template>
    </PageHeader>

    <div class="kpi-grid">
      <StatCard icon="📦" label="Total Item" :value="barangStore.items.length" sub="Semua bahan & kemasan" tone="navy" />
      <StatCard icon="🍳" label="Bahan Baku" :value="totalBahan" sub="Komponen utama resep" tone="emerald" />
      <StatCard icon="🛍️" label="Kemasan / Packaging" :value="totalKemasan" sub="Cup, box, plastik, dll." tone="amber" />
    </div>

    <!-- Search & Filter -->
    <div v-if="barangStore.items.length" class="ui-card ui-card-pad filter-bar">
      <input
        v-model="searchQuery"
        type="text"
        placeholder="🔍 Cari nama barang atau deskripsi..."
        class="ui-input search-flex"
      />
      <select v-model="filterJenis" class="ui-select filter-w">
        <option value="">Semua Jenis</option>
        <option value="bahan">🍳 Bahan Baku</option>
        <option value="kemasan">📦 Kemasan</option>
      </select>
      <select v-model="sortBy" class="ui-select filter-w">
        <option value="nama-asc">🔤 Nama (A-Z)</option>
        <option value="nama-desc">🔤 Nama (Z-A)</option>
        <option value="harga-asc">💵 Harga Terendah</option>
        <option value="harga-desc">💵 Harga Tertinggi</option>
        <option value="stok-desc">📦 Stok Terbanyak</option>
        <option value="stok-asc">📦 Stok Tersedikit</option>
      </select>
    </div>

    <div v-if="barangStore.loading" class="ui-card ui-card-pad text-center">Memuat data barang...</div>
    <div v-else-if="barangStore.error" class="error-banner">{{ barangStore.error }}</div>
    <EmptyState
      v-else-if="!barangStore.items.length"
      icon="📦"
      title="Belum ada data barang"
      description="Tambahkan bahan baku atau kemasan pertama untuk mulai menghitung HPP resep."
    >
      <button class="ui-btn ui-btn-primary ui-btn-sm" @click="openForm()">+ Tambah Barang Pertama</button>
    </EmptyState>
    <EmptyState
      v-else-if="!filteredBarang.length"
      icon="🔍"
      title="Barang tidak ditemukan"
      description="Coba ubah kata kunci pencarian atau filter jenis barang."
    />

    <template v-else>
      <!-- Desktop Table -->
      <div class="ui-card desktop-table">
        <div class="ui-table-wrap">
          <table class="ui-table">
            <thead>
              <tr>
                <th style="width: 50px;">No</th>
                <th>Nama Barang</th>
                <th>Jenis</th>
                <th class="text-right">Harga</th>
                <th>Satuan</th>
                <th class="text-center">Stok</th>
                <th>Deskripsi</th>
                <th class="text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(barang, index) in filteredBarang" :key="barang.id">
                <td>{{ index + 1 }}</td>
                <td class="fw-bold">{{ barang.nama }}</td>
                <td>
                  <span :class="['jenis-badge', barang.jenis === 'kemasan' ? 'badge-kemasan' : 'badge-bahan']">
                    {{ barang.jenis === 'kemasan' ? '📦 Kemasan' : '🍳 Bahan Baku' }}
                  </span>
                </td>
                <td class="text-right price-col">Rp {{ barang.harga.toLocaleString('id-ID') }}</td>
                <td>{{ barang.satuan }}</td>
                <td class="text-center">{{ barang.stok }}</td>
                <td class="desc-col">{{ barang.deskripsi || '-' }}</td>
                <td class="text-right">
                  <div class="row-actions">
                    <button class="ui-icon-btn" @click="openForm(barang)" title="Edit">✏️</button>
                    <button class="ui-icon-btn danger" @click="deleteBarang(barang.id!)" title="Hapus">🗑️</button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Mobile Compact List -->
      <div class="compact-list">
        <div v-for="(barang, index) in filteredBarang" :key="'mob-' + barang.id" class="ui-card list-item">
          <div class="item-main">
            <div class="item-title-row">
              <span class="item-index">{{ index + 1 }}.</span>
              <span class="fw-bold">{{ barang.nama }}</span>
              <span :class="['jenis-badge', barang.jenis === 'kemasan' ? 'badge-kemasan' : 'badge-bahan']">
                {{ barang.jenis === 'kemasan' ? 'Kemasan' : 'Bahan' }}
              </span>
            </div>
            <div class="item-sub">
              <span class="price-col">Rp {{ barang.harga.toLocaleString('id-ID') }} / {{ barang.satuan }}</span>
              <span class="stok-txt">Stok: {{ barang.stok }}</span>
            </div>
          </div>
          <div class="row-actions">
            <button class="ui-icon-btn" @click="openForm(barang)" title="Edit">✏️</button>
            <button class="ui-icon-btn danger" @click="deleteBarang(barang.id!)" title="Hapus">🗑️</button>
          </div>
        </div>
      </div>
    </template>

    <!-- Form Modal -->
    <AppModal
      :show="showForm"
      :title="editingId ? '✏️ Edit Barang' : '📦 Tambah Barang Baru'"
      size="md"
      @close="closeForm"
    >
      <form id="barang-form" @submit.prevent="saveBarang" class="modal-form">
        <div class="ui-field">
          <label class="ui-label">Nama Barang *</label>
          <input v-model="form.nama" type="text" placeholder="Contoh: Tepung Terigu" class="ui-input" required />
        </div>
        <div class="form-grid-2">
          <div class="ui-field">
            <label class="ui-label">Jenis Barang *</label>
            <select v-model="form.jenis" class="ui-select" required>
              <option value="bahan">🍳 Bahan Baku</option>
              <option value="kemasan">📦 Kemasan / Packaging</option>
            </select>
          </div>
          <div class="ui-field">
            <label class="ui-label">Satuan *</label>
            <input v-model="form.satuan" type="text" placeholder="Contoh: kg, liter, pcs" class="ui-input" required />
          </div>
        </div>
        <div class="form-grid-2">
          <div class="ui-field">
            <label class="ui-label">Harga (Rp) *</label>
            <input v-model.number="form.harga" type="number" min="0" placeholder="0" class="ui-input" required />
          </div>
          <div class="ui-field">
            <label class="ui-label">Stok *</label>
            <input v-model.number="form.stok" type="number" min="0" placeholder="0" class="ui-input" required />
          </div>
        </div>
        <div class="ui-field">
          <label class="ui-label">Deskripsi</label>
          <textarea v-model="form.deskripsi" placeholder="Deskripsi barang..." rows="3" class="ui-textarea"></textarea>
        </div>
      </form>

      <template #footer>
        <button type="button" class="ui-btn ui-btn-secondary" @click="closeForm">Batal</button>
        <button type="submit" form="barang-form" class="ui-btn ui-btn-primary">Simpan</button>
      </template>
    </AppModal>
  </div>
</template>

<style scoped>
.page-stack {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
  width: 100%;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 1rem;
}

.filter-bar {
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
  align-items: center;
}

.search-flex { flex: 1; min-width: 220px; }
.filter-w { width: 195px; }

.error-banner {
  background: #fef2f2;
  color: #b91c1c;
  border: 1px solid #fecaca;
  border-radius: 14px;
  padding: 1rem;
  text-align: center;
}

.fw-bold { font-weight: 700; }
.price-col { font-weight: 700; color: var(--brand-navy); white-space: nowrap; }
.desc-col { color: var(--text-muted); max-width: 240px; }

.jenis-badge {
  display: inline-block;
  padding: 0.24rem 0.6rem;
  border-radius: 999px;
  font-size: 0.74rem;
  font-weight: 700;
  white-space: nowrap;
}
.badge-bahan { background: #ecfdf5; color: #047857; }
.badge-kemasan { background: #fef3c7; color: #b45309; }

.row-actions { display: flex; gap: 0.35rem; justify-content: flex-end; }

/* Mobile Compact List */
.compact-list { display: none; flex-direction: column; gap: 0.7rem; }
.list-item {
  padding: 0.9rem 1rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
}
.item-main { min-width: 0; flex: 1; }
.item-title-row { display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap; margin-bottom: 0.25rem; }
.item-index { color: var(--text-muted); font-size: 0.85rem; }
.item-sub { display: flex; gap: 0.85rem; font-size: 0.82rem; flex-wrap: wrap; }
.stok-txt { color: var(--text-muted); }

.modal-form { display: flex; flex-direction: column; gap: 0.9rem; }
.form-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0.85rem; }

@media (max-width: 900px) {
  .desktop-table { display: none; }
  .compact-list { display: flex; }
}

@media (max-width: 640px) {
  .filter-w { width: 100%; }
  .form-grid-2 { grid-template-columns: 1fr; }
}
</style>
