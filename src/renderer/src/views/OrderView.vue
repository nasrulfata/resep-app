<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useOrderStore, type Order, type OrderItem } from '../stores/order'
import { useProductStore } from '../stores/product'
import { useInvoiceStore } from '../stores/invoice'

const router = useRouter()
const orderStore = useOrderStore()
const productStore = useProductStore()
const invoiceStore = useInvoiceStore()

const showModal = ref(false)
const showDetailModal = ref(false)
const selectedOrderDetail = ref<Order | null>(null)
const editingId = ref<number | null>(null)

const searchQuery = ref('')
const currentPage = ref(1)
const pageSize = 10

const todayStr = new Date().toISOString().split('T')[0]

const form = ref<{
  kode_pesanan?: string
  nama_pemesan: string
  tanggal_pesanan: string
  catatan: string
  pakai_kardus: boolean
  keterangan_tambahan: string
  biaya_tambahan: number
  items: OrderItem[]
}>({
  nama_pemesan: '',
  tanggal_pesanan: todayStr,
  catatan: '',
  pakai_kardus: false,
  keterangan_tambahan: 'Biaya Kardus',
  biaya_tambahan: 0,
  items: []
})

onMounted(async () => {
  await Promise.all([
    orderStore.fetchOrders(),
    productStore.fetchProducts()
  ])
})

const formatRupiah = (val: number) => {
  return 'Rp' + Math.round(val || 0).toLocaleString('id-ID')
}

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

const formHari = computed(() => getHariIndonesia(form.value.tanggal_pesanan))

const subtotalProdukForm = computed(() => {
  return form.value.items.reduce((sum, it) => sum + (Number(it.subtotal) || 0), 0)
})

const biayaTambahanAktif = computed(() => {
  return form.value.pakai_kardus ? Math.max(0, Number(form.value.biaya_tambahan) || 0) : 0
})

const totalPesananForm = computed(() => {
  return subtotalProdukForm.value + biayaTambahanAktif.value
})

const filteredOrders = computed(() => {
  const q = searchQuery.value.toLowerCase().trim()
  return orderStore.items.filter((o) => {
    if (!q) return true
    return (
      o.kode_pesanan.toLowerCase().includes(q) ||
      o.nama_pemesan.toLowerCase().includes(q) ||
      (o.nomor_invoice && o.nomor_invoice.toLowerCase().includes(q))
    )
  })
})

const totalPages = computed(() => Math.max(1, Math.ceil(filteredOrders.value.length / pageSize)))

const paginatedOrders = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return filteredOrders.value.slice(start, start + pageSize)
})

watch(searchQuery, () => {
  currentPage.value = 1
})

const addProductRow = () => {
  const firstActive = productStore.activeProducts[0]
  if (!firstActive) {
    alert('Belum ada produk aktif di Master Produk. Silakan tambah produk terlebih dahulu.')
    return
  }
  form.value.items.push({
    product_id: firstActive.id!,
    nama_produk: firstActive.nama_produk,
    harga: firstActive.harga,
    jumlah: 1,
    subtotal: firstActive.harga
  })
}

const removeProductRow = (index: number) => {
  form.value.items.splice(index, 1)
}

const onProductSelect = (item: OrderItem) => {
  const prod = productStore.getProductById(item.product_id)
  if (prod) {
    item.nama_produk = prod.nama_produk
    item.harga = prod.harga
    item.subtotal = item.harga * (Number(item.jumlah) || 1)
  }
}

const onJumlahChange = (item: OrderItem) => {
  const qty = Math.max(1, Math.floor(Number(item.jumlah) || 1))
  item.jumlah = qty
  item.subtotal = (Number(item.harga) || 0) * qty
}

const openCreateModal = () => {
  if (productStore.activeProducts.length === 0) {
    alert('Belum ada produk aktif di Master Produk. Silakan buat produk terlebih dahulu.')
    return
  }
  editingId.value = null
  form.value = {
    nama_pemesan: '',
    tanggal_pesanan: todayStr,
    catatan: '',
    pakai_kardus: false,
    keterangan_tambahan: 'Biaya Kardus',
    biaya_tambahan: 0,
    items: []
  }
  addProductRow()
  showModal.value = true
}

const openEditModal = (order: Order) => {
  if (order.invoice_id) {
    alert('Pesanan yang sudah memiliki invoice tidak boleh diubah.')
    return
  }
  editingId.value = order.id || null
  const extra = Number(order.biaya_tambahan) || 0
  form.value = {
    kode_pesanan: order.kode_pesanan,
    nama_pemesan: order.nama_pemesan,
    tanggal_pesanan: order.tanggal_pesanan,
    catatan: order.catatan || '',
    pakai_kardus: extra > 0,
    keterangan_tambahan: order.keterangan_tambahan || 'Biaya Kardus',
    biaya_tambahan: extra,
    items: order.items.map((it) => ({ ...it }))
  }
  showModal.value = true
}

const closeModal = () => {
  showModal.value = false
  editingId.value = null
}

const openDetailModal = (order: Order) => {
  selectedOrderDetail.value = order
  showDetailModal.value = true
}

const saveOrder = async () => {
  if (!form.value.nama_pemesan.trim()) {
    alert('Nama pemesan wajib diisi')
    return
  }
  if (!form.value.tanggal_pesanan) {
    alert('Tanggal pesanan wajib diisi')
    return
  }
  if (form.value.items.length === 0) {
    alert('Minimal harus ada 1 produk dalam pesanan')
    return
  }

  const extraCost = form.value.pakai_kardus ? Math.max(0, Number(form.value.biaya_tambahan) || 0) : 0
  const extraLabel = extraCost > 0 ? (form.value.keterangan_tambahan.trim() || 'Biaya Kardus') : ''

  try {
    if (editingId.value) {
      await orderStore.updateOrder(editingId.value, {
        nama_pemesan: form.value.nama_pemesan,
        tanggal_pesanan: form.value.tanggal_pesanan,
        catatan: form.value.catatan,
        biaya_tambahan: extraCost,
        keterangan_tambahan: extraLabel,
        items: form.value.items
      })
      alert('Pesanan berhasil diperbarui!')
    } else {
      await orderStore.addOrder({
        nama_pemesan: form.value.nama_pemesan,
        tanggal_pesanan: form.value.tanggal_pesanan,
        catatan: form.value.catatan,
        biaya_tambahan: extraCost,
        keterangan_tambahan: extraLabel,
        items: form.value.items
      })
      alert('Pesanan baru berhasil dibuat!')
    }
    closeModal()
  } catch (err) {
    alert('Error: ' + (err instanceof Error ? err.message : 'Gagal menyimpan pesanan'))
  }
}

const deleteOrder = async (order: Order) => {
  if (!order.id) return
  if (order.invoice_id) {
    alert('Pesanan yang sudah memiliki invoice tidak boleh dihapus.')
    return
  }
  if (!confirm(`Hapus pesanan ${order.kode_pesanan} (${order.nama_pemesan})?`)) return
  try {
    await orderStore.deleteOrder(order.id)
    alert('Pesanan berhasil dihapus!')
  } catch (err) {
    alert('Error: ' + (err instanceof Error ? err.message : 'Gagal menghapus pesanan'))
  }
}

const generateInvoice = async (order: Order) => {
  if (!order.id) return
  if (order.invoice_id) {
    router.push('/invoice')
    return
  }
  if (!confirm(`Generate Invoice untuk pesanan ${order.kode_pesanan}? Setelah dibuat, pesanan tidak dapat diubah lagi.`)) return
  try {
    const inv = await invoiceStore.generateInvoice(order.id, todayStr)
    await orderStore.fetchOrders()
    showDetailModal.value = false
    alert(`Invoice ${inv.nomor_invoice} berhasil dibuat!`)
    router.push('/invoice')
  } catch (err) {
    alert('Error: ' + (err instanceof Error ? err.message : 'Gagal membuat invoice'))
  }
}
</script>

<template>
  <div class="module-container">
    <div class="page-header">
      <div>
        <h1>🧾 Pesanan</h1>
        <p class="subtitle">Catat transaksi pemesanan multi-produk dari Master Produk dengan kalkulasi otomatis</p>
      </div>
      <button class="btn btn-primary" @click="openCreateModal">+ Buat Pesanan</button>
    </div>

    <!-- Search Bar -->
    <div class="controls-card">
      <input
        v-model="searchQuery"
        type="text"
        placeholder="🔍 Cari ID Pesanan (ORD-...), nama pemesan, atau nomor invoice..."
        class="search-input"
      />
    </div>

    <div v-if="orderStore.loading" class="state-box">Memuat data pesanan...</div>
    <div v-else-if="orderStore.error" class="error-box">{{ orderStore.error }}</div>
    <div v-else-if="filteredOrders.length === 0" class="state-box">
      <p>Belum ada data pesanan.</p>
      <button class="btn btn-primary btn-sm" @click="openCreateModal">+ Buat Pesanan Pertama</button>
    </div>

    <template v-else>
      <!-- Desktop Table View (wide screens) -->
      <div class="table-card desktop-table">
        <div class="table-responsive">
          <table class="table">
            <thead>
              <tr>
                <th>ID Pesanan</th>
                <th>Nama Pemesan</th>
                <th>Hari &amp; Tanggal</th>
                <th>Jumlah Produk</th>
                <th class="text-right">Total Pesanan</th>
                <th>Status Invoice</th>
                <th class="text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="o in paginatedOrders" :key="o.id">
                <td class="code-col">
                  <button class="link-btn" @click="openDetailModal(o)">{{ o.kode_pesanan }}</button>
                </td>
                <td>
                  <div class="name-col">{{ o.nama_pemesan }}</div>
                  <div v-if="o.catatan" class="note-sub">{{ o.catatan }}</div>
                </td>
                <td>{{ getHariIndonesia(o.tanggal_pesanan) }}, {{ formatTanggalIndo(o.tanggal_pesanan) }}</td>
                <td>
                  <div>{{ o.items.length }} produk ({{ o.items.reduce((s, i) => s + i.jumlah, 0) }} item)</div>
                  <div v-if="(o.biaya_tambahan || 0) > 0" class="extra-sub">
                    + {{ o.keterangan_tambahan || 'Kardus' }}: {{ formatRupiah(o.biaya_tambahan || 0) }}
                  </div>
                </td>
                <td class="text-right price-col">{{ formatRupiah(o.total) }}</td>
                <td>
                  <span v-if="o.nomor_invoice" class="inv-badge inv-done">✅ {{ o.nomor_invoice }}</span>
                  <span v-else class="inv-badge inv-pending">Belum Invoice</span>
                </td>
                <td class="text-right">
                  <div class="action-group">
                    <button class="btn btn-sm btn-outline" @click="openDetailModal(o)">👁️ Detail</button>
                    <button
                      class="btn-icon"
                      :disabled="!!o.invoice_id"
                      @click="openEditModal(o)"
                      :title="o.invoice_id ? 'Pesanan sudah memiliki invoice' : 'Edit Pesanan'"
                    >
                      ✏️
                    </button>
                    <button
                      class="btn-icon btn-danger"
                      :disabled="!!o.invoice_id"
                      @click="deleteOrder(o)"
                      :title="o.invoice_id ? 'Pesanan sudah memiliki invoice' : 'Hapus Pesanan'"
                    >
                      🗑️
                    </button>
                    <button
                      v-if="!o.invoice_id"
                      class="btn btn-sm btn-accent"
                      @click="generateInvoice(o)"
                    >
                      🧾 Invoice
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Compact / Mobile Card List View -->
      <div class="compact-list">
        <div v-for="o in paginatedOrders" :key="'card-' + o.id" class="order-card">
          <div class="order-card-top">
            <div>
              <span class="code-col">{{ o.kode_pesanan }}</span>
              <span class="card-dot">•</span>
              <span class="name-col">{{ o.nama_pemesan }}</span>
            </div>
            <span v-if="o.nomor_invoice" class="inv-badge inv-done">✅ {{ o.nomor_invoice }}</span>
            <span v-else class="inv-badge inv-pending">Belum Invoice</span>
          </div>

          <div class="order-card-grid">
            <div>
              <span class="meta-label">Hari &amp; Tanggal:</span>
              <span class="meta-val">{{ getHariIndonesia(o.tanggal_pesanan) }}, {{ formatTanggalIndo(o.tanggal_pesanan) }}</span>
            </div>
            <div>
              <span class="meta-label">Jumlah Produk:</span>
              <span class="meta-val">{{ o.items.length }} produk ({{ o.items.reduce((s, i) => s + i.jumlah, 0) }} item)</span>
            </div>
            <div v-if="(o.biaya_tambahan || 0) > 0">
              <span class="meta-label">{{ o.keterangan_tambahan || 'Biaya Kardus' }}:</span>
              <span class="meta-val">{{ formatRupiah(o.biaya_tambahan || 0) }}</span>
            </div>
            <div>
              <span class="meta-label">Total Pesanan:</span>
              <span class="meta-val price-col">{{ formatRupiah(o.total) }}</span>
            </div>
          </div>

          <div v-if="o.catatan" class="note-sub" style="margin-bottom: 0.65rem;">📝 {{ o.catatan }}</div>

          <div class="order-card-actions">
            <button class="btn btn-sm btn-outline" @click="openDetailModal(o)">👁️ Detail</button>
            <button class="btn btn-sm btn-secondary" :disabled="!!o.invoice_id" @click="openEditModal(o)">✏️ Edit</button>
            <button class="btn btn-sm btn-danger-soft" :disabled="!!o.invoice_id" @click="deleteOrder(o)">🗑️ Hapus</button>
            <button v-if="!o.invoice_id" class="btn btn-sm btn-accent" @click="generateInvoice(o)">🧾 Buat Invoice</button>
          </div>
        </div>
      </div>

      <!-- Pagination -->
      <div class="pagination-card">
        <span class="page-info">
          Menampilkan {{ paginatedOrders.length }} dari {{ filteredOrders.length }} pesanan (Hal {{ currentPage }} / {{ totalPages }})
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
    </template>

    <!-- Modal Create / Edit Pesanan -->
    <div v-if="showModal" class="modal-overlay" @click.self="closeModal">
      <div class="modal-card modal-lg">
        <div class="modal-header">
          <h2>{{ editingId ? `✏️ Edit Pesanan (${form.kode_pesanan})` : '📝 Buat Pesanan Baru' }}</h2>
          <button class="close-btn" @click="closeModal">✕</button>
        </div>
        <form @submit.prevent="saveOrder" class="modal-body">
          <div class="form-row">
            <div class="form-group">
              <label>Nama Pemesan *</label>
              <input v-model="form.nama_pemesan" type="text" placeholder="Contoh: Budi" required />
            </div>
            <div class="form-group">
              <label>Tanggal Pesanan *</label>
              <input v-model="form.tanggal_pesanan" type="date" required />
            </div>
            <div class="form-group">
              <label>Hari (Otomatis)</label>
              <input :value="formHari" type="text" readonly class="readonly-input" />
            </div>
          </div>

          <div class="form-group">
            <label>Catatan (Opsional)</label>
            <input v-model="form.catatan" type="text" placeholder="Catatan tambahan pesanan..." />
          </div>

          <!-- Detail Produk Pesanan -->
          <div class="items-section">
            <div class="items-header">
              <h3>Detail Produk Pesanan</h3>
              <button type="button" class="btn btn-sm btn-outline" @click="addProductRow">+ Tambah Produk</button>
            </div>

            <div class="table-responsive">
              <table class="table inner-table">
                <thead>
                  <tr>
                    <th style="width:45px;">No.</th>
                    <th>Nama Produk</th>
                    <th class="text-right">Harga Satuan</th>
                    <th style="width:100px;">Jumlah</th>
                    <th class="text-right">Subtotal</th>
                    <th style="width:65px;text-align:center;">Hapus</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(item, idx) in form.items" :key="idx">
                    <td>{{ idx + 1 }}</td>
                    <td>
                      <select v-model.number="item.product_id" @change="onProductSelect(item)" class="table-select" required>
                        <option
                          v-for="prod in productStore.items"
                          :key="prod.id"
                          :value="prod.id"
                          :disabled="prod.status !== 'aktif' && prod.id !== item.product_id"
                        >
                          {{ prod.nama_produk }} ({{ prod.satuan }}){{ prod.status !== 'aktif' ? ' [Nonaktif]' : '' }}
                        </option>
                      </select>
                    </td>
                    <td class="text-right">{{ formatRupiah(item.harga) }}</td>
                    <td>
                      <input
                        v-model.number="item.jumlah"
                        type="number"
                        min="1"
                        class="qty-input"
                        @input="onJumlahChange(item)"
                        required
                      />
                    </td>
                    <td class="text-right price-col">{{ formatRupiah(item.subtotal) }}</td>
                    <td style="text-align:center;">
                      <button
                        type="button"
                        class="btn-icon btn-danger"
                        :disabled="form.items.length <= 1"
                        @click="removeProductRow(idx)"
                        title="Hapus Produk"
                      >
                        🗑️
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- Biaya Tambahan Kardus -->
            <div class="kardus-box">
              <label class="kardus-toggle">
                <input v-model="form.pakai_kardus" type="checkbox" />
                <span>📦 Tambah Biaya Kardus / Kemasan Tambahan</span>
              </label>

              <div v-if="form.pakai_kardus" class="kardus-inputs">
                <div class="form-group" style="margin-bottom: 0;">
                  <label>Keterangan Tambahan</label>
                  <input v-model="form.keterangan_tambahan" type="text" placeholder="Contoh: Biaya Kardus" />
                </div>
                <div class="form-group" style="margin-bottom: 0;">
                  <label>Harga Tambahan (Rp)</label>
                  <input v-model.number="form.biaya_tambahan" type="number" min="0" placeholder="5000" />
                </div>
              </div>
            </div>

            <div class="summary-breakdown">
              <div class="breakdown-row">
                <span>Subtotal Produk:</span>
                <span>{{ formatRupiah(subtotalProdukForm) }}</span>
              </div>
              <div v-if="biayaTambahanAktif > 0" class="breakdown-row">
                <span>{{ form.keterangan_tambahan || 'Biaya Kardus' }}:</span>
                <span>+ {{ formatRupiah(biayaTambahanAktif) }}</span>
              </div>
              <div class="total-bar">
                <span>Total Pesanan:</span>
                <span class="grand-total">{{ formatRupiah(totalPesananForm) }}</span>
              </div>
            </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" @click="closeModal">Batal</button>
            <button type="submit" class="btn btn-primary">
              {{ editingId ? 'Simpan Perubahan' : 'Simpan Pesanan' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal Detail Pesanan -->
    <div v-if="showDetailModal && selectedOrderDetail" class="modal-overlay" @click.self="showDetailModal = false">
      <div class="modal-card modal-lg">
        <div class="modal-header">
          <h2>📋 Detail Pesanan {{ selectedOrderDetail.kode_pesanan }}</h2>
          <button class="close-btn" @click="showDetailModal = false">✕</button>
        </div>
        <div class="modal-body">
          <div class="detail-meta">
            <div><strong>ID Pesanan:</strong> {{ selectedOrderDetail.kode_pesanan }}</div>
            <div><strong>Nama Pemesan:</strong> {{ selectedOrderDetail.nama_pemesan }}</div>
            <div><strong>Hari &amp; Tanggal:</strong> {{ getHariIndonesia(selectedOrderDetail.tanggal_pesanan) }}, {{ formatTanggalIndo(selectedOrderDetail.tanggal_pesanan) }}</div>
            <div>
              <strong>Status Invoice:</strong>
              <span v-if="selectedOrderDetail.nomor_invoice" class="inv-badge inv-done" style="margin-left: 0.4rem;">
                ✅ {{ selectedOrderDetail.nomor_invoice }}
              </span>
              <span v-else class="inv-badge inv-pending" style="margin-left: 0.4rem;">Belum Invoice</span>
            </div>
            <div v-if="selectedOrderDetail.catatan"><strong>Catatan:</strong> {{ selectedOrderDetail.catatan }}</div>
          </div>

          <div class="table-responsive">
            <table class="table inner-table">
              <thead>
                <tr>
                  <th>No.</th>
                  <th>Nama Produk</th>
                  <th class="text-right">Harga Satuan</th>
                  <th class="text-center">Jumlah</th>
                  <th class="text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(it, idx) in selectedOrderDetail.items" :key="idx">
                  <td>{{ idx + 1 }}</td>
                  <td>{{ it.nama_produk }}</td>
                  <td class="text-right">{{ formatRupiah(it.harga) }}</td>
                  <td class="text-center">{{ it.jumlah }}</td>
                  <td class="text-right price-col">{{ formatRupiah(it.subtotal) }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="summary-breakdown" style="margin-top: 1rem;">
            <div class="breakdown-row">
              <span>Subtotal Produk:</span>
              <span>{{ formatRupiah(selectedOrderDetail.items.reduce((s, i) => s + i.subtotal, 0)) }}</span>
            </div>
            <div v-if="(selectedOrderDetail.biaya_tambahan || 0) > 0" class="breakdown-row">
              <span>{{ selectedOrderDetail.keterangan_tambahan || 'Biaya Kardus / Tambahan' }}:</span>
              <span>+ {{ formatRupiah(selectedOrderDetail.biaya_tambahan || 0) }}</span>
            </div>
            <div class="total-bar">
              <span>Total Pesanan:</span>
              <span class="grand-total">{{ formatRupiah(selectedOrderDetail.total) }}</span>
            </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" @click="showDetailModal = false">Tutup</button>
            <button
              v-if="!selectedOrderDetail.invoice_id"
              type="button"
              class="btn btn-accent"
              @click="generateInvoice(selectedOrderDetail)"
            >
              🧾 Buat Invoice
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.module-container { width: 100%; color: #1e293b; }

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.25rem;
  flex-wrap: wrap;
  gap: 1rem;
}

.page-header h1 { margin: 0; color: #1e293b; font-size: clamp(1.35rem, 4vw, 1.75rem); }
.subtitle { margin: 0.25rem 0 0; color: #64748b; font-size: 0.9rem; }

.controls-card {
  display: flex;
  gap: 0.75rem;
  background: white;
  padding: 1rem;
  border-radius: 14px;
  border: 1px solid #e2e8f0;
  margin-bottom: 1.25rem;
}

.search-input {
  flex: 1;
  padding: 0.65rem 0.9rem;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  font-size: 0.9rem;
}

.table-card {
  background: white;
  border-radius: 16px;
  border: 1px solid #e2e8f0;
  overflow: hidden;
  box-shadow: 0 4px 14px rgba(15, 23, 42, 0.04);
}

.table-responsive { overflow-x: auto; }
.table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }

.table th {
  background: #f8fafc;
  padding: 0.8rem 0.9rem;
  text-align: left;
  font-weight: 600;
  color: #475569;
  border-bottom: 1px solid #e2e8f0;
}

.table td { padding: 0.8rem 0.9rem; border-bottom: 1px solid #f1f5f9; vertical-align: middle; color: #1e293b; }

.text-right { text-align: right !important; }
.text-center { text-align: center !important; }
.code-col { font-weight: 700; color: #4338ca; white-space: nowrap; }
.name-col { font-weight: 700; color: #0f172a; }
.note-sub { font-size: 0.78rem; color: #64748b; }
.extra-sub { font-size: 0.76rem; color: #d97706; font-weight: 600; margin-top: 0.15rem; }
.price-col { font-weight: 700; color: #0f172a; white-space: nowrap; }

.link-btn {
  background: none;
  border: none;
  color: #4338ca;
  font-weight: 700;
  cursor: pointer;
  padding: 0;
  text-decoration: underline;
}

.inv-badge {
  padding: 0.25rem 0.65rem;
  border-radius: 999px;
  font-size: 0.76rem;
  font-weight: 700;
  white-space: nowrap;
  display: inline-block;
}
.inv-done { background: #dcfce7; color: #166534; }
.inv-pending { background: #fef3c7; color: #92400e; }

.action-group { display: flex; gap: 0.35rem; justify-content: flex-end; align-items: center; }

.btn-icon {
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 0.35rem 0.55rem;
  cursor: pointer;
}
.btn-icon:hover:not(:disabled) { background: #e2e8f0; }
.btn-icon:disabled { opacity: 0.4; cursor: not-allowed; }
.btn-danger:hover:not(:disabled) { background: #fee2e2; border-color: #fca5a5; }

/* Compact Card View */
.compact-list { display: none; flex-direction: column; gap: 0.85rem; }
.order-card {
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 1rem;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
}
.order-card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
  border-bottom: 1px solid #f1f5f9;
  padding-bottom: 0.65rem;
  margin-bottom: 0.65rem;
  flex-wrap: wrap;
}
.card-dot { margin: 0 0.4rem; color: #cbd5e1; }
.order-card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 0.5rem;
  margin-bottom: 0.75rem;
  font-size: 0.86rem;
}
.meta-label { color: #64748b; margin-right: 0.35rem; }
.meta-val { color: #0f172a; font-weight: 600; }
.order-card-actions {
  display: flex;
  gap: 0.4rem;
  flex-wrap: wrap;
  border-top: 1px solid #f1f5f9;
  padding-top: 0.7rem;
}

.pagination-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.85rem 1rem;
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  margin-top: 0.85rem;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.page-info { font-size: 0.82rem; color: #64748b; }
.page-buttons { display: flex; gap: 0.3rem; flex-wrap: wrap; }
.btn-page {
  padding: 0.35rem 0.65rem;
  border: 1px solid #cbd5e1;
  background: white;
  border-radius: 6px;
  font-size: 0.8rem;
  cursor: pointer;
}
.btn-page.active { background: #4338ca; color: white; border-color: #4338ca; }
.btn-page:disabled { opacity: 0.5; cursor: not-allowed; }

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
.btn:disabled { opacity: 0.45; cursor: not-allowed; }
.btn-primary { background: #4338ca; color: white; }
.btn-primary:hover:not(:disabled) { background: #3730a3; }
.btn-secondary { background: #f1f5f9; color: #475569; }
.btn-danger-soft { background: #fee2e2; color: #b91c1c; }
.btn-accent { background: #059669; color: white; }
.btn-accent:hover:not(:disabled) { background: #047857; }
.btn-outline { background: white; border: 1px solid #4338ca; color: #4338ca; }
.btn-outline:hover { background: #eef2ff; }
.btn-sm { padding: 0.4rem 0.75rem; font-size: 0.8rem; }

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
  max-width: 560px;
  max-height: 92vh;
  overflow-y: auto;
  box-shadow: 0 20px 40px rgba(15, 23, 42, 0.2);
}

.modal-lg { max-width: 820px; }

.modal-header {
  padding: 1.15rem 1.4rem;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.modal-header h2 { margin: 0; font-size: 1.15rem; color: #0f172a; }
.close-btn { background: none; border: none; font-size: 1.2rem; cursor: pointer; color: #64748b; }

.modal-body { padding: 1.4rem; color: #1e293b; }

.form-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 0.85rem;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  margin-bottom: 1rem;
}
.form-group label { font-size: 0.85rem; font-weight: 600; color: #334155; }
.form-group input, .form-group select {
  padding: 0.65rem 0.85rem;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  font-size: 0.9rem;
}
.readonly-input { background: #f8fafc; color: #475569; font-weight: 600; }

.items-section {
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 1rem;
  background: #f8fafc;
  margin-bottom: 1rem;
}

.items-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.75rem;
}
.items-header h3 { margin: 0; font-size: 1rem; color: #1e293b; }

.inner-table { background: white; border-radius: 10px; overflow: hidden; }
.table-select {
  width: 100%;
  min-width: 170px;
  padding: 0.45rem 0.6rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
}
.qty-input {
  width: 75px;
  padding: 0.45rem 0.6rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  text-align: center;
}

.kardus-box {
  margin-top: 1rem;
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 0.85rem 1rem;
}

.kardus-toggle {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-weight: 600;
  color: #1e293b;
  cursor: pointer;
}

.kardus-inputs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.85rem;
  margin-top: 0.85rem;
}

.summary-breakdown {
  margin-top: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.breakdown-row {
  display: flex;
  justify-content: flex-end;
  gap: 1.5rem;
  font-size: 0.9rem;
  color: #475569;
}

.total-bar {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 1rem;
  margin-top: 0.35rem;
  padding-top: 0.7rem;
  border-top: 2px dashed #cbd5e1;
  font-size: 1.05rem;
  font-weight: 600;
  color: #1e293b;
}

.grand-total { font-size: 1.3rem; font-weight: 800; color: #4338ca; }

.detail-meta {
  display: grid;
  gap: 0.4rem;
  background: #f8fafc;
  padding: 1rem;
  border-radius: 10px;
  margin-bottom: 1rem;
  font-size: 0.9rem;
  color: #1e293b;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.65rem;
  margin-top: 1rem;
}

@media (max-width: 1024px) {
  .desktop-table { display: none; }
  .compact-list { display: flex; }
}

@media (max-width: 600px) {
  .kardus-inputs { grid-template-columns: 1fr; }
}
</style>
