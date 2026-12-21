<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useInvoiceStore, type Invoice } from '../stores/invoice'
import { useOrderStore } from '../stores/order'
import { Capacitor } from '@capacitor/core'
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

const invoiceStore = useInvoiceStore()
const orderStore = useOrderStore()

const selectedOrderId = ref<number>(0)
const tanggalInvoiceInput = ref(new Date().toISOString().split('T')[0])

const searchQuery = ref('')
const filterTanggal = ref('')
const currentPage = ref(1)
const pageSize = 10

const selectedInvoice = ref<Invoice | null>(null)
const showDetailModal = ref(false)
const downloadingPdf = ref(false)
const printingInv = ref(false)

onMounted(async () => {
  await Promise.all([
    invoiceStore.fetchInvoices(),
    orderStore.fetchOrders()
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

const selectedItemsTotalQty = computed(() => {
  if (!selectedInvoice.value?.items) return 0
  return selectedInvoice.value.items.reduce((sum, it) => sum + Number(it.jumlah || 0), 0)
})

const selectedItemsSubtotal = computed(() => {
  if (!selectedInvoice.value?.items) return 0
  return selectedInvoice.value.items.reduce((sum, it) => sum + Number(it.subtotal || 0), 0)
})

const logoFallbackVisible = ref(false)
watch(selectedInvoice, () => {
  logoFallbackVisible.value = false
})

const filteredInvoices = computed(() => {
  const q = searchQuery.value.toLowerCase().trim()
  return invoiceStore.items.filter((inv) => {
    const matchSearch =
      !q ||
      inv.nomor_invoice.toLowerCase().includes(q) ||
      (inv.nama_pemesan && inv.nama_pemesan.toLowerCase().includes(q)) ||
      (inv.kode_pesanan && inv.kode_pesanan.toLowerCase().includes(q))
    const matchDate = !filterTanggal.value || inv.tanggal_invoice === filterTanggal.value
    return matchSearch && matchDate
  })
})

const totalPages = computed(() => Math.max(1, Math.ceil(filteredInvoices.value.length / pageSize)))

const paginatedInvoices = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return filteredInvoices.value.slice(start, start + pageSize)
})

watch([searchQuery, filterTanggal], () => {
  currentPage.value = 1
})

const handleGenerateInvoice = async () => {
  if (!selectedOrderId.value) {
    alert('Silakan pilih pesanan yang akan dibuatkan invoice')
    return
  }
  try {
    const inv = await invoiceStore.generateInvoice(selectedOrderId.value, tanggalInvoiceInput.value)
    await orderStore.fetchOrders()
    selectedOrderId.value = 0
    alert(`Invoice ${inv.nomor_invoice} berhasil dibuat!`)
    openDetail(inv)
  } catch (err) {
    alert('Error: ' + (err instanceof Error ? err.message : 'Gagal membuat invoice'))
  }
}

const openDetail = (inv: Invoice) => {
  selectedInvoice.value = inv
  showDetailModal.value = true
}

const closeDetail = () => {
  showDetailModal.value = false
  selectedInvoice.value = null
}

const buildMobileInvoiceHtml = (inv: Invoice) => {
  const items = inv.items || []
  const totalQty = items.reduce((s, it) => s + Number(it.jumlah || 0), 0)
  const itemsSub = items.reduce((s, it) => s + Number(it.subtotal || 0), 0)
  const extra = Number(inv.biaya_tambahan || 0)
  const rows = items
    .map(
      (it, i) =>
        `<tr><td style="text-align:center;color:#475569">${i + 1}</td><td style="font-weight:600;color:#172D4D">${it.nama_produk}</td><td style="text-align:right;color:#334155">${formatRupiah(it.harga)}</td><td style="text-align:center;color:#334155">${it.jumlah}</td><td style="text-align:right;font-weight:700;color:#172D4D">${formatRupiah(it.subtotal)}</td></tr>`
    )
    .join('')

  return `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${inv.nomor_invoice} - ICAH's Homemade</title><style>@page{size:A4 portrait;margin:14mm}body{font-family:Arial,sans-serif;padding:20px 24px;color:#1e293b;background:#fff}table{width:100%;border-collapse:collapse;margin:16px 0}th{background:#172D4D;color:#fff;padding:10px;text-align:left;font-size:12px}td{padding:10px;border-bottom:1px solid #e2e8f0;font-size:13px}.box{background:#f4f6f9;padding:12px 16px;border-radius:8px;border:1px solid #e2e8f0}</style></head><body><div style="display:flex;justify-content:space-between;border-bottom:3px solid #172D4D;padding-bottom:14px;margin-bottom:18px"><div><h2 style="margin:0;color:#172D4D">ICAH's Homemade</h2><p style="margin:2px 0 0;color:#64748b;font-size:12px">Homemade Quality &amp; Freshly Made</p></div><div style="text-align:right"><h1 style="margin:0;color:#172D4D;letter-spacing:2px">INVOICE</h1><div style="font-size:12px"><b>No. Invoice:</b> ${inv.nomor_invoice}<br/><b>Tanggal Invoice:</b> ${formatTanggalIndo(inv.tanggal_invoice)}<br/><b>ID Pesanan:</b> ${inv.kode_pesanan}</div></div></div><div class="box" style="display:flex;justify-content:space-between;margin-bottom:18px"><div><b>Nama Pemesan:</b> ${inv.nama_pemesan}<br/><b>ID Pesanan:</b> ${inv.kode_pesanan}</div><div style="text-align:right"><b>Hari Pesanan:</b> ${getHariIndonesia(inv.tanggal_pesanan)}<br/><b>Tanggal Pesanan:</b> ${formatTanggalIndo(inv.tanggal_pesanan)}</div></div><table><thead><tr><th>No.</th><th>Nama Produk</th><th style="text-align:right">Harga Satuan</th><th style="text-align:center">Jumlah Item</th><th style="text-align:right">Subtotal</th></tr></thead><tbody>${rows}</tbody></table><div class="box" style="width:290px;margin-left:auto"><div style="display:flex;justify-content:space-between;margin-bottom:6px"><span>Total Jumlah Item</span><b>${totalQty} item</b></div><div style="display:flex;justify-content:space-between;margin-bottom:6px"><span>Subtotal Produk</span><b>${formatRupiah(itemsSub)}</b></div>${extra > 0 ? `<div style="display:flex;justify-content:space-between;margin-bottom:6px"><span>${inv.keterangan_tambahan || 'Biaya Kardus / Tambahan'}</span><b>${formatRupiah(extra)}</b></div>` : ''}<div style="display:flex;justify-content:space-between;border-top:2px solid #172D4D;padding-top:8px;font-weight:800;color:#172D4D;font-size:15px"><span>Total Seluruh Pesanan</span><span>${formatRupiah(inv.total)}</span></div></div><div class="box" style="margin-top:16px;border-left:4px solid #172D4D"><b>Catatan:</b> ${inv.catatan || '-'}</div><p style="text-align:center;color:#64748b;font-size:12px;margin-top:28px;font-style:italic">Terima kasih telah memesan di ICAH's Homemade. Made with Love.</p></body></html>`
}

const printInvoice = async (inv?: Invoice | null) => {
  const target = inv || selectedInvoice.value
  if (!target?.id) return

  printingInv.value = true
  try {
    const res = await invoiceStore.printInvoice(target.id)
    if (res?.success) {
      return
    }
    if (res?.fallbackPrint) {
      if (!showDetailModal.value) {
        selectedInvoice.value = target
        showDetailModal.value = true
      }
      setTimeout(() => window.print(), 200)
    } else if (res?.message && res.message !== 'Pencetakan dibatalkan') {
      alert('Gagal mencetak: ' + res.message)
    }
  } finally {
    printingInv.value = false
  }
}

const downloadPdf = async (inv: Invoice) => {
  if (!inv.id) return
  downloadingPdf.value = true
  try {
    const res = await invoiceStore.downloadPdf(inv.id)
    if (res?.success) {
      alert(`PDF berhasil disimpan di:\n${res.filePath}`)
      return
    }
    if (res?.fallbackPrint) {
      const platform = Capacitor.getPlatform()
      if (platform !== 'web') {
        const html = buildMobileInvoiceHtml(inv)
        const filename = `${inv.nomor_invoice}.html`
        const writeResult = await Filesystem.writeFile({
          path: filename,
          data: html,
          directory: Directory.Documents,
          encoding: Encoding.UTF8
        })
        await Share.share({
          title: `Invoice ${inv.nomor_invoice}`,
          text: `Invoice ${inv.nomor_invoice} - ${inv.nama_pemesan}`,
          url: writeResult.uri,
          dialogTitle: 'Simpan / Bagikan Invoice'
        })
        return
      }
      if (!showDetailModal.value) {
        selectedInvoice.value = inv
        showDetailModal.value = true
      }
      setTimeout(() => window.print(), 200)
    } else if (!res?.canceled) {
      alert('Gagal mengunduh PDF: ' + (res?.message || 'Unknown error'))
    }
  } catch (err) {
    alert('Gagal mengunduh invoice: ' + (err instanceof Error ? err.message : 'Unknown error'))
  } finally {
    downloadingPdf.value = false
  }
}
</script>

<template>
  <div class="module-container">
    <div class="no-print">
      <div class="page-header">
        <div>
          <h1>📄 Invoice</h1>
          <p class="subtitle">Generate, lihat detail, cetak, dan download PDF tagihan berdasarkan pesanan</p>
        </div>
      </div>

      <!-- Generate Invoice Box -->
      <div class="generate-card">
        <h3>⚡ Generate Invoice dari Pesanan</h3>
        <div class="generate-row">
          <select v-model.number="selectedOrderId" class="order-select">
            <option :value="0" disabled>-- Pilih Pesanan (yang belum memiliki invoice) --</option>
            <option v-for="o in orderStore.ordersWithoutInvoice" :key="o.id" :value="o.id">
              {{ o.kode_pesanan }} - {{ o.nama_pemesan }} ({{ formatTanggalIndo(o.tanggal_pesanan) }} | {{ formatRupiah(o.total) }})
            </option>
          </select>
          <input v-model="tanggalInvoiceInput" type="date" class="date-input" />
          <button
            class="btn btn-primary"
            :disabled="!selectedOrderId"
            @click="handleGenerateInvoice"
          >
            + Generate Invoice
          </button>
        </div>
        <p v-if="orderStore.ordersWithoutInvoice.length === 0" class="hint-text">
          Semua pesanan yang ada sudah memiliki invoice. Buat pesanan baru di menu Pesanan terlebih dahulu.
        </p>
      </div>

      <!-- Search & Filter -->
      <div class="controls-card">
        <input
          v-model="searchQuery"
          type="text"
          placeholder="🔍 Cari nomor invoice (INV-...) atau nama pemesan..."
          class="search-input"
        />
        <input v-model="filterTanggal" type="date" class="date-input" title="Filter tanggal invoice" />
        <button v-if="filterTanggal" class="btn btn-secondary btn-sm" @click="filterTanggal = ''">Reset Tanggal</button>
      </div>

      <div v-if="invoiceStore.loading" class="state-box">Memuat data invoice...</div>
      <div v-else-if="invoiceStore.error" class="error-box">{{ invoiceStore.error }}</div>
      <div v-else-if="filteredInvoices.length === 0" class="state-box">
        Belum ada invoice yang sesuai.
      </div>

      <template v-else>
        <!-- Desktop Table View (wide screens) -->
        <div class="table-card desktop-table">
          <div class="table-responsive">
            <table class="table">
              <thead>
                <tr>
                  <th>Nomor Invoice</th>
                  <th>ID Pesanan</th>
                  <th>Nama Pemesan</th>
                  <th>Tanggal Pesanan</th>
                  <th>Tanggal Invoice</th>
                  <th class="text-right">Total</th>
                  <th class="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="inv in paginatedInvoices" :key="inv.id">
                  <td class="code-col">{{ inv.nomor_invoice }}</td>
                  <td>{{ inv.kode_pesanan }}</td>
                  <td class="name-col">{{ inv.nama_pemesan }}</td>
                  <td>{{ getHariIndonesia(inv.tanggal_pesanan) }}, {{ formatTanggalIndo(inv.tanggal_pesanan) }}</td>
                  <td>{{ formatTanggalIndo(inv.tanggal_invoice) }}</td>
                  <td class="text-right price-col">{{ formatRupiah(inv.total) }}</td>
                  <td class="text-right">
                    <div class="action-group">
                      <button class="btn btn-sm btn-outline" @click="openDetail(inv)">👁️ Detail</button>
                      <button class="btn btn-sm btn-secondary" :disabled="printingInv" @click="printInvoice(inv)">🖨️ Cetak</button>
                      <button class="btn btn-sm btn-primary" :disabled="downloadingPdf" @click="downloadPdf(inv)">⬇️ PDF</button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Compact / Mobile Card List View -->
        <div class="compact-list">
          <div v-for="inv in paginatedInvoices" :key="'inv-card-' + inv.id" class="inv-card">
            <div class="inv-card-top">
              <div>
                <span class="code-col">{{ inv.nomor_invoice }}</span>
                <span class="card-dot">•</span>
                <span class="name-col">{{ inv.nama_pemesan }}</span>
              </div>
              <span class="price-col">{{ formatRupiah(inv.total) }}</span>
            </div>

            <div class="inv-card-grid">
              <div>
                <span class="meta-label">ID Pesanan:</span>
                <span class="meta-val">{{ inv.kode_pesanan }}</span>
              </div>
              <div>
                <span class="meta-label">Tanggal Pesanan:</span>
                <span class="meta-val">{{ getHariIndonesia(inv.tanggal_pesanan) }}, {{ formatTanggalIndo(inv.tanggal_pesanan) }}</span>
              </div>
              <div>
                <span class="meta-label">Tanggal Invoice:</span>
                <span class="meta-val">{{ formatTanggalIndo(inv.tanggal_invoice) }}</span>
              </div>
              <div v-if="(inv.biaya_tambahan || 0) > 0">
                <span class="meta-label">{{ inv.keterangan_tambahan || 'Biaya Kardus' }}:</span>
                <span class="meta-val">{{ formatRupiah(inv.biaya_tambahan || 0) }}</span>
              </div>
            </div>

            <div class="inv-card-actions">
              <button class="btn btn-sm btn-outline" @click="openDetail(inv)">👁️ Detail</button>
              <button class="btn btn-sm btn-secondary" :disabled="printingInv" @click="printInvoice(inv)">🖨️ Cetak</button>
              <button class="btn btn-sm btn-primary" :disabled="downloadingPdf" @click="downloadPdf(inv)">⬇️ Download PDF</button>
            </div>
          </div>
        </div>

        <!-- Pagination -->
        <div class="pagination-card">
          <span class="page-info">
            Menampilkan {{ paginatedInvoices.length }} dari {{ filteredInvoices.length }} invoice (Hal {{ currentPage }} / {{ totalPages }})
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
    </div>

    <!-- Printable Invoice Detail Modal -->
    <div v-if="showDetailModal && selectedInvoice" class="modal-overlay" @click.self="closeDetail">
      <div class="modal-card modal-lg">
        <div class="modal-header no-print">
          <h2>Detail Tagihan ({{ selectedInvoice.nomor_invoice }})</h2>
          <div class="modal-header-actions">
            <button class="btn btn-sm btn-outline" :disabled="printingInv" @click="printInvoice(selectedInvoice)">
              🖨️ Cetak Invoice
            </button>
            <button class="btn btn-sm btn-primary" :disabled="downloadingPdf" @click="downloadPdf(selectedInvoice)">
              ⬇️ Download PDF
            </button>
            <button class="close-btn" @click="closeDetail">✕</button>
          </div>
        </div>

        <!-- Printable Invoice Sheet (A4 Portrait - ICAH's Homemade) -->
        <div class="invoice-sheet" id="printable-invoice">
          <div class="inv-header">
            <div class="inv-brand-wrap">
              <img
                v-if="!logoFallbackVisible"
                src="https://chatgpt.com/s/m_6b290ebadd50819189fd60c304301086"
                alt="ICAH's Homemade Logo"
                class="inv-brand-logo"
                @error="logoFallbackVisible = true"
              />
              <div v-else class="inv-brand-fallback">IH</div>
              <div>
                <h2 class="inv-brand-name">ICAH's Homemade</h2>
                <p class="inv-brand-tagline">Homemade Quality &amp; Freshly Made</p>
              </div>
            </div>
            <div class="inv-right">
              <h1 class="inv-title">INVOICE</h1>
              <div class="inv-meta">
                <div><strong>No. Invoice:</strong> {{ selectedInvoice.nomor_invoice }}</div>
                <div><strong>Tanggal Invoice:</strong> {{ formatTanggalIndo(selectedInvoice.tanggal_invoice) }}</div>
                <div><strong>ID Pesanan:</strong> {{ selectedInvoice.kode_pesanan }}</div>
              </div>
            </div>
          </div>

          <div class="inv-info-box">
            <div>
              <p><strong>Nama Pemesan:</strong> {{ selectedInvoice.nama_pemesan }}</p>
              <p><strong>ID Pesanan:</strong> {{ selectedInvoice.kode_pesanan }}</p>
            </div>
            <div class="text-right">
              <p><strong>Hari Pesanan:</strong> {{ getHariIndonesia(selectedInvoice.tanggal_pesanan) }}</p>
              <p><strong>Tanggal Pesanan:</strong> {{ formatTanggalIndo(selectedInvoice.tanggal_pesanan) }}</p>
            </div>
          </div>

          <h4 class="inv-section-title">Detail Pesanan</h4>
          <div class="table-responsive">
            <table class="inv-table">
              <thead>
                <tr>
                  <th style="width:45px;text-align:center;">No.</th>
                  <th>Nama Produk</th>
                  <th class="text-right">Harga Satuan</th>
                  <th class="text-center" style="width:100px;">Jumlah Item</th>
                  <th class="text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(item, idx) in selectedInvoice.items" :key="idx">
                  <td class="text-center">{{ idx + 1 }}</td>
                  <td class="inv-prod-name">{{ item.nama_produk }}</td>
                  <td class="text-right">{{ formatRupiah(item.harga) }}</td>
                  <td class="text-center">{{ item.jumlah }}</td>
                  <td class="text-right fw-bold inv-navy">{{ formatRupiah(item.subtotal) }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="inv-summary">
            <div class="inv-summary-box">
              <div class="inv-sum-row">
                <span>Total Jumlah Item</span>
                <strong>{{ selectedItemsTotalQty }} item</strong>
              </div>
              <div class="inv-sum-row">
                <span>Subtotal Produk</span>
                <strong>{{ formatRupiah(selectedItemsSubtotal) }}</strong>
              </div>
              <div v-if="(selectedInvoice.biaya_tambahan || 0) > 0" class="inv-sum-row">
                <span>{{ selectedInvoice.keterangan_tambahan || 'Biaya Kardus / Tambahan' }}</span>
                <strong>{{ formatRupiah(selectedInvoice.biaya_tambahan || 0) }}</strong>
              </div>
              <div class="inv-grand-total">
                <span>Total Seluruh Pesanan</span>
                <span>{{ formatRupiah(selectedInvoice.total) }}</span>
              </div>
            </div>
          </div>

          <div class="inv-notes">
            <strong>Catatan:</strong> {{ selectedInvoice.catatan || '-' }}
          </div>

          <div class="inv-footer">
            Terima kasih telah memesan di ICAH's Homemade. Made with Love.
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
}
.page-header h1 { margin: 0; color: #1e293b; font-size: clamp(1.35rem, 4vw, 1.75rem); }
.subtitle { margin: 0.25rem 0 0; color: #64748b; font-size: 0.9rem; }

.generate-card {
  background: linear-gradient(135deg, #eef2ff 0%, #f8fafc 100%);
  border: 1px solid #c7d2fe;
  border-radius: 16px;
  padding: 1.2rem;
  margin-bottom: 1.25rem;
}
.generate-card h3 { margin: 0 0 0.85rem; color: #312e81; font-size: 1rem; }

.generate-row {
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
  align-items: center;
}

.order-select {
  flex: 1;
  min-width: 240px;
  padding: 0.65rem 0.9rem;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  background: white;
  font-size: 0.9rem;
}

.date-input {
  padding: 0.65rem 0.9rem;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  background: white;
  font-size: 0.9rem;
}

.hint-text { margin: 0.6rem 0 0; font-size: 0.82rem; color: #64748b; }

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
  padding: 0.85rem 0.9rem;
  text-align: left;
  font-weight: 600;
  color: #475569;
  border-bottom: 1px solid #e2e8f0;
}
.table td { padding: 0.85rem 0.9rem; border-bottom: 1px solid #f1f5f9; vertical-align: middle; color: #1e293b; }

.text-right { text-align: right !important; }
.text-center { text-align: center !important; }
.fw-bold { font-weight: 700; }
.code-col { font-weight: 700; color: #4338ca; white-space: nowrap; }
.name-col { font-weight: 700; color: #0f172a; }
.price-col { font-weight: 700; color: #059669; white-space: nowrap; }

.action-group { display: flex; gap: 0.35rem; justify-content: flex-end; }

/* Compact Card View */
.compact-list { display: none; flex-direction: column; gap: 0.85rem; }
.inv-card {
  background: white;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 1rem;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
}
.inv-card-top {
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
.inv-card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 0.5rem;
  margin-bottom: 0.75rem;
  font-size: 0.86rem;
}
.meta-label { color: #64748b; margin-right: 0.35rem; }
.meta-val { color: #0f172a; font-weight: 600; }
.inv-card-actions {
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
.btn:disabled { opacity: 0.5; cursor: not-allowed; }
.btn-primary { background: #4338ca; color: white; }
.btn-primary:hover:not(:disabled) { background: #3730a3; }
.btn-secondary { background: #f1f5f9; color: #475569; }
.btn-outline { background: white; border: 1px solid #4338ca; color: #4338ca; }
.btn-outline:hover { background: #eef2ff; }
.btn-sm { padding: 0.4rem 0.8rem; font-size: 0.8rem; }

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
  border-radius: 18px;
  width: 100%;
  max-width: 820px;
  max-height: 92vh;
  overflow-y: auto;
  box-shadow: 0 20px 40px rgba(15, 23, 42, 0.2);
}

.modal-header {
  padding: 1.1rem 1.4rem;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem;
}
.modal-header h2 { margin: 0; font-size: 1.1rem; color: #0f172a; }
.modal-header-actions { display: flex; gap: 0.5rem; align-items: center; }
.close-btn { background: none; border: none; font-size: 1.2rem; cursor: pointer; color: #64748b; margin-left: 0.5rem; }

/* Invoice Sheet - ICAH's Homemade A4 Portrait Navy */
.invoice-sheet {
  padding: 2rem;
  background: #ffffff;
  color: #1e293b;
  max-width: 794px;
  margin: 0 auto;
}

.inv-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  border-bottom: 3px solid #172D4D;
  padding-bottom: 1.1rem;
  margin-bottom: 1.5rem;
  flex-wrap: wrap;
  gap: 1rem;
}

.inv-brand-wrap {
  display: flex;
  align-items: center;
  gap: 0.9rem;
}

.inv-brand-logo {
  width: 56px;
  height: 56px;
  border-radius: 12px;
  object-fit: cover;
  border: 1px solid #e2e8f0;
  background: #f4f6f9;
}

.inv-brand-fallback {
  width: 56px;
  height: 56px;
  border-radius: 12px;
  background: #172D4D;
  color: #ffffff;
  font-weight: 800;
  font-size: 1.25rem;
  display: flex;
  align-items: center;
  justify-content: center;
  letter-spacing: 1px;
}

.inv-brand-name {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 800;
  color: #172D4D;
}

.inv-brand-tagline {
  margin: 0.15rem 0 0;
  font-size: 0.8rem;
  color: #64748b;
}

.inv-right {
  text-align: right;
}

.inv-title {
  margin: 0 0 0.35rem;
  font-size: 1.85rem;
  font-weight: 800;
  color: #172D4D;
  letter-spacing: 3px;
}

.inv-meta { text-align: right; line-height: 1.65; font-size: 0.85rem; color: #334155; }

.inv-info-box {
  display: flex;
  justify-content: space-between;
  background: #f4f6f9;
  padding: 1rem 1.25rem;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  margin-bottom: 1.5rem;
  flex-wrap: wrap;
  gap: 1rem;
  color: #1e293b;
}
.inv-info-box p { margin: 0.25rem 0; font-size: 0.9rem; color: #1e293b; }

.inv-section-title {
  margin: 0 0 0.75rem;
  font-size: 0.9rem;
  font-weight: 700;
  text-transform: uppercase;
  color: #172D4D;
  letter-spacing: 0.8px;
}

.inv-table { width: 100%; border-collapse: collapse; margin-bottom: 1.5rem; font-size: 0.9rem; }
.inv-table th { background: #172D4D; color: #ffffff; padding: 0.75rem 0.9rem; text-align: left; }
.inv-table td { padding: 0.75rem 0.9rem; border-bottom: 1px solid #e2e8f0; color: #334155; }
.inv-table tbody tr:nth-child(even) td { background: #f8fafc; }
.inv-prod-name { font-weight: 600; color: #172D4D !important; }
.inv-navy { color: #172D4D !important; }

.inv-summary { display: flex; justify-content: flex-end; }
.inv-summary-box {
  width: 310px;
  background: #f4f6f9;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 1rem;
  color: #1e293b;
}
.inv-sum-row { display: flex; justify-content: space-between; margin-bottom: 0.6rem; font-size: 0.9rem; color: #334155; }
.inv-grand-total {
  display: flex;
  justify-content: space-between;
  border-top: 2px solid #172D4D;
  padding-top: 0.65rem;
  margin-top: 0.5rem;
  font-size: 1.08rem;
  font-weight: 800;
  color: #172D4D;
}

.inv-notes {
  margin-top: 1.5rem;
  background: #f4f6f9;
  border: 1px solid #e2e8f0;
  border-left: 4px solid #172D4D;
  padding: 0.85rem 1rem;
  border-radius: 6px;
  font-size: 0.85rem;
  color: #334155;
}

.inv-footer {
  margin-top: 2rem;
  padding-top: 1rem;
  border-top: 1px solid #e2e8f0;
  text-align: center;
  font-size: 0.85rem;
  color: #64748b;
  font-style: italic;
}

@media (max-width: 1024px) {
  .desktop-table { display: none; }
  .compact-list { display: flex; }
}

@media print {
  .no-print { display: none !important; }
  .modal-overlay {
    position: static !important;
    background: none !important;
    padding: 0 !important;
    display: block !important;
  }
  .modal-card {
    box-shadow: none !important;
    max-width: 100% !important;
    max-height: none !important;
    overflow: visible !important;
  }
  .invoice-sheet { padding: 0 !important; }
}
</style>
