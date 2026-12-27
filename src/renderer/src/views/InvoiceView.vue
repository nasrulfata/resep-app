<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useInvoiceStore, type Invoice } from '../stores/invoice'
import { usePesananStore } from '../stores/pesanan'
import { Capacitor } from '@capacitor/core'
import { Filesystem, Directory } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import icahLogo from '../assets/icah-logo.png'
import { generateInvoicePdfBytes, uint8ArrayToBase64 } from '../utils/invoicePdf'
import PageHeader from '../components/ui/PageHeader.vue'
import AppModal from '../components/ui/AppModal.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import PaginationBar from '../components/ui/PaginationBar.vue'

const invoiceStore = useInvoiceStore()
const pesananStore = usePesananStore()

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
const logoFallbackVisible = ref(false)

onMounted(async () => {
  await Promise.all([
    invoiceStore.fetchInvoices(),
    pesananStore.fetchPesanan()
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

const selectedItemsTotalQty = computed(() => {
  if (!selectedInvoice.value?.items) return 0
  return selectedInvoice.value.items.reduce((sum, it) => sum + Number(it.jumlah || 0), 0)
})

const selectedItemsSubtotal = computed(() => {
  if (!selectedInvoice.value?.items) return 0
  return selectedInvoice.value.items.reduce((sum, it) => sum + Number(it.subtotal || 0), 0)
})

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
    await pesananStore.fetchPesanan()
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

const printInvoice = async (inv?: Invoice | null) => {
  const target = inv || selectedInvoice.value
  if (!target?.id) return

  printingInv.value = true
  try {
    const res = await invoiceStore.printInvoice(target.id)
    if (res?.success) return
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
      const pdfBytes = await generateInvoicePdfBytes(inv, icahLogo)
      const filename = `${inv.nomor_invoice}.pdf`
      const platform = Capacitor.getPlatform()
      if (platform !== 'web') {
        const base64Pdf = uint8ArrayToBase64(pdfBytes)
        const writeResult = await Filesystem.writeFile({
          path: filename,
          data: base64Pdf,
          directory: Directory.Documents
        })
        try {
          await Share.share({
            title: `Invoice ${inv.nomor_invoice}`,
            text: `Invoice ${inv.nomor_invoice} - ${inv.nama_pemesan}`,
            url: writeResult.uri,
            dialogTitle: 'Simpan / Bagikan Invoice PDF'
          })
        } catch {
          // ignore if share dismissed
        }
        alert(`File PDF tersimpan di Documents sebagai ${filename}`)
        return
      }

      const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      return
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
  <div class="page-stack">
    <div class="no-print page-stack">
      <PageHeader
        eyebrow="Tagihan &amp; Dokumen PDF"
        title="📄 Invoice"
        subtitle="Generate, lihat detail, cetak, dan download PDF tagihan resmi ICAH's Homemade"
      />

      <!-- Generate Invoice Card -->
      <div class="ui-card ui-card-pad generate-box">
        <h3>⚡ Generate Invoice dari Pesanan</h3>
        <div class="generate-row">
          <select v-model.number="selectedOrderId" class="ui-select order-select">
            <option :value="0" disabled>-- Pilih Pesanan (yang belum memiliki invoice) --</option>
            <option v-for="p in pesananStore.pesananWithoutInvoice" :key="p.id" :value="p.id">
              {{ p.kodePesanan }} - {{ p.namaPemesan }} ({{ formatTanggalIndo(p.tanggalPesanan) }} | {{ formatRupiah(p.totalHarga) }})
            </option>
          </select>
          <input v-model="tanggalInvoiceInput" type="date" class="ui-input date-w" />
          <button
            class="ui-btn ui-btn-primary"
            :disabled="!selectedOrderId"
            @click="handleGenerateInvoice"
          >
            + Generate Invoice
          </button>
        </div>
        <p v-if="pesananStore.pesananWithoutInvoice.length === 0" class="hint-text">
          Semua pesanan yang ada sudah memiliki invoice. Buat pesanan baru di menu Pesanan &amp; Jadwal terlebih dahulu.
        </p>
      </div>

      <!-- Search & Filter -->
      <div class="ui-card ui-card-pad filter-bar">
        <input
          v-model="searchQuery"
          type="text"
          placeholder="🔍 Cari nomor invoice (INV-...) atau nama pemesan..."
          class="ui-input search-flex"
        />
        <input v-model="filterTanggal" type="date" class="ui-input date-w" title="Filter tanggal invoice" />
        <button v-if="filterTanggal" class="ui-btn ui-btn-secondary ui-btn-sm" @click="filterTanggal = ''">
          Reset Tanggal
        </button>
      </div>

      <div v-if="invoiceStore.loading" class="ui-card ui-card-pad text-center">Memuat data invoice...</div>
      <div v-else-if="invoiceStore.error" class="error-banner">{{ invoiceStore.error }}</div>
      <EmptyState
        v-else-if="filteredInvoices.length === 0"
        icon="📄"
        title="Belum ada invoice"
        description="Pilih pesanan di atas untuk membuat invoice resmi pertama Anda."
      />

      <template v-else>
        <!-- Desktop Table -->
        <div class="ui-card desktop-table">
          <div class="ui-table-wrap">
            <table class="ui-table">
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
                  <td class="fw-bold">{{ inv.nama_pemesan }}</td>
                  <td>{{ getHariIndonesia(inv.tanggal_pesanan) }}, {{ formatTanggalIndo(inv.tanggal_pesanan) }}</td>
                  <td>{{ formatTanggalIndo(inv.tanggal_invoice) }}</td>
                  <td class="text-right price-col">{{ formatRupiah(inv.total) }}</td>
                  <td class="text-right">
                    <div class="action-group">
                      <button class="ui-btn ui-btn-outline ui-btn-xs" @click="openDetail(inv)">👁️ Detail</button>
                      <button class="ui-btn ui-btn-secondary ui-btn-xs" :disabled="printingInv" @click="printInvoice(inv)">🖨️ Cetak</button>
                      <button class="ui-btn ui-btn-primary ui-btn-xs" :disabled="downloadingPdf" @click="downloadPdf(inv)">⬇️ PDF</button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Compact / Mobile Cards -->
        <div class="compact-list">
          <div v-for="inv in paginatedInvoices" :key="'inv-card-' + inv.id" class="ui-card inv-card">
            <div class="inv-card-top">
              <div>
                <span class="code-col">{{ inv.nomor_invoice }}</span>
                <span class="card-dot">&bull;</span>
                <span class="fw-bold">{{ inv.nama_pemesan }}</span>
              </div>
              <span class="price-col">{{ formatRupiah(inv.total) }}</span>
            </div>

            <div class="inv-card-grid">
              <div><span class="meta-lbl">ID Pesanan:</span> <b>{{ inv.kode_pesanan }}</b></div>
              <div><span class="meta-lbl">Tgl Pesan:</span> <b>{{ getHariIndonesia(inv.tanggal_pesanan) }}, {{ formatTanggalIndo(inv.tanggal_pesanan) }}</b></div>
              <div><span class="meta-lbl">Tgl Invoice:</span> <b>{{ formatTanggalIndo(inv.tanggal_invoice) }}</b></div>
            </div>

            <div class="inv-card-actions">
              <button class="ui-btn ui-btn-outline ui-btn-xs" @click="openDetail(inv)">👁️ Detail</button>
              <button class="ui-btn ui-btn-secondary ui-btn-xs" :disabled="printingInv" @click="printInvoice(inv)">🖨️ Cetak</button>
              <button class="ui-btn ui-btn-primary ui-btn-xs" :disabled="downloadingPdf" @click="downloadPdf(inv)">⬇️ Download PDF</button>
            </div>
          </div>
        </div>

        <PaginationBar
          v-model:currentPage="currentPage"
          :totalPages="totalPages"
          :totalItems="filteredInvoices.length"
          :shownItems="paginatedInvoices.length"
          itemLabel="invoice"
        />
      </template>
    </div>

    <!-- Printable Invoice Detail Modal -->
    <AppModal
      :show="showDetailModal && !!selectedInvoice"
      :title="`Detail Tagihan (${selectedInvoice?.nomor_invoice || ''})`"
      size="lg"
      @close="closeDetail"
    >
      <template #header-actions>
        <button
          v-if="selectedInvoice"
          class="ui-btn ui-btn-outline ui-btn-xs"
          :disabled="printingInv"
          @click="printInvoice(selectedInvoice)"
        >
          🖨️ Cetak
        </button>
        <button
          v-if="selectedInvoice"
          class="ui-btn ui-btn-primary ui-btn-xs"
          :disabled="downloadingPdf"
          @click="downloadPdf(selectedInvoice)"
        >
          ⬇️ PDF
        </button>
      </template>

      <div v-if="selectedInvoice" class="invoice-sheet" id="printable-invoice">
        <div class="inv-header">
          <div class="inv-brand-wrap">
            <img
              v-if="!logoFallbackVisible"
              :src="icahLogo"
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
        <div class="ui-table-wrap">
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

        <div
          v-if="selectedInvoice.paymentInfo && (selectedInvoice.paymentInfo.nomorRekening || selectedInvoice.paymentInfo.namaBank || selectedInvoice.paymentInfo.fotoQris)"
          class="inv-payment-box"
        >
          <div class="inv-payment-left">
            <div class="inv-payment-title">INFORMASI PEMBAYARAN</div>
            <div v-if="selectedInvoice.paymentInfo.namaBank || selectedInvoice.paymentInfo.nomorRekening" class="inv-payment-bank">
              <div v-if="selectedInvoice.paymentInfo.namaBank"><strong>Bank:</strong> {{ selectedInvoice.paymentInfo.namaBank }}</div>
              <div v-if="selectedInvoice.paymentInfo.nomorRekening">
                <strong>No. Rekening:</strong>
                <span class="inv-rek-num">{{ selectedInvoice.paymentInfo.nomorRekening }}</span>
              </div>
              <div v-if="selectedInvoice.paymentInfo.atasNama"><strong>Atas Nama:</strong> {{ selectedInvoice.paymentInfo.atasNama }}</div>
            </div>
          </div>
          <div v-if="selectedInvoice.paymentInfo.fotoQris" class="inv-payment-qris">
            <img :src="selectedInvoice.paymentInfo.fotoQris" alt="QRIS Pembayaran" class="inv-qris-img" />
            <div class="inv-qris-caption">Scan QRIS</div>
          </div>
        </div>

        <div class="inv-footer">
          Terima kasih telah memesan di ICAH's Homemade. Made with Love.
        </div>
      </div>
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

.generate-box {
  border-left: 5px solid var(--brand-navy);
}
.generate-box h3 {
  margin: 0 0 0.85rem;
  color: var(--brand-navy);
  font-size: 0.98rem;
  font-weight: 700;
}

.generate-row,
.filter-bar {
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
  align-items: center;
}

.order-select,
.search-flex {
  flex: 1;
  min-width: 220px;
}

.date-w {
  width: 175px;
}

.hint-text {
  margin: 0.6rem 0 0;
  font-size: 0.82rem;
  color: var(--text-muted);
}

.error-banner {
  background: #fef2f2;
  color: #b91c1c;
  border: 1px solid #fecaca;
  border-radius: 14px;
  padding: 1rem;
  text-align: center;
}

.code-col { font-weight: 800; color: var(--brand-navy); white-space: nowrap; }
.price-col { font-weight: 800; color: var(--brand-emerald); white-space: nowrap; }
.fw-bold { font-weight: 700; }
.action-group { display: flex; gap: 0.35rem; justify-content: flex-end; }

/* Mobile Cards */
.compact-list { display: none; flex-direction: column; gap: 0.85rem; }
.inv-card { padding: 1rem; }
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
.card-dot { margin: 0 0.35rem; color: var(--border-strong); }
.inv-card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
  gap: 0.45rem;
  margin-bottom: 0.75rem;
  font-size: 0.84rem;
}
.meta-lbl { color: var(--text-muted); }
.inv-card-actions {
  display: flex;
  gap: 0.4rem;
  flex-wrap: wrap;
  border-top: 1px solid #f1f5f9;
  padding-top: 0.7rem;
}

/* Invoice Sheet - ICAH's Homemade A4 Portrait Navy */
.invoice-sheet {
  padding: 1.5rem;
  background: #ffffff;
  color: #1e293b;
  max-width: 794px;
  margin: 0 auto;
}

.inv-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  border-bottom: 3px solid #172d4d;
  padding-bottom: 1.1rem;
  margin-bottom: 1.4rem;
  flex-wrap: wrap;
  gap: 1rem;
}

.inv-brand-wrap {
  display: flex;
  align-items: center;
  gap: 0.9rem;
}

.inv-brand-logo {
  height: 56px;
  width: auto;
  max-width: 110px;
  border-radius: 10px;
  object-fit: contain;
  background: #ffffff;
  padding: 2px;
  border: 1px solid #e2e8f0;
}

.inv-brand-fallback {
  width: 56px;
  height: 56px;
  border-radius: 12px;
  background: #172d4d;
  color: #ffffff;
  font-weight: 800;
  font-size: 1.25rem;
  display: flex;
  align-items: center;
  justify-content: center;
}

.inv-brand-name { margin: 0; font-size: 1.25rem; font-weight: 800; color: #172d4d; }
.inv-brand-tagline { margin: 0.15rem 0 0; font-size: 0.8rem; color: #64748b; }
.inv-right { text-align: right; }
.inv-title { margin: 0 0 0.35rem; font-size: 1.85rem; font-weight: 800; color: #172d4d; letter-spacing: 3px; }
.inv-meta { text-align: right; line-height: 1.65; font-size: 0.85rem; color: #334155; }

.inv-info-box {
  display: flex;
  justify-content: space-between;
  background: #f4f6f9;
  padding: 1rem 1.25rem;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  margin-bottom: 1.4rem;
  flex-wrap: wrap;
  gap: 1rem;
}
.inv-info-box p { margin: 0.25rem 0; font-size: 0.9rem; color: #1e293b; }

.inv-section-title {
  margin: 0 0 0.75rem;
  font-size: 0.9rem;
  font-weight: 700;
  text-transform: uppercase;
  color: #172d4d;
  letter-spacing: 0.8px;
}

.inv-table { width: 100%; border-collapse: collapse; margin-bottom: 1.4rem; font-size: 0.9rem; }
.inv-table th { background: #172d4d; color: #ffffff; padding: 0.75rem 0.9rem; text-align: left; }
.inv-table td { padding: 0.75rem 0.9rem; border-bottom: 1px solid #e2e8f0; color: #334155; }
.inv-table tbody tr:nth-child(even) td { background: #f8fafc; }
.inv-prod-name { font-weight: 600; color: #172d4d !important; }
.inv-navy { color: #172d4d !important; }

.inv-summary { display: flex; justify-content: flex-end; }
.inv-summary-box {
  width: 310px;
  background: #f4f6f9;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 1rem;
}
.inv-sum-row { display: flex; justify-content: space-between; margin-bottom: 0.6rem; font-size: 0.9rem; color: #334155; }
.inv-grand-total {
  display: flex;
  justify-content: space-between;
  border-top: 2px solid #172d4d;
  padding-top: 0.65rem;
  margin-top: 0.5rem;
  font-size: 1.08rem;
  font-weight: 800;
  color: #172d4d;
}

.inv-notes {
  margin-top: 1.35rem;
  background: #f4f6f9;
  border: 1px solid #e2e8f0;
  border-left: 4px solid #172d4d;
  padding: 0.85rem 1rem;
  border-radius: 6px;
  font-size: 0.85rem;
  color: #334155;
}

.inv-payment-box {
  margin-top: 1.1rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  background: #f4f6f9;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 1rem 1.25rem;
  flex-wrap: wrap;
}
.inv-payment-title {
  font-size: 0.8rem;
  font-weight: 800;
  color: #172d4d;
  letter-spacing: 0.05em;
  margin-bottom: 0.4rem;
}
.inv-payment-bank { font-size: 0.88rem; color: #334155; line-height: 1.6; }
.inv-rek-num { font-weight: 800; color: #172d4d; margin-left: 0.25rem; font-size: 0.96rem; }
.inv-payment-qris { text-align: center; flex-shrink: 0; }
.inv-qris-img {
  width: 112px;
  height: 112px;
  object-fit: contain;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 4px;
}
.inv-qris-caption { font-size: 0.72rem; color: #64748b; margin-top: 0.2rem; font-weight: 600; }

.inv-footer {
  margin-top: 1.8rem;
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

@media (max-width: 640px) {
  .date-w { width: 100%; }
  .invoice-sheet { padding: 0.5rem; }
}

@media print {
  .invoice-sheet { padding: 0 !important; }
}
</style>
