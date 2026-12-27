<script setup lang="ts">
import { onMounted, computed } from 'vue'
import { useResepStore } from '../stores/resep'
import { useBarangStore } from '../stores/barang'
import { usePenjualanStore } from '../stores/penjualan'
import { usePesananStore } from '../stores/pesanan'
import { useInvoiceStore } from '../stores/invoice'
import { getDB } from '../database/MobileDB'
import { Capacitor } from '@capacitor/core'
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import PageHeader from '../components/ui/PageHeader.vue'
import StatCard from '../components/ui/StatCard.vue'
const resepStore = useResepStore()
const barangStore = useBarangStore()
const penjualanStore = usePenjualanStore()
const pesananStore = usePesananStore()
const invoiceStore = useInvoiceStore()

onMounted(async () => {
  await resepStore.fetchResep()
  await barangStore.fetchBarang()
  await penjualanStore.fetchPenjualan()
  await pesananStore.fetchPesanan()
  await invoiceStore.fetchInvoices()
})

const stats = computed(() => ({
  totalResep: resepStore.items.length,
  totalBarang: barangStore.items.length,
  totalHargaResep: resepStore.items.reduce((sum, r) => sum + r.totalHarga, 0),
  totalStokBarang: barangStore.items.reduce((sum, b) => sum + b.stok, 0)
}))

const salesStats = computed(() => {
  const now = new Date()
  const currentMonth = now.getMonth()
  const currentYear = now.getFullYear()

  // Filter sales for the current month
  const thisMonthSales = penjualanStore.items.filter(sale => {
    if (!sale.tanggal) return false
    const date = new Date(sale.tanggal)
    return date.getMonth() === currentMonth && date.getFullYear() === currentYear
  })

  const totalPorsiTerjual = thisMonthSales.reduce((sum, s) => sum + s.jumlah, 0)
  const totalPendapatan = thisMonthSales.reduce((sum, s) => sum + s.totalHarga, 0)
  const totalKeuntungan = thisMonthSales.reduce((sum, s) => sum + s.keuntungan, 0)

  // Aggregate item types sold
  const itemsMap: Record<string, { nama: string; jumlah: number; totalHarga: number; keuntungan: number }> = {}
  for (const sale of thisMonthSales) {
    const key = `${sale.resepId}-${sale.namaResep}`
    if (!itemsMap[key]) {
      itemsMap[key] = {
        nama: sale.namaResep,
        jumlah: 0,
        totalHarga: 0,
        keuntungan: 0
      }
    }
    itemsMap[key].jumlah += sale.jumlah
    itemsMap[key].totalHarga += sale.totalHarga
    itemsMap[key].keuntungan += sale.keuntungan
  }

  const itemsSold = Object.values(itemsMap).sort((a, b) => b.jumlah - a.jumlah)

  return {
    totalPorsiTerjual,
    totalPendapatan,
    totalKeuntungan,
    itemsSold
  }
})

const exportResepAsCSV = () => {
  if (resepStore.items.length === 0) {
    alert('Tidak ada data resep untuk diekspor')
    return
  }

  const headers = ['ID', 'Nama Resep', 'Porsi', 'Total HPP', 'HPP Per Porsi', 'Harga Jual', 'Estimasi Keuntungan %']
  const rows = resepStore.items.map(r => [
    r.id,
    r.nama,
    r.porsi,
    r.totalHarga,
    r.hargaPerPorsi,
    r.hargaJual || 0,
    (r.keuntungan || 0).toFixed(2)
  ])

  const csv = [headers, ...rows].map(row => row.join(',')).join('\n')
  downloadCSV(csv, 'resep-laporan.csv')
}

const exportBarangAsCSV = () => {
  if (barangStore.items.length === 0) {
    alert('Tidak ada data barang untuk diekspor')
    return
  }

  const headers = ['ID', 'Nama Barang', 'Jenis', 'Harga', 'Satuan', 'Stok']
  const rows = barangStore.items.map(b => [
    b.id,
    b.nama,
    b.jenis === 'kemasan' ? 'Kemasan' : 'Bahan Baku',
    b.harga,
    b.satuan,
    b.stok
  ])

  const csv = [headers, ...rows].map(row => row.join(',')).join('\n')
  downloadCSV(csv, 'barang-laporan.csv')
}

const downloadCSV = async (csv: string, filename: string) => {
  try {
    const platform = Capacitor.getPlatform()
    if (platform !== 'web') {
      let writeDir = Directory.Documents
      
      try {
        const anyFs: any = Filesystem
        if (typeof anyFs.requestPermissions === 'function') {
          const perms = await anyFs.requestPermissions()
          if (perms && perms.publicStorage === 'granted') {
            writeDir = Directory.External
          }
        }
      } catch (permErr) {
        // fallback
      }

      const writeResult = await Filesystem.writeFile({
        path: filename,
        data: csv,
        directory: writeDir,
        encoding: Encoding.UTF8
      })

      try {
        await Share.share({
          title: 'Export CSV',
          text: 'Laporan CSV file: ' + filename,
          url: writeResult.uri,
          dialogTitle: 'Bagikan file CSV'
        })
      } catch (shareErr) {
        // ignore
      }

      alert('File CSV berhasil dibuat! Tersimpan di: ' + writeResult.uri)
      return
    }
  } catch (err) {
    console.warn('Capacitor CSV download fallback:', err)
  }

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const link = document.createElement('a')
  const url = URL.createObjectURL(blob)
  link.setAttribute('href', url)
  link.setAttribute('download', filename)
  link.style.visibility = 'hidden'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

const backupDatabase = async () => {
  const backup = {
    timestamp: new Date().toISOString(),
    resep: resepStore.items,
    barang: barangStore.items,
    penjualan: penjualanStore.items,
    pesanan: pesananStore.items,
    invoices: invoiceStore.items
  }

  const json = JSON.stringify(backup, null, 2)

  // If running on a native device with Capacitor, write file to filesystem and share
  try {
    const platform = Capacitor.getPlatform()
    const filename = `backup-${new Date().toISOString().split('T')[0]}.json`

    if (platform !== 'web') {
      // Prefer External but request permissions when available.
      // If permissions are not granted, fallback to Documents (app-scoped storage).
      let writeDir = Directory.External
      try {
        const anyFs: any = Filesystem
        if (typeof anyFs.requestPermissions === 'function') {
          const perms = await anyFs.requestPermissions()
          // some Capacitor implementations return { publicStorage: 'granted' }
          if (perms && perms.publicStorage !== 'granted') {
            // If Android and permission denied, try again and inform user.
            if (platform === 'android') {
              // try one more time to request permissions
              const perms2 = await anyFs.requestPermissions()
              if (!(perms2 && perms2.publicStorage === 'granted')) {
                // still denied — fallback to Documents and inform user
                writeDir = Directory.Documents
                alert('Aplikasi tidak mendapatkan izin penyimpanan publik. Backup akan disimpan di folder aplikasi (Documents). Untuk menyimpan di penyimpanan bersama, izinkan izin Storage di pengaturan aplikasi.')
              }
            } else {
              writeDir = Directory.Documents
            }
          }
        }
      } catch (permErr) {
        // if requesting permissions fails, fallback to Documents to ensure save works
        writeDir = Directory.Documents
      }
      const writeResult = await Filesystem.writeFile({
        path: filename,
        data: json,
        directory: writeDir,
        encoding: Encoding.UTF8
      })

      // attempt to open native share dialog with the written file URI
      try {
        await Share.share({
          title: 'Backup Database',
          text: 'Backup database file: ' + filename,
          url: writeResult.uri,
          dialogTitle: 'Bagikan backup database'
        })
      } catch (shareErr) {
        // sharing may fail on some devices
      }

      alert('Backup berhasil dibuat! File tersimpan di: ' + writeResult.uri)
      return
    }
  } catch (err) {
    // if Capacitor or plugins not available, fallback to web download
    console.warn('Capacitor backup fallback:', err)
  }

  // Web / Electron fallback: create blob download
  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' })
  const link = document.createElement('a')
  const url = URL.createObjectURL(blob)
  link.setAttribute('href', url)
  link.setAttribute('download', `backup-${new Date().toISOString().split('T')[0]}.json`)
  link.style.visibility = 'hidden'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)

  alert('Backup database berhasil dibuat!')
}

const restoreDatabase = async (event: Event) => {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return

  const reader = new FileReader()
  reader.onload = async (e) => {
    try {
      const backup = JSON.parse(e.target?.result as string)
      const api = (window as any).api
      if (api?.database?.restore) {
        // Desktop / Electron
        const res = await api.database.restore(backup)
        if (!res.success) throw new Error(res.message)
      } else {
        // Mobile / Capacitor
        const db = getDB()
        
        // Delete all existing data
        await db.run('DELETE FROM invoices')
        await db.run('DELETE FROM pesanan_items')
        await db.run('DELETE FROM pesanan')
        await db.run('DELETE FROM penjualan')
        await db.run('DELETE FROM bahan_resep')
        await db.run('DELETE FROM resep')
        await db.run('DELETE FROM barang')
        
        // Insert barang
        if (Array.isArray(backup.barang)) {
          for (const item of backup.barang) {
            await db.run(`
              INSERT INTO barang (id, nama, harga, stok, satuan, deskripsi, jenis, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
              item.id,
              item.nama,
              item.harga || 0,
              item.stok || 0,
              item.satuan,
              item.deskripsi,
              item.jenis || 'bahan',
              item.created_at || new Date().toISOString(),
              item.updated_at || new Date().toISOString()
            ])
          }
        }
        
        // Insert resep
        if (Array.isArray(backup.resep)) {
          for (const item of backup.resep) {
            await db.run(`
              INSERT INTO resep (id, nama, deskripsi, porsi, waktuBuat, totalHarga, hargaPerPorsi, overhead, penyusutan, hargaJual, keuntungan, hpp, catatan, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
              item.id,
              item.nama,
              item.deskripsi,
              item.porsi || 1,
              item.waktuBuat || 0,
              item.totalHarga || 0,
              item.hargaPerPorsi || 0,
              item.overhead || 0,
              item.penyusutan || 0,
              item.hargaJual || 0,
              item.keuntungan || 0,
              item.hpp || 0,
              item.catatan,
              item.created_at || new Date().toISOString(),
              item.updated_at || new Date().toISOString()
            ])
            
            if (Array.isArray(item.bahan)) {
              for (const bahan of item.bahan) {
                await db.run(`
                  INSERT INTO bahan_resep (resep_id, barang_id, namaBarang, jumlah, satuan, hargaSatuan, subtotal, jenis)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                `, [
                  item.id,
                  bahan.barangId || bahan.barang_id,
                  bahan.namaBarang,
                  bahan.jumlah || 0,
                  bahan.satuan,
                  bahan.hargaSatuan || 0,
                  bahan.subtotal || 0,
                  bahan.jenis || 'bahan'
                ])
              }
            }
          }
        }
        
        // Insert penjualan
        if (Array.isArray(backup.penjualan)) {
          for (const item of backup.penjualan) {
            await db.run(`
              INSERT INTO penjualan (id, resep_id, nama_resep, jumlah, harga_jual, total_harga, hpp, total_hpp, keuntungan, tanggal)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
              item.id,
              item.resep_id || item.resepId,
              item.nama_resep || item.namaResep,
              item.jumlah || 1,
              item.harga_jual || item.hargaJual || 0,
              item.total_harga || item.totalHarga || 0,
              item.hpp || 0,
              item.total_hpp || item.totalHpp || 0,
              item.keuntungan || 0,
              item.tanggal || new Date().toISOString()
            ])
          }
        }

        // Insert pesanan & pesanan_items
        if (Array.isArray(backup.pesanan)) {
          for (const item of backup.pesanan) {
            await db.run(`
              INSERT INTO pesanan (
                id, kode_pesanan, nama_pemesan, no_telp, resep_id, nama_resep, jumlah, harga_satuan,
                biaya_tambahan, keterangan_tambahan, total_harga, hpp, total_hpp, keuntungan, tanggal_pesanan,
                tanggal_kirim, waktu_kirim, status_produksi, status_pengiriman,
                status_pembayaran, catatan, created_at, updated_at
              )
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
              item.id,
              item.kodePesanan || item.kode_pesanan || `ORD-${String(item.id).padStart(4, '0')}`,
              item.namaPemesan || item.nama_pemesan,
              item.noTelp || item.no_telp || '',
              item.resepId || item.resep_id,
              item.namaResep || item.nama_resep,
              item.jumlah || 1,
              item.hargaSatuan || item.harga_satuan || 0,
              item.biayaTambahan || item.biaya_tambahan || 0,
              item.keteranganTambahan || item.keterangan_tambahan || '',
              item.totalHarga || item.total_harga || 0,
              item.hpp || 0,
              item.totalHpp || item.total_hpp || 0,
              item.keuntungan || 0,
              item.tanggalPesanan || item.tanggal_pesanan || new Date().toISOString().split('T')[0],
              item.tanggalKirim || item.tanggal_kirim || new Date().toISOString().split('T')[0],
              item.waktuKirim || item.waktu_kirim || '',
              item.statusProduksi || item.status_produksi || 'menunggu',
              item.statusPengiriman || item.status_pengiriman || 'belum_dikirim',
              item.statusPembayaran || item.status_pembayaran || 'belum_lunas',
              item.catatan || '',
              item.createdAt || item.created_at || new Date().toISOString(),
              item.updatedAt || item.updated_at || new Date().toISOString()
            ])
            if (Array.isArray(item.items)) {
              for (const it of item.items) {
                await db.run(
                  `INSERT INTO pesanan_items (id, pesanan_id, resep_id, nama_resep, harga_satuan, hpp, jumlah, subtotal, subtotal_hpp) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                  [
                    it.id ?? null,
                    item.id,
                    it.resepId || it.resep_id,
                    it.namaResep || it.nama_resep,
                    it.hargaSatuan || it.harga_satuan || 0,
                    it.hpp || 0,
                    it.jumlah || 1,
                    it.subtotal || 0,
                    it.subtotalHpp || it.subtotal_hpp || 0
                  ]
                )
              }
            }
          }
        }

        // Insert invoices
        if (Array.isArray(backup.invoices)) {
          for (const inv of backup.invoices) {
            await db.run(
              `INSERT INTO invoices (id, nomor_invoice, pesanan_id, tanggal_invoice, total, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
              [
                inv.id,
                inv.nomor_invoice,
                inv.pesanan_id ?? inv.order_id,
                inv.tanggal_invoice,
                inv.total || 0,
                inv.created_at || new Date().toISOString(),
                inv.updated_at || new Date().toISOString()
              ]
            )
          }
        }
      }
      alert('Database berhasil di-restore!')
      location.reload()
    } catch (err) {
      alert('Error merestorasi backup: ' + (err instanceof Error ? err.message : 'Unknown error'))
    }
  }
  reader.readAsText(file)
}
</script>

<template>
  <div class="page-stack">
    <PageHeader
      eyebrow="Analitik, Export &amp; Pemulihan Data"
      title="📈 Laporan &amp; Backup"
      subtitle="Pantau performa penjualan bulanan, export laporan CSV, dan backup/restore database SQLite"
    />

    <!-- Sales Stats Grid (Bulan Ini) -->
    <div class="sec-label">Metrik Penjualan Bulan Ini</div>
    <div class="kpi-grid">
      <StatCard icon="🧁" label="Porsi Terjual" :value="`${salesStats.totalPorsiTerjual} porsi`" tone="indigo" />
      <StatCard
        icon="💵"
        label="Pendapatan Kotor"
        :value="`Rp ${salesStats.totalPendapatan.toLocaleString('id-ID')}`"
        tone="navy"
      />
      <StatCard
        icon="📈"
        label="Keuntungan Bersih"
        :value="`Rp ${salesStats.totalKeuntungan.toLocaleString('id-ID')}`"
        tone="emerald"
      />
      <StatCard
        icon="📊"
        label="Margin Keuntungan"
        :value="`${salesStats.totalPendapatan > 0 ? ((salesStats.totalKeuntungan / (salesStats.totalPendapatan - salesStats.totalKeuntungan)) * 100).toFixed(1) : '0'}%`"
        tone="amber"
      />
    </div>

    <!-- Inventory / General Stats -->
    <div class="sec-label">Ringkasan Aset &amp; Data</div>
    <div class="kpi-grid">
      <StatCard icon="📋" label="Total Resep" :value="stats.totalResep" tone="indigo" />
      <StatCard icon="📦" label="Total Barang" :value="stats.totalBarang" tone="navy" />
      <StatCard
        icon="💰"
        label="Total Nilai HPP Resep"
        :value="`Rp ${stats.totalHargaResep.toLocaleString('id-ID')}`"
        tone="emerald"
      />
      <StatCard icon="🧮" label="Total Stok Barang" :value="stats.totalStokBarang" tone="amber" />
    </div>

    <!-- Resep Terjual Detail -->
    <section class="ui-card ui-card-pad">
      <h2 class="sec-title">🍳 Detail Resep Terjual (Bulan Ini)</h2>
      <div v-if="salesStats.itemsSold.length" class="ui-table-wrap">
        <table class="ui-table">
          <thead>
            <tr>
              <th>No</th>
              <th>Nama Resep</th>
              <th>Jumlah Terjual</th>
              <th class="text-right">Total Pendapatan</th>
              <th class="text-right">Total Keuntungan</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(item, index) in salesStats.itemsSold" :key="index">
              <td>{{ index + 1 }}</td>
              <td><strong>{{ item.nama }}</strong></td>
              <td>{{ item.jumlah }} porsi</td>
              <td class="text-right">Rp {{ item.totalHarga.toLocaleString('id-ID') }}</td>
              <td class="text-right text-profit">Rp {{ item.keuntungan.toLocaleString('id-ID') }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="empty-inline">Belum ada resep terjual bulan ini</div>
    </section>

    <!-- Riwayat Transaksi -->
    <section class="ui-card ui-card-pad">
      <h2 class="sec-title">📜 Riwayat Transaksi Penjualan</h2>
      <div v-if="penjualanStore.items.length" class="ui-table-wrap">
        <table class="ui-table">
          <thead>
            <tr>
              <th>Waktu</th>
              <th>Nama Resep</th>
              <th>Porsi</th>
              <th class="text-right">Harga Jual/Porsi</th>
              <th class="text-right">Total Pendapatan</th>
              <th class="text-right">Total HPP</th>
              <th class="text-right">Keuntungan</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="sale in penjualanStore.items" :key="sale.id">
              <td>{{ sale.tanggal ? new Date(sale.tanggal).toLocaleString('id-ID') : '-' }}</td>
              <td class="fw-bold">{{ sale.namaResep }}</td>
              <td>{{ sale.jumlah }}</td>
              <td class="text-right">Rp {{ sale.hargaJual.toLocaleString('id-ID') }}</td>
              <td class="text-right">Rp {{ sale.totalHarga.toLocaleString('id-ID') }}</td>
              <td class="text-right">Rp {{ sale.totalHpp.toLocaleString('id-ID') }}</td>
              <td class="text-right text-profit">Rp {{ sale.keuntungan.toLocaleString('id-ID') }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="empty-inline">Belum ada riwayat transaksi penjualan</div>
    </section>

    <!-- Export & Backup Tools -->
    <div class="tools-grid">
      <section class="ui-card ui-card-pad">
        <h2 class="sec-title">📥 Export Data (CSV)</h2>
        <div class="tool-buttons">
          <button class="ui-btn ui-btn-emerald" @click="exportResepAsCSV">
            📊 Export Resep &amp; HPP (CSV)
          </button>
          <button class="ui-btn ui-btn-outline" @click="exportBarangAsCSV">
            📦 Export Barang (CSV)
          </button>
        </div>
      </section>

      <section class="ui-card ui-card-pad">
        <h2 class="sec-title">💾 Backup &amp; Restore Database</h2>
        <div class="tool-buttons">
          <button class="ui-btn ui-btn-primary" @click="backupDatabase">
            💾 Download Backup (.json)
          </button>
          <label class="ui-btn ui-btn-secondary">
            📂 Restore Backup
            <input type="file" accept=".json" @change="restoreDatabase" style="display: none" />
          </label>
        </div>
        <p class="info-note">
          Backup berisi seluruh data resep, barang, pesanan, invoice, dan transaksi penjualan.
        </p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.page-stack {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
  width: 100%;
}

.sec-label {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  margin-bottom: -0.45rem;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(215px, 1fr));
  gap: 1rem;
}

.sec-title {
  margin: 0 0 0.9rem;
  font-size: 1rem;
  font-weight: 800;
  color: var(--brand-navy);
  padding-bottom: 0.45rem;
  border-bottom: 2px solid var(--border-color);
}

.fw-bold { font-weight: 700; }
.text-profit { color: var(--brand-emerald); font-weight: 700; }

.empty-inline {
  padding: 1.25rem;
  text-align: center;
  background: var(--bg-subtle);
  border-radius: 10px;
  color: var(--text-muted);
  font-size: 0.86rem;
}

.tools-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(290px, 1fr));
  gap: 1rem;
}

.tool-buttons {
  display: flex;
  gap: 0.65rem;
  flex-wrap: wrap;
}

.info-note {
  margin: 0.75rem 0 0;
  font-size: 0.8rem;
  color: var(--text-muted);
}
</style>
