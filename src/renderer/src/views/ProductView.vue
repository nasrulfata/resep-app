<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useProductStore, type Product } from '../stores/product'

const productStore = useProductStore()

const showModal = ref(false)
const editingId = ref<number | null>(null)
const searchQuery = ref('')
const filterStatus = ref<'' | 'aktif' | 'nonaktif'>('')
const currentPage = ref(1)
const pageSize = 10

const form = ref<Product>({
  nama_produk: '',
  deskripsi: '',
  harga: 0,
  satuan: 'pcs',
  status: 'aktif'
})

onMounted(() => {
  productStore.fetchProducts()
})

const formatRupiah = (val: number) => {
  return 'Rp' + Math.round(val || 0).toLocaleString('id-ID')
}

const formatDate = (dateStr?: string) => {
  if (!dateStr) return '-'
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
}

const filteredProducts = computed(() => {
  const q = searchQuery.value.toLowerCase().trim()
  return productStore.items.filter((p) => {
    const matchSearch =
      !q ||
      p.nama_produk.toLowerCase().includes(q) ||
      (p.deskripsi && p.deskripsi.toLowerCase().includes(q)) ||
      p.satuan.toLowerCase().includes(q)
    const matchStatus = !filterStatus.value || p.status === filterStatus.value
    return matchSearch && matchStatus
  })
})

const totalPages = computed(() => Math.max(1, Math.ceil(filteredProducts.value.length / pageSize)))

const paginatedProducts = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return filteredProducts.value.slice(start, start + pageSize)
})

watch([searchQuery, filterStatus], () => {
  currentPage.value = 1
})

const openCreateModal = () => {
  editingId.value = null
  form.value = {
    nama_produk: '',
    deskripsi: '',
    harga: 0,
    satuan: 'pcs',
    status: 'aktif'
  }
  showModal.value = true
}

const openEditModal = (product: Product) => {
  editingId.value = product.id || null
  form.value = { ...product }
  showModal.value = true
}

const closeModal = () => {
  showModal.value = false
  editingId.value = null
}

const saveProduct = async () => {
  if (!form.value.nama_produk.trim()) {
    alert('Nama produk wajib diisi')
    return
  }
  if (form.value.harga < 0) {
    alert('Harga produk tidak boleh negatif')
    return
  }
  try {
    if (editingId.value) {
      await productStore.updateProduct(editingId.value, form.value)
      alert('Produk berhasil diperbarui!')
    } else {
      await productStore.addProduct(form.value)
      alert('Produk baru berhasil ditambahkan!')
    }
    closeModal()
  } catch (err) {
    alert('Error: ' + (err instanceof Error ? err.message : 'Gagal menyimpan produk'))
  }
}

const toggleStatus = async (product: Product) => {
  if (!product.id) return
  const nextStatus = product.status === 'aktif' ? 'nonaktif' : 'aktif'
  try {
    await productStore.updateProduct(product.id, { status: nextStatus })
  } catch (err) {
    alert('Error: ' + (err instanceof Error ? err.message : 'Gagal mengubah status'))
  }
}

const deleteProduct = async (product: Product) => {
  if (!product.id) return
  if (!confirm(`Hapus produk "${product.nama_produk}"?`)) return
  try {
    await productStore.deleteProduct(product.id)
    alert('Produk berhasil dihapus!')
  } catch (err) {
    alert(err instanceof Error ? err.message : 'Gagal menghapus produk')
  }
}
</script>

<template>
  <div class="module-container">
    <div class="page-header">
      <div>
        <h1>🏷️ Master Produk</h1>
        <p class="subtitle">Kelola daftar produk yang dapat dipesan pelanggan beserta harga dan satuannya</p>
      </div>
      <button class="btn btn-primary" @click="openCreateModal">+ Tambah Produk</button>
    </div>

    <!-- Search & Filter -->
    <div class="controls-card">
      <input
        v-model="searchQuery"
        type="text"
        placeholder="🔍 Cari nama produk, deskripsi, atau satuan..."
        class="search-input"
      />
      <select v-model="filterStatus" class="filter-select">
        <option value="">Semua Status</option>
        <option value="aktif">✅ Aktif</option>
        <option value="nonaktif">⛔ Nonaktif</option>
      </select>
    </div>

    <div v-if="productStore.loading" class="state-box">Memuat data produk...</div>
    <div v-else-if="productStore.error" class="error-box">{{ productStore.error }}</div>
    <div v-else-if="filteredProducts.length === 0" class="state-box">
      <p>Belum ada data produk yang sesuai.</p>
      <button class="btn btn-primary btn-sm" @click="openCreateModal">+ Tambah Produk Pertama</button>
    </div>

    <!-- Table -->
    <div v-else class="table-card">
      <div class="table-responsive">
        <table class="table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Nama Produk</th>
              <th>Deskripsi</th>
              <th class="text-right">Harga</th>
              <th>Satuan</th>
              <th>Status</th>
              <th>Tanggal Dibuat</th>
              <th class="text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in paginatedProducts" :key="p.id">
              <td class="id-col">#{{ p.id }}</td>
              <td class="name-col">{{ p.nama_produk }}</td>
              <td class="desc-col">{{ p.deskripsi || '-' }}</td>
              <td class="text-right price-col">{{ formatRupiah(p.harga) }}</td>
              <td><span class="unit-badge">{{ p.satuan }}</span></td>
              <td>
                <button
                  :class="['status-badge', p.status === 'aktif' ? 'status-active' : 'status-inactive']"
                  @click="toggleStatus(p)"
                  title="Klik untuk ubah status Aktif/Nonaktif"
                >
                  {{ p.status === 'aktif' ? 'Aktif' : 'Nonaktif' }}
                </button>
              </td>
              <td>{{ formatDate(p.created_at) }}</td>
              <td class="text-right">
                <div class="action-group">
                  <button class="btn-icon" @click="openEditModal(p)" title="Edit">✏️</button>
                  <button class="btn-icon btn-danger" @click="deleteProduct(p)" title="Hapus">🗑️</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pagination -->
      <div class="pagination-bar">
        <span class="page-info">
          Menampilkan {{ paginatedProducts.length }} dari {{ filteredProducts.length }} produk (Hal {{ currentPage }} / {{ totalPages }})
        </span>
        <div class="page-buttons">
          <button class="btn-page" :disabled="currentPage <= 1" @click="currentPage--">‹ Prev</button>
          <button
            v-for="page in totalPages"
            :key="page"
            :class="['btn-page', { active: page === currentPage }]"
            @click="currentPage = page"
          >
            {{ page }}
          </button>
          <button class="btn-page" :disabled="currentPage >= totalPages" @click="currentPage++">Next ›</button>
        </div>
      </div>
    </div>

    <!-- Modal Add/Edit -->
    <div v-if="showModal" class="modal-overlay" @click.self="closeModal">
      <div class="modal-card">
        <div class="modal-header">
          <h2>{{ editingId ? '✏️ Edit Produk' : '➕ Tambah Produk Baru' }}</h2>
          <button class="close-btn" @click="closeModal">✕</button>
        </div>
        <form @submit.prevent="saveProduct" class="modal-body">
          <div class="form-group">
            <label>Nama Produk *</label>
            <input v-model="form.nama_produk" type="text" placeholder="Contoh: Zuppa Soup" required />
          </div>
          <div class="form-group">
            <label>Deskripsi Produk</label>
            <textarea v-model="form.deskripsi" rows="2" placeholder="Keterangan singkat produk..."></textarea>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Harga Produk (Rp) *</label>
              <input v-model.number="form.harga" type="number" min="0" required />
            </div>
            <div class="form-group">
              <label>Satuan *</label>
              <input v-model="form.satuan" type="text" placeholder="pcs / box / paket" required />
            </div>
          </div>
          <div class="form-group">
            <label>Status</label>
            <select v-model="form.status">
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
            </select>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" @click="closeModal">Batal</button>
            <button type="submit" class="btn btn-primary">
              {{ editingId ? 'Simpan Perubahan' : 'Simpan Produk' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<style scoped>
.module-container {
  width: 100%;
  color: #1e293b;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.25rem;
  flex-wrap: wrap;
  gap: 1rem;
}

.page-header h1 {
  margin: 0;
  color: #1e293b;
  font-size: clamp(1.35rem, 4vw, 1.75rem);
}

.subtitle {
  margin: 0.25rem 0 0;
  color: #64748b;
  font-size: 0.9rem;
}

.controls-card {
  display: flex;
  gap: 0.75rem;
  background: white;
  padding: 1rem;
  border-radius: 14px;
  border: 1px solid #e2e8f0;
  margin-bottom: 1.25rem;
  flex-wrap: wrap;
}

.search-input {
  flex: 1;
  min-width: 220px;
  padding: 0.65rem 0.9rem;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  font-size: 0.9rem;
}

.filter-select {
  padding: 0.65rem 0.9rem;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  background: white;
  font-size: 0.9rem;
}

.table-card {
  background: white;
  border-radius: 16px;
  border: 1px solid #e2e8f0;
  overflow: hidden;
  box-shadow: 0 4px 14px rgba(15, 23, 42, 0.04);
}

.table-responsive {
  overflow-x: auto;
}

.table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9rem;
}

.table th {
  background: #f8fafc;
  padding: 0.85rem 1rem;
  text-align: left;
  font-weight: 600;
  color: #475569;
  border-bottom: 1px solid #e2e8f0;
  white-space: nowrap;
}

.table td {
  padding: 0.85rem 1rem;
  border-bottom: 1px solid #f1f5f9;
  vertical-align: middle;
  color: #1e293b;
}

.text-right { text-align: right !important; }
.id-col { color: #64748b; font-weight: 600; }
.name-col { font-weight: 700; color: #0f172a; }
.desc-col { color: #64748b; max-width: 260px; }
.price-col { font-weight: 700; color: #4338ca; white-space: nowrap; }

.unit-badge {
  background: #f1f5f9;
  color: #334155;
  padding: 0.25rem 0.6rem;
  border-radius: 6px;
  font-size: 0.8rem;
  font-weight: 600;
}

.status-badge {
  border: none;
  padding: 0.3rem 0.7rem;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
}

.status-active { background: #dcfce7; color: #166534; }
.status-inactive { background: #fee2e2; color: #991b1b; }

.action-group {
  display: flex;
  gap: 0.35rem;
  justify-content: flex-end;
}

.btn-icon {
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 0.35rem 0.55rem;
  cursor: pointer;
}
.btn-icon:hover { background: #e2e8f0; }
.btn-danger:hover { background: #fee2e2; border-color: #fca5a5; }

.pagination-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.85rem 1rem;
  background: #f8fafc;
  border-top: 1px solid #e2e8f0;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.page-info { font-size: 0.82rem; color: #64748b; }

.page-buttons {
  display: flex;
  gap: 0.3rem;
  flex-wrap: wrap;
}

.btn-page {
  padding: 0.35rem 0.65rem;
  border: 1px solid #cbd5e1;
  background: white;
  border-radius: 6px;
  font-size: 0.8rem;
  cursor: pointer;
}

.btn-page.active {
  background: #4338ca;
  color: white;
  border-color: #4338ca;
}

.btn-page:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.state-box, .error-box {
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 2.5rem;
  text-align: center;
  color: #64748b;
}

.error-box { color: #b91c1c; background: #fef2f2; border-color: #fecaca; }

.btn {
  padding: 0.65rem 1.2rem;
  border-radius: 10px;
  font-weight: 600;
  font-size: 0.9rem;
  cursor: pointer;
  border: none;
}

.btn-primary { background: #4338ca; color: white; }
.btn-primary:hover { background: #3730a3; }
.btn-secondary { background: #f1f5f9; color: #475569; }
.btn-sm { padding: 0.45rem 0.9rem; font-size: 0.82rem; }

.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.5);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 1rem;
}

.modal-card {
  background: white;
  color: #1e293b;
  border-radius: 18px;
  width: 100%;
  max-width: 520px;
  box-shadow: 0 20px 40px rgba(15, 23, 42, 0.2);
  overflow: hidden;
}

.modal-header {
  padding: 1.15rem 1.4rem;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.modal-header h2 { margin: 0; font-size: 1.15rem; color: #0f172a; }
.close-btn { background: none; border: none; font-size: 1.2rem; cursor: pointer; color: #64748b; }

.modal-body { padding: 1.4rem; }

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.85rem;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  margin-bottom: 1rem;
}

.form-group label { font-size: 0.85rem; font-weight: 600; color: #334155; }
.form-group input, .form-group select, .form-group textarea {
  padding: 0.65rem 0.85rem;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  font-size: 0.9rem;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.65rem;
  margin-top: 1rem;
}

@media (max-width: 640px) {
  .form-row { grid-template-columns: 1fr; }
}
</style>
