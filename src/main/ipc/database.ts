import { ipcMain } from 'electron'
import { getDatabase } from '../database/database'

export function registerDatabaseIPC() {
  ipcMain.handle('database:restore', (_, backup: any) => {
    try {
      const db = getDatabase()
      
      const runRestore = db.transaction(() => {
        // 1. Delete all existing data
        db.prepare('DELETE FROM invoices').run()
        db.prepare('DELETE FROM pesanan_items').run()
        db.prepare('DELETE FROM pesanan').run()
        db.prepare('DELETE FROM penjualan').run()
        db.prepare('DELETE FROM bahan_resep').run()
        db.prepare('DELETE FROM resep').run()
        db.prepare('DELETE FROM barang').run()
        
        // 2. Insert barang
        if (Array.isArray(backup.barang)) {
          const insertBarang = db.prepare(`
            INSERT INTO barang (id, nama, harga, stok, satuan, deskripsi, jenis, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          for (const item of backup.barang) {
            insertBarang.run(
              item.id,
              item.nama,
              item.harga || 0,
              item.stok || 0,
              item.satuan,
              item.deskripsi,
              item.jenis || 'bahan',
              item.created_at || new Date().toISOString(),
              item.updated_at || new Date().toISOString()
            )
          }
        }
        
        // 3. Insert resep
        if (Array.isArray(backup.resep)) {
          const insertResep = db.prepare(`
            INSERT INTO resep (id, nama, deskripsi, porsi, waktuBuat, totalHarga, hargaPerPorsi, overhead, penyusutan, hargaJual, keuntungan, hpp, catatan, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          const insertBahan = db.prepare(`
            INSERT INTO bahan_resep (resep_id, barang_id, namaBarang, jumlah, satuan, hargaSatuan, subtotal, jenis)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `)
          
          for (const item of backup.resep) {
            insertResep.run(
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
            )
            
            if (Array.isArray(item.bahan)) {
              for (const bahan of item.bahan) {
                insertBahan.run(
                  item.id,
                  bahan.barangId || bahan.barang_id,
                  bahan.namaBarang,
                  bahan.jumlah || 0,
                  bahan.satuan,
                  bahan.hargaSatuan || 0,
                  bahan.subtotal || 0,
                  bahan.jenis || 'bahan'
                )
              }
            }
          }
        }
        
        // 4. Insert penjualan
        if (Array.isArray(backup.penjualan)) {
          const insertPenjualan = db.prepare(`
            INSERT INTO penjualan (id, resep_id, nama_resep, jumlah, harga_jual, total_harga, hpp, total_hpp, keuntungan, tanggal)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          for (const item of backup.penjualan) {
            insertPenjualan.run(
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
            )
          }
        }

        // 5. Insert pesanan & pesanan_items
        if (Array.isArray(backup.pesanan)) {
          const insertPesanan = db.prepare(`
            INSERT INTO pesanan (
              id, kode_pesanan, nama_pemesan, no_telp, resep_id, nama_resep, jumlah, harga_satuan,
              biaya_tambahan, keterangan_tambahan, total_harga, hpp, total_hpp, keuntungan, tanggal_pesanan,
              tanggal_kirim, waktu_kirim, status_produksi, status_pengiriman,
              status_pembayaran, catatan, created_at, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          const insertPesananItem = db.prepare(`
            INSERT INTO pesanan_items (id, pesanan_id, resep_id, nama_resep, harga_satuan, hpp, jumlah, subtotal, subtotal_hpp)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          for (const item of backup.pesanan) {
            insertPesanan.run(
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
            )
            if (Array.isArray(item.items)) {
              for (const it of item.items) {
                insertPesananItem.run(
                  it.id ?? null,
                  item.id,
                  it.resepId || it.resep_id,
                  it.namaResep || it.nama_resep,
                  it.hargaSatuan || it.harga_satuan || 0,
                  it.hpp || 0,
                  it.jumlah || 1,
                  it.subtotal || 0,
                  it.subtotalHpp || it.subtotal_hpp || 0
                )
              }
            }
          }
        }

        // 6. Insert invoices
        if (Array.isArray(backup.invoices)) {
          const insertInv = db.prepare(`
            INSERT INTO invoices (id, nomor_invoice, pesanan_id, tanggal_invoice, total, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
          `)
          for (const inv of backup.invoices) {
            insertInv.run(
              inv.id,
              inv.nomor_invoice,
              inv.pesanan_id ?? inv.order_id,
              inv.tanggal_invoice,
              inv.total || 0,
              inv.created_at || new Date().toISOString(),
              inv.updated_at || new Date().toISOString()
            )
          }
        }
      })
      
      runRestore()
      return { success: true }
    } catch (e: any) {
      return { success: false, message: e.message }
    }
  })
}
