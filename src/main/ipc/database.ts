import { ipcMain } from 'electron'
import { getDatabase } from '../database/database'

export function registerDatabaseIPC() {
  ipcMain.handle('database:restore', (_, backup: any) => {
    try {
      const db = getDatabase()
      
      const runRestore = db.transaction(() => {
        // 1. Delete all existing data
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
      })
      
      runRestore()
      return { success: true }
    } catch (e: any) {
      return { success: false, message: e.message }
    }
  })
}
