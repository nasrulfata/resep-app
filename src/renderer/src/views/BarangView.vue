<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useBarangStore } from '../stores/barang'
import type { Barang } from '../stores/barang'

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
  const result = barangStore.items.filter(b => {
    const matchSearch = b.nama.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
                        (b.deskripsi && b.deskripsi.toLowerCase().includes(searchQuery.value.toLowerCase()))
    const matchJenis = !filterJenis.value || b.jenis === filterJenis.value
    return matchSearch && matchJenis
  })

  return result.sort((a, b) => {
    if (sortBy.value === 'nama-asc') {
      return a.nama.localeCompare(b.nama)
    } else if (sortBy.value === 'nama-desc') {
      return b.nama.localeCompare(a.nama)
    } else if (sortBy.value === 'harga-asc') {
      return a.harga - b.harga
    } else if (sortBy.value === 'harga-desc') {
      return b.harga - a.harga
    } else if (sortBy.value === 'stok-asc') {
      return a.stok - b.stok
    } else if (sortBy.value === 'stok-desc') {
      return b.stok - a.stok
    }
    return 0
  })
})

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
  <div class="barang-container">
    <div class="header">
      <h1>📦 Master Barang</h1>
      <button class="btn btn-primary" @click="openForm()">+ Tambah Barang</button>
    </div>

    <div v-if="barangStore.loading" class="loading">Loading...</div>

    <div v-if="barangStore.error" class="error">{{ barangStore.error }}</div>

    <!-- Search and Filter Section -->
    <div v-if="barangStore.items.length" class="search-filter-container">
      <input v-model="searchQuery" type="text" placeholder="🔍 Cari nama barang..." class="search-input" />
      <select v-model="filterJenis" class="filter-select">
        <option value="">Semua Jenis</option>
        <option value="bahan">🍳 Bahan Baku</option>
        <option value="kemasan">📦 Kemasan</option>
      </select>
      <select v-model="sortBy" class="filter-select">
        <option value="nama-asc">🔤 Nama (A-Z)</option>
        <option value="nama-desc">🔤 Nama (Z-A)</option>
        <option value="harga-asc">💵 Harga Terendah</option>
        <option value="harga-desc">💵 Harga Tertinggi</option>
        <option value="stok-desc">📦 Stok Terbanyak</option>
        <option value="stok-asc">📦 Stok Tersedikit</option>
      </select>
    </div>

    <!-- Desktop Table View -->
    <div class="table-container show-table">
      <table v-if="filteredBarang.length" class="table">
        <thead>
          <tr>
            <th>No</th>
            <th>Nama Barang</th>
            <th>Jenis</th>
            <th>Harga</th>
            <th>Satuan</th>
            <th>Stok</th>
            <th>Deskripsi</th>
            <th>Aksi</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(barang, index) in filteredBarang" :key="barang.id">
            <td>{{ index + 1 }}</td>
            <td>{{ barang.nama }}</td>
            <td>
              <span :class="['badge', barang.jenis === 'kemasan' ? 'badge-kemasan' : 'badge-bahan']">
                {{ barang.jenis === 'kemasan' ? '📦 Kemasan' : '🍳 Bahan Baku' }}
              </span>
            </td>
            <td>Rp {{ barang.harga.toLocaleString('id-ID') }}</td>
            <td>{{ barang.satuan }}</td>
            <td>{{ barang.stok }}</td>
            <td>{{ barang.deskripsi }}</td>
            <td class="actions">
              <button class="btn btn-sm btn-edit" @click="openForm(barang)">Edit</button>
              <button class="btn btn-sm btn-delete" @click="deleteBarang(barang.id!)">Hapus</button>
            </td>
          </tr>
        </tbody>
      </table>
      <div v-else-if="barangStore.items.length" class="empty">Barang tidak ditemukan</div>
      <div v-else class="empty">Belum ada data barang</div>
    </div>

    <!-- Mobile Compact List View -->
    <div class="mobile-list-container hide-cards">
      <div v-if="filteredBarang.length" class="compact-list">
        <div v-for="(barang, index) in filteredBarang" :key="barang.id" class="list-item">
          <div class="item-info">
            <span class="item-index">{{ index + 1 }}.</span>
            <div class="item-details">
              <span class="item-name">{{ barang.nama }}</span>
              <div class="item-sub">
                <span :class="['badge', barang.jenis === 'kemasan' ? 'badge-kemasan' : 'badge-bahan', 'badge-small']">
                  {{ barang.jenis === 'kemasan' ? 'Kemasan' : 'Bahan' }}
                </span>
                <span class="item-price">Rp {{ barang.harga.toLocaleString('id-ID') }}/{{ barang.satuan }}</span>
                <span class="item-stok">Stok: {{ barang.stok }}</span>
              </div>
            </div>
          </div>
          <div class="item-actions">
            <button class="btn-action-icon edit" @click="openForm(barang)" title="Edit">✏️</button>
            <button class="btn-action-icon delete" @click="deleteBarang(barang.id!)" title="Hapus">🗑️</button>
          </div>
        </div>
      </div>
      <div v-else-if="barangStore.items.length" class="empty">Barang tidak ditemukan</div>
      <div v-else class="empty">Belum ada data barang</div>
    </div>

    <!-- Empty State for both -->
    <div v-if="!barangStore.items.length && !barangStore.loading && !barangStore.error" class="empty">
      Belum ada data barang
    </div>

    <!-- Form Modal -->
    <div v-if="showForm" class="modal">
      <div class="modal-content">
        <div class="modal-header">
          <h2>{{ editingId ? 'Edit Barang' : 'Tambah Barang' }}</h2>
          <button class="close-btn" @click="closeForm">&times;</button>
        </div>
        <div class="modal-body">
          <div class="form-group">
            <label>Nama Barang *</label>
            <input v-model="form.nama" type="text" placeholder="Contoh: Tepung Terigu" required />
          </div>
          <div class="form-group">
            <label>Jenis Barang *</label>
            <select v-model="form.jenis" class="form-control" required>
              <option value="bahan">Bahan Baku</option>
              <option value="kemasan">Kemasan / Packaging</option>
            </select>
          </div>
          <div class="form-group">
            <label>Harga *</label>
            <input v-model.number="form.harga" type="number" placeholder="0" required />
          </div>
          <div class="form-group">
            <label>Satuan *</label>
            <input v-model="form.satuan" type="text" placeholder="Contoh: kg, liter, pcs" required />
          </div>
          <div class="form-group">
            <label>Stok *</label>
            <input v-model.number="form.stok" type="number" placeholder="0" required />
          </div>
          <div class="form-group">
            <label>Deskripsi</label>
            <textarea v-model="form.deskripsi" placeholder="Deskripsi barang..." rows="3"></textarea>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" @click="closeForm">Batal</button>
          <button class="btn btn-primary" @click="saveBarang">Simpan</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.barang-container {
  width: 100%;
  padding: 0;
}

.header {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin-bottom: 2rem;
  align-items: stretch;
}

.header h1 {
  margin: 0;
  color: #1f2937;
  font-size: 1.6rem;
  font-weight: 700;
}

.btn-primary {
  background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%);
  color: white;
  padding: 0.8rem 1.6rem;
  border: none;
  border-radius: 14px;
  cursor: pointer;
  font-weight: 600;
  transition: all 0.3s;
  width: 100%;
  box-shadow: 0 10px 24px rgba(99, 102, 241, 0.2);
}

.btn-primary:hover {
  transform: translateY(-2px);
  box-shadow: 0 14px 28px rgba(99, 102, 241, 0.28);
}

/* Desktop Table View */
.table-container {
  background: rgba(255, 255, 255, 0.95);
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  box-shadow: 0 10px 24px rgba(15, 23, 42, 0.06);
  overflow-x: auto;
  display: none;
}

.table-container.show-table {
  display: block;
}

.table {
  width: 100%;
  border-collapse: collapse;
}

.table thead {
  background: linear-gradient(135deg, #f0f4ff 0%, #eef2ff 100%);
  border-bottom: 2px solid #c7d2fe;
}

.table th,
.table td {
  padding: 1rem;
  text-align: left;
  border-bottom: 1px solid #e5e7eb;
}

.table th {
  color: #312e81;
  font-weight: 700;
  font-size: 0.95rem;
}

.table td {
  color: #334155;
  font-size: 0.95rem;
}

.table tbody tr:hover {
  background: linear-gradient(135deg, #f8fafc 0%, #f0f4ff 100%);
}

.table tbody tr:last-child td {
  border-bottom: none;
}

.actions {
  display: flex;
  gap: 0.5rem;
}

/* Mobile Card View */
.cards-container {
  display: grid;
  gap: 1rem;
}

.cards-container.hide-cards {
  display: none;
}

.card {
  background: rgba(255, 255, 255, 0.95);
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 1.5rem;
  box-shadow: 0 10px 24px rgba(15, 23, 42, 0.06);
  transition: all 0.3s;
}

.card:hover {
  box-shadow: 0 14px 28px rgba(15, 23, 42, 0.1);
  transform: translateY(-2px);
}

.card-title {
  font-size: 1.1rem;
  font-weight: 700;
  color: #1f2937;
  margin: 0 0 1rem 0;
  word-break: break-word;
}

.card-content {
  display: grid;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.card-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid #e5e7eb;
  padding-bottom: 0.75rem;
}

.card-row:last-child {
  border-bottom: none;
}

.card-label {
  color: #475569;
  font-size: 0.9rem;
  font-weight: 600;
}

.card-value {
  color: #0f172a;
  font-weight: 600;
  text-align: right;
  word-break: break-word;
}

.card-actions {
  display: flex;
  gap: 0.5rem;
  justify-content: space-between;
}

.empty {
  padding: 2rem;
  text-align: center;
  color: #999;
  background: white;
  border-radius: 8px;
}

.loading,
.error {
  padding: 1rem;
  border-radius: 8px;
  margin-bottom: 1rem;
}

.loading {
  background: #e3f2fd;
  color: #1976d2;
}

.error {
  background: #ffebee;
  color: #d32f2f;
}

.btn {
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 5px;
  cursor: pointer;
  transition: all 0.3s;
  font-weight: 500;
  font-size: 0.9rem;
}

.btn-secondary {
  background: #e0e0e0;
  color: #333;
}

.btn-secondary:hover {
  background: #d0d0d0;
}

.btn-edit {
  background: linear-gradient(135deg, #10b981 0%, #059669 100%);
  color: white;
  padding: 0.5rem 0.9rem;
  font-size: 0.875rem;
  flex: 1;
  border-radius: 10px;
  box-shadow: 0 6px 12px rgba(16, 185, 129, 0.2);
  font-weight: 600;
}

.btn-edit:hover {
  transform: translateY(-1px);
  box-shadow: 0 8px 16px rgba(16, 185, 129, 0.28);
}

.btn-delete {
  background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
  color: white;
  padding: 0.5rem 0.9rem;
  font-size: 0.875rem;
  flex: 1;
  border-radius: 10px;
  box-shadow: 0 6px 12px rgba(239, 68, 68, 0.2);
  font-weight: 600;
}

.btn-delete:hover {
  transform: translateY(-1px);
  box-shadow: 0 8px 16px rgba(239, 68, 68, 0.28);
}

.btn-sm {
  padding: 0.4rem 0.8rem;
  font-size: 0.875rem;
}

/* Modal */
.modal {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(15, 23, 42, 0.6);
  backdrop-filter: blur(4px);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
  padding: 1rem;
}

.modal-content {
  background: white;
  border-radius: 20px;
  width: 100%;
  max-width: 500px;
  box-shadow: 0 25px 50px rgba(15, 23, 42, 0.15);
  max-height: 90vh;
  overflow-y: auto;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.5rem;
  border-bottom: 1px solid #e0e0e0;
  position: sticky;
  top: 0;
  background: white;
}

.modal-header h2 {
  margin: 0;
  font-size: 1.25rem;
}

.close-btn {
  background: none;
  border: none;
  font-size: 1.5rem;
  cursor: pointer;
  color: #999;
}

.modal-body {
  padding: 1.5rem;
}

.form-group {
  margin-bottom: 1rem;
}

.form-group label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: 500;
  color: #333;
}

.form-group input,
.form-group textarea,
.form-group select {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #ddd;
  border-radius: 5px;
  font-family: inherit;
  box-sizing: border-box;
  background-color: white;
}

.form-group input:focus,
.form-group textarea:focus,
.form-group select:focus {
  outline: none;
  border-color: #667eea;
  box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
}

.badge {
  display: inline-block;
  padding: 0.25rem 0.6rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  text-align: center;
}
.badge-bahan {
  background-color: #e0f2fe;
  color: #0369a1;
}
.badge-kemasan {
  background-color: #fef3c7;
  color: #b45309;
}

.modal-footer {
  padding: 1.5rem;
  border-top: 1px solid #e0e0e0;
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
}

/* Search and Filter */
.search-filter-container {
  display: flex;
  gap: 0.75rem;
  margin-bottom: 1.5rem;
}

.search-input {
  flex: 1;
  padding: 0.75rem 1rem;
  border: 1px solid #cbd5e1;
  border-radius: 12px;
  font-size: 0.95rem;
  background: white;
  transition: all 0.3s;
}

.search-input:focus {
  outline: none;
  border-color: #6366f1;
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1);
}

.filter-select {
  padding: 0.75rem 1rem;
  border: 1px solid #cbd5e1;
  border-radius: 12px;
  font-size: 0.95rem;
  background: white;
  min-width: 130px;
  transition: all 0.3s;
}

.filter-select:focus {
  outline: none;
  border-color: #6366f1;
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1);
}

/* Mobile Compact List */
.mobile-list-container {
  display: block;
}

.compact-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.list-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem 1rem;
  background: rgba(255, 255, 255, 0.95);
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
  transition: all 0.3s;
}

.list-item:hover {
  transform: translateY(-1px);
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.08);
}

.item-info {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex: 1;
  min-width: 0;
}

.item-index {
  color: #64748b;
  font-weight: 600;
  font-size: 0.9rem;
}

.item-details {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.item-name {
  font-weight: 700;
  color: #1e293b;
  font-size: 0.95rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.item-sub {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-top: 0.25rem;
  flex-wrap: wrap;
  font-size: 0.8rem;
  color: #64748b;
}

.badge-small {
  padding: 0.1rem 0.4rem;
  font-size: 0.7rem;
  border-radius: 6px;
}

.item-price {
  font-weight: 600;
  color: #475569;
}

.item-stok {
  background: #f1f5f9;
  padding: 0.1rem 0.4rem;
  border-radius: 6px;
  font-weight: 500;
}

.item-actions {
  display: flex;
  gap: 0.5rem;
  margin-left: 0.75rem;
}

.btn-action-icon {
  background: white;
  border: 1px solid #e2e8f0;
  font-size: 1rem;
  width: 36px;
  height: 36px;
  cursor: pointer;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.02);
}

.btn-action-icon.edit:hover {
  background: #f0fdf4;
  border-color: #86efac;
  transform: scale(1.05);
}

.btn-action-icon.delete:hover {
  background: #fef2f2;
  border-color: #fca5a5;
  transform: scale(1.05);
}

/* Responsive Breakpoints */
@media (max-width: 768px) {
  .header {
    align-items: stretch;
  }

  .header h1 {
    font-size: 1.3rem;
  }

  .table-container.show-table {
    display: none;
  }

  .mobile-list-container.hide-cards {
    display: block;
  }
}

@media (min-width: 769px) {
  .header {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }

  .header h1 {
    font-size: 1.8rem;
    flex: 1;
  }

  .btn-primary {
    width: auto;
  }

  .table-container.show-table {
    display: block;
  }

  .mobile-list-container.hide-cards {
    display: none;
  }
}
</style>
