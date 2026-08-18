import { BaseRepository } from './BaseRepository'
import type { Barang } from '../../../renderer/src/stores/barang'

class BarangRepository extends BaseRepository {
  getAll(): Barang[] {
    return this.db
      .prepare('SELECT * FROM barang ORDER BY nama')
      .all() as Barang[]
  }

  findById(id: number): Barang | undefined {
    return this.db
      .prepare('SELECT * FROM barang WHERE id = ?')
      .get(id) as Barang | undefined
  }

  create(data: Barang) {
    const info = this.db
      .prepare(`
        INSERT INTO barang (nama, harga, stok, satuan, deskripsi, jenis)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      .run(data.nama, data.harga, data.stok, data.satuan, data.deskripsi, data.jenis || 'bahan')
    
    return this.findById(info.lastInsertRowid as number)
  }

  update(id: number, data: Partial<Barang>) {
    const updateTx = this.db.transaction((newData: Partial<Barang>) => {
      const oldTotals = new Map<number, number>()
      
      if (newData.harga !== undefined) {
        const affectedResep = this.db
          .prepare('SELECT DISTINCT resep_id FROM bahan_resep WHERE barang_id = ?')
          .all(id) as { resep_id: number }[]
          
        for (const row of affectedResep) {
          const bahanList = this.db.prepare('SELECT * FROM bahan_resep WHERE resep_id = ?').all(row.resep_id) as any[]
          const oldTotalBahan = bahanList
            .filter(b => b.jenis !== 'kemasan')
            .reduce((sum, b) => sum + b.subtotal, 0)
          oldTotals.set(row.resep_id, oldTotalBahan)
        }
      }

      this.db
        .prepare(`
          UPDATE barang
          SET nama = ?, harga = ?, stok = ?, satuan = ?, deskripsi = ?, jenis = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `)
        .run(newData.nama, newData.harga, newData.stok, newData.satuan, newData.deskripsi, newData.jenis || 'bahan', id)

      if (newData.harga !== undefined) {
        const newHarga = newData.harga
        this.db
          .prepare(`
            UPDATE bahan_resep
            SET hargaSatuan = ?, subtotal = jumlah * ?
            WHERE barang_id = ?
          `)
          .run(newHarga, newHarga, id)

        for (const [resepId, oldTotalBahan] of oldTotals.entries()) {
          const resep = this.db.prepare('SELECT * FROM resep WHERE id = ?').get(resepId) as any
          if (!resep) continue

          const bahanList = this.db.prepare('SELECT * FROM bahan_resep WHERE resep_id = ?').all(resepId) as any[]
          
          const newTotalBahan = bahanList
            .filter(b => b.jenis !== 'kemasan')
            .reduce((sum, b) => sum + b.subtotal, 0)
            
          const newTotalKemasan = bahanList
            .filter(b => b.jenis === 'kemasan')
            .reduce((sum, b) => sum + b.subtotal, 0)

          const overheadPersen = oldTotalBahan > 0 ? ((resep.overhead || 0) / oldTotalBahan) : 0.20
          const penyusutanPersen = oldTotalBahan > 0 ? ((resep.penyusutan || 0) / oldTotalBahan) : 0.10

          const newOverhead = newTotalBahan * overheadPersen
          const newPenyusutan = newTotalBahan * penyusutanPersen
          const newHpp = newTotalBahan + newOverhead + newPenyusutan + newTotalKemasan
          const newHargaPerPorsi = resep.porsi > 0 ? newHpp / resep.porsi : 0
          const newKeuntungan = newHargaPerPorsi > 0 ? (((resep.hargaJual || 0) - newHargaPerPorsi) / newHargaPerPorsi) * 100 : 0

          this.db
            .prepare(`
              UPDATE resep
              SET overhead = ?, penyusutan = ?, hpp = ?, totalHarga = ?, hargaPerPorsi = ?, keuntungan = ?, updated_at = CURRENT_TIMESTAMP
              WHERE id = ?
            `)
            .run(newOverhead, newPenyusutan, newHpp, newHpp, newHargaPerPorsi, newKeuntungan, resepId)
        }
      }
    })

    updateTx(data)
    return this.findById(id)
  }

  delete(id: number) {
    return this.db
      .prepare('DELETE FROM barang WHERE id = ?')
      .run(id)
  }
}

export default new BarangRepository()